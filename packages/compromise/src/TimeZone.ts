import type { Availability, Row } from './Availability.js';
import { cellAvailability, SLOT_MINUTES, SLOTS_PER_DAY } from './Availability.js';

/*
 * Time zone rules, on the platform's built-in time zone data (`Intl`) only.
 *
 * A response stores availability by the player's local clock and the name of
 * their time zone (ADR 0001). This module derives the UTC slots from that for
 * a date, and finds when clocks next change.
 *
 * A "date" is a UTC calendar day: any `Date` stands for the UTC day it falls
 * in, which is the day the 288 slots belong to.
 */

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const SLOT = SLOT_MINUTES * MINUTE;
/** The length of a hunt, in five-minute cells. */
const WINDOW_CELLS = 6;

/**
 * How far ahead {@link nextClockChange} looks. Zones that change their clocks
 * twice a year are at most a year from their next change, so a little over a
 * year is enough to say that a zone does not change them.
 */
export const LOOKAHEAD_DAYS = 400;

const formatters = new Map<string, Intl.DateTimeFormat>();

const formatterFor = (timeZone: string): Intl.DateTimeFormat => {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      calendar: 'iso8601',
      numberingSystem: 'latn',
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
};

/** Whether the platform knows `name` as a time zone. */
export const isTimeZone = (name: string): boolean => {
  try {
    formatterFor(name);
    return true;
  } catch {
    return false;
  }
};

/**
 * The zone's offset from UTC, in minutes east, at the instant. Throws a
 * `RangeError` for a name the platform does not know.
 */
export const utcOffsetMinutes = (timeZone: string, at: Date): number =>
  offsetAt(timeZone, at.getTime()) / MINUTE;

const offsetAt = (timeZone: string, ms: number): number => {
  const parts: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(ms)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  const wall = Date.UTC(
    parts.year!,
    parts.month! - 1,
    parts.day!,
    parts.hour! % 24,
    parts.minute!,
    parts.second!,
  );
  return wall - Math.floor(ms / 1000) * 1000;
};

/**
 * The first instant after `from`, up to `until`, at which the zone's offset is
 * not the one it has at `from`, to the minute. Scans a day at a time, then
 * bisects the day the change is in.
 */
const findChange = (timeZone: string, from: number, until: number): number | undefined => {
  const base = offsetAt(timeZone, from);
  let low = from;
  while (low < until) {
    const high = Math.min(low + DAY, until);
    if (offsetAt(timeZone, high) !== base) {
      let lo = low;
      let hi = high;
      while (hi - lo > MINUTE) {
        const mid = lo + Math.floor((hi - lo) / MINUTE / 2) * MINUTE;
        if (offsetAt(timeZone, mid) === base) lo = mid;
        else hi = mid;
      }
      return hi;
    }
    low = high;
  }
  return undefined;
};

const startOfUtcDay = (date: Date): number => Math.floor(date.getTime() / DAY) * DAY;

/**
 * The next time this zone's clocks change, at or after the start of the UTC
 * day of `date`, or `undefined` when they do not within {@link LOOKAHEAD_DAYS}
 * days. Found to the minute. A change on the day itself counts, whether or not
 * it has already happened by that day's time of `date`. Throws a `RangeError`
 * for an unknown zone.
 *
 * The platform has no call for this, so it scans ahead a day at a time for the
 * offset to differ, then bisects the day it did.
 */
export const nextZoneClockChange = (timeZone: string, date: Date): Date | undefined => {
  const from = startOfUtcDay(date);
  const change = findChange(timeZone, from, from + LOOKAHEAD_DAYS * DAY);
  return change === undefined ? undefined : new Date(change);
};

/**
 * The earliest next clock change among the zones, as in
 * {@link nextZoneClockChange}, or `undefined` when none of them changes clocks.
 * This is the validity date of a poll's results.
 */
export const nextClockChange = (timeZones: Iterable<string>, date: Date): Date | undefined => {
  let earliest: Date | undefined;
  for (const timeZone of new Set(timeZones)) {
    const change = nextZoneClockChange(timeZone, date);
    if (change && (!earliest || change < earliest)) earliest = change;
  }
  return earliest;
};

const mod = (a: number, n: number): number => ((a % n) + n) % n;

const rank = { never: 0, usually: 1, always: 2 } as const;

/**
 * The 288 UTC slots of the UTC day of `date`, each given the availability of a
 * player in `timeZone` whose local five-minute cells are `local` (see
 * `cellAvailability`). Index `i` is the slot starting `i * 5` minutes past
 * 00:00 UTC.
 *
 * A slot counts for what the player's clock says through each of its 30
 * minutes, and the weakest cell wins. This is exact across a clock change: a
 * slot that spans one takes the cells on both sides of it. A local time that
 * does not exist on a day clocks go forward is never looked at, and one that
 * happens twice on a day clocks go back counts as the same answer both times.
 *
 * Throws a `RangeError` for an unknown zone.
 */
export const toUtcSlots = (
  local: ReadonlyArray<Availability>,
  timeZone: string,
  date: Date,
): ReadonlyArray<Availability> => {
  const dayStart = startOfUtcDay(date);
  // The last slot runs 25 minutes past the end of the day, so offsets are needed that far on.
  const end = dayStart + DAY + (WINDOW_CELLS - 1) * SLOT;
  const segments = [{ from: dayStart, offset: offsetAt(timeZone, dayStart) }];
  for (let from = dayStart; ;) {
    const change = findChange(timeZone, from, end);
    if (change === undefined) break;
    segments.push({ from: change, offset: offsetAt(timeZone, change) });
    from = change;
  }
  const offsetOf = (ms: number): number => {
    let offset = segments[0]!.offset;
    for (const segment of segments) if (segment.from <= ms) offset = segment.offset;
    return offset;
  };
  const cellAt = (ms: number): Availability =>
    local[mod(Math.floor((ms + offsetOf(ms)) / SLOT), SLOTS_PER_DAY)]!;
  return Array.from({ length: SLOTS_PER_DAY }, (_, i) => {
    let weakest: Availability = 'always';
    for (let k = 0; k < WINDOW_CELLS; k++) {
      const cell = cellAt(dayStart + (i + k) * SLOT);
      if (rank[cell] < rank[weakest]) weakest = cell;
    }
    return weakest;
  });
};

/**
 * The availability of each of the 288 UTC slots of the UTC day of `date` for a
 * player who entered `rows` on the local clock of `timeZone`. See
 * {@link toUtcSlots}.
 */
export const utcSlotAvailability = (
  rows: ReadonlyArray<Row>,
  timeZone: string,
  date: Date,
): ReadonlyArray<Availability> => toUtcSlots(cellAvailability(rows), timeZone, date);
