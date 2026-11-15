const minute = 60_000;

/** A poll that receives this many wrong PINs within `windowMillis` refuses every PIN for `lockoutMillis`. */
export const maxWrongPins = 20;
export const windowMillis = 10 * minute;
export const lockoutMillis = 10 * minute;

/**
 * What a poll remembers about wrong PINs: when the recent ones came in, and until when it refuses
 * every PIN. Nothing about who sent them: a visitor's address is never stored. Stored as one
 * structured column of the poll, and read and written by the poll's own object only.
 */
export interface PinGuard {
  /** Milliseconds since the epoch, oldest first. Only attempts still inside the window. */
  readonly attempts: ReadonlyArray<number>;
  /** Milliseconds since the epoch. Zero, or a time in the past, means not locked. */
  readonly lockedUntil: number;
}

export const freshGuard: PinGuard = { attempts: [], lockedUntil: 0 };

/** Whether every PIN is refused right now, the correct one included. */
export const isLocked = (guard: PinGuard, now: number): boolean => now < guard.lockedUntil;

/**
 * The guard after one more wrong PIN at `now`. The attempt that makes the 20th inside the window
 * starts the lockout and empties the count, so that when the lockout ends the poll starts afresh.
 */
export const recordWrongPin = (guard: PinGuard, now: number): PinGuard => {
  const attempts = [...guard.attempts.filter((at) => at > now - windowMillis), now];
  return attempts.length >= maxWrongPins
    ? { attempts: [], lockedUntil: now + lockoutMillis }
    : { attempts, lockedUntil: guard.lockedUntil };
};
