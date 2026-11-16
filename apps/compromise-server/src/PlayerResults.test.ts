import { CompromiseApi, managementKeyHeader, pinHeader } from '@dawn.academy/compromise/Api';
import * as HttpApi from 'effect/http-api/HttpApi';
import * as HttpRouter from 'effect/http/HttpRouter';
import * as HttpServer from 'effect/http/HttpServer';
import * as Layer from 'effect/Layer';
import { afterEach, describe, expect, test } from 'vitest';

import { makeApiLayer, noVisitorLimits } from './Handlers.ts';
import { makeInMemoryPollStore } from './InMemoryPollStore.ts';

const disposers: Array<() => Promise<void>> = [];
afterEach(async () => {
  await Promise.all(disposers.splice(0).map((dispose) => dispose()));
});

const rows = (from: string, to: string, availability: 'always' | 'usually' = 'always') => ({
  rows: [{ from, to, availability }],
  timeZone: 'UTC',
});

/**
 * A poll of Ana, Ben, Cy, Dee and a hard-to-miss Zoë, who never responds, driven through the whole
 * API as the Worker serves it, over HTTP. Four have responded.
 */
const setup = async () => {
  const memory = makeInMemoryPollStore();
  const { handler, dispose } = HttpRouter.toWebHandler(
    makeApiLayer(memory.store, noVisitorLimits).pipe(Layer.provide(HttpServer.layerServices)),
    { disableLogger: true },
  );
  disposers.push(dispose);
  const call = (method: string, path: string, headers: Record<string, string>, body?: unknown) =>
    handler(
      new Request(`https://compromise.test${path}`, {
        method,
        headers: { 'content-type': 'application/json', ...headers },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
    );
  const created = await call(
    'POST',
    '/api/polls',
    {},
    {
      allianceName: 'Dawn',
      roster: 'Ana\nBen\nCy\nDee\nZoë',
      pin: '1234',
    },
  );
  const { code, managementKey } = (await created.json()) as {
    code: string;
    managementKey: string;
  };
  const pin = { [pinHeader]: '1234' };
  const key = { [managementKeyHeader]: managementKey };

  const poll = (await (await call('GET', `/api/polls/${code}`, pin)).json()) as {
    roster: ReadonlyArray<{ id: string; name: string }>;
  };
  const idOf = (name: string) => poll.roster.find((entry) => entry.name === name)?.id ?? '';
  const responses = [
    ['Ana', rows('10:00', '12:00')],
    ['Ben', rows('10:00', '12:00', 'usually')],
    ['Cy', rows('20:00', '22:00')],
    ['Dee', rows('05:00', '06:00')],
  ] as const;
  for (const [name, body] of responses) {
    const saved = await call('PUT', `/api/polls/${code}/responses/${idOf(name)}`, pin, body);
    expect(saved.status).toBe(200);
  }

  const results = (headers: Record<string, string>, at = code) =>
    call('GET', `/api/polls/${at}/results`, headers);
  const setClosed = async (closed: boolean) => {
    const response = await call('PUT', `/api/polls/${code}/manage/closed`, key, { closed });
    expect(response.status).toBe(200);
  };
  return { ...memory, call, code, pin, key, results, setClosed, idOf };
};

const responders = ['Ana', 'Ben', 'Cy', 'Dee'];

describe('results for players, on an open poll', () => {
  test('are refused with the PIN, and nothing about the poll comes with the refusal', async () => {
    const { results, pin } = await setup();
    const response = await results(pin);
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ _tag: 'PollStillOpen' });
  });

  test('are refused whatever the request brings, and never reach the responses', async () => {
    const { results, pin, key, calls } = await setup();
    for (const headers of [pin, key, { ...pin, ...key }]) {
      const response = await results(headers);
      expect(response.status).toBe(409);
      const body = await response.text();
      for (const name of [...responders, 'Zoë', 'Dawn']) expect(body).not.toContain(name);
      expect(body).not.toContain('selection');
      expect(body).not.toContain('attendance');
    }
    // The poll was asked, and said it is open: the responses were not computed from.
    expect(calls.results).toBe(0);
  });

  test('are refused without the PIN as the gate refuses everything else', async () => {
    const { results } = await setup();
    expect((await results({})).status).toBe(401);
    expect((await results({ [pinHeader]: '9999' })).status).toBe(401);
  });

  test('are refused again once a closed poll is reopened', async () => {
    const { results, pin, setClosed } = await setup();
    await setClosed(true);
    expect((await results(pin)).status).toBe(200);
    await setClosed(false);
    expect((await results(pin)).status).toBe(409);
  });
});

