import * as Effect from 'effect/Effect';

import type { VisitorLimits } from './Handlers.ts';

const minute = 60_000;

/**
 * A stand-in for Cloudflare's rate limit binding, for tests: 5 events a minute per key, counted in
 * fixed one-minute windows on a clock the test controls. The real binding is approximate; this one
 * is exact, so tests can state the targets.
 */
export const makeInMemoryVisitorLimits = (now: () => number) => {
  /** How many times each limit was asked, whatever the answer. */
  const visitorCalls = { wrongPin: 0, createPoll: 0 };
  const makeLimit = (name: keyof typeof visitorCalls) => {
    const windows = new Map<string, { start: number; count: number }>();
    return (visitor: string) =>
      Effect.sync(() => {
        visitorCalls[name] += 1;
        const at = now();
        const window = windows.get(visitor);
        const current =
          window === undefined || at - window.start >= minute ? { start: at, count: 0 } : window;
        current.count += 1;
        windows.set(visitor, current);
        return current.count <= 5;
      });
  };
  const limits: VisitorLimits = {
    wrongPin: makeLimit('wrongPin'),
    createPoll: makeLimit('createPoll'),
  };
  return { limits, visitorCalls };
};
