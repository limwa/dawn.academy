import {
  CompromiseApi,
  InvalidPollInput,
  InvalidTimeZone,
  NoSuchName,
  PollNotFound,
} from '@dawn.academy/compromise/Api';
import { normalise } from '@dawn.academy/compromise/Availability';
import { hashManagementKey } from '@dawn.academy/compromise/ManagementKey';
import * as Effect from 'effect/Effect';
import * as HttpApiTest from 'effect/http-api/HttpApiTest';
import * as HttpServer from 'effect/http/HttpServer';
import * as Layer from 'effect/Layer';
import { describe, expect, test } from 'vitest';

import { makePollHandlers, type NewPoll, type PollStore, type StoredResponse } from './Handlers.ts';

interface Held {
  readonly poll: NewPoll;
  readonly responses: Map<
    string,
    StoredResponse & { firstSubmittedAt: number; lastChangedAt: number }
  >;
}

/** An in-memory store standing in for the poll objects. */
const makeStore = () => {
  const created = new Map<string, Held>();
  const idOf = (index: number) => `id-${index}`;
  const store: PollStore = {
    create: (code, poll) =>
      Effect.sync(() => {
        if (created.has(code)) return false;
        created.set(code, { poll, responses: new Map() });
        return true;
      }),
    get: (code) =>
      Effect.sync(() => {
        const held = created.get(code);
        return held === undefined
          ? null
          : {
              allianceName: held.poll.allianceName,
              roster: held.poll.names.map((name, index) => ({
                id: idOf(index),
                name,
                responded: held.responses.has(idOf(index)),
              })),
              responseCount: held.responses.size,
            };
      }),
    getResponse: (code, entryId) =>
      Effect.sync(() => {
        const held = created.get(code);
        if (held === undefined) return { _tag: 'NoSuchPoll' } as const;
        if (!held.poll.names.some((_, index) => idOf(index) === entryId)) {
          return { _tag: 'NoSuchName' } as const;
        }
        return { _tag: 'Found', response: held.responses.get(entryId) ?? null } as const;
      }),
    putResponse: (code, entryId, response, now) =>
      Effect.sync(() => {
        const held = created.get(code);
        if (held === undefined) return 'NoSuchPoll';
        if (!held.poll.names.some((_, index) => idOf(index) === entryId)) return 'NoSuchName';
        const before = held.responses.get(entryId);
        held.responses.set(entryId, {
          ...response,
          firstSubmittedAt: before?.firstSubmittedAt ?? now,
          lastChangedAt: now,
        });
        return 'Saved';
      }),
  };
  return { created, store };
};

const makeClient = HttpApiTest.groups(CompromiseApi, ['polls']);

const run = <A, E>(
  store: PollStore,
  f: (client: Effect.Success<typeof makeClient>) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    makeClient.pipe(
      Effect.flatMap(f),
      Effect.provide(Layer.mergeAll(makePollHandlers(store), HttpServer.layerServices)),
      Effect.scoped,
    ),
  );

const payload = { allianceName: 'Dawn', roster: 'Ana\nBen', pin: '1234' };

const refused = (store: PollStore, overrides: Partial<typeof payload>) =>
  run(store, (client) =>
    client.polls.createPoll({ payload: { ...payload, ...overrides } }).pipe(Effect.flip),
  );

