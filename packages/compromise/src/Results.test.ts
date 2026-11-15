import { describe, expect, expectTypeOf, it } from 'vitest';

import { parseTime, SLOTS_PER_DAY, type Time } from './Availability.js';
import {
  computeResults,
  forPlayers,
  type PairSummary,
  type PairView,
  type PlayerResults,
  type ResultsInput,
} from './Results.js';
import type { SlotRuleInput } from './SlotRules.js';

/** The slot index of an `HH:MM` UTC start time. */
const slot = (time: Time): number => parseTime(time) / 5;

const summer = new Date('2026-07-01T09:30:00Z');
const winter = new Date('2026-02-01T09:30:00Z');

const entry = (name: string) => ({ id: `id-${name}`, name });

/** Free time on the player's own clock, in UTC unless a zone is given. */
const freeResponse = (
  name: string,
  from: Time,
  to: Time,
  availability: 'always' | 'usually' = 'always',
  timeZone = 'UTC',
) => ({ entryId: `id-${name}`, rows: [{ from, to, availability }], timeZone });

const input = (
  names: ReadonlyArray<string>,
  responses: ResultsInput['responses'],
  overrides: Partial<ResultsInput> = {},
): ResultsInput => ({
  roster: names.map(entry),
  responses,
  rules: [],
  now: summer,
  ...overrides,
});

describe('computeResults with no responses', () => {
  it('has no selection, and lists the whole roster as not responded', () => {
    const results = computeResults(input(['Ana', 'Ben'], []));
    expect(results.selection).toBeNull();
    expect(results.rosterSize).toBe(2);
    expect(results.responseCount).toBe(0);
    expect(results.noResponse).toEqual(['Ana', 'Ben']);
    expect(results.validUntil).toBeNull();
  });

  it('names the UTC day the results are computed for', () => {
    expect(computeResults(input(['Ana'], [])).date).toBe('2026-07-01');
  });
});

describe('computeResults', () => {
  const three = input(
    ['Ana', 'Ben', 'Cy', 'Dee'],
    [
      freeResponse('Ana', '10:00', '12:00'),
      freeResponse('Ben', '10:00', '12:00', 'usually'),
      freeResponse('Cy', '20:00', '22:00'),
    ],
  );

  it('counts the responses and lists, in roster order, the names without one', () => {
    const results = computeResults(three);
    expect(results.responseCount).toBe(3);
    expect(results.rosterSize).toBe(4);
    expect(results.noResponse).toEqual(['Dee']);
  });

  it('puts the best pair first, BT1 earlier than BT2, with the group of each name', () => {
    const { selection } = computeResults(three);
    const best = selection!.options[0]!;
    expect(best.bt1).toBeLessThan(best.bt2);
    // Ana (Always) and Ben (Usually) at 10:00-11:30, Cy (Always) at 20:00-21:30.
    expect(best.attendance).toBe(2.5);
    expect(best.always).toBe(2);
    expect(best.belowBest).toBe(0);
    expect(best.groups.bt1Only).toEqual([
      { name: 'Ana', availability: 'always' },
      { name: 'Ben', availability: 'usually' },
    ]);
    expect(best.groups.bt2Only).toEqual([{ name: 'Cy', availability: 'always' }]);
    expect(best.groups.flexible).toEqual([]);
    expect(best.groups.neither).toEqual([]);
    expect(best.counts).toEqual({ bt1Only: 2, bt2Only: 1, flexible: 0, neither: 0 });
    expect(slot('10:00')).toBeLessThanOrEqual(best.bt1);
    expect(best.bt1).toBeLessThanOrEqual(slot('11:00'));
    expect(slot('20:00')).toBeLessThanOrEqual(best.bt2);
  });

  it('lists the options best first, each with how far it is below the best', () => {
    const { selection } = computeResults(three);
    const options = selection!.options;
    expect(options.length).toBeGreaterThan(1);
    expect(options.length).toBeLessThanOrEqual(5);
    for (const option of options.slice(1)) {
      expect(option.belowBest).toBeCloseTo(options[0]!.attendance - option.attendance);
      expect(option.belowBest).toBeGreaterThanOrEqual(0);
    }
  });

  it('carries the Always and Usually counts of every slot for the chart', () => {
    const { selection } = computeResults(three);
    expect(selection!.slots).toHaveLength(SLOTS_PER_DAY);
    expect(selection!.slots[slot('10:00')]).toEqual({ always: 1, usually: 1 });
    expect(selection!.slots[slot('11:30')]).toEqual({ always: 1, usually: 1 });
    expect(selection!.slots[slot('11:35')]).toEqual({ always: 0, usually: 0 });
    expect(selection!.slots[slot('20:00')]).toEqual({ always: 1, usually: 0 });
  });

  it('states the run of neighbouring start times that tie, for each hunt', () => {
    const { selection } = computeResults(three);
    const best = selection!.options[0]!;
    expect(best.ties.bt1.from).toBe(slot('10:00'));
    expect(best.ties.bt1.to).toBe(slot('11:30'));
    expect(best.ties.bt2.from).toBe(slot('20:00'));
    expect(best.ties.bt2.to).toBe(slot('21:30'));
  });

  it('never exposes anything but names, availabilities and counts', () => {
    const text = JSON.stringify(computeResults(three));
    expect(text).not.toContain('id-Ana');
  });
});

