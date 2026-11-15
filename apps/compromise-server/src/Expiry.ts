/** A poll deletes itself this long after its last activity: a response submitted or changed, or the management link opened. */
export const expiryMillis = 180 * 24 * 60 * 60 * 1000;

/** The instant a poll deletes itself, given the instant of its last activity (milliseconds since the epoch). */
export const deletesAt = (lastActivity: number): number => lastActivity + expiryMillis;
