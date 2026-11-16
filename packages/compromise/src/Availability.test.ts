import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';

import {
  type Availability,
  addRow,
  cellAvailability,
  describeCoverage,
  suggestRow,
  normalise,
  parseTime,
  removeRow,
  SLOTS_PER_DAY,
  slotAvailability,
  MAX_ROWS,
  Row,
  Rows,
  tooShortRows,
  updateRow,
} from './Availability.js';

const at = (slots: ReadonlyArray<Availability>, time: string): Availability =>
  slots[parseTime(time) / 5]!;

describe('slotAvailability', () => {
  it('derives one availability for each of the 288 windows of the local day', () => {
    expect(slotAvailability([])).toHaveLength(SLOTS_PER_DAY);
  });

  it('is never all day when there are no rows', () => {
    expect(slotAvailability([]).every((slot) => slot === 'never')).toBe(true);
  });

  it('counts a window only when its whole 30 minutes fit inside free time', () => {
    const slots = slotAvailability([{ from: '18:00', to: '20:30', availability: 'always' }]);

    expect(at(slots, '17:55')).toBe('never');
    expect(at(slots, '18:00')).toBe('always');
    expect(at(slots, '20:00')).toBe('always');
    expect(at(slots, '20:05')).toBe('never');
  });

  it('lets the weakest availability across the window win', () => {
    const slots = slotAvailability([
      { from: '18:00', to: '20:30', availability: 'always' },
      { from: '20:30', to: '22:30', availability: 'usually' },
    ]);

    expect(at(slots, '20:00')).toBe('always');
    expect(at(slots, '20:05')).toBe('usually');
    expect(at(slots, '22:00')).toBe('usually');
    expect(at(slots, '22:05')).toBe('never');
  });

  it('counts a window as never when any part of it is uncovered', () => {
    const slots = slotAvailability([
      { from: '18:00', to: '19:00', availability: 'always' },
      { from: '19:05', to: '20:00', availability: 'always' },
    ]);

    expect(at(slots, '18:30')).toBe('always');
    expect(at(slots, '18:35')).toBe('never');
    expect(at(slots, '19:00')).toBe('never');
    expect(at(slots, '19:05')).toBe('always');
  });

  it('runs a stretch past midnight when To is before From', () => {
    const slots = slotAvailability([{ from: '22:00', to: '02:00', availability: 'always' }]);

    expect(at(slots, '21:55')).toBe('never');
    expect(at(slots, '22:00')).toBe('always');
    expect(at(slots, '23:55')).toBe('always');
    expect(at(slots, '00:00')).toBe('always');
    expect(at(slots, '01:30')).toBe('always');
    expect(at(slots, '01:35')).toBe('never');
  });

  it('runs a stretch past midnight when To equals From, covering the whole day', () => {
    const slots = slotAvailability([{ from: '06:00', to: '06:00', availability: 'usually' }]);

    expect(slots.every((slot) => slot === 'usually')).toBe(true);
  });

  it('derives windows that wrap midnight from free time on both sides of it', () => {
    const slots = slotAvailability([
      { from: '23:30', to: '00:00', availability: 'usually' },
      { from: '00:00', to: '00:30', availability: 'always' },
    ]);

    expect(at(slots, '23:25')).toBe('never');
    expect(at(slots, '23:30')).toBe('usually');
    expect(at(slots, '23:55')).toBe('usually');
    expect(at(slots, '00:00')).toBe('always');
    expect(at(slots, '00:05')).toBe('never');
  });

  it('lets a later row replace what it covers', () => {
    const slots = slotAvailability([
      { from: '18:00', to: '22:00', availability: 'always' },
      { from: '19:00', to: '20:00', availability: 'usually' },
    ]);

    expect(at(slots, '18:00')).toBe('always');
    expect(at(slots, '18:30')).toBe('always');
    expect(at(slots, '18:35')).toBe('usually');
    expect(at(slots, '19:55')).toBe('usually');
    expect(at(slots, '20:00')).toBe('always');
  });
});

