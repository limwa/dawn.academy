import * as Effect from 'effect/Effect';

import { decideAccess, type NewPoll, type PollStore, type StoredResponse } from './Handlers.ts';

/** A poll as the in-memory store holds it, with the times its responses were stored at. */
export interface Held {
  readonly poll: NewPoll;
  readonly responses: Map<
    string,
    StoredResponse & { firstSubmittedAt: number; lastChangedAt: number }
  >;
}

/** An in-memory store standing in for the poll objects, for tests. */
export const makeInMemoryPollStore = () => {
  const created = new Map<string, Held>();
  const calls = { get: 0, results: 0 };
  const idOf = (index: number) => `id-${index}`;
  const store: PollStore = {
    create: (code, poll) =>
      Effect.sync(() => {
        if (created.has(code)) return false;
        created.set(code, { poll, responses: new Map() });
        return true;
      }),
    checkAccess: (code, presented) =>
      Effect.sync(() => {
        const held = created.get(code);
        return held === undefined ? 'missing' : decideAccess(held.poll, presented);
      }),
    get: (code) =>
      Effect.sync(() => {
        calls.get += 1;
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
    getResultsInput: (code) =>
      Effect.sync(() => {
        calls.results += 1;
        const held = created.get(code);
        if (held === undefined) return null;
        return {
          allianceName: held.poll.allianceName,
          roster: held.poll.names.map((name, index) => ({ id: idOf(index), name })),
          responses: [...held.responses].map(([entryId, { rows, timeZone }]) => ({
            entryId,
            rows,
            timeZone,
          })),
        };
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
  return { created, calls, store };
};
