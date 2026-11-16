import { describe, expect, it } from 'vitest';

import type { Row } from './Availability.js';
import {
  answeredBefore,
  disabledSlots,
  localMinutesOf,
  matchStoredRules,
  MAX_SLOT_RULES,
  resolveSlotRules,
  rulesForRows,
  slotInRange,
  stampRules,
  validateSlotRules,
  type SlotRule,
  type SlotRuleInput,
} from './SlotRules.js';

/** The slot index of an `HH:MM` UTC time. */
const at = (time: string): number => {
  const [h, m] = time.split(':').map(Number);
  return (h! * 60 + m!) / 5;
};

const disable = (from: string, to: string): SlotRuleInput => ({
  _tag: 'Disable',
  from: at(from),
  to: at(to),
});
const note = (
  from: string,
  to: string,
  direction: 'earlier' | 'later',
  time: string,
): SlotRuleInput => ({ _tag: 'Note', from: at(from), to: at(to), direction, time: at(time) });

/** Start ranges, both ends included, as `[from, to]` pairs of `HH:MM` UTC times. */
const starts = (...ranges: ReadonlyArray<readonly [string, string]>) =>
  ranges.map(([from, to]) => ({ from: at(from), to: at(to) }));

const stamped = (input: SlotRuleInput, addedAt = 1): SlotRule => ({ ...input, addedAt });

describe('slotInRange', () => {
  it('includes both ends of a range', () => {
    expect(slotInRange(at('18:00'), at('18:00'), at('19:00'))).toBe(true);
    expect(slotInRange(at('19:00'), at('18:00'), at('19:00'))).toBe(true);
    expect(slotInRange(at('19:05'), at('18:00'), at('19:00'))).toBe(false);
  });

  it('wraps past midnight when the end comes before the start', () => {
    expect(slotInRange(at('23:00'), at('22:00'), at('01:00'))).toBe(true);
    expect(slotInRange(at('00:30'), at('22:00'), at('01:00'))).toBe(true);
    expect(slotInRange(at('12:00'), at('22:00'), at('01:00'))).toBe(false);
  });
});

describe('validateSlotRules', () => {
  it('accepts no rules, and rules that meet every rule', () => {
    expect(validateSlotRules([])).toEqual({ _tag: 'Valid' });
    expect(
      validateSlotRules([disable('02:00', '03:00'), note('18:00', '19:00', 'earlier', '17:30')]),
    ).toEqual({ _tag: 'Valid' });
  });

  it('allows 15 rules and refuses a 16th', () => {
    const many = (count: number) => Array.from({ length: count }, () => disable('02:00', '03:00'));
    expect(MAX_SLOT_RULES).toBe(15);
    expect(validateSlotRules(many(15))._tag).toBe('Valid');
    expect(validateSlotRules(many(16))).toEqual({
      _tag: 'Invalid',
      problems: [{ _tag: 'TooManySlotRules', count: 16, max: 15 }],
    });
  });

  it('refuses a note whose time is inside the rule’s own range, naming the rule', () => {
    expect(
      validateSlotRules([
        disable('02:00', '03:00'),
        note('18:00', '19:00', 'later', '18:30'),
        note('18:00', '19:00', 'later', '19:00'),
        note('18:00', '19:00', 'later', '18:00'),
      ]),
    ).toEqual({
      _tag: 'Invalid',
      problems: [
        { _tag: 'NoteTimeInsideRange', position: 1 },
        { _tag: 'NoteTimeInsideRange', position: 2 },
        { _tag: 'NoteTimeInsideRange', position: 3 },
      ],
    });
  });

  it('checks a note time against a range that wraps past midnight', () => {
    expect(validateSlotRules([note('22:00', '01:00', 'later', '23:30')])._tag).toBe('Invalid');
    expect(validateSlotRules([note('22:00', '01:00', 'later', '01:05')])._tag).toBe('Valid');
    expect(validateSlotRules([note('22:00', '01:00', 'earlier', '21:55')])._tag).toBe('Valid');
  });

  it('checks nothing about how far a note moves a hunt: the game’s 25-minute limit is not enforced', () => {
    expect(validateSlotRules([note('18:00', '19:00', 'earlier', '03:00')])._tag).toBe('Valid');
  });

  it('refuses a slot outside the day or a time that is not a slot', () => {
    expect(validateSlotRules([{ _tag: 'Disable', from: 0, to: 288 }])._tag).toBe('Invalid');
    expect(validateSlotRules([{ _tag: 'Disable', from: -1, to: 3 }])._tag).toBe('Invalid');
    expect(validateSlotRules([{ _tag: 'Disable', from: 1.5, to: 3 }])._tag).toBe('Invalid');
  });
});