describe('normalise', () => {
  it('leaves rows that do not touch as they are, in order of From', () => {
    expect(
      normalise([
        { from: '20:00', to: '22:00', availability: 'usually' },
        { from: '08:00', to: '09:00', availability: 'always' },
      ]),
    ).toEqual([
      { from: '08:00', to: '09:00', availability: 'always' },
      { from: '20:00', to: '22:00', availability: 'usually' },
    ]);
  });

  it('lets a new stretch replace what it covers', () => {
    expect(
      normalise([
        { from: '18:00', to: '22:00', availability: 'always' },
        { from: '19:00', to: '20:00', availability: 'usually' },
      ]),
    ).toEqual([
      { from: '18:00', to: '19:00', availability: 'always' },
      { from: '19:00', to: '20:00', availability: 'usually' },
      { from: '20:00', to: '22:00', availability: 'always' },
    ]);
  });

  it('drops a stretch that a later one fully covers', () => {
    expect(
      normalise([
        { from: '19:00', to: '20:00', availability: 'usually' },
        { from: '18:00', to: '22:00', availability: 'always' },
      ]),
    ).toEqual([{ from: '18:00', to: '22:00', availability: 'always' }]);
  });

  it('merges adjacent stretches at the same availability', () => {
    expect(
      normalise([
        { from: '18:00', to: '20:00', availability: 'always' },
        { from: '20:00', to: '21:00', availability: 'always' },
      ]),
    ).toEqual([{ from: '18:00', to: '21:00', availability: 'always' }]);
  });

  it('merges overlapping stretches at the same availability', () => {
    expect(
      normalise([
        { from: '18:00', to: '20:00', availability: 'usually' },
        { from: '19:00', to: '21:00', availability: 'usually' },
      ]),
    ).toEqual([{ from: '18:00', to: '21:00', availability: 'usually' }]);
  });

  it('keeps adjacent stretches at different availabilities apart', () => {
    expect(
      normalise([
        { from: '18:00', to: '20:30', availability: 'always' },
        { from: '20:30', to: '22:30', availability: 'usually' },
      ]),
    ).toEqual([
      { from: '18:00', to: '20:30', availability: 'always' },
      { from: '20:30', to: '22:30', availability: 'usually' },
    ]);
  });

  it('keeps a stretch that runs past midnight as one row', () => {
    expect(normalise([{ from: '22:00', to: '02:00', availability: 'always' }])).toEqual([
      { from: '22:00', to: '02:00', availability: 'always' },
    ]);
  });

  it('merges stretches that meet at midnight', () => {
    expect(
      normalise([
        { from: '22:00', to: '00:00', availability: 'always' },
        { from: '00:00', to: '02:00', availability: 'always' },
      ]),
    ).toEqual([{ from: '22:00', to: '02:00', availability: 'always' }]);
  });

  it('splits a wrapping stretch that a later one replaces in part', () => {
    expect(
      normalise([
        { from: '22:00', to: '02:00', availability: 'always' },
        { from: '23:00', to: '01:00', availability: 'usually' },
      ]),
    ).toEqual([
      { from: '01:00', to: '02:00', availability: 'always' },
      { from: '22:00', to: '23:00', availability: 'always' },
      { from: '23:00', to: '01:00', availability: 'usually' },
    ]);
  });

  it('writes a whole day as the same From and To', () => {
    expect(normalise([{ from: '06:00', to: '06:00', availability: 'usually' }])).toEqual([
      { from: '00:00', to: '00:00', availability: 'usually' },
    ]);
  });

  it('writes a whole day at one availability once other stretches are covered', () => {
    expect(
      normalise([
        { from: '10:00', to: '11:00', availability: 'usually' },
        { from: '18:00', to: '18:00', availability: 'always' },
      ]),
    ).toEqual([{ from: '00:00', to: '00:00', availability: 'always' }]);
  });

  it('is unchanged by normalising again', () => {
    const once = normalise([
      { from: '22:00', to: '02:00', availability: 'always' },
      { from: '01:00', to: '05:00', availability: 'usually' },
      { from: '12:00', to: '13:00', availability: 'always' },
    ]);

    expect(normalise(once)).toEqual(once);
  });

  it('gives the same windows as the rows it came from', () => {
    const rows = [
      { from: '22:00', to: '02:00', availability: 'always' },
      { from: '01:00', to: '05:00', availability: 'usually' },
      { from: '12:00', to: '13:00', availability: 'always' },
    ] as const;

    expect(slotAvailability(normalise(rows))).toEqual(slotAvailability(rows));
  });
});

