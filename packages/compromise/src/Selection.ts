import { type Availability, type RowAvailability, SLOTS_PER_DAY } from './Availability.js';

/** How many slots apart two hunts must start: 30 minutes. */
const MIN_DISTANCE = 6;

/** Distance in slots between two start times, measured around the clock. */
const distance = (a: number, b: number): number => {
  const d = Math.abs(a - b) % SLOTS_PER_DAY;
  return Math.min(d, SLOTS_PER_DAY - d);
};

/**
 * Whether two slots can be the two Bear Hunt schedules: both enabled and
 * their start times at least 30 minutes apart around the clock.
 */
export const isValidPair = (a: number, b: number, disabled: ReadonlySet<number>): boolean =>
  distance(a, b) >= MIN_DISTANCE && !disabled.has(a) && !disabled.has(b);

/** A responding player's availability for each of the 288 UTC slots. */
export interface Responder {
  /** Opaque identifier, handed back in groups. */
  readonly id: string;
  /** Index `i` is the slot starting at `i * 5` minutes past 00:00 UTC. */
  readonly slots: ReadonlyArray<Availability>;
}

/** A valid pair of slots with its expected attendance. `bt1` is the earlier slot in the UTC day. */
export interface RankedPair {
  readonly bt1: number;
  readonly bt2: number;
  /** Expected attendance: Always counts 1, Usually 0.5, each player once at their better slot. */
  readonly attendance: number;
  /** Players counted as Always at their better slot. */
  readonly always: number;
}

/** Each availability as a weight in half-units: Never 0, Usually 1, Always 2. */
const weightOf = { never: 0, usually: 1, always: 2 } as const;

/** Every responder's weights, one row of 288 half-units each. */
const weightTable = (responders: ReadonlyArray<Responder>): ReadonlyArray<Uint8Array> =>
  responders.map(({ slots }) => Uint8Array.from(slots, (slot) => weightOf[slot]));

/** A pair's expected attendance in half-units, and its Always count: each player once, at their better slot. */
const expectedAttendance = (
  table: ReadonlyArray<Uint8Array>,
  a: number,
  b: number,
): { readonly halves: number; readonly always: number } => {
  let halves = 0;
  let always = 0;
  for (const weights of table) {
    const best = Math.max(weights[a]!, weights[b]!);
    halves += best;
    if (best === 2) always++;
  }
  return { halves, always };
};

/**
 * Every valid pair of slots, best first: higher expected attendance, then more
 * players counted as Always, then time order.
 */
export const rankPairs = (
  responders: ReadonlyArray<Responder>,
  disabled: ReadonlySet<number>,
): ReadonlyArray<RankedPair> => {
  const table = weightTable(responders);
  const pairs: RankedPair[] = [];
  for (let bt1 = 0; bt1 < SLOTS_PER_DAY; bt1++) {
    if (disabled.has(bt1)) continue;
    for (let bt2 = bt1 + MIN_DISTANCE; bt2 < SLOTS_PER_DAY; bt2++) {
      if (!isValidPair(bt1, bt2, disabled)) continue;
      const { halves, always } = expectedAttendance(table, bt1, bt2);
      pairs.push({ bt1, bt2, attendance: halves / 2, always });
    }
  }
  return pairs.toSorted(
    (x, y) => y.attendance - x.attendance || y.always - x.always || x.bt1 - y.bt1 || x.bt2 - y.bt2,
  );
};

/** A responder counted at a hunt, with the availability they count at there. */
export interface Member {
  readonly id: string;
  readonly availability: RowAvailability;
}

/** How a pair of slots splits the responders. Players are not assigned to a hunt. */
export interface PairGroups {
  /** Available at BT1 and better there than at BT2. */
  readonly bt1Only: ReadonlyArray<Member>;
  /** Available at BT2 and better there than at BT1. */
  readonly bt2Only: ReadonlyArray<Member>;
  /** Equally available at both, and above Never. */
  readonly flexible: ReadonlyArray<Member>;
  /** Never at both. Only their ids, as there is no availability to show. */
  readonly neither: ReadonlyArray<string>;
  /**
   * Whether a hunt brings no player the other does not: BT2 adds nobody when
   * nobody is available only at BT2 (the "second hunt adds nobody" flag).
   */
  readonly addsNobody: { readonly bt1: boolean; readonly bt2: boolean };
}

const availabilityOfWeight = ['never', 'usually', 'always'] as const;

/** Who can come to which hunt when the two schedules are `bt1` and `bt2`. */
export const describePair = (
  responders: ReadonlyArray<Responder>,
  bt1: number,
  bt2: number,
): PairGroups => {
  const bt1Only: Member[] = [];
  const bt2Only: Member[] = [];
  const flexible: Member[] = [];
  const neither: string[] = [];
  for (const { id, slots } of responders) {
    const x = weightOf[slots[bt1]!];
    const y = weightOf[slots[bt2]!];
    const member = { id, availability: availabilityOfWeight[Math.max(x, y)] as RowAvailability };
    if (x > y) bt1Only.push(member);
    else if (y > x) bt2Only.push(member);
    else if (x > 0) flexible.push(member);
    else neither.push(id);
  }
  return {
    bt1Only,
    bt2Only,
    flexible,
    neither,
    addsNobody: { bt1: bt1Only.length === 0, bt2: bt2Only.length === 0 },
  };
};