describe('resolveSlotRules', () => {
  it('gives a slot nothing when no rule covers it', () => {
    const resolved = resolveSlotRules([disable('02:00', '03:00')]);
    expect(resolved).toHaveLength(288);
    expect(resolved[at('12:00')]).toBeUndefined();
  });

  it('marks the slots of a disabling rule, both ends included', () => {
    const resolved = resolveSlotRules([disable('02:00', '03:00')]);
    expect(resolved[at('01:55')]).toBeUndefined();
    expect(resolved[at('02:00')]).toEqual({ _tag: 'Disabled', rule: 0 });
    expect(resolved[at('03:00')]).toEqual({ _tag: 'Disabled', rule: 0 });
    expect(resolved[at('03:05')]).toBeUndefined();
  });

  it('gives the slots of a note the note, with its direction and time', () => {
    const resolved = resolveSlotRules([note('18:00', '19:00', 'later', '19:30')]);
    expect(resolved[at('18:30')]).toEqual({
      _tag: 'Note',
      rule: 0,
      direction: 'later',
      time: at('19:30'),
    });
  });

  it('lets disabled win where a disabling range and a note range overlap', () => {
    const resolved = resolveSlotRules([
      note('18:00', '20:00', 'earlier', '17:00'),
      disable('19:00', '19:30'),
    ]);
    expect(resolved[at('18:55')]?._tag).toBe('Note');
    expect(resolved[at('19:00')]).toEqual({ _tag: 'Disabled', rule: 1 });
    expect(resolved[at('19:30')]).toEqual({ _tag: 'Disabled', rule: 1 });
    expect(resolved[at('19:35')]?._tag).toBe('Note');
  });

  it('lets the first listed note win where two notes overlap, so a slot has at most one rule', () => {
    const resolved = resolveSlotRules([
      note('18:00', '19:00', 'earlier', '17:00'),
      note('18:30', '20:00', 'later', '21:00'),
    ]);
    expect(resolved[at('18:45')]).toMatchObject({ _tag: 'Note', rule: 0, direction: 'earlier' });
    expect(resolved[at('19:30')]).toMatchObject({ _tag: 'Note', rule: 1, direction: 'later' });
  });

  it('wraps a range past midnight', () => {
    const resolved = resolveSlotRules([disable('23:30', '00:30')]);
    expect(resolved[at('23:30')]?._tag).toBe('Disabled');
    expect(resolved[at('00:30')]?._tag).toBe('Disabled');
    expect(resolved[at('01:00')]).toBeUndefined();
  });
});

describe('disabledSlots', () => {
  it('is every slot a disabling rule covers, and no slot a note covers', () => {
    const slots = disabledSlots([
      disable('23:55', '00:05'),
      note('10:00', '11:00', 'later', '12:00'),
    ]);
    expect([...slots].toSorted((a, b) => a - b)).toEqual([0, 1, 287]);
  });

  it('is empty without rules', () => {
    expect(disabledSlots([]).size).toBe(0);
  });

  it('does not let a note rule re-enable what a disabling rule listed after it covers', () => {
    const slots = disabledSlots([
      note('10:00', '11:00', 'later', '12:00'),
      disable('10:30', '10:35'),
    ]);
    expect([...slots].toSorted((a, b) => a - b)).toEqual([at('10:30'), at('10:35')]);
  });
});

