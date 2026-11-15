import { describe, expect, it } from 'vitest';

import { type Availability, parseTime, SLOTS_PER_DAY, type Time } from './Availability.js';
import {
  alternatives,
  describePair,
  isValidPair,
  type RankedPair,
  rankPairs,
  type Responder,
  select,
  slotCounts,
  tieRuns,
} from './Selection.js';

/** The slot index of an `HH:MM` UTC start time. */
const slot = (time: Time): number => parseTime(time) / 5;

const noneDisabled: ReadonlySet<number> = new Set();

/** A responder with the given availabilities at the given UTC start times and Never elsewhere. */
const responder = (id: string, availabilities: Partial<Record<Time, Availability>>): Responder => {
  const slots: Availability[] = Array.from({ length: SLOTS_PER_DAY }, () => 'never');
  for (const [time, availability] of Object.entries(availabilities))
    slots[slot(time as Time)] = availability!;
  return { id, slots };
};

const pairAt = (ranked: ReadonlyArray<RankedPair>, bt1: Time, bt2: Time) =>
  ranked.find((p) => p.bt1 === slot(bt1) && p.bt2 === slot(bt2));

/** A ranked pair with only the fields the alternatives depend on. */
const pair = (bt1: Time, bt2: Time, attendance: number): RankedPair => ({
  bt1: slot(bt1),
  bt2: slot(bt2),
  attendance,
  always: 0,
});

describe('isValidPair', () => {
  it('accepts start times 30 minutes apart', () => {
    expect(isValidPair(slot('18:00'), slot('18:30'), noneDisabled)).toBe(true);
  });

  it('rejects start times less than 30 minutes apart', () => {
    expect(isValidPair(slot('18:00'), slot('18:25'), noneDisabled)).toBe(false);
  });

  it('measures the distance around the clock', () => {
    expect(isValidPair(slot('23:50'), slot('00:10'), noneDisabled)).toBe(false);
    expect(isValidPair(slot('23:50'), slot('00:20'), noneDisabled)).toBe(true);
  });

  it('rejects a pair when either slot is disabled', () => {
    const disabled = new Set([slot('18:30')]);
    expect(isValidPair(slot('18:00'), slot('18:30'), disabled)).toBe(false);
    expect(isValidPair(slot('18:30'), slot('18:00'), disabled)).toBe(false);
    expect(isValidPair(slot('18:00'), slot('19:00'), disabled)).toBe(true);
  });

  it('rejects a slot paired with itself', () => {
    expect(isValidPair(slot('18:00'), slot('18:00'), noneDisabled)).toBe(false);
  });
});

