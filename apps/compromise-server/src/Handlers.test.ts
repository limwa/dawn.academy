import { CompromiseApi, InvalidPollInput } from '@dawn.academy/compromise/Api';
import { hashManagementKey } from '@dawn.academy/compromise/ManagementKey';
import * as Effect from 'effect/Effect';
import * as HttpApiTest from 'effect/http-api/HttpApiTest';
import * as HttpServer from 'effect/http/HttpServer';
import * as Layer from 'effect/Layer';
import { describe, expect, test } from 'vitest';

import { makePlayerGate, makePollHandlers, type PollStore } from './Handlers.ts';
import { makeInMemoryPollStore } from './InMemoryPollStore.ts';

const makeStore = makeInMemoryPollStore;

const makeClient = HttpApiTest.groups(CompromiseApi, ['polls']);

const run = <A, E>(
  store: PollStore,
  f: (client: Effect.Success<typeof makeClient>) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    makeClient.pipe(
      Effect.flatMap(f),
      Effect.provide(
        Layer.mergeAll(makePollHandlers(store), makePlayerGate(store), HttpServer.layerServices),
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
    expect(created.get(result.code)).toMatchObject({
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
    const stored = created.get(code);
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
