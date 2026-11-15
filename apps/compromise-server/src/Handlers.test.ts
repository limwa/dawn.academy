import {
  CompromiseApi,
  InvalidPollInput,
  InvalidTimeZone,
  ManagementGate,
  PlayerGate,
  PollClosed,
  NoSuchName,
  PollNotFound,
  TooManyRows,
} from '@dawn.academy/compromise/Api';
import { normalise } from '@dawn.academy/compromise/Availability';
import { hashManagementKey } from '@dawn.academy/compromise/ManagementKey';
import type { SlotRuleInput } from '@dawn.academy/compromise/SlotRules';
import * as Effect from 'effect/Effect';
import * as HttpApiTest from 'effect/http-api/HttpApiTest';
import * as HttpServer from 'effect/http/HttpServer';
import * as Layer from 'effect/Layer';
import { describe, expect, test } from 'vitest';

import {
  makeManagementHandlers,
  makePlayerHandlers,
  makePollHandlers,
  noVisitorLimits,
  type PollStore,
} from './Handlers.ts';
import { makeInMemoryPollStore } from './InMemoryPollStore.ts';

const makeStore = makeInMemoryPollStore;

/** These tests drive the handlers alone: the gate is tested through the whole API in `Gate.test.ts`. */
const openGate = Layer.succeed(PlayerGate, (httpEffect) => httpEffect);
const openManagementGate = Layer.succeed(ManagementGate, (httpEffect) => httpEffect);

const makeClient = HttpApiTest.groups(CompromiseApi, ['polls', 'player', 'management']);

