import type { Effect } from 'effect';

import { withStorage } from './Browser';

/** One entry per poll, so a PIN never opens another poll. */
const keyOf = (code: string): string => `compromise.pin.${code}`;

/** The PIN this browser remembers for a poll, if any. */
export const readPin = (code: string): Effect.Effect<string | undefined> =>
  withStorage((store) => store.get(keyOf(code)), undefined);

/** Remembers the PIN for a poll. A refusal is ignored: the player is asked again next visit. */
export const savePin = (code: string, pin: string): Effect.Effect<void> =>
  withStorage((store) => store.set(keyOf(code), pin), undefined);

/** Forgets the PIN for a poll, because the poll no longer accepts it. */
export const forgetPin = (code: string): Effect.Effect<void> =>
  withStorage((store) => store.remove(keyOf(code)), undefined);
