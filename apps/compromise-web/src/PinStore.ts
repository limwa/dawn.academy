import { BrowserKeyValueStore } from '@effect/platform-browser';
import { Effect } from 'effect';
import { KeyValueStore } from 'effect/persistence/KeyValueStore';

/** One entry per poll, so a PIN never opens another poll. */
const keyOf = (code: string): string => `compromise.pin.${code}`;

/**
 * Runs against this browser's `localStorage`. Storage that is missing, full or refused (a private
 * window, blocked site data) throws, even when the store is first built. That is the same as a
 * browser that remembers nothing, so it is absorbed here and `fallback` stands in.
 */
const withStorage = <A>(
  use: (store: KeyValueStore) => Effect.Effect<A, unknown>,
  fallback: A,
): Effect.Effect<A> =>
  Effect.gen(function* () {
    const store = yield* KeyValueStore;
    return yield* use(store);
  }).pipe(
    Effect.provide(BrowserKeyValueStore.layerLocalStorage),
    Effect.catchCause(() => Effect.succeed(fallback)),
  );

/** The PIN this browser remembers for a poll, if any. */
export const readPin = (code: string): Effect.Effect<string | undefined> =>
  withStorage((store) => store.get(keyOf(code)), undefined);

/** Remembers the PIN for a poll. A refusal is ignored: the player is asked again next visit. */
export const savePin = (code: string, pin: string): Effect.Effect<void> =>
  withStorage((store) => store.set(keyOf(code), pin), undefined);

/** Forgets the PIN for a poll, because the poll no longer accepts it. */
export const forgetPin = (code: string): Effect.Effect<void> =>
  withStorage((store) => store.remove(keyOf(code)), undefined);
