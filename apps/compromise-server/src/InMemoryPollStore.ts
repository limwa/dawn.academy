import * as Effect from 'effect/Effect';

import { decideAccess, type NewPoll, type PollStore } from './Handlers.ts';

/** An in-memory store standing in for the poll objects, for tests. */
export const makeInMemoryPollStore = () => {
  const created = new Map<string, NewPoll>();
  const calls = { get: 0 };
  const store: PollStore = {
    create: (code, poll) =>
      Effect.sync(() => {
        if (created.has(code)) return false;
        created.set(code, poll);
        return true;
      }),
    checkAccess: (code, presented) =>
      Effect.sync(() => {
        const poll = created.get(code);
        return poll === undefined ? 'missing' : decideAccess(poll, presented);
      }),
    get: (code) =>
      Effect.sync(() => {
        calls.get += 1;
        const poll = created.get(code);
        return poll === undefined
          ? null
          : {
              allianceName: poll.allianceName,
              roster: poll.names.map((name, index) => ({ id: `id-${index}`, name })),
              responseCount: 0,
            };
      }),
  };
  return { created, calls, store };
};