describe('results for players, on a closed poll', () => {
  test('hold the numbers and the schedules', async () => {
    const { results, pin, setClosed } = await setup();
    await setClosed(true);
    const response = await results(pin);
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      allianceName: string;
      rosterSize: number;
      responseCount: number;
      selection: { slots: unknown[]; options: Array<{ attendance: number }> };
    };
    expect(body).toMatchObject({ allianceName: 'Dawn', rosterSize: 5, responseCount: 4 });
    expect(body.selection.slots).toHaveLength(288);
    expect(body.selection.options[0]?.attendance).toBeGreaterThan(0);
  });

  test('name no player who responded, in any group or anywhere else in the response', async () => {
    const { results, pin, setClosed } = await setup();
    await setClosed(true);
    const body = await (await results(pin)).text();
    for (const name of responders) expect(body).not.toContain(name);
    expect(body).not.toContain('groups');
    // Still only counts: they sum to the number of responders.
    const parsed = JSON.parse(body) as {
      selection: { options: Array<{ counts: Record<string, number> }> };
    };
    for (const option of parsed.selection.options) {
      expect(Object.values(option.counts).reduce((sum, n) => sum + n, 0)).toBe(4);
    }
  });

  test('are the poll creator’s results without the names, so the two screens agree', async () => {
    const { results, pin, key, call, code, setClosed } = await setup();
    await setClosed(true);
    const asPlayer = (await (await results(pin)).json()) as { selection: { options: object[] } };
    const asCreator = (await (
      await call('GET', `/api/polls/${code}/manage/results`, key)
    ).json()) as { selection: { options: Array<{ groups?: unknown }> } };
    // The same pairs, in the same order, with the same numbers.
    const stripped = {
      ...asCreator,
      selection: {
        ...asCreator.selection,
        options: asCreator.selection.options.map(({ groups: _groups, ...summary }) => summary),
      },
    };
    expect(asCreator.selection.options.length).toBeGreaterThan(0);
    expect(asPlayer).toEqual(stripped);
  });

  test('name those who have not responded', async () => {
    const { results, pin, setClosed } = await setup();
    await setClosed(true);
    const body = (await (await results(pin)).json()) as { noResponse: string[] };
    expect(body.noResponse).toEqual(['Zoë']);
  });

  test('are open to the management key as well', async () => {
    const { results, key, setClosed } = await setup();
    await setClosed(true);
    expect((await results(key)).status).toBe(200);
  });

  test('say there is no such poll for a code nobody created', async () => {
    const { results, pin } = await setup();
    const response = await results(pin, 'zzzzzz');
    expect(response.status).toBe(404);
  });

  test('change with the responses: a response removed by the poll creator leaves the results', async () => {
    const { results, pin, key, call, code, idOf, setClosed } = await setup();
    await setClosed(true);
    await call('DELETE', `/api/polls/${code}/manage/responses/${idOf('Ana')}`, key);
    const body = (await (await results(pin)).json()) as {
      responseCount: number;
      noResponse: string[];
    };
    expect(body.responseCount).toBe(3);
    expect(body.noResponse).toEqual(['Ana', 'Zoë']);
  });
});

describe('responses', () => {
  test('cannot be read by any player request, for any name, open or closed', async () => {
    const { call, code, pin, key, idOf, setClosed } = await setup();
    for (const closed of [false, true]) {
      await setClosed(closed);
      for (const name of ['Ana', 'Ben', 'Cy', 'Dee', 'Zoë']) {
        for (const headers of [pin, key]) {
          const response = await call('GET', `/api/polls/${code}/responses/${idOf(name)}`, headers);
          expect(response.status).not.toBe(200);
          const body = await response.text();
          expect(body).not.toContain('rows');
          expect(body).not.toContain('timeZone');
        }
      }
    }
  });
});

