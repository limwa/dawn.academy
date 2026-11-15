import { CompromiseApi, managementKeyHeader, pinHeader } from '@dawn.academy/compromise/Api';
import * as HttpApi from 'effect/http-api/HttpApi';
import type * as HttpApiEndpoint from 'effect/http-api/HttpApiEndpoint';
import * as HttpRouter from 'effect/http/HttpRouter';
import * as HttpServer from 'effect/http/HttpServer';
import * as Layer from 'effect/Layer';
import { afterEach, describe, expect, test } from 'vitest';

import { makeApiLayer, noVisitorLimits } from './Handlers.ts';
import { makeInMemoryPollStore } from './InMemoryPollStore.ts';

/**
 * The endpoints open to anyone. Every other endpoint must be behind a gate, so a new
 * endpoint is gated unless somebody names it here on purpose.
 */
const openEndpoints = ['createPoll'];
const playerGateId = 'compromise/PlayerGate';
const managementGateId = 'compromise/ManagementGate';

const disposers: Array<() => Promise<void>> = [];
afterEach(async () => {
  await Promise.all(disposers.splice(0).map((dispose) => dispose()));
});

/** The whole API as the Worker serves it, driven with web `Request`s. A fresh poll and a fresh store each time. */
const setup = async () => {
  const memory = makeInMemoryPollStore();
  const { handler, dispose } = HttpRouter.toWebHandler(
    makeApiLayer(memory.store, noVisitorLimits).pipe(Layer.provide(HttpServer.layerServices)),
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

interface Listed {
  readonly endpoint: HttpApiEndpoint.Top;
  readonly group: string;
  /** The ids of the gates in front of the endpoint. */
  readonly gates: ReadonlyArray<string>;
}

/** Every endpoint of the API, read from the contract itself. */
const endpoints = (): ReadonlyArray<Listed> => {
  const found: Array<Listed> = [];
  HttpApi.reflect(CompromiseApi, {
    onGroup: () => undefined,
    onEndpoint: ({ endpoint, group, middleware }) => {
      found.push({
        endpoint,
        group: group.identifier,
        gates: [...middleware].map((m) => m.key),
      });
    },
  });
  return found;
};

const playerEndpoints = () => endpoints().filter(({ gates }) => gates.includes(playerGateId));
const managementEndpoints = () =>
  endpoints().filter(({ gates }) => gates.includes(managementGateId));

/** A request path for an endpoint, aimed at the poll with this code. */
const pathFor = (endpoint: HttpApiEndpoint.Top, code: string): string =>
  endpoint.path.replace(':code', code).replace(/:[A-Za-z]+/g, 'x');

describe('what is gated', () => {
  test('every endpoint is behind exactly one gate unless it is on the open list', () => {
    const all = endpoints();
    expect(
      all.filter(({ gates }) => gates.length === 0).map(({ endpoint }) => endpoint.identifier),
    ).toEqual(openEndpoints);
    for (const { endpoint, gates } of all.filter(({ gates }) => gates.length > 0)) {
      expect(gates, endpoint.identifier).toHaveLength(1);
    }
  });

  test('the player group has the PIN gate and the management group has the management gate', () => {
    const all = endpoints().filter(({ endpoint }) => !openEndpoints.includes(endpoint.identifier));
    expect(all.map(({ group }) => group).sort()).toEqual(
      expect.arrayContaining(['player', 'management']),
    );
    for (const { endpoint, group, gates } of all) {
      expect(gates, endpoint.identifier).toEqual([
        group === 'management' ? managementGateId : playerGateId,
      ]);
    }
  });

  test('anything under /manage is behind the management gate, and nothing else is', () => {
    for (const { endpoint, gates } of endpoints()) {
      expect(gates.includes(managementGateId), endpoint.identifier).toBe(
        /^(\/api)?\/polls\/:code\/manage(\/|$)/.test(endpoint.path),
      );
    }
  });

  test('there are gated endpoints to check, and each is addressed by a poll code', () => {
    expect(playerEndpoints().length).toBeGreaterThan(0);
    expect(managementEndpoints().length).toBeGreaterThan(0);
    for (const { endpoint } of [...playerEndpoints(), ...managementEndpoints()]) {
      expect(endpoint.path, endpoint.identifier).toContain(':code');
    }
  });
});

describe('every player endpoint', () => {
  test('refuses a request with no PIN, and never reaches the poll', async () => {
    const { call, code, calls } = await setup();
    for (const { endpoint } of playerEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code));
      expect(response.status, endpoint.identifier).toBe(401);
      expect(await response.json(), endpoint.identifier).toMatchObject({ _tag: 'WrongPin' });
    }
    expect(calls.total).toBe(0);
  });

  test('refuses a wrong PIN, and the response carries nothing about the poll', async () => {
    const { call, code } = await setup();
    for (const { endpoint } of playerEndpoints()) {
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
    for (const { endpoint } of playerEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code), {
        [managementKeyHeader]: 'not-the-key',
      });
      expect(response.status, endpoint.identifier).toBe(401);
    }
  });

  test('refuses another poll’s management key', async () => {
    const other = await setup();
    const { call, code } = await setup();
    for (const { endpoint } of playerEndpoints()) {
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
    for (const { endpoint } of playerEndpoints()) {
      for (const headers of attempts) {
        const response = await call(endpoint.method, pathFor(endpoint, 'zzzzzz'), headers);
        expect(response.status, endpoint.identifier).toBe(404);
        expect(await response.json(), endpoint.identifier).toMatchObject({
          _tag: 'PollNotFound',
          code: 'zzzzzz',
        });
      }
    }
    expect(calls.total).toBe(0);
  });

  test('lets the right PIN through', async () => {
    const { call, code } = await setup();
    for (const { endpoint } of playerEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code), {
        [pinHeader]: '1234',
      });
      expect(response.status, endpoint.identifier).not.toBe(401);
    }
  });

  test('lets the management key through without a PIN', async () => {
    const { call, code, managementKey } = await setup();
    for (const { endpoint } of playerEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code), {
        [managementKeyHeader]: managementKey,
      });
      expect(response.status, endpoint.identifier).not.toBe(401);
    }
  });
});