describe('computeResults and time zones', () => {
  it('derives each respondent’s slots for today’s date', () => {
    // Lisbon is UTC+1 in July and UTC+0 in February: free 18:00-20:00 local.
    const responses = [freeResponse('Ana', '18:00', '20:00', 'always', 'Europe/Lisbon')];
    const inSummer = computeResults(input(['Ana'], responses, { now: summer }));
    const inWinter = computeResults(input(['Ana'], responses, { now: winter }));
    const slotsOf = (r: typeof inSummer) =>
      r.selection!.slots.map((c, i) => (c.always > 0 ? i : -1)).filter((i) => i >= 0);
    expect(slotsOf(inSummer)[0]).toBe(slot('17:00'));
    expect(slotsOf(inSummer).at(-1)).toBe(slot('18:30'));
    expect(slotsOf(inWinter)[0]).toBe(slot('18:00'));
    expect(slotsOf(inWinter).at(-1)).toBe(slot('19:30'));
  });

  it('gives the date of the earliest clock change among the respondents', () => {
    const responses = [
      freeResponse('Ana', '18:00', '20:00', 'always', 'Europe/Lisbon'),
      freeResponse('Ben', '18:00', '20:00', 'always', 'UTC'),
    ];
    const results = computeResults(input(['Ana', 'Ben'], responses, { now: winter }));
    expect(results.validUntil).toBe('2026-03-29T01:00:00.000Z');
  });

  it('gives no validity date when nobody’s clocks change', () => {
    const responses = [freeResponse('Ana', '18:00', '20:00', 'always', 'Asia/Kolkata')];
    expect(computeResults(input(['Ana'], responses)).validUntil).toBeNull();
  });

  it('ignores the clocks of names that have not responded', () => {
    const results = computeResults(input(['Ana', 'Ben'], [freeResponse('Ana', '10:00', '12:00')]));
    expect(results.validUntil).toBeNull();
  });
});

describe('computeResults and flags', () => {
  it('flags a hunt that adds nobody, per hunt', () => {
    // Everyone is free at 10:00 only: the pair is 00:00 and 10:00 by time order, and 00:00 adds nobody.
    const responses = [
      freeResponse('Ana', '10:00', '10:30'),
      freeResponse('Ben', '10:00', '11:00'),
    ];
    const { selection } = computeResults(input(['Ana', 'Ben'], responses));
    const best = selection!.options[0]!;
    expect(best.addsNobody).toEqual({ bt1: true, bt2: false });
  });

  it('does not flag a hunt that adds somebody', () => {
    const responses = [
      freeResponse('Ana', '10:00', '11:00'),
      freeResponse('Ben', '20:00', '21:00'),
    ];
    const best = computeResults(input(['Ana', 'Ben'], responses)).selection!.options[0]!;
    expect(best.addsNobody).toEqual({ bt1: false, bt2: false });
  });
});

describe('computeResults and disabled slots', () => {
  it('never selects a disabled slot, and sends the disabled slots to the chart', () => {
    const responses = [freeResponse('Ana', '10:00', '12:00')];
    const free = computeResults(input(['Ana'], responses)).selection!.options[0]!;
    const rules: ReadonlyArray<SlotRuleInput> = [{ _tag: 'Disable', from: free.bt1, to: free.bt1 }];
    const { selection } = computeResults(input(['Ana'], responses, { rules }));
    for (const option of selection!.options) {
      expect(option.bt1).not.toBe(free.bt1);
      expect(option.bt2).not.toBe(free.bt1);
    }
    expect(selection!.disabled).toEqual([free.bt1]);
  });

  it('has no selection when no valid pair is left', () => {
    const rules: ReadonlyArray<SlotRuleInput> = [
      { _tag: 'Disable', from: 0, to: SLOTS_PER_DAY - 1 },
    ];
    const results = computeResults(
      input(['Ana'], [freeResponse('Ana', '10:00', '12:00')], { rules }),
    );
    expect(results.selection).toBeNull();
    expect(results.responseCount).toBe(1);
  });
});

describe('computeResults is a function of its input', () => {
  it('does not depend on the machine’s own time zone', () => {
    const responses = [freeResponse('Ana', '18:00', '20:00', 'always', 'Europe/Lisbon')];
    const first = computeResults(input(['Ana'], responses));
    const second = computeResults(input(['Ana'], responses));
    expect(second).toEqual(first);
  });
});