/** A run of consecutive start times, both ends included. `from` is after `to` when it wraps past midnight. */
export interface SlotRange {
  readonly from: number;
  readonly to: number;
}

/** Both runs of start times that tie with a selected pair, one per hunt. */
export interface TieRuns {
  readonly bt1: SlotRange;
  readonly bt2: SlotRange;
}

const mod = (a: number, n: number): number => ((a % n) + n) % n;

/**
 * For each hunt of the pair, the run of neighbouring start times that give the
 * same expected attendance and Always count when the other hunt stays put. A
 * start time that would make an invalid pair ends the run.
 */
export const tieRuns = (
  responders: ReadonlyArray<Responder>,
  disabled: ReadonlySet<number>,
  bt1: number,
  bt2: number,
): TieRuns => {
  const table = weightTable(responders);
  const target = expectedAttendance(table, bt1, bt2);
  const ties = (x: number, fixed: number): boolean => {
    if (!isValidPair(x, fixed, disabled)) return false;
    const attendance = expectedAttendance(table, x, fixed);
    return attendance.halves === target.halves && attendance.always === target.always;
  };
  const run = (slot: number, fixed: number): SlotRange => {
    let before = 0;
    while (before < SLOTS_PER_DAY - 1 && ties(mod(slot - before - 1, SLOTS_PER_DAY), fixed)) {
      before++;
    }
    let after = 0;
    while (
      before + after < SLOTS_PER_DAY - 1 &&
      ties(mod(slot + after + 1, SLOTS_PER_DAY), fixed)
    ) {
      after++;
    }
    return { from: mod(slot - before, SLOTS_PER_DAY), to: mod(slot + after, SLOTS_PER_DAY) };
  };
  return { bt1: run(bt1, bt2), bt2: run(bt2, bt1) };
};

/** An alternative pair with how far its expected attendance is below the best. */
export interface Alternative extends RankedPair {
  readonly belowBest: number;
}

/** Start times closer than this, in slots, count as the same schedule: one hour. */
const SAME_SCHEDULE = 12;

/** Whether two start times are the same schedule for the purpose of listing alternatives. */
const close = (x: number, y: number): boolean => distance(x, y) < SAME_SCHEDULE;

/** Maximum number of alternatives beside the best pair. */
export const MAX_ALTERNATIVES = 4;

/**
 * Up to four pairs, best first, that differ meaningfully from the best and
 * from the alternatives listed before them. A pair is not meaningfully
 * different when both its schedules are within an hour of the two schedules of
 * a listed pair, in either order. `ranked` is best first, as `rankPairs`
 * returns it.
 */
export const alternatives = (
  ranked: ReadonlyArray<RankedPair>,
  limit: number = MAX_ALTERNATIVES,
): ReadonlyArray<Alternative> => {
  const best = ranked[0];
  if (best === undefined) return [];
  const listed: RankedPair[] = [best];
  const chosen: Alternative[] = [];
  for (const candidate of ranked) {
    if (chosen.length >= limit) break;
    const redundant = listed.some(
      (pair) =>
        (close(candidate.bt1, pair.bt1) && close(candidate.bt2, pair.bt2)) ||
        (close(candidate.bt1, pair.bt2) && close(candidate.bt2, pair.bt1)),
    );
    if (redundant) continue;
    listed.push(candidate);
    chosen.push({ ...candidate, belowBest: best.attendance - candidate.attendance });
  }
  return chosen;
};

/** How many responders are Always and Usually available for one slot. */
export interface SlotCount {
  readonly always: number;
  readonly usually: number;
}

/** Per slot, the Always and Usually responders, for the attendance chart. */
export const slotCounts = (responders: ReadonlyArray<Responder>): ReadonlyArray<SlotCount> =>
  Array.from({ length: SLOTS_PER_DAY }, (_, i) => {
    let always = 0;
    let usually = 0;
    for (const { slots } of responders) {
      if (slots[i] === 'always') always++;
      else if (slots[i] === 'usually') usually++;
    }
    return { always, usually };
  });

/** The outcome of the search. */
export interface Selection {
  /** The best pair: the Bear Hunt schedules. */
  readonly best: RankedPair;
  /** Up to four pairs that differ meaningfully from the best and each other. */
  readonly alternatives: ReadonlyArray<Alternative>;
}

/**
 * Searches every valid pair. `undefined` when nobody has responded or no valid
 * pair is left, as there is nothing to select.
 */
export const select = (
  responders: ReadonlyArray<Responder>,
  disabled: ReadonlySet<number>,
): Selection | undefined => {
  if (responders.length === 0) return undefined;
  const ranked = rankPairs(responders, disabled);
  const best = ranked[0];
  if (best === undefined) return undefined;
  return { best, alternatives: alternatives(ranked) };
};