describe('editing rows', () => {
  const rows = normalise([
    { from: '08:00', to: '09:00', availability: 'always' },
    { from: '18:00', to: '20:00', availability: 'usually' },
  ]);

  it('adds a stretch after the others, even one that starts earlier', () => {
    expect(addRow(rows, { from: '06:00', to: '07:00', availability: 'always' })).toEqual([
      { from: '08:00', to: '09:00', availability: 'always' },
      { from: '18:00', to: '20:00', availability: 'usually' },
      { from: '06:00', to: '07:00', availability: 'always' },
    ]);
  });

  it('adds a stretch that overlaps another without changing it', () => {
    expect(addRow(rows, { from: '19:00', to: '21:00', availability: 'always' })).toEqual([
      { from: '08:00', to: '09:00', availability: 'always' },
      { from: '18:00', to: '20:00', availability: 'usually' },
      { from: '19:00', to: '21:00', availability: 'always' },
    ]);
  });

  it('changes a row in its place, keeping a later row the new stretch covers, which still counts', () => {
    const changed = updateRow(rows, 0, { from: '08:00', to: '22:00', availability: 'always' });

    expect(changed).toEqual([
      { from: '08:00', to: '22:00', availability: 'always' },
      { from: '18:00', to: '20:00', availability: 'usually' },
    ]);
    expect(normalise(changed)).toEqual([
      { from: '08:00', to: '18:00', availability: 'always' },
      { from: '18:00', to: '20:00', availability: 'usually' },
      { from: '20:00', to: '22:00', availability: 'always' },
    ]);
  });

  it('removes a row by its position', () => {
    expect(removeRow(rows, 0)).toEqual([{ from: '18:00', to: '20:00', availability: 'usually' }]);
  });

  it('ignores a position that has no row', () => {
    expect(removeRow(rows, 5)).toEqual(rows);
    expect(updateRow(rows, -1, { from: '10:00', to: '11:00', availability: 'always' })).toEqual(
      rows,
    );
  });
});

describe('tooShortRows', () => {
  it('reports the position of a stretch shorter than 30 minutes', () => {
    const rows = normalise([
      { from: '08:00', to: '08:25', availability: 'always' },
      { from: '18:00', to: '19:00', availability: 'always' },
    ]);

    expect(tooShortRows(rows)).toEqual([0]);
  });

  it('accepts a stretch of exactly 30 minutes', () => {
    expect(tooShortRows([{ from: '08:00', to: '08:30', availability: 'usually' }])).toEqual([]);
  });

  it('does not report a short stretch that adds to a neighbour at another availability', () => {
    const rows = normalise([
      { from: '18:00', to: '18:20', availability: 'always' },
      { from: '18:20', to: '18:40', availability: 'usually' },
    ]);

    expect(tooShortRows(rows)).toEqual([]);
  });

  it('reports rows by their place as entered, not sorted', () => {
    const rows = [
      { from: '18:00', to: '19:00', availability: 'always' },
      { from: '08:00', to: '08:25', availability: 'always' },
    ] as const;

    expect(tooShortRows(rows)).toEqual([1]);
  });

  it('does not report a short row inside a longer one it overlaps', () => {
    const rows = [
      { from: '18:00', to: '20:00', availability: 'always' },
      { from: '19:00', to: '19:10', availability: 'usually' },
    ] as const;

    expect(tooShortRows(rows)).toEqual([]);
  });

  it('reports a short stretch that runs past midnight by its whole length', () => {
    expect(tooShortRows([{ from: '23:50', to: '00:10', availability: 'always' }])).toEqual([0]);
  });

  it('agrees with the windows: a reported row yields none', () => {
    const rows = normalise([{ from: '08:00', to: '08:25', availability: 'always' }]);

    expect(tooShortRows(rows)).toEqual([0]);
    expect(slotAvailability(rows).every((slot) => slot === 'never')).toBe(true);
  });
});

describe('describeCoverage', () => {
  it('describes what a player counts for as runs of start times by availability', () => {
    const rows = [
      { from: '18:00', to: '20:30', availability: 'always' },
      { from: '20:30', to: '22:30', availability: 'usually' },
    ] as const;

    expect(describeCoverage(rows)).toEqual([
      { from: '18:00', to: '20:00', availability: 'always' },
      { from: '20:05', to: '22:00', availability: 'usually' },
    ]);
  });

  it('is empty when the player counts for nothing', () => {
    expect(describeCoverage([])).toEqual([]);
    expect(describeCoverage([{ from: '08:00', to: '08:25', availability: 'always' }])).toEqual([]);
  });

  it('wraps a run of start times past midnight', () => {
    expect(describeCoverage([{ from: '22:00', to: '02:00', availability: 'usually' }])).toEqual([
      { from: '22:00', to: '01:30', availability: 'usually' },
    ]);
  });

  it('describes a whole day as one run', () => {
    expect(describeCoverage([{ from: '00:00', to: '00:00', availability: 'always' }])).toEqual([
      { from: '00:00', to: '23:55', availability: 'always' },
    ]);
  });

  it('describes a single start time as a run from and to the same time', () => {
    expect(describeCoverage([{ from: '10:00', to: '10:35', availability: 'always' }])).toEqual([
      { from: '10:00', to: '10:05', availability: 'always' },
    ]);
  });
});

