/** A visitor who goes over the wrong-PIN limit has every PIN refused for this long. */
export const blockMillis = 60_000;

/**
 * The visitors who went over the wrong-PIN limit, and until when (milliseconds since the epoch).
 * The rate limit binding counts every call, so it cannot be asked whether a visitor is over the
 * limit without spending one of their attempts: this is what remembers the answer it last gave.
 *
 * NOTE: The addresses are held in the Worker's memory only, never stored, and each Worker instance
 * has its own. Like the binding, which counts per Cloudflare location, this is a target, not an
 * exact bound. The poll's own count of wrong PINs is the one that holds everywhere.
 */
export const makeBlockedVisitors = () => {
  const blockedUntil = new Map<string, number>();
  /** Forgets every visitor whose time is up, so that the memory held stays small. */
  const forgetExpired = (now: number) => {
    for (const [visitor, until] of blockedUntil) {
      if (until <= now) blockedUntil.delete(visitor);
    }
  };
  return {
    block: (visitor: string, now: number) => {
      forgetExpired(now);
      blockedUntil.set(visitor, now + blockMillis);
    },
    isBlocked: (visitor: string, now: number): boolean => {
      forgetExpired(now);
      return blockedUntil.has(visitor);
    },
  };
};