describe('rankPairs', () => {
  it('counts Always as 1 and Usually as 0.5', () => {
    const ranked = rankPairs(
      [
        responder('a', { '18:00': 'always' }),
        responder('b', { '18:00': 'usually' }),
        responder('c', { '18:00': 'never' }),
      ],
      noneDisabled,
    );
    expect(pairAt(ranked, '18:00', '20:00')).toMatchObject({ attendance: 1.5, always: 1 });
  });

  it('counts each player once, at the higher of their two weights', () => {
    const ranked = rankPairs(
      [responder('a', { '18:00': 'usually', '20:00': 'always' })],
      noneDisabled,
    );
    expect(pairAt(ranked, '18:00', '20:00')).toMatchObject({ attendance: 1, always: 1 });
  });

  it('makes BT1 the earlier slot in the UTC day', () => {
    const ranked = rankPairs([responder('a', { '20:00': 'always' })], noneDisabled);
    expect(ranked.every((p) => p.bt1 < p.bt2)).toBe(true);
  });

  it('lists every valid pair once and no other', () => {
    const disabled = new Set([slot('18:00')]);
    const ranked = rankPairs([], disabled);
    expect(ranked.some((p) => p.bt1 === slot('18:00') || p.bt2 === slot('18:00'))).toBe(false);
    // Each slot has 11 invalid partners (itself and 5 either side); pairs are unordered.
    expect(rankPairs([], noneDisabled)).toHaveLength((SLOTS_PER_DAY * (SLOTS_PER_DAY - 11)) / 2);
  });

  it('ranks by expected attendance, then more Always, then time order', () => {
    // Two Usually players at 10:00 and one Always player at 14:00 both bring 1.0 alone.
    const ranked = rankPairs(
      [
        responder('u1', { '10:00': 'usually' }),
        responder('u2', { '10:00': 'usually' }),
        responder('a', { '14:00': 'always' }),
      ],
      noneDisabled,
    );
    expect(ranked[0]).toMatchObject({ bt1: slot('10:00'), bt2: slot('14:00'), attendance: 2 });
    // Attendance 1 ties: the Always player's pairs come first, each group in time order.
    expect(ranked[1]).toMatchObject({ bt1: 0, bt2: slot('14:00'), attendance: 1, always: 1 });
    const firstWithoutAlways = ranked.findIndex((p) => p.attendance === 1 && p.always === 0);
    expect(ranked[firstWithoutAlways]).toMatchObject({ bt1: 0, bt2: slot('10:00') });
    const lastWithAlways = ranked.findLastIndex((p) => p.attendance === 1 && p.always === 1);
    expect(lastWithAlways).toBeLessThan(firstWithoutAlways);
    expect(ranked.slice(1, lastWithAlways + 1).map((p) => p.bt1 * 288 + p.bt2)).toEqual(
      ranked
        .slice(1, lastWithAlways + 1)
        .map((p) => p.bt1 * 288 + p.bt2)
        .toSorted((x, y) => x - y),
    );
  });
});

describe('describePair', () => {
  const bt1 = slot('18:00');
  const bt2 = slot('20:00');

  it('puts each responder in exactly one group', () => {
    const groups = describePair(
      [
        responder('first', { '18:00': 'always' }),
        responder('second', { '20:00': 'usually' }),
        responder('both', { '18:00': 'usually', '20:00': 'usually' }),
        responder('neither', { '12:00': 'always' }),
      ],
      bt1,
      bt2,
    );
    expect(groups.bt1Only).toEqual([{ id: 'first', availability: 'always' }]);
    expect(groups.bt2Only).toEqual([{ id: 'second', availability: 'usually' }]);
    expect(groups.flexible).toEqual([{ id: 'both', availability: 'usually' }]);
    expect(groups.neither).toEqual(['neither']);
  });

  it('lists a player Always at one slot and Usually at the other under the Always one', () => {
    const groups = describePair(
      [
        responder('early', { '18:00': 'always', '20:00': 'usually' }),
        responder('late', { '18:00': 'usually', '20:00': 'always' }),
      ],
      bt1,
      bt2,
    );
    expect(groups.bt1Only).toEqual([{ id: 'early', availability: 'always' }]);
    expect(groups.bt2Only).toEqual([{ id: 'late', availability: 'always' }]);
    expect(groups.flexible).toEqual([]);
  });

  it('keeps players that are equal at both slots and above Never as flexible', () => {
    const groups = describePair(
      [responder('x', { '18:00': 'always', '20:00': 'always' })],
      bt1,
      bt2,
    );
    expect(groups.flexible).toEqual([{ id: 'x', availability: 'always' }]);
  });

  it('keeps the order of the responders within each group', () => {
    const groups = describePair(
      [
        responder('b', { '18:00': 'always' }),
        responder('a', { '18:00': 'usually' }),
        responder('c', { '18:00': 'always' }),
      ],
      bt1,
      bt2,
    );
    expect(groups.bt1Only.map((m) => m.id)).toEqual(['b', 'a', 'c']);
  });

  it('flags a hunt that adds nobody', () => {
    const only1 = describePair([responder('a', { '18:00': 'always' })], bt1, bt2);
    expect(only1.addsNobody).toEqual({ bt1: false, bt2: true });
    const only2 = describePair([responder('a', { '20:00': 'always' })], bt1, bt2);
    expect(only2.addsNobody).toEqual({ bt1: true, bt2: false });
    const flexible = describePair(
      [
        responder('a', { '18:00': 'always', '20:00': 'always' }),
        responder('b', { '18:00': 'always' }),
      ],
      bt1,
      bt2,
    );
    expect(flexible.addsNobody).toEqual({ bt1: false, bt2: true });
    const both = describePair(
      [responder('a', { '18:00': 'always' }), responder('b', { '20:00': 'always' })],
      bt1,
      bt2,
    );
    expect(both.addsNobody).toEqual({ bt1: false, bt2: false });
  });
});

