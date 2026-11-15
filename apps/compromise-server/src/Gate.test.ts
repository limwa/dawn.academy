import { CompromiseApi, managementKeyHeader, pinHeader } from '@dawn.academy/compromise/Api';
import * as HttpApi from 'effect/http-api/HttpApi';
import type * as HttpApiEndpoint from 'effect/http-api/HttpApiEndpoint';
import * as HttpRouter from 'effect/http/HttpRouter';
import * as HttpServer from 'effect/http/HttpServer';
import * as Layer from 'effect/Layer';
import { afterEach, describe, expect, test } from 'vitest';

import { makeApiLayer } from './Handlers.ts';
import { makeInMemoryPollStore } from './InMemoryPollStore.ts';

/**
 * The endpoints open to anyone. Every other endpoint must be behind the PIN gate, so a new
 * endpoint is gated unless somebody names it here on purpose.
 */
const openEndpoints = ['createPoll'];
const gateId = 'compromise/PlayerGate';

const disposers: Array<() => Promise<void>> = [];
afterEach(async () => {
  await Promise.all(disposers.splice(0).map((dispose) => dispose()));
});

/** The whole API as the Worker serves it, driven with web `Request`s. */
const setup = async () => {
  const memory = makeInMemoryPollStore();
  const { handler, dispose } = HttpRouter.toWebHandler(
    makeApiLayer(memory.store).pipe(Layer.provide(HttpServer.layerServices)),
    { disableLogger: true },
  );
  disposers.push(dispose);
  const call = (method: string, path: string, headers: Record<string, string> = {}, body = '{}') =>
    handler(
      new Request(`https://compromise.test${path}`, {
        method,
        headers: { 'content-type': 'application/json', ...headers },
        ...(method === 'GET' ? {} : { body }),
      }),
    );
  const created = await handler(
    new Request('https://compromise.test/api/polls', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ allianceName: 'Dawn', roster: 'Ana\nBen', pin: '1234' }),
    }),
  );
  const { code, managementKey } = (await created.json()) as {
    code: string;
    managementKey: string;
  };
  return { ...memory, call, code, managementKey };
};

/** Every endpoint of the API, read from the contract itself. */
const endpoints = (): ReadonlyArray<{
  endpoint: HttpApiEndpoint.Top;
  gated: boolean;
}> => {
  const found: Array<{ endpoint: HttpApiEndpoint.Top; gated: boolean }> = [];
  HttpApi.reflect(CompromiseApi, {
    onGroup: () => undefined,
    onEndpoint: ({ endpoint, middleware }) => {
      found.push({ endpoint, gated: [...middleware].some((m) => m.key === gateId) });
    },
  });
  return found;
};

const gatedEndpoints = () => endpoints().filter(({ gated }) => gated);

/** A request path for an endpoint, aimed at the poll with this code. */
const pathFor = (endpoint: HttpApiEndpoint.Top, code: string): string =>
  endpoint.path.replace(':code', code).replace(/:[A-Za-z]+/g, 'x');

describe('what is gated', () => {
  test('every endpoint is behind the gate unless it is on the open list', () => {
    const all = endpoints();
    expect(all.filter(({ gated }) => !gated).map(({ endpoint }) => endpoint.identifier)).toEqual(
      openEndpoints,
    );
  });

  test('there are gated endpoints to check, and each is addressed by a poll code', () => {
    const gated = gatedEndpoints();
    expect(gated.length).toBeGreaterThan(0);
    for (const { endpoint } of gated) {
      expect(endpoint.path, endpoint.identifier).toContain(':code');
    }
  });
});