describe('creating a poll', () => {
  test('stores the cleaned poll and returns a code and a management key', async () => {
    const { created, store } = makeStore();
    const result = await run(store, (client) =>
      client.polls.createPoll({ payload: { ...payload, roster: ' Ana \n\nBen\n' } }),
    );
    expect(result.code).toMatch(/^[a-hj-km-np-z2-9]{6}$/);
    expect(result.managementKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(created.get(result.code)?.poll).toMatchObject({
      allianceName: 'Dawn',
      pin: '1234',
      names: ['Ana', 'Ben'],
    });
  });

  test('stores only the hash of the management key, and the PIN as typed', async () => {
    const { created, store } = makeStore();
    const { code, managementKey } = await run(store, (client) =>
      client.polls.createPoll({ payload }),
    );
    const stored = created.get(code)?.poll;
    expect(stored?.managementKeyHash).toBe(await hashManagementKey(managementKey));
    expect(JSON.stringify(stored)).not.toContain(managementKey);
    expect(stored?.pin).toBe('1234');
  });

  test('retries with another code when the first is already in use', async () => {
    const { created, store } = makeStore();
    const first = await run(store, (client) => client.polls.createPoll({ payload }));
    const flaky: PollStore = {
      ...store,
      create: (code, poll) =>
        code === first.code ? Effect.succeed(false) : store.create(code, poll),
    };
    const second = await run(flaky, (client) => client.polls.createPoll({ payload }));
    expect(second.code).not.toBe(first.code);
    expect(created.size).toBe(2);
  });

  test('refuses duplicate names, naming them, and stores nothing', async () => {
    const { created, store } = makeStore();
    const error = await refused(store, { roster: 'Ana\nBen\nAna' });
    expect(error).toBeInstanceOf(InvalidPollInput);
    expect(error).toMatchObject({ problems: [{ _tag: 'DuplicateNames', names: ['Ana'] }] });
    expect(created.size).toBe(0);
  });

  test('refuses more than 100 names', async () => {
    const roster = Array.from({ length: 101 }, (_, index) => `P${index}`).join('\n');
    expect(await refused(makeStore().store, { roster })).toMatchObject({
      problems: [{ _tag: 'TooManyNames', count: 101, max: 100 }],
    });
  });

  test('refuses a name over 40 characters', async () => {
    expect(await refused(makeStore().store, { roster: `Ana\n${'x'.repeat(41)}` })).toMatchObject({
      problems: [{ _tag: 'NameTooLong', max: 40 }],
    });
  });

  test('refuses an alliance name over 60 characters', async () => {
    expect(await refused(makeStore().store, { allianceName: 'a'.repeat(61) })).toMatchObject({
      problems: [{ _tag: 'InvalidAllianceName' }],
    });
  });

  test.each(['123', '123456789', 'abcd'])('refuses the PIN %j', async (pin) => {
    expect(await refused(makeStore().store, { pin })).toMatchObject({
      problems: [{ _tag: 'InvalidPin', min: 4, max: 8 }],
    });
  });
});

describe('reading a poll', () => {
  test('returns the roster with an identifier per name, and never the PIN or key', async () => {
    const { store } = makeStore();
    const view = await run(store, (client) =>
      Effect.gen(function* () {
        const { code } = yield* client.polls.createPoll({ payload });
        return yield* client.polls.getPoll({ params: { code } });
      }),
    );
    expect(view).toEqual({
      allianceName: 'Dawn',
      roster: [
        { id: 'id-0', name: 'Ana', responded: false },
        { id: 'id-1', name: 'Ben', responded: false },
      ],
      responseCount: 0,
    });
  });

  test('a code nobody created fails with a typed PollNotFound', async () => {
    const error = await run(makeStore().store, (client) =>
      client.polls.getPoll({ params: { code: 'zzzzzz' } }).pipe(Effect.flip),
    );
    expect(error).toBeInstanceOf(PollNotFound);
  });
});

const evening = [{ from: '18:00', to: '20:30', level: 'always' }] as const;

/** A poll with two names, ready for responses. */
const withPoll = async (store: PollStore) =>
  (await run(store, (client) => client.polls.createPoll({ payload }))).code;

describe('responding', () => {
  test('a name that has not responded has no response', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const result = await run(store, (client) =>
      client.polls.getResponse({ params: { code, entryId: 'id-0' } }),
    );
    expect(result).toEqual({ response: null });
  });

  test('the rows and time zone come back as stored, and the roster marks the name as responded', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const { poll, response } = await run(store, (client) =>
      Effect.gen(function* () {
        yield* client.polls.submitResponse({
          params: { code, entryId: 'id-1' },
          payload: { rows: evening, timeZone: 'Europe/Lisbon' },
        });
        return {
          poll: yield* client.polls.getPoll({ params: { code } }),
          response: yield* client.polls.getResponse({ params: { code, entryId: 'id-1' } }),
        };
      }),
    );
    expect(response).toEqual({ response: { rows: evening, timeZone: 'Europe/Lisbon' } });
    expect(poll.roster.map((entry) => entry.responded)).toEqual([false, true]);
    expect(poll.responseCount).toBe(1);
  });

  test('overlapping rows are stored normalised', async () => {
    const { created, store } = makeStore();
    const code = await withPoll(store);
    const rows = [
      { from: '18:00', to: '20:00', level: 'always' },
      { from: '19:00', to: '21:00', level: 'usually' },
    ] as const;
    await run(store, (client) =>
      client.polls.submitResponse({
        params: { code, entryId: 'id-0' },
        payload: { rows, timeZone: 'UTC' },
      }),
    );
    expect(created.get(code)?.responses.get('id-0')?.rows).toEqual(normalise(rows));
  });

  test('correcting keeps the first-submitted time and moves the last-changed time', async () => {
    const { created, store } = makeStore();
    const code = await withPoll(store);
    const submit = (timeZone: string) =>
      run(store, (client) =>
        client.polls.submitResponse({
          params: { code, entryId: 'id-0' },
          payload: { rows: evening, timeZone },
        }),
      );
    await submit('Europe/Lisbon');
    const first = created.get(code)?.responses.get('id-0');
    await new Promise((resolve) => setTimeout(resolve, 5));
    await submit('Asia/Tokyo');
    const second = created.get(code)?.responses.get('id-0');
    expect(second?.timeZone).toBe('Asia/Tokyo');
    expect(second?.firstSubmittedAt).toBe(first?.firstSubmittedAt);
    expect(second!.lastChangedAt).toBeGreaterThan(first!.lastChangedAt);
    expect(Math.abs(first!.firstSubmittedAt - Date.now())).toBeLessThan(10_000);
  });

  test('refuses a time zone the platform does not know, and stores nothing', async () => {
    const { created, store } = makeStore();
    const code = await withPoll(store);
    const error = await run(store, (client) =>
      client.polls
        .submitResponse({
          params: { code, entryId: 'id-0' },
          payload: { rows: evening, timeZone: 'Mars/Olympus' },
        })
        .pipe(Effect.flip),
    );
    expect(error).toBeInstanceOf(InvalidTimeZone);
    expect(created.get(code)?.responses.size).toBe(0);
  });

  test('refuses more than 24 rows', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const rows = Array.from({ length: 25 }, (_, i) => ({
      from: `${String(i % 24).padStart(2, '0')}:00`,
      to: `${String(i % 24).padStart(2, '0')}:05`,
      level: 'always' as const,
    }));
    await expect(
      run(store, (client) =>
        client.polls.submitResponse({
          params: { code, entryId: 'id-0' },
          payload: { rows, timeZone: 'UTC' },
        }),
      ),
    ).rejects.toBeDefined();
  });

  test('a name nobody put on the roster fails with a typed NoSuchName', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const error = await run(store, (client) =>
      client.polls
        .submitResponse({
          params: { code, entryId: 'nobody' },
          payload: { rows: evening, timeZone: 'UTC' },
        })
        .pipe(Effect.flip),
    );
    expect(error).toBeInstanceOf(NoSuchName);
  });

  test('a code nobody created fails with PollNotFound, for reading and for submitting', async () => {
    const { store } = makeStore();
    const reading = await run(store, (client) =>
      client.polls.getResponse({ params: { code: 'zzzzzz', entryId: 'id-0' } }).pipe(Effect.flip),
    );
    const submitting = await run(store, (client) =>
      client.polls
        .submitResponse({
          params: { code: 'zzzzzz', entryId: 'id-0' },
          payload: { rows: evening, timeZone: 'UTC' },
        })
        .pipe(Effect.flip),
    );
    expect(reading).toBeInstanceOf(PollNotFound);
    expect(submitting).toBeInstanceOf(PollNotFound);
  });
});