describe('tieRuns', () => {
  it('finds the run of neighbouring start times that tie, for each hunt', () => {
    const players = [
      responder('a', { '08:00': 'always' }),
      responder('b', { '18:00': 'always', '18:05': 'always', '18:10': 'always' }),
    ];
    expect(tieRuns(players, noneDisabled, slot('08:00'), slot('18:00'))).toEqual({
      bt1: { from: slot('08:00'), to: slot('08:00') },
      bt2: { from: slot('18:00'), to: slot('18:10') },
    });
  });

  it('extends in both directions', () => {
    const players = [
      responder('a', { '07:55': 'always', '08:00': 'always', '08:05': 'always' }),
      responder('b', { '18:00': 'always' }),
    ];
    expect(tieRuns(players, noneDisabled, slot('08:00'), slot('18:00')).bt1).toEqual({
      from: slot('07:55'),
      to: slot('08:05'),
    });
  });

  it('does not extend over a slot with a different expected attendance', () => {
    const players = [
      responder('a', { '08:00': 'always', '08:05': 'usually' }),
      responder('b', { '18:00': 'always' }),
    ];
    expect(tieRuns(players, noneDisabled, slot('08:00'), slot('18:00')).bt1).toEqual({
      from: slot('08:00'),
      to: slot('08:00'),
    });
  });

  it('does not extend over a disabled slot', () => {
    const players = [
      responder('a', { '08:00': 'always', '08:05': 'always', '08:10': 'always' }),
      responder('b', { '18:00': 'always' }),
    ];
    const disabled = new Set([slot('08:10')]);
    expect(tieRuns(players, disabled, slot('08:00'), slot('18:00')).bt1).toEqual({
      from: slot('08:00'),
      to: slot('08:05'),
    });
  });

  it('does not extend to start times too close to the other hunt', () => {
    const players = [responder('a', { '18:00': 'always', '18:25': 'always', '18:30': 'always' })];
    // 18:30 is 30 minutes from 18:00; 18:25 is not.
    expect(tieRuns(players, noneDisabled, slot('18:00'), slot('18:30')).bt1.to).toBe(slot('18:00'));
  });

  it('wraps past midnight', () => {
    const players = [
      responder('a', { '23:55': 'always', '00:00': 'always', '00:05': 'always' }),
      responder('b', { '12:00': 'always' }),
    ];
    expect(tieRuns(players, noneDisabled, 0, slot('12:00')).bt1).toEqual({
      from: slot('23:55'),
      to: slot('00:05'),
    });
  });
});

describe('alternatives', () => {
  it('is empty without pairs', () => {
    expect(alternatives([])).toEqual([]);
  });

  it('skips pairs within an hour of a listed pair on both schedules', () => {
    const ranked = [
      pair('08:00', '18:00', 10),
      pair('08:05', '18:00', 10),
      pair('08:55', '18:55', 9.5),
      pair('08:00', '20:00', 9),
    ];
    expect(alternatives(ranked)).toEqual([{ ...pair('08:00', '20:00', 9), belowBest: 1 }]);
  });

  it('treats a pair an hour away on one schedule as different', () => {
    const ranked = [pair('08:00', '18:00', 10), pair('09:00', '18:00', 9)];
    expect(alternatives(ranked).map((a) => a.bt1)).toEqual([slot('09:00')]);
  });

  it('compares against the alternatives listed before it, not only the best', () => {
    const ranked = [
      pair('08:00', '18:00', 10),
      pair('10:00', '20:00', 9),
      pair('10:30', '20:30', 8.5),
      pair('12:00', '22:00', 8),
    ];
    expect(alternatives(ranked).map((a) => a.bt1)).toEqual([slot('10:00'), slot('12:00')]);
  });

  it('matches a pair against the listed schedules in either order, around the clock', () => {
    const ranked = [pair('00:30', '23:45', 10), pair('00:15', '00:45', 9)];
    expect(alternatives(ranked)).toEqual([]);
  });

  it('returns at most four and reports each distance below the best', () => {
    const ranked = [
      pair('00:00', '12:00', 10),
      pair('02:00', '12:00', 9.5),
      pair('04:00', '12:00', 9),
      pair('06:00', '12:00', 8.5),
      pair('08:00', '12:00', 8),
      pair('10:00', '14:00', 7),
    ];
    expect(alternatives(ranked).map((a) => a.belowBest)).toEqual([0.5, 1, 1.5, 2]);
  });
});

