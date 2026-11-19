import { BrowserKeyValueStore } from '@effect/platform-browser';
import { Effect } from 'effect';
import { KeyValueStore } from 'effect/persistence/KeyValueStore';

/**
 * Runs against this browser's `localStorage`. Storage that is missing, full or refused (a private
 * window, blocked site data) throws, even when the store is first built. That is the same as a
 * browser that remembers nothing, so it is absorbed here and `fallback` stands in.
 */
export const withStorage = <A>(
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

/** A string saved as JSON under `key`, if one is there. */
export const readSavedString = (key: string): Effect.Effect<string | undefined> =>
  withStorage(
    (store) =>
      store.get(key).pipe(
        Effect.map((raw) => {
          if (raw === undefined) {
            return undefined;
          }
          const parsed: unknown = JSON.parse(raw);
          return typeof parsed === 'string' ? parsed : undefined;
        }),
      ),
    undefined,
  );

/** Saves a string as JSON under `key`. A refusal is ignored. */
export const saveString = (key: string, value: string): Effect.Effect<void> =>
  withStorage((store) => store.set(key, JSON.stringify(value)), undefined);

/** The languages the browser reports, most preferred first. */
export const browserLanguages: Effect.Effect<ReadonlyArray<string>> = Effect.sync(() =>
  typeof navigator === 'undefined' ? [] : navigator.languages,
);