describe('every management endpoint', () => {
  test('refuses a request with no key, and never reaches the poll', async () => {
    const { call, code, calls } = await setup();
    for (const { endpoint } of managementEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code));
      expect(response.status, endpoint.identifier).toBe(401);
      expect(await response.json(), endpoint.identifier).toMatchObject({
        _tag: 'WrongPin',
      });
    }
    expect(calls.total).toBe(0);
  });

  test('refuses the PIN, even the right one', async () => {
    const { call, code, calls } = await setup();
    for (const { endpoint } of managementEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code), {
        [pinHeader]: '1234',
      });
      expect(response.status, endpoint.identifier).toBe(401);
    }
    expect(calls.total).toBe(0);
  });

  test('refuses a wrong key beside the right PIN', async () => {
    const { call, code, calls } = await setup();
    for (const { endpoint } of managementEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code), {
        [pinHeader]: '1234',
        [managementKeyHeader]: 'not-the-key',
      });
      expect(response.status, endpoint.identifier).toBe(401);
    }
    expect(calls.total).toBe(0);
  });

  test('refuses an empty key', async () => {
    const { call, code, calls } = await setup();
    for (const { endpoint } of managementEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code), {
        [managementKeyHeader]: '',
      });
      expect(response.status, endpoint.identifier).toBe(401);
    }
    expect(calls.total).toBe(0);
  });

  test('refuses a wrong key, and the response carries nothing about the poll', async () => {
    const { call, code, calls } = await setup();
    for (const { endpoint } of managementEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code), {
        [managementKeyHeader]: 'not-the-key',
      });
      expect(response.status, endpoint.identifier).toBe(401);
      const body = await response.text();
      expect(body, endpoint.identifier).not.toContain('Dawn');
      expect(body, endpoint.identifier).not.toContain('1234');
    }
    expect(calls.total).toBe(0);
  });

  test('refuses another poll’s key', async () => {
    const other = await setup();
    const { call, code, calls } = await setup();
    for (const { endpoint } of managementEndpoints()) {
      const response = await call(endpoint.method, pathFor(endpoint, code), {
        [managementKeyHeader]: other.managementKey,
      });
      expect(response.status, endpoint.identifier).toBe(401);
    }
    expect(calls.total).toBe(0);
  });

  test('says there is no such poll for a code nobody created, whatever credentials it brings', async () => {
    const { call, managementKey, calls } = await setup();
    const attempts: ReadonlyArray<Record<string, string>> = [
      {},
      { [pinHeader]: '1234' },
      { [managementKeyHeader]: 'not-the-key' },
      { [managementKeyHeader]: managementKey },
    ];
    for (const { endpoint } of managementEndpoints()) {
      for (const headers of attempts) {
        const response = await call(endpoint.method, pathFor(endpoint, 'zzzzzz'), headers);
        expect(response.status, endpoint.identifier).toBe(404);
        expect(await response.json(), endpoint.identifier).toMatchObject({
          _tag: 'PollNotFound',
          code: 'zzzzzz',
        });
      }
    }
    expect(calls.total).toBe(0);
  });

  test('lets the key through, on a fresh poll for each endpoint so that one cannot change what the next sees', async () => {
    for (const { endpoint } of managementEndpoints()) {
      const { call, code, managementKey } = await setup();
      const response = await call(endpoint.method, pathFor(endpoint, code), {
        [managementKeyHeader]: managementKey,
      });
      expect(response.status, endpoint.identifier).not.toBe(401);
      // The path names an entry nobody has, so some endpoints answer NoSuchName: the poll was reached.
      if (response.status === 404) {
        expect(await response.json(), endpoint.identifier).toMatchObject({ _tag: 'NoSuchName' });
      }
    }
  });
});