describe('stampRules', () => {
  const t0 = 1_000;
  const t1 = 2_000;

  it('stamps new rules with the time they were added', () => {
    expect(stampRules([], [disable('02:00', '03:00')], t0)).toEqual([
      { ...disable('02:00', '03:00'), addedAt: t0 },
    ]);
  });

  it('keeps the time of a rule that is unchanged', () => {
    const before = [stamped(disable('02:00', '03:00'), t0)];
    expect(stampRules(before, [disable('02:00', '03:00')], t1)).toEqual(before);
  });

  it('gives a changed rule the new time, and keeps the time of the rest', () => {
    const before = [
      stamped(note('18:00', '19:00', 'later', '19:30'), t0),
      stamped(disable('02:00', '03:00'), t0),
    ];
    const after = stampRules(
      before,
      [note('18:00', '19:00', 'earlier', '17:30'), disable('02:00', '03:00')],
      t1,
    );
    expect(after.map((rule) => rule.addedAt)).toEqual([t1, t0]);
  });

  it('keeps the time of a rule that moved in the list', () => {
    const before = [
      stamped(disable('02:00', '03:00'), t0),
      stamped(disable('04:00', '05:00'), t0 + 1),
    ];
    const after = stampRules(before, [disable('04:00', '05:00'), disable('02:00', '03:00')], t1);
    expect(after.map((rule) => rule.addedAt)).toEqual([t0 + 1, t0]);
  });

  it('stamps a duplicate of a stored rule as new, since each stored rule is kept once', () => {
    const before = [stamped(disable('02:00', '03:00'), t0)];
    const after = stampRules(before, [disable('02:00', '03:00'), disable('02:00', '03:00')], t1);
    expect(after.map((rule) => rule.addedAt)).toEqual([t0, t1]);
  });
});

describe('answeredBefore', () => {
  it('counts the responses last changed before the rule was added', () => {
    expect(answeredBefore(1_000, [500, 999, 1_000, 1_500])).toBe(2);
  });

  it('is zero when nobody had responded', () => {
    expect(answeredBefore(1_000, [])).toBe(0);
  });
});

describe('localMinutesOf', () => {
  it('shifts a UTC slot by the zone’s offset on that date, wrapping around the clock', () => {
    const winter = new Date('2026-01-15T00:00:00Z');
    const summer = new Date('2026-07-15T00:00:00Z');
    expect(localMinutesOf(at('19:30'), 'Europe/Lisbon', winter)).toBe(19 * 60 + 30);
    expect(localMinutesOf(at('19:30'), 'Europe/Lisbon', summer)).toBe(20 * 60 + 30);
    expect(localMinutesOf(at('23:30'), 'Europe/Lisbon', summer)).toBe(30);
    expect(localMinutesOf(at('01:00'), 'America/Los_Angeles', winter)).toBe(17 * 60);
  });
});

/** The rules the hunts of one row meet, when it is the only row. */
const rulesForRow = (row: Row, timeZone: string, date: Date, rules: ReadonlyArray<SlotRuleInput>) =>
  rulesForRows([row], timeZone, date, rules)[0]!;

