import { describe, expect, test } from 'vitest';

import {
  freshGuard,
  isLocked,
  lockoutMillis,
  maxWrongPins,
  recordWrongPin,
  type PinGuard,
  windowMillis,
} from './PinGuard.ts';

const minute = 60_000;
const start = 1_000_000_000_000;

/** Records one wrong PIN at each of the instants, in order. */
const wrongAt = (instants: ReadonlyArray<number>, from: PinGuard = freshGuard): PinGuard =>
  instants.reduce((guard, now) => recordWrongPin(guard, now), from);

describe('the per-poll wrong-PIN guard', () => {
  test('the limits are 20 wrong PINs in 10 minutes, then 10 minutes locked', () => {
    expect(maxWrongPins).toBe(20);
    expect(windowMillis).toBe(10 * minute);
    expect(lockoutMillis).toBe(10 * minute);
  });

  test('a fresh poll is not locked', () => {
    expect(isLocked(freshGuard, start)).toBe(false);
  });

  test('19 wrong PINs in a row do not lock it, the 20th does', () => {
    const nineteen = wrongAt(Array.from({ length: 19 }, (_, i) => start + i * 1000));
    expect(isLocked(nineteen, start + 19_000)).toBe(false);

    const twenty = recordWrongPin(nineteen, start + 19_000);
    expect(isLocked(twenty, start + 19_000)).toBe(true);
  });

  test('it stays locked for 10 minutes after the 20th wrong PIN, and not a moment longer', () => {
    const lockedAt = start + 19_000;
    const guard = wrongAt(Array.from({ length: 20 }, (_, i) => start + i * 1000));

    expect(isLocked(guard, lockedAt + 10 * minute - 1)).toBe(true);
    expect(isLocked(guard, lockedAt + 10 * minute)).toBe(false);
  });

  test('wrong PINs spread over more than 10 minutes never lock it', () => {
    // One every 32 seconds: any 10 minutes hold at most 19 of them.
    const guard = wrongAt(Array.from({ length: 100 }, (_, i) => start + i * 32_000));
    expect(isLocked(guard, start + 99 * 32_000)).toBe(false);
  });

  test('an attempt exactly 10 minutes old no longer counts', () => {
    const old = wrongAt(Array.from({ length: 19 }, () => start));
    expect(isLocked(recordWrongPin(old, start + 10 * minute - 1), start + 10 * minute)).toBe(true);
    expect(isLocked(recordWrongPin(old, start + 10 * minute), start + 10 * minute)).toBe(false);
  });

  test('after the lockout the count starts again from zero', () => {
    const locked = wrongAt(Array.from({ length: 20 }, () => start));
    const later = start + 10 * minute;
    expect(isLocked(locked, later)).toBe(false);

    const nineteenMore = wrongAt(
      Array.from({ length: 19 }, () => later),
      locked,
    );
    expect(isLocked(nineteenMore, later)).toBe(false);
    expect(isLocked(recordWrongPin(nineteenMore, later), later)).toBe(true);
  });

  test('the guard never holds more than the attempts that can still matter', () => {
    const guard = wrongAt(Array.from({ length: 19 }, (_, i) => start + i));
    expect(guard.attempts.length).toBeLessThanOrEqual(maxWrongPins - 1);
  });
});
