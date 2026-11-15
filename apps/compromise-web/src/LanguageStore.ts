import { BrowserKeyValueStore } from '@effect/platform-browser';
import { Effect, Schema } from 'effect';
import { KeyValueStore } from 'effect/persistence/KeyValueStore';

import { chooseLanguage, Language } from './Language';

const key = 'compromise.language';

/** What the app is told when it starts. */
export const Flags = Schema.Struct({ language: Language });
export type Flags = typeof Flags.Type;

/**
 * Runs against this browser's `localStorage`. Storage that is missing, full or refused throws, even
 * when the store is first built. That is the same as a browser that remembers nothing, so it is
 * absorbed here and `fallback` stands in.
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

/** Remembers the language the player chose. A refusal is ignored: the phone's language stands in. */
export const saveLanguage = (language: Language): Effect.Effect<void> =>
  withStorage((store) => store.set(key, JSON.stringify(language)), undefined);

const readLanguage: Effect.Effect<string | undefined> = withStorage(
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

const phoneLanguages: Effect.Effect<ReadonlyArray<string>> = Effect.sync(() =>
  typeof navigator === 'undefined' ? [] : navigator.languages,
);

/** The language the app opens in: the saved choice, else the phone's, else English. */
export const startingLanguage: Effect.Effect<Flags> = Effect.gen(function* () {
  const saved = yield* readLanguage;
  const phone = yield* phoneLanguages;
  return { language: chooseLanguage(saved, phone) };
});