describe('Row and Rows schemas', () => {
  const decodeRows = Schema.decodeUnknownSync(Rows);

  it('decodes a list of rows as entered', () => {
    const rows = [
      { from: '18:00', to: '20:30', availability: 'always' },
      { from: '22:00', to: '02:00', availability: 'usually' },
    ];

    expect(decodeRows(rows)).toEqual(rows);
  });

  it('round-trips through JSON', () => {
    const rows = [{ from: '00:05', to: '23:55', availability: 'always' }];
    const encoded = Schema.encodeSync(Rows)(decodeRows(rows));

    expect(decodeRows(JSON.parse(JSON.stringify(encoded)))).toEqual(rows);
  });

  it.each(['24:00', '12:03', '9:00', '12:60', '', '12:00:00', 'noon'])(
    'rejects %j as a time',
    (time) => {
      expect(() =>
        Schema.decodeUnknownSync(Row)({ from: time, to: '10:00', availability: 'always' }),
      ).toThrow();
      expect(() =>
        Schema.decodeUnknownSync(Row)({ from: '10:00', to: time, availability: 'always' }),
      ).toThrow();
    },
  );

  it('accepts the first and last five-minute marks of the day', () => {
    expect(
      Schema.decodeUnknownSync(Row)({ from: '00:00', to: '23:55', availability: 'usually' }),
    ).toEqual({ from: '00:00', to: '23:55', availability: 'usually' });
  });

  it.each(['never', 'sometimes', '', 2])('rejects %j as an availability', (availability) => {
    expect(() =>
      Schema.decodeUnknownSync(Row)({ from: '10:00', to: '11:00', availability }),
    ).toThrow();
  });

  it('rejects a row with a missing field', () => {
    expect(() => Schema.decodeUnknownSync(Row)({ from: '10:00', to: '11:00' })).toThrow();
  });

  it('allows up to 24 rows and rejects more', () => {
    const row = { from: '10:00', to: '11:00', availability: 'always' };

    expect(MAX_ROWS).toBe(24);
    expect(decodeRows(Array.from({ length: 24 }, () => row))).toHaveLength(24);
    expect(() => decodeRows(Array.from({ length: 25 }, () => row))).toThrow();
  });
});

describe('cellAvailability', () => {
  it('derives one availability for each of the 288 five-minute cells of the local day', () => {
    const cells = cellAvailability([{ from: '18:00', to: '20:30', availability: 'usually' }]);

    expect(cells).toHaveLength(SLOTS_PER_DAY);
    expect(cells[parseTime('17:55') / 5]).toBe('never');
    expect(cells[parseTime('18:00') / 5]).toBe('usually');
    expect(cells[parseTime('20:25') / 5]).toBe('usually');
    expect(cells[parseTime('20:30') / 5]).toBe('never');
  });

  it('wraps past midnight and lets later rows replace earlier ones', () => {
    const cells = cellAvailability([
      { from: '22:00', to: '02:00', availability: 'usually' },
      { from: '23:00', to: '00:00', availability: 'always' },
    ]);

    expect(cells[parseTime('22:55') / 5]).toBe('usually');
    expect(cells[parseTime('23:00') / 5]).toBe('always');
    expect(cells[parseTime('00:00') / 5]).toBe('usually');
    expect(cells[parseTime('02:00') / 5]).toBe('never');
  });
});

describe('suggestRow', () => {
  it('suggests two hours of Always from 18:00 when that evening is free', () => {
    expect(suggestRow([])).toEqual({ from: '18:00', to: '20:00', availability: 'always' });
  });

  it('suggests the middle of the largest gap when the usual evening is taken', () => {
    const rows = [{ from: '17:00', to: '21:00', availability: 'usually' }] as const;
    // The largest gap is 21:00 to 17:00 the next day: 20 hours, so the two hours in its middle, 06:00 to 08:00.
    expect(suggestRow(rows)).toEqual({ from: '06:00', to: '08:00', availability: 'always' });
  });

  it('fits a gap smaller than two hours', () => {
    const rows = [
      { from: '00:00', to: '18:00', availability: 'always' },
      { from: '19:00', to: '00:00', availability: 'always' },
    ] as const;
    expect(suggestRow(rows)).toEqual({ from: '18:00', to: '19:00', availability: 'always' });
  });

  it('suggests nothing when the whole day is taken', () => {
    expect(suggestRow([{ from: '00:00', to: '00:00', availability: 'always' }])).toBeNull();
  });
});