describe('rulesForRow', () => {
  const winter = new Date('2026-01-15T00:00:00Z');
  const summer = new Date('2026-07-15T00:00:00Z');
  const row = (from: string, to: string): Row => ({
    from: from as Row['from'],
    to: to as Row['to'],
    availability: 'always',
  });

  it('finds nothing when no hunt of the row meets a rule', () => {
    expect(rulesForRow(row('10:00', '12:00'), 'UTC', winter, [disable('18:00', '19:00')])).toEqual(
      [],
    );
  });

  it('reports a disabled slot once, however many of the row’s hunts it covers', () => {
    expect(rulesForRow(row('17:00', '21:00'), 'UTC', winter, [disable('18:00', '19:00')])).toEqual([
      { _tag: 'Disabled', rule: 0, starts: starts(['18:00', '19:00']) },
    ]);
  });

  it('reports a note with its direction and its UTC time', () => {
    expect(
      rulesForRow(row('17:00', '21:00'), 'UTC', winter, [note('18:00', '19:00', 'later', '19:30')]),
    ).toEqual([
      {
        _tag: 'Note',
        rule: 0,
        direction: 'later',
        time: at('19:30'),
        starts: starts(['18:00', '19:00']),
      },
    ]);
  });

  it('counts only the starts whose whole 30 minutes fit in the row', () => {
    // Free 18:00 to 18:30 fits a single hunt, the one starting 18:00.
    expect(rulesForRow(row('18:00', '18:30'), 'UTC', winter, [disable('18:05', '19:00')])).toEqual(
      [],
    );
    expect(rulesForRow(row('18:00', '18:30'), 'UTC', winter, [disable('17:00', '18:00')])).toEqual([
      { _tag: 'Disabled', rule: 0, starts: starts(['18:00', '18:00']) },
    ]);
  });

  it('lists the disabled slot and each note the row meets, in rule order', () => {
    expect(
      rulesForRow(row('17:00', '21:00'), 'UTC', winter, [
        note('17:00', '17:30', 'earlier', '16:00'),
        disable('18:00', '18:30'),
        note('20:00', '20:30', 'later', '21:30'),
      ]),
    ).toEqual([
      {
        _tag: 'Note',
        rule: 0,
        direction: 'earlier',
        time: at('16:00'),
        starts: starts(['17:00', '17:30']),
      },
      { _tag: 'Disabled', rule: 1, starts: starts(['18:00', '18:30']) },
      {
        _tag: 'Note',
        rule: 2,
        direction: 'later',
        time: at('21:30'),
        starts: starts(['20:00', '20:30']),
      },
    ]);
  });

  it('follows the player’s clock: the same rule and the same local row meet in summer and not in winter', () => {
    // Rules are fixed in UTC and rows in local time. In Lisbon, 20:00–20:30 local is 19:00–19:30
    // UTC in summer (UTC+1) and 20:00–20:30 UTC in winter (UTC+0).
    const rules = [note('19:00', '19:30', 'later', '20:30')];
    const local = row('20:00', '20:30');
    expect(rulesForRow(local, 'Europe/Lisbon', summer, rules)).toEqual([
      {
        _tag: 'Note',
        rule: 0,
        direction: 'later',
        time: at('20:30'),
        starts: starts(['19:00', '19:00']),
      },
    ]);
    expect(rulesForRow(local, 'Europe/Lisbon', winter, rules)).toEqual([]);
  });

  it('puts the same note on different local times in summer and winter', () => {
    const rules = [note('19:00', '19:30', 'later', '20:30')];
    const found = (date: Date, from: string, to: string) =>
      rulesForRow(row(from, to), 'Europe/Lisbon', date, rules)[0];
    const inSummer = found(summer, '20:00', '20:30');
    const inWinter = found(winter, '19:00', '19:30');
    expect(inSummer).toMatchObject({ _tag: 'Note' });
    expect(inWinter).toMatchObject({ _tag: 'Note' });
    // The rule's time is one UTC time; what the player reads is local, and moves with the clocks.
    expect(localMinutesOf((inSummer as { time: number }).time, 'Europe/Lisbon', summer)).toBe(
      21 * 60 + 30,
    );
    expect(localMinutesOf((inWinter as { time: number }).time, 'Europe/Lisbon', winter)).toBe(
      20 * 60 + 30,
    );
  });

  it('handles a row that runs past midnight', () => {
    expect(rulesForRow(row('23:00', '01:00'), 'UTC', winter, [disable('00:00', '00:30')])).toEqual([
      { _tag: 'Disabled', rule: 0, starts: starts(['00:00', '00:30']) },
    ]);
  });

  it('keeps a range of starts that runs past midnight in one piece', () => {
    expect(rulesForRow(row('23:00', '01:00'), 'UTC', winter, [disable('23:30', '00:10')])).toEqual([
      { _tag: 'Disabled', rule: 0, starts: starts(['23:30', '00:10']) },
    ]);
  });

  it('names the starts of each rule, on the UTC clock, whatever the player’s zone', () => {
    // Lisbon is on UTC+0 in winter. Free 18:00 to 20:00 brings the hunts starting 18:00 to 19:30.
    const rules = [
      disable('19:00', '19:30'),
      note('18:35', '18:55', 'earlier', '18:30'),
      note('19:35', '20:00', 'later', '20:05'),
    ];
    expect(rulesForRow(row('18:00', '20:00'), 'Europe/Lisbon', winter, rules)).toEqual([
      { _tag: 'Disabled', rule: 0, starts: starts(['19:00', '19:30']) },
      {
        _tag: 'Note',
        rule: 1,
        direction: 'earlier',
        time: at('18:30'),
        starts: starts(['18:35', '18:55']),
      },
    ]);
    expect(rulesForRow(row('18:00', '20:05'), 'Europe/Lisbon', winter, rules)[2]).toEqual({
      _tag: 'Note',
      rule: 2,
      direction: 'later',
      time: at('20:05'),
      starts: starts(['19:35', '19:35']),
    });
  });
});