const run = <A, E>(
  store: PollStore,
  f: (client: Effect.Success<typeof makeClient>) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    makeClient.pipe(
      Effect.flatMap(f),
      Effect.provide(
        Layer.mergeAll(
          makePollHandlers(store, noVisitorLimits),
          makePlayerHandlers(store).pipe(Layer.provide(openGate)),
          makeManagementHandlers(store).pipe(Layer.provide(openManagementGate)),
          openGate,
          openManagementGate,
          HttpServer.layerServices,
        ),
      ),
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
      create: (code, poll, at) =>
        code === first.code ? Effect.succeed(false) : store.create(code, poll, at),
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

const evening = [{ from: '18:00', to: '20:30', availability: 'always' }] as const;

/** A poll with two names, ready for responses. */
const withPoll = async (store: PollStore) =>
  (await run(store, (client) => client.polls.createPoll({ payload }))).code;

describe('responding', () => {
  test('a name that has not responded has no response', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const result = await run(store, (client) =>
      client.player.getResponse({ params: { code, entryId: 'id-0' } }),
    );
    expect(result).toEqual({ response: null });
  });

  test('the rows and time zone come back as stored, and the roster marks the name as responded', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const { poll, response } = await run(store, (client) =>
      Effect.gen(function* () {
        yield* client.player.submitResponse({
          params: { code, entryId: 'id-1' },
          payload: { rows: evening, timeZone: 'Europe/Lisbon' },
        });
        return {
          poll: yield* client.player.getPoll({ params: { code } }),
          response: yield* client.player.getResponse({ params: { code, entryId: 'id-1' } }),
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
      { from: '18:00', to: '20:00', availability: 'always' },
      { from: '19:00', to: '21:00', availability: 'usually' },
    ] as const;
    await run(store, (client) =>
      client.player.submitResponse({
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
        client.player.submitResponse({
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
      client.player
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
      availability: 'always' as const,
    }));
    await expect(
      run(store, (client) =>
        client.player.submitResponse({
          params: { code, entryId: 'id-0' },
          payload: { rows, timeZone: 'UTC' },
        }),
      ),
    ).rejects.toBeDefined();
  });

  test('refuses 24 rows that are more than 24 once normalised, and stores nothing', async () => {
    const { created, store } = makeStore();
    const code = await withPoll(store);
    // A whole day of Always, cut into pieces by 23 short stretches of Usually: 47 rows.
    const rows = [
      { from: '00:00', to: '00:00', availability: 'always' as const },
      ...Array.from({ length: 23 }, (_, i) => ({
        from: `${String(i).padStart(2, '0')}:10`,
        to: `${String(i).padStart(2, '0')}:20`,
        availability: 'usually' as const,
      })),
    ];
    expect(normalise(rows).length).toBeGreaterThan(24);
    const error = await run(store, (client) =>
      client.player
        .submitResponse({ params: { code, entryId: 'id-0' }, payload: { rows, timeZone: 'UTC' } })
        .pipe(Effect.flip),
    );
    expect(error).toBeInstanceOf(TooManyRows);
    expect(error).toMatchObject({ max: 24 });
    expect(created.get(code)?.responses.size).toBe(0);
  });

  test('a name nobody put on the roster fails with a typed NoSuchName', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const error = await run(store, (client) =>
      client.player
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
      client.player.getResponse({ params: { code: 'zzzzzz', entryId: 'id-0' } }).pipe(Effect.flip),
    );
    const submitting = await run(store, (client) =>
      client.player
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

describe('reading the poll to manage it', () => {
  test('shows the PIN, whether the poll is closed, the roster and the response count', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    await run(store, (client) =>
      client.player.submitResponse({
        params: { code, entryId: 'id-1' },
        payload: { rows: evening, timeZone: 'UTC' },
      }),
    );
    const managed = await run(store, (client) =>
      client.management.getManagedPoll({ params: { code } }),
    );
    expect(managed).toEqual({
      allianceName: 'Dawn',
      deletesAt: expect.any(Number),
      pin: '1234',
      closed: false,
      roster: [
        { id: 'id-0', name: 'Ana', responded: false },
        { id: 'id-1', name: 'Ben', responded: true },
      ],
      responseCount: 1,
      slotRules: [],
    });
  });

  test('a code nobody created fails with PollNotFound', async () => {
    const error = await run(makeStore().store, (client) =>
      client.management.getManagedPoll({ params: { code: 'zzzzzz' } }).pipe(Effect.flip),
    );
    expect(error).toBeInstanceOf(PollNotFound);
  });
});

describe('changing the settings', () => {
  test('renames the alliance and changes the PIN, which the player view and the management view then show', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const result = await run(store, (client) =>
      Effect.gen(function* () {
        const saved = yield* client.management.updateSettings({
          params: { code },
          payload: { allianceName: '  Dusk  ', pin: '987654' },
        });
        return {
          saved,
          managed: yield* client.management.getManagedPoll({ params: { code } }),
          player: yield* client.player.getPoll({ params: { code } }),
        };
      }),
    );
    expect(result.saved).toEqual({ allianceName: 'Dusk', pin: '987654' });
    expect(result.managed).toMatchObject({ allianceName: 'Dusk', pin: '987654' });
    expect(result.player.allianceName).toBe('Dusk');
  });

  test('applies the creation rules to the name and the PIN, and keeps what was there', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const error = await run(store, (client) =>
      client.management
        .updateSettings({ params: { code }, payload: { allianceName: '', pin: '12' } })
        .pipe(Effect.flip),
    );
    expect(error).toBeInstanceOf(InvalidPollInput);
    expect(error).toMatchObject({
      problems: [{ _tag: 'InvalidAllianceName' }, { _tag: 'InvalidPin', min: 4, max: 8 }],
    });
    const managed = await run(store, (client) =>
      client.management.getManagedPoll({ params: { code } }),
    );
    expect(managed).toMatchObject({ allianceName: 'Dawn', pin: '1234' });
  });

  test('a code nobody created fails with PollNotFound', async () => {
    const error = await run(makeStore().store, (client) =>
      client.management
        .updateSettings({
          params: { code: 'zzzzzz' },
          payload: { allianceName: 'Dusk', pin: '4321' },
        })
        .pipe(Effect.flip),
    );
    expect(error).toBeInstanceOf(PollNotFound);
  });
});

describe('maintaining the roster', () => {
  const rosterOf = (store: PollStore, code: string) =>
    run(store, (client) => client.management.getManagedPoll({ params: { code } })).then(
      (managed) => managed.roster,
    );

  test('adds a name at the end, trimmed, with an identifier of its own and no response', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const { entry } = await run(store, (client) =>
      client.management.addName({ params: { code }, payload: { name: '  Cleo ' } }),
    );
    expect(entry).toMatchObject({ name: 'Cleo', responded: false });
    expect(await rosterOf(store, code)).toEqual([
      { id: 'id-0', name: 'Ana', responded: false },
      { id: 'id-1', name: 'Ben', responded: false },
      entry,
    ]);
  });

  test('the new name can respond', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const { entry } = await run(store, (client) =>
      client.management.addName({ params: { code }, payload: { name: 'Cleo' } }),
    );
    await run(store, (client) =>
      client.player.submitResponse({
        params: { code, entryId: entry.id },
        payload: { rows: evening, timeZone: 'UTC' },
      }),
    );
    expect((await rosterOf(store, code)).map((e) => e.responded)).toEqual([false, false, true]);
  });

  test('refuses a duplicate, a blank name and a name over 40 characters, adding nothing', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const add = (name: string) =>
      run(store, (client) =>
        client.management.addName({ params: { code }, payload: { name } }).pipe(Effect.flip),
      );
    expect(await add('Ana')).toMatchObject({
      problems: [{ _tag: 'DuplicateNames', names: ['Ana'] }],
    });
    expect(await add('  ')).toMatchObject({ problems: [{ _tag: 'EmptyName' }] });
    expect(await add('x'.repeat(41))).toMatchObject({
      problems: [{ _tag: 'NameTooLong', max: 40 }],
    });
    expect(await rosterOf(store, code)).toHaveLength(2);
  });

  test('refuses a 101st name', async () => {
    const { store } = makeStore();
    const roster = Array.from({ length: 100 }, (_, index) => `P${index}`).join('\n');
    const { code } = await run(store, (client) =>
      client.polls.createPoll({ payload: { ...payload, roster } }),
    );
    const error = await run(store, (client) =>
      client.management
        .addName({ params: { code }, payload: { name: 'One more' } })
        .pipe(Effect.flip),
    );
    expect(error).toMatchObject({ problems: [{ _tag: 'TooManyNames', count: 101, max: 100 }] });
  });

  test('renaming keeps the name’s identifier and its response', async () => {
    const { created, store } = makeStore();
    const code = await withPoll(store);
    await run(store, (client) =>
      client.player.submitResponse({
        params: { code, entryId: 'id-0' },
        payload: { rows: evening, timeZone: 'UTC' },
      }),
    );
    const { entry } = await run(store, (client) =>
      client.management.renameName({
        params: { code, entryId: 'id-0' },
        payload: { name: 'Anabel' },
      }),
    );
    expect(entry).toEqual({ id: 'id-0', name: 'Anabel', responded: true });
    expect(created.get(code)?.responses.get('id-0')?.rows).toEqual(normalise(evening));
    expect((await rosterOf(store, code)).map((e) => e.name)).toEqual(['Anabel', 'Ben']);
  });

  test('renaming to another name’s spelling is refused, and to its own spelling is fine', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const rename = (entryId: string, name: string) =>
      run(store, (client) =>
        client.management.renameName({ params: { code, entryId }, payload: { name } }),
      );
    await expect(rename('id-0', 'Ben')).rejects.toBeDefined();
    const error = await run(store, (client) =>
      client.management
        .renameName({ params: { code, entryId: 'id-0' }, payload: { name: 'Ben' } })
        .pipe(Effect.flip),
    );
    expect(error).toMatchObject({ problems: [{ _tag: 'DuplicateNames', names: ['Ben'] }] });
    expect((await rename('id-0', 'Ana')).entry.name).toBe('Ana');
  });

  test('removing a name deletes its response with it, and no other', async () => {
    const { created, store } = makeStore();
    const code = await withPoll(store);
    for (const entryId of ['id-0', 'id-1']) {
      await run(store, (client) =>
        client.player.submitResponse({
          params: { code, entryId },
          payload: { rows: evening, timeZone: 'UTC' },
        }),
      );
    }
    await run(store, (client) =>
      client.management.removeName({ params: { code, entryId: 'id-0' } }),
    );
    const managed = await run(store, (client) =>
      client.management.getManagedPoll({ params: { code } }),
    );
    expect(managed.roster).toEqual([{ id: 'id-1', name: 'Ben', responded: true }]);
    expect(managed.responseCount).toBe(1);
    expect([...(created.get(code)?.responses.keys() ?? [])]).toEqual(['id-1']);
  });

  test('a name nobody put on the roster fails with NoSuchName, for renaming and removing', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const renaming = await run(store, (client) =>
      client.management
        .renameName({ params: { code, entryId: 'nobody' }, payload: { name: 'X' } })
        .pipe(Effect.flip),
    );
    const removing = await run(store, (client) =>
      client.management.removeName({ params: { code, entryId: 'nobody' } }).pipe(Effect.flip),
    );
    expect(renaming).toBeInstanceOf(NoSuchName);
    expect(removing).toBeInstanceOf(NoSuchName);
  });
});

describe('reading and deleting a single response', () => {
  const stored = [
    { from: '18:00', to: '20:30', availability: 'always' },
    { from: '21:00', to: '22:00', availability: 'usually' },
  ] as const;

  test('returns the rows, the time zone and both times; a player never gets the times', async () => {
    const { created, store } = makeStore();
    const code = await withPoll(store);
    await run(store, (client) =>
      client.player.submitResponse({
        params: { code, entryId: 'id-0' },
        payload: { rows: stored, timeZone: 'Europe/Lisbon' },
      }),
    );
    const held = created.get(code)?.responses.get('id-0');
    const { managed, player } = await run(store, (client) =>
      Effect.gen(function* () {
        return {
          managed: yield* client.management.getManagedResponse({
            params: { code, entryId: 'id-0' },
          }),
          player: yield* client.player.getResponse({ params: { code, entryId: 'id-0' } }),
        };
      }),
    );
    expect(managed).toEqual({
      response: {
        rows: stored,
        timeZone: 'Europe/Lisbon',
        firstSubmittedAt: held?.firstSubmittedAt,
        lastChangedAt: held?.lastChangedAt,
      },
    });
    expect(JSON.stringify(player)).not.toContain('SubmittedAt');
    expect(JSON.stringify(player)).not.toContain('lastChangedAt');
  });

  test('a name that has not responded has no response', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    expect(
      await run(store, (client) =>
        client.management.getManagedResponse({ params: { code, entryId: 'id-0' } }),
      ),
    ).toEqual({ response: null });
  });

  test('deleting removes the response, leaves the name, and the roster shows it as not responded', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    await run(store, (client) =>
      client.player.submitResponse({
        params: { code, entryId: 'id-0' },
        payload: { rows: stored, timeZone: 'UTC' },
      }),
    );
    await run(store, (client) =>
      client.management.deleteResponse({ params: { code, entryId: 'id-0' } }),
    );
    const managed = await run(store, (client) =>
      client.management.getManagedPoll({ params: { code } }),
    );
    expect(managed.roster[0]).toEqual({ id: 'id-0', name: 'Ana', responded: false });
    expect(managed.responseCount).toBe(0);
  });

  test('a name nobody put on the roster fails with NoSuchName', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const error = await run(store, (client) =>
      client.management
        .getManagedResponse({ params: { code, entryId: 'nobody' } })
        .pipe(Effect.flip),
    );
    expect(error).toBeInstanceOf(NoSuchName);
  });
});