describe('slotCounts', () => {
  it('counts the Always and Usually responders of each slot', () => {
    const counts = slotCounts([
      responder('a', { '18:00': 'always', '18:05': 'usually' }),
      responder('b', { '18:00': 'usually' }),
      responder('c', { '18:00': 'always' }),
      responder('d', {}),
    ]);
    expect(counts).toHaveLength(SLOTS_PER_DAY);
    expect(counts[slot('18:00')]).toEqual({ always: 2, usually: 1 });
    expect(counts[slot('18:05')]).toEqual({ always: 0, usually: 1 });
    expect(counts[slot('19:00')]).toEqual({ always: 0, usually: 0 });
  });
});

describe('select', () => {
  it('has no result without responses', () => {
    expect(select([], noneDisabled)).toBeUndefined();
  });

  it('has no result when no valid pair is left', () => {
    const disabled = new Set(Array.from({ length: SLOTS_PER_DAY }, (_, i) => i));
    expect(select([responder('a', { '18:00': 'always' })], disabled)).toBeUndefined();
  });

  it('returns the best pair, then alternatives below it', () => {
    const result = select(
      [
        responder('a', { '08:00': 'always', '18:00': 'always' }),
        responder('b', { '08:00': 'always', '20:00': 'usually' }),
        responder('c', { '18:00': 'usually' }),
      ],
      noneDisabled,
    )!;
    expect(result.best).toMatchObject({ bt1: slot('08:00'), bt2: slot('18:00'), attendance: 2.5 });
    expect(result.alternatives.length).toBeGreaterThan(0);
    expect(result.alternatives.length).toBeLessThanOrEqual(4);
    expect(result.alternatives.every((a) => a.belowBest >= 0)).toBe(true);
  });

  it('returns a pair where a hunt adds nobody, and says so', () => {
    const players = [responder('a', { '08:00': 'always' })];
    const { best } = select(players, noneDisabled)!;
    // Every pair holding 08:00 ties, and the earliest in time order puts it second.
    expect(best).toMatchObject({ bt1: 0, bt2: slot('08:00'), attendance: 1 });
    expect(describePair(players, best.bt1, best.bt2).addsNobody).toEqual({
      bt1: true,
      bt2: false,
    });
  });

  it('searches 100 players fast enough to run on every results request', () => {
    let seed = 12345;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) % 2 ** 32;
      return seed / 2 ** 32;
    };
    const availabilities: Availability[] = ['never', 'usually', 'always'];
    const players: Responder[] = Array.from({ length: 100 }, (_, n) => ({
      id: `p${n}`,
      slots: Array.from({ length: SLOTS_PER_DAY }, () => availabilities[Math.floor(random() * 3)]!),
    }));
    const start = performance.now();
    const result = select(players, noneDisabled)!;
    describePair(players, result.best.bt1, result.best.bt2);
    tieRuns(players, noneDisabled, result.best.bt1, result.best.bt2);
    slotCounts(players);
    const elapsed = performance.now() - start;
    console.info(`full search, 100 players: ${elapsed.toFixed(0)} ms`);
    expect(elapsed).toBeLessThan(300);
  });
});
