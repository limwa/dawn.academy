import { formatTime } from '@dawn.academy/compromise/Availability';
import { Array, Option, pipe, Schema } from 'effect';

import { directionOf, type Language } from './Language';

/**
 * The clock a player reads their own local times on: 12-hour, with AM and PM, or 24-hour. UTC times
 * are always on the 24-hour clock, whatever the player chose, the clock poll creators enter slot
 * rules on.
 */
export const Clock = Schema.Literals(['h12', 'h23']);
export type Clock = typeof Clock.Type;

const isClock = Schema.is(Clock);

/** How times of day are written: on which clock, and in which language. */
export interface TimeStyle {
  readonly clock: Clock;
  readonly language: Language;
}

/** The same style on the 24-hour clock, for UTC times. */
export const twentyFourHour = (style: TimeStyle): TimeStyle => ({ ...style, clock: 'h23' });

/** The clock a language tag uses by default. Nothing when the platform does not know the tag. */
const clockOfTag = (tag: string): Option.Option<Clock> => {
  try {
    const { hourCycle } = new Intl.DateTimeFormat(tag, { hour: 'numeric' }).resolvedOptions();
    return Option.some(hourCycle === 'h11' || hourCycle === 'h12' ? 'h12' : 'h23');
  } catch {
    return Option.none();
  }
};

/**
 * The clock to start on: the one saved on this device, else the one the browser's first language
 * uses, else 24-hour. A page cannot read the phone's 12/24-hour setting, only its language and
 * region, so this is a guess, which the player can correct. The region matters: `en-US` is 12-hour
 * and `en-GB` 24-hour.
 */
export const chooseClock = (
  saved: string | undefined,
  browserLanguages: ReadonlyArray<string>,
): Clock =>
  pipe(
    Option.fromNullishOr(saved),
    Option.filter(isClock),
    Option.orElse(() => Array.findFirst(browserLanguages, clockOfTag)),
    Option.getOrElse((): Clock => 'h23'),
  );

const twelveHourFormats = new Map<string, Intl.DateTimeFormat>();

/** A language's 12-hour clock, with Western digits, reading an instant as UTC. */
const twelveHourFormat = (language: Language, withMinutes: boolean): Intl.DateTimeFormat => {
  const key = `${language}:${withMinutes}`;
  const cached = twelveHourFormats.get(key);
  if (cached !== undefined) {
    return cached;
  }
  const format = new Intl.DateTimeFormat(`${language}-u-nu-latn`, {
    hour: 'numeric',
    ...(withMinutes ? { minute: '2-digit' } : {}),
    hourCycle: 'h12',
    timeZone: 'UTC',
  });
  twelveHourFormats.set(key, format);
  return format;
};

const minutesPerDay = 24 * 60;

/** Minutes since midnight as an instant on a fixed UTC day, wrapping around the clock. */
const instantOf = (minutes: number): Date =>
  new Date(Date.UTC(2000, 0, 1, 0, ((minutes % minutesPerDay) + minutesPerDay) % minutesPerDay));

/**
 * Every space in a time on the 12-hour clock becomes a no-break space (U+00A0), so that `PM` never
 * wraps onto a line of its own. Engines differ here: V8's `format` writes a plain space where its
 * `formatToParts` writes a narrow no-break space (U+202F), so both are made the same.
 */
const unbroken = (text: string): string => text.replaceAll(/\s/gu, ' ');

/**
 * A time of day, given in minutes since midnight, as a player reads it. On the 24-hour clock it is
 * `HH:MM` in every language, as it always was. On the 12-hour clock the language writes it, with
 * its own words for AM and PM (`9:05 PM`, `9:05 p. m.`, `下午9:05`, `9:05 م`).
 */
export const clockTime = (minutes: number, style: TimeStyle): string =>
  style.clock === 'h23'
    ? formatTime(minutes)
    : unbroken(twelveHourFormat(style.language, true).format(instantOf(minutes)));

/**
 * A mark along a day: `18:00`, or `6 PM` on the 12-hour clock, which drops the minutes of a whole
 * hour to stay short. A mark in a zone off the whole hour (India's `5:30 AM`) keeps them.
 */
export const clockHour = (minutes: number, style: TimeStyle): string =>
  style.clock === 'h23'
    ? formatTime(minutes)
    : unbroken(twelveHourFormat(style.language, minutes % 60 !== 0).format(instantOf(minutes)));

/** A piece of a time of day as written: the AM or PM marker, or the rest. */
export interface TimePart {
  readonly text: string;
  readonly isPeriod: boolean;
}

const noParts: ReadonlyArray<TimePart> = [];

/** {@link clockTime} in pieces, so that the AM or PM marker can be set apart. */
export const clockTimeParts = (minutes: number, style: TimeStyle): ReadonlyArray<TimePart> =>
  style.clock === 'h23'
    ? [{ text: formatTime(minutes), isPeriod: false }]
    : Array.reduce(
        twelveHourFormat(style.language, true).formatToParts(instantOf(minutes)),
        noParts,
        (parts, { type, value }) => {
          const isPeriod = type === 'dayPeriod';
          const text = unbroken(value);
          const last = parts[parts.length - 1];
          return last !== undefined && !last.isPeriod && !isPeriod
            ? [...parts.slice(0, -1), { text: last.text + text, isPeriod }]
            : [...parts, { text, isPeriod }];
        },
      );

const periodOf = (language: Language, hour: number): string =>
  pipe(
    twelveHourFormat(language, false).formatToParts(instantOf(hour * 60)),
    Array.findFirst((part) => part.type === 'dayPeriod'),
    Option.match({ onNone: () => '', onSome: (part) => unbroken(part.value) }),
  );

/** A language's own words for AM and PM. */
export const periodNames = (language: Language): { readonly am: string; readonly pm: string } => ({
  am: periodOf(language, 1),
  pm: periodOf(language, 13),
});

/**
 * Whether the AM or PM choice sits to the left of the hour in a left-to-right group of selects:
 * where the language writes it first (Chinese `下午9:05`), or where it writes it last but reads
 * right to left (Arabic `9:05 م` shows as `م 9:05`).
 */
export const periodOnTheLeft = (language: Language): boolean => {
  const types = Array.map(
    twelveHourFormat(language, false).formatToParts(instantOf(13 * 60)),
    (part) => part.type,
  );
  const writtenFirst = types.indexOf('dayPeriod') < types.indexOf('hour');
  return writtenFirst !== (directionOf(language) === 'Rtl');
};

/**
 * Which way a time, or a range of times, runs on the screen. On the 24-hour clock it is digits
 * only, so left to right in every language. On the 12-hour clock in a right-to-left language the
 * AM or PM marker is a word of that language, so the time runs right to left with it, and a range
 * reads from its right end.
 */
export const clockDirection = (style: TimeStyle): 'ltr' | 'rtl' =>
  style.clock === 'h12' && directionOf(style.language) === 'Rtl' ? 'rtl' : 'ltr';