describe('closing and reopening', () => {
  const submit = (store: PollStore, code: string) =>
    run(store, (client) =>
      client.player.submitResponse({
        params: { code, entryId: 'id-0' },
        payload: { rows: evening, timeZone: 'UTC' },
      }),
    );

  test('a closed poll refuses a new response with PollClosed and stores nothing', async () => {
    const { created, store } = makeStore();
    const code = await withPoll(store);
    await run(store, (client) =>
      client.management.setClosed({ params: { code }, payload: { closed: true } }),
    );
    const error = await run(store, (client) =>
      client.player
        .submitResponse({
          params: { code, entryId: 'id-0' },
          payload: { rows: evening, timeZone: 'UTC' },
        })
        .pipe(Effect.flip),
    );
    expect(error).toBeInstanceOf(PollClosed);
    expect(error).toMatchObject({ code });
    expect(created.get(code)?.responses.size).toBe(0);
  });

  test('a closed poll refuses a correction and keeps the response as it was', async () => {
    const { created, store } = makeStore();
    const code = await withPoll(store);
    await submit(store, code);
    await run(store, (client) =>
      client.management.setClosed({ params: { code }, payload: { closed: true } }),
    );
    const error = await run(store, (client) =>
      client.player
        .submitResponse({
          params: { code, entryId: 'id-0' },
          payload: { rows: [], timeZone: 'Asia/Tokyo' },
        })
        .pipe(Effect.flip),
    );
    expect(error).toBeInstanceOf(PollClosed);
    expect(created.get(code)?.responses.get('id-0')).toMatchObject({ timeZone: 'UTC' });
  });

  test('both views say the poll is closed, and reopening takes responses again', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const closed = await run(store, (client) =>
      Effect.gen(function* () {
        yield* client.management.setClosed({ params: { code }, payload: { closed: true } });
        return {
          player: yield* client.player.getPoll({ params: { code } }),
          managed: yield* client.management.getManagedPoll({ params: { code } }),
        };
      }),
    );
    expect(closed.player.closed).toBe(true);
    expect(closed.managed.closed).toBe(true);

    const reopened = await run(store, (client) =>
      client.management.setClosed({ params: { code }, payload: { closed: false } }),
    );
    expect(reopened).toEqual({ closed: false });
    await expect(submit(store, code)).resolves.toEqual({ saved: true });
  });

  test('the poll creator keeps every ability while the poll is closed', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    await submit(store, code);
    const result = await run(store, (client) =>
      Effect.gen(function* () {
        yield* client.management.setClosed({ params: { code }, payload: { closed: true } });
        yield* client.management.updateSettings({
          params: { code },
          payload: { allianceName: 'Dusk', pin: '4321' },
        });
        yield* client.management.addName({ params: { code }, payload: { name: 'Cleo' } });
        yield* client.management.renameName({
          params: { code, entryId: 'id-1' },
          payload: { name: 'Benedict' },
        });
        yield* client.management.deleteResponse({ params: { code, entryId: 'id-0' } });
        yield* client.management.removeName({ params: { code, entryId: 'id-0' } });
        return yield* client.management.getManagedPoll({ params: { code } });
      }),
    );
    expect(result).toMatchObject({
      allianceName: 'Dusk',
      pin: '4321',
      closed: true,
      roster: [
        { id: 'id-1', name: 'Benedict' },
        { id: 'id-2', name: 'Cleo' },
      ],
    });
  });
});

