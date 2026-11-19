import { Effect } from 'effect';

import { browserLanguages, readSavedString, saveString } from './Browser';
import { chooseLanguage, type Language } from './Language';

const key = 'compromise.language';

/** Remembers the language the player chose. A refusal is ignored: the phone's language stands in. */
export const saveLanguage = (language: Language): Effect.Effect<void> => saveString(key, language);

/** The language the app opens in: the saved choice, else the phone's, else English. */
export const startingLanguage: Effect.Effect<Language> = Effect.gen(function* () {
  const saved = yield* readSavedString(key);
  const phone = yield* browserLanguages;
  return chooseLanguage(saved, phone);
});