describe('results through the management gate', () => {
  const resultsPath = (code: string) => `/api/polls/${code}/manage/results`;
  const put = (call: Awaited<ReturnType<typeof setup>>['call'], code: string, id: string) =>
    call(
      'PUT',
      `/api/polls/${code}/responses/${id}`,
      { [pinHeader]: '1234' },
      JSON.stringify({
        rows: [{ from: '18:00', to: '20:00', availability: 'always' }],
        timeZone: 'UTC',
      }),
    );

  test('says there is no result yet while nobody has responded, and lists the roster', async () => {
    const { call, code, managementKey } = await setup();
    const response = await call('GET', resultsPath(code), { [managementKeyHeader]: managementKey });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      allianceName: 'Dawn',
      rosterSize: 2,
      responseCount: 0,
      noResponse: ['Ana', 'Ben'],
      validUntil: null,
      selection: null,
    });
  });

  test('computes the results on every request from the stored responses', async () => {
    const { call, code, managementKey } = await setup();
    const read = async () =>
      (
        await call('GET', resultsPath(code), { [managementKeyHeader]: managementKey })
      ).json() as Promise<{
        responseCount: number;
        noResponse: string[];
        selection: { options: Array<{ attendance: number }> } | null;
      }>;
    expect((await read()).selection).toBeNull();

    await put(call, code, 'id-0');
    const one = await read();
    expect(one.responseCount).toBe(1);
    expect(one.noResponse).toEqual(['Ben']);
    expect(one.selection?.options[0]?.attendance).toBe(1);

    await put(call, code, 'id-1');
    const two = await read();
    expect(two.responseCount).toBe(2);
    expect(two.noResponse).toEqual([]);
    expect(two.selection?.options[0]?.attendance).toBe(2);
  });

  test('keeps no results of its own: the stored poll holds only responses', async () => {
    const { call, code, managementKey, created } = await setup();
    await put(call, code, 'id-0');
    await call('GET', resultsPath(code), { [managementKeyHeader]: managementKey });
    const held = created.get(code)!;
    expect(Object.keys(held).filter((key) => /result/i.test(key))).toEqual([]);
    expect(held.responses.size).toBe(1);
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
      closed: false,
      slotRules: [],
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
    rows: [{ from: '18:00', to: '20:00', availability: 'always' }],
    timeZone: 'UTC',
  });

  test('the response endpoints are among the player ones', () => {
    const gated = playerEndpoints().map(({ endpoint }) => endpoint.identifier);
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
