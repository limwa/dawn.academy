import { Effect, Schema } from 'effect';

import { Clock } from './Clock';
import { startingClock } from './ClockStore';
import { Language } from './Language';
import { startingLanguage } from './LanguageStore';

/** What the app is told when it starts. */
export const Flags = Schema.Struct({ language: Language, clock: Clock });
export type Flags = typeof Flags.Type;

export const startingFlags: Effect.Effect<Flags> = Effect.all({
  language: startingLanguage,
  clock: startingClock,
});
