import { Effect } from 'effect';

import { browserLanguages, readSavedString, saveString } from './Browser';
import { chooseClock, type Clock } from './Clock';

const key = 'compromise.clock';

/**
 * Remembers the clock the player chose. Only a choice is saved, never the guess, so a player who
 * never chooses follows their browser's language. A refusal is ignored: the guess stands in.
 */
export const saveClock = (clock: Clock): Effect.Effect<void> => saveString(key, clock);

/** The clock the app opens on: the saved choice, else the browser language's, else 24-hour. */
export const startingClock: Effect.Effect<Clock> = Effect.gen(function* () {
  const saved = yield* readSavedString(key);
  const languages = yield* browserLanguages;
  return chooseClock(saved, languages);
});