describe('the contract', () => {
  /** Every property name in every schema an endpoint can answer with, however deep. */
  const successNames = (group: string, identifier: string): Set<string> | undefined => {
    let names: Set<string> | undefined;
    HttpApi.reflect(CompromiseApi, {
      onGroup: () => undefined,
      onEndpoint: ({ endpoint, group: owner }) => {
        if (owner.identifier !== group || endpoint.identifier !== identifier) return;
        names = new Set<string>();
        const found = names;
        const walk = (node: unknown, seen: Set<unknown>): void => {
          if (typeof node !== 'object' || node === null || seen.has(node)) return;
          seen.add(node);
          const signatures = (node as { propertySignatures?: ReadonlyArray<{ name: unknown }> })
            .propertySignatures;
          for (const signature of signatures ?? []) found.add(String(signature.name));
          for (const value of Object.values(node)) walk(value, seen);
        };
        for (const schema of endpoint.success) walk(schema.ast, new Set());
      },
    });
    return names;
  };

  test('the walk finds the groups of names in what the poll creator is sent', () => {
    const names = successNames('management', 'getResults');
    expect(names).toContain('groups');
    expect(names).toContain('name');
    expect(names).toContain('availability');
  });

  test('no player endpoint can send the rows or the time zone of a response', () => {
    const identifiers: Array<string> = [];
    HttpApi.reflect(CompromiseApi, {
      onGroup: () => undefined,
      onEndpoint: ({ endpoint, group }) => {
        if (group.identifier === 'player') identifiers.push(endpoint.identifier);
      },
    });
    expect(identifiers).toContain('submitResponse');
    for (const identifier of identifiers) {
      const names = successNames('player', identifier);
      expect(names, identifier).toBeDefined();
      expect(names, identifier).not.toContain('rows');
      expect(names, identifier).not.toContain('timeZone');
    }
  });

  test('what players are sent can hold no group of names, only counts', () => {
    const names = successNames('player', 'getPlayerResults');
    expect(names).toBeDefined();
    expect(names).not.toContain('groups');
    // A named member of a group has a `name` and an `availability`.
    expect(names).not.toContain('name');
    expect(names).not.toContain('availability');
    expect(names).toContain('counts');
  });
});

describe('results for players and slot rules', () => {
  const rulesPath = (code: string) => `/api/polls/${code}/manage/slot-rules`;
  type Shown = {
    selection: {
      disabled: number[];
      options: Array<{ bt1: number; bt2: number; notes: { bt1: unknown; bt2: unknown } }>;
    };
  };

  test('mark the disabled slots, as the poll creator’s results do', async () => {
    const { results, pin, key, call, code, setClosed } = await setup();
    await setClosed(true);
    const saved = await call('PUT', rulesPath(code), key, {
      slotRules: [{ _tag: 'Disable', from: 120, to: 123 }],
    });
    expect(saved.status).toBe(200);
    const shown = (await (await results(pin)).json()) as Shown;
    expect(shown.selection.disabled).toEqual([120, 121, 122, 123]);
  });

  test('never select a disabled slot', async () => {
    const { results, pin, key, call, code, setClosed } = await setup();
    await setClosed(true);
    const before = (await (await results(pin)).json()) as Shown;
    const best = before.selection.options[0]!;
    await call('PUT', rulesPath(code), key, {
      slotRules: [{ _tag: 'Disable', from: best.bt1, to: best.bt1 }],
    });
    const after = (await (await results(pin)).json()) as Shown;
    for (const option of after.selection.options) {
      expect(option.bt1).not.toBe(best.bt1);
      expect(option.bt2).not.toBe(best.bt1);
    }
  });

  test('carry the note of a selected schedule', async () => {
    const { results, pin, key, call, code, setClosed } = await setup();
    await setClosed(true);
    const before = (await (await results(pin)).json()) as Shown;
    const best = before.selection.options[0]!;
    // A time outside the single slot the note covers.
    const time = (best.bt1 + 12) % 288;
    await call('PUT', rulesPath(code), key, {
      slotRules: [{ _tag: 'Note', from: best.bt1, to: best.bt1, direction: 'earlier', time }],
    });
    const after = (await (await results(pin)).json()) as Shown;
    expect(after.selection.options[0]!.notes.bt1).toEqual({ direction: 'earlier', time });
  });
});