describe('deleting the poll', () => {
  test('removes everything, so that both links then report no such poll', async () => {
    const { created, store } = makeStore();
    const code = await withPoll(store);
    await run(store, (client) =>
      client.player.submitResponse({
        params: { code, entryId: 'id-0' },
        payload: { rows: evening, timeZone: 'UTC' },
      }),
    );
    const result = await run(store, (client) => client.management.deletePoll({ params: { code } }));
    expect(result).toEqual({ deleted: true });
    expect(created.has(code)).toBe(false);

    const [player, managed] = await Promise.all([
      run(store, (client) => client.player.getPoll({ params: { code } }).pipe(Effect.flip)),
      run(store, (client) =>
        client.management.getManagedPoll({ params: { code } }).pipe(Effect.flip),
      ),
    ]);
    expect(player).toBeInstanceOf(PollNotFound);
    expect(managed).toBeInstanceOf(PollNotFound);
  });

  test('deleting a poll that is already gone fails with PollNotFound', async () => {
    const error = await run(makeStore().store, (client) =>
      client.management.deletePoll({ params: { code: 'zzzzzz' } }).pipe(Effect.flip),
    );
    expect(error).toBeInstanceOf(PollNotFound);
  });
});

describe('slot rules', () => {
  const settle = () => new Promise((resolve) => setTimeout(resolve, 5));
  const note: SlotRuleInput = {
    _tag: 'Note',
    from: 216, // 18:00 UTC
    to: 228, // 19:00 UTC
    direction: 'later',
    time: 234, // 19:30 UTC
  };
  const disable: SlotRuleInput = { _tag: 'Disable', from: 216, to: 228 };
  const withRules = { ...payload, slotRules: [note, disable] };

  const respond = (store: PollStore, code: string, entryId: string) =>
    run(store, (client) =>
      client.player.submitResponse({
        params: { code, entryId },
        payload: { rows: evening, timeZone: 'UTC' },
      }),
    );

  const setRules = (store: PollStore, code: string, slotRules: ReadonlyArray<SlotRuleInput>) =>
    run(store, (client) =>
      client.management.updateSlotRules({ params: { code }, payload: { slotRules } }),
    );

  test('a poll is created with rules, each stamped with the time it was added', async () => {
    const { created, store } = makeStore();
    const before = Date.now();
    const { code } = await run(store, (client) => client.polls.createPoll({ payload: withRules }));
    const stored = created.get(code)?.poll.slotRules ?? [];
    expect(stored).toHaveLength(2);
    expect(stored[0]).toMatchObject(note);
    expect(stored.every((rule) => rule.addedAt >= before)).toBe(true);
  });

  test('a poll created without rules has none', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const poll = await run(store, (client) => client.player.getPoll({ params: { code } }));
    expect(poll.slotRules).toEqual([]);
  });

  test('a player reads the rules without the times they were added', async () => {
    const { store } = makeStore();
    const { code } = await run(store, (client) => client.polls.createPoll({ payload: withRules }));
    const poll = await run(store, (client) => client.player.getPoll({ params: { code } }));
    expect(poll.slotRules).toEqual([note, disable]);
  });

  test('refuses a note whose time is inside its own range, naming the rule, and stores nothing', async () => {
    const { created, store } = makeStore();
    const error = await run(store, (client) =>
      client.polls
        .createPoll({
          payload: { ...payload, slotRules: [disable, { ...note, time: 220 } as SlotRuleInput] },
        })
        .pipe(Effect.flip),
    );
    expect(error).toBeInstanceOf(InvalidPollInput);
    expect(error).toMatchObject({ problems: [{ _tag: 'NoteTimeInsideRange', position: 1 }] });
    expect(created.size).toBe(0);
  });

  test('refuses a sixteenth rule', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const error = await run(store, (client) =>
      client.management
        .updateSlotRules({
          params: { code },
          payload: { slotRules: Array.from({ length: 16 }, () => disable) },
        })
        .pipe(Effect.flip),
    );
    expect(error).toMatchObject({ problems: [{ _tag: 'TooManySlotRules', count: 16, max: 15 }] });
  });

  test('the poll creator replaces the rules, and the old ones stay when the new ones are refused', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    await setRules(store, code, [disable]);
    const refusedNote = await run(store, (client) =>
      client.management
        .updateSlotRules({
          params: { code },
          payload: { slotRules: [{ ...note, time: 220 } as SlotRuleInput] },
        })
        .pipe(Effect.flip),
    );
    expect(refusedNote).toBeInstanceOf(InvalidPollInput);
    const managed = await run(store, (client) =>
      client.management.getManagedPoll({ params: { code } }),
    );
    expect(managed.slotRules.map(({ rule }) => rule._tag)).toEqual(['Disable']);
  });

  test('a rule left as it was keeps the time it was added, and a changed one gets a new time', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    const first = await setRules(store, code, [note, disable]);
    await settle();
    const second = await setRules(store, code, [
      { ...note, direction: 'earlier' } as SlotRuleInput,
      disable,
    ]);
    expect(second.slotRules[1]!.rule.addedAt).toBe(first.slotRules[1]!.rule.addedAt);
    expect(second.slotRules[0]!.rule.addedAt).toBeGreaterThan(first.slotRules[0]!.rule.addedAt);
  });

  test('warns, for a note, how many players responded before it existed', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    await respond(store, code, 'id-0');
    await settle();
    const saved = await setRules(store, code, [note]);
    expect(saved.slotRules[0]!.answeredBefore).toBe(1);
    const managed = await run(store, (client) =>
      client.management.getManagedPoll({ params: { code } }),
    );
    expect(managed.slotRules[0]!.answeredBefore).toBe(1);

    // A player who answers again has seen the note.
    await settle();
    await respond(store, code, 'id-0');
    const again = await run(store, (client) =>
      client.management.getManagedPoll({ params: { code } }),
    );
    expect(again.slotRules[0]!.answeredBefore).toBe(0);
  });

  test('a code nobody created fails with PollNotFound', async () => {
    const error = await run(makeStore().store, (client) =>
      client.management
        .updateSlotRules({ params: { code: 'zzzzzz' }, payload: { slotRules: [] } })
        .pipe(Effect.flip),
    );
    expect(error).toBeInstanceOf(PollNotFound);
  });

  test('disabling a slot hides the answers for it without deleting them, and enabling brings them back', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    await respond(store, code, 'id-0');
    const results = () =>
      run(store, (client) => client.management.getResults({ params: { code } }));

    const open = await results();
    const best = open.selection!.options[0]!;
    // Everything in the response's free time, the evening, is ruled out.
    await setRules(store, code, [{ _tag: 'Disable', from: 216, to: 252 }]);
    const hidden = await results();
    expect(hidden.responseCount).toBe(1);
    // No schedule can use a slot the response is free for, so it counts for nothing.
    expect(hidden.selection!.options[0]!.attendance).toBe(0);
    expect(open.selection!.options[0]!.attendance).toBe(1);

    const kept = await run(store, (client) =>
      client.management.getManagedResponse({ params: { code, entryId: 'id-0' } }),
    );
    expect(kept.response).toMatchObject({ rows: evening, timeZone: 'UTC' });

    await setRules(store, code, []);
    const back = await results();
    expect(back.selection!.options[0]).toMatchObject({ bt1: best.bt1, bt2: best.bt2 });
  });

  test('the results mark the disabled slots and carry the note of a selected schedule', async () => {
    const { store } = makeStore();
    const code = await withPoll(store);
    await respond(store, code, 'id-0');
    await setRules(store, code, [
      { _tag: 'Disable', from: 0, to: 10 },
      { _tag: 'Note', from: 216, to: 252, direction: 'earlier', time: 200 },
    ]);
    const { selection } = await run(store, (client) =>
      client.management.getResults({ params: { code } }),
    );
    expect(selection!.disabled).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const best = selection!.options[0]!;
    expect(best.notes.bt1 ?? best.notes.bt2).toEqual({ direction: 'earlier', time: 200 });
  });
});