describe('computeResults and slot notes', () => {
  const responses = [freeResponse('Ana', '10:00', '12:00'), freeResponse('Ben', '20:00', '22:00')];

  it('shows no note while no rule carries one', () => {
    const best = computeResults(input(['Ana', 'Ben'], responses)).selection!.options[0]!;
    expect(best.notes).toEqual({ bt1: null, bt2: null });
  });

  it('puts the note of a selected schedule’s start with that schedule', () => {
    const free = computeResults(input(['Ana', 'Ben'], responses)).selection!.options[0]!;
    const rules: ReadonlyArray<SlotRuleInput> = [
      { _tag: 'Note', from: free.bt2, to: free.bt2, direction: 'later', time: slot('23:00') },
    ];
    const { selection } = computeResults(input(['Ana', 'Ben'], responses, { rules }));
    const best = selection!.options[0]!;
    expect(best.bt2).toBe(free.bt2);
    expect(best.notes).toEqual({ bt1: null, bt2: { direction: 'later', time: slot('23:00') } });
  });

  it('does not let a note change what is selected', () => {
    const free = computeResults(input(['Ana', 'Ben'], responses)).selection!;
    const rules: ReadonlyArray<SlotRuleInput> = [
      { _tag: 'Note', from: 0, to: 100, direction: 'earlier', time: slot('23:00') },
    ];
    const noted = computeResults(input(['Ana', 'Ben'], responses, { rules })).selection!;
    expect(noted.options.map(({ bt1, bt2, attendance }) => [bt1, bt2, attendance])).toEqual(
      free.options.map(({ bt1, bt2, attendance }) => [bt1, bt2, attendance]),
    );
    expect(noted.disabled).toEqual([]);
  });

  it('keeps disabled over a note where they overlap, so a disabled slot is never selected', () => {
    const free = computeResults(input(['Ana', 'Ben'], responses)).selection!.options[0]!;
    const rules: ReadonlyArray<SlotRuleInput> = [
      { _tag: 'Note', from: free.bt1, to: free.bt1, direction: 'earlier', time: slot('23:00') },
      { _tag: 'Disable', from: free.bt1, to: free.bt1 },
    ];
    const { selection } = computeResults(input(['Ana', 'Ben'], responses, { rules }));
    expect(selection!.disabled).toEqual([free.bt1]);
    for (const option of selection!.options) {
      expect(option.bt1).not.toBe(free.bt1);
      expect(option.bt2).not.toBe(free.bt1);
    }
  });
});

describe('forPlayers', () => {
  const roster = ['Ana', 'Ben', 'Cy', 'Dee', 'Eve'];
  const responses = [
    freeResponse('Ana', '10:00', '12:00'),
    freeResponse('Ben', '10:00', '12:00', 'usually'),
    freeResponse('Cy', '20:00', '22:00'),
    freeResponse('Dee', '05:00', '06:00'),
  ];
  const full = computeResults(input(roster, responses));

  it('keeps every number and the names of those with no response', () => {
    const shown = forPlayers(full);
    expect(shown.noResponse).toEqual(['Eve']);
    expect(shown.responseCount).toBe(4);
    expect(shown.rosterSize).toBe(5);
    expect(shown.validUntil).toBe(full.validUntil);
    expect(shown.selection?.slots).toEqual(full.selection?.slots);
    expect(shown.selection?.disabled).toEqual(full.selection?.disabled);
    const options = shown.selection?.options ?? [];
    const fullOptions: ReadonlyArray<PairView> = full.selection?.options ?? [];
    expect(options.length).toBeGreaterThan(0);
    expect(options).toHaveLength(fullOptions.length);
    for (const [index, option] of options.entries()) {
      const { groups: _groups, ...summary } = fullOptions[index] as PairView;
      expect(option).toEqual(summary);
    }
  });

  it('carries no name of a player who responded, anywhere', () => {
    const text = JSON.stringify(forPlayers(full));
    for (const name of ['Ana', 'Ben', 'Cy', 'Dee']) expect(text).not.toContain(name);
    // The check would be vacuous if the full results did not hold them.
    expect(JSON.stringify(full)).toContain('Ana');
  });

  it('keeps nothing but the summary fields of each option', () => {
    const keys = Object.keys(forPlayers(full).selection?.options[0] ?? {}).toSorted();
    expect(keys).toEqual([
      'addsNobody',
      'always',
      'attendance',
      'belowBest',
      'bt1',
      'bt2',
      'counts',
      'notes',
      'ties',
    ]);
  });

  it('passes a poll with no selection through', () => {
    expect(forPlayers(computeResults(input(['Ana'], []))).selection).toBeNull();
  });

  it('has a type whose options hold no groups', () => {
    type Option = NonNullable<PlayerResults['selection']>['options'][number];
    expectTypeOf<Option>().toEqualTypeOf<PairSummary>();
    expectTypeOf<Option>().not.toHaveProperty('groups');
  });
});