describe('every gated endpoint', () => {
  test('refuses a request with no PIN, and never reaches the poll', async () => {
    const { call, code, calls } = await setup();
    for (const { endpoint } of gatedEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code));
      expect(response.status, endpoint.identifier).toBe(401);
      expect(await response.json(), endpoint.identifier).toMatchObject({ _tag: 'WrongPin' });
    }
    expect(calls.get).toBe(0);
  });

  test('refuses a wrong PIN, and the response carries nothing about the poll', async () => {
    const { call, code } = await setup();
    for (const { endpoint } of gatedEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code), {
        [pinHeader]: '9999',
      });
      expect(response.status, endpoint.identifier).toBe(401);
      const body = await response.text();
      expect(body, endpoint.identifier).not.toContain('Dawn');
      expect(body, endpoint.identifier).not.toContain('Ana');
    }
  });

  test('refuses a wrong management key', async () => {
    const { call, code } = await setup();
    for (const { endpoint } of gatedEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code), {
        [managementKeyHeader]: 'not-the-key',
      });
      expect(response.status, endpoint.identifier).toBe(401);
    }
  });

  test('refuses another poll’s management key', async () => {
    const other = await setup();
    const { call, code } = await setup();
    for (const { endpoint } of gatedEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code), {
        [managementKeyHeader]: other.managementKey,
      });
      expect(response.status, endpoint.identifier).toBe(401);
    }
  });

  test('says there is no such poll for a code nobody created, whatever credentials it brings', async () => {
    const { call, managementKey, calls } = await setup();
    const attempts: ReadonlyArray<Record<string, string>> = [
      {},
      { [pinHeader]: '1234' },
      { [pinHeader]: '9999' },
      { [managementKeyHeader]: managementKey },
    ];
    for (const { endpoint } of gatedEndpoints()) {
      for (const headers of attempts) {
        const response = await call(endpoint.method, pathFor(endpoint, 'zzzzzz'), headers);
        expect(response.status, endpoint.identifier).toBe(404);
        expect(await response.json(), endpoint.identifier).toMatchObject({
          _tag: 'PollNotFound',
          code: 'zzzzzz',
        });
      }
    }
    expect(calls.get).toBe(0);
  });

  test('lets the right PIN through', async () => {
    const { call, code } = await setup();
    for (const { endpoint } of gatedEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code), {
        [pinHeader]: '1234',
      });
      expect(response.status, endpoint.identifier).not.toBe(401);
    }
  });

  test('lets the management key through without a PIN', async () => {
    const { call, code, managementKey } = await setup();
    for (const { endpoint } of gatedEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code), {
        [managementKeyHeader]: managementKey,
      });
      expect(response.status, endpoint.identifier).not.toBe(401);
    }
  });
});

describe('reading a poll through the gate', () => {
  test('returns the roster with an identifier per name, and never the PIN or the key', async () => {
    const { call, code } = await setup();
    const response = await call('GET', `/api/polls/${code}`, { [pinHeader]: '1234' });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      allianceName: 'Dawn',
      roster: [
        { id: 'id-0', name: 'Ana', responded: false },
        { id: 'id-1', name: 'Ben', responded: false },
      ],
      responseCount: 0,
    });
  });

  test('the management key reads the poll the same way', async () => {
    const { call, code, managementKey } = await setup();
    const response = await call('GET', `/api/polls/${code}`, {
      [managementKeyHeader]: managementKey,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ allianceName: 'Dawn' });
  });

  test('creating a poll needs no PIN', async () => {
    const { call } = await setup();
    const response = await call('POST', '/api/polls');
    expect(response.status).not.toBe(401);
  });
});

describe('responding through the gate', () => {
  const body = JSON.stringify({
    rows: [{ from: '18:00', to: '20:00', level: 'always' }],
    timeZone: 'UTC',
  });

  test('the response endpoints are among the gated ones', () => {
    const gated = gatedEndpoints().map(({ endpoint }) => endpoint.identifier);
    expect(gated).toEqual(expect.arrayContaining(['getResponse', 'submitResponse']));
  });

  test('a response is stored and read back with the PIN, and refused without it', async () => {
    const { call, code } = await setup();
    const path = `/api/polls/${code}/responses/id-0`;
    const send = (method: string, headers: Record<string, string>) =>
      call(method, path, headers, body);
    expect((await send('PUT', {})).status).toBe(401);
    expect((await send('GET', {})).status).toBe(401);
    expect((await send('PUT', { [pinHeader]: '1234' })).status).toBe(200);
    const read = await send('GET', { [pinHeader]: '1234' });
    expect(await read.json()).toEqual({ response: JSON.parse(body) });
  });
});