describe('rulesForRow with two disabling rules', () => {
  it('still says only once that a slot is disabled', () => {
    const row: Row = { from: '17:00', to: '21:00', availability: 'always' };
    expect(
      rulesForRow(row, 'UTC', new Date('2026-01-15T00:00:00Z'), [
        disable('17:00', '17:30'),
        disable('19:00', '19:30'),
      ]),
    ).toEqual([
      { _tag: 'Disabled', rule: 0, starts: starts(['17:00', '17:30'], ['19:00', '19:30']) },
    ]);
  });
});

describe('matchStoredRules', () => {
  it('points each unchanged rule at the stored one, and new or changed rules at nothing', () => {
    const stored = [disable('02:00', '03:00'), note('18:00', '19:00', 'later', '19:30')];
    expect(
      matchStoredRules(stored, [
        note('18:00', '19:00', 'later', '19:30'),
        note('18:00', '19:00', 'earlier', '19:30'),
        disable('02:00', '03:00'),
        disable('02:00', '03:00'),
      ]),
    ).toEqual([1, undefined, 0, undefined]);
  });
});

describe('rulesForRows', () => {
  const winter = new Date('2026-01-15T00:00:00Z');
  const rows: ReadonlyArray<Row> = [
    { from: '18:00', to: '20:30', availability: 'always' },
    { from: '20:30', to: '22:30', availability: 'usually' },
  ];

  it('answers once per row, in order', () => {
    expect(rulesForRows(rows, 'UTC', winter, [disable('18:00', '18:00')])).toEqual([
      [{ _tag: 'Disabled', rule: 0, starts: starts(['18:00', '18:00']) }],
      [],
    ]);
  });

  it('puts a hunt that runs from one row into the next with the row it starts in', () => {
    // 20:10 to 20:40 fits in neither row alone, but the player counts for it (Usually, the weaker
    // of the two): its start is in the first row.
    expect(rulesForRows(rows, 'UTC', winter, [disable('20:10', '20:20')])).toEqual([
      [{ _tag: 'Disabled', rule: 0, starts: starts(['20:10', '20:20']) }],
      [],
    ]);
  });

  it('says nothing of a start that is in a row but that the player does not count for', () => {
    // Rows 18:00 to 20:30 and 21:00 to 22:00 leave 20:30 to 21:00 uncovered, so a hunt starting
    // 20:15 runs into the gap and does not count.
    const gapped: ReadonlyArray<Row> = [
      { from: '18:00', to: '20:30', availability: 'always' },
      { from: '21:00', to: '22:00', availability: 'usually' },
    ];
    expect(rulesForRows(gapped, 'UTC', winter, [disable('20:10', '20:20')])).toEqual([[], []]);
  });

  it('reads a row that covers the whole day', () => {
    const day: ReadonlyArray<Row> = [{ from: '00:00', to: '00:00', availability: 'always' }];
    expect(rulesForRows(day, 'UTC', winter, [disable('12:00', '12:00')])).toEqual([
      [{ _tag: 'Disabled', rule: 0, starts: starts(['12:00', '12:00']) }],
    ]);
  });

  it('is empty for every row without rules', () => {
    expect(rulesForRows(rows, 'UTC', winter, [])).toEqual([[], []]);
  });
});
