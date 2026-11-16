import { Schema } from 'effect';

/** Minutes in one cell of the day: the granularity of times and slots. */
export const SLOT_MINUTES = 5;

/** Number of candidate windows in a day, one starting every five minutes. */
export const SLOTS_PER_DAY = 288;

/** How many five-minute cells make up a 30-minute window. */
const WINDOW_CELLS = 6;

/** The most rows a response may hold. */
export const MAX_ROWS = 24;

/** What a player counts as for one window. */
export type Availability = 'always' | 'usually' | 'never';

/** A time of day on the 24-hour clock, to five minutes, as `HH:MM` (`00:00` to `23:55`). */
export const Time = Schema.String.check(Schema.isPattern(/^([01]\d|2[0-3]):[0-5][05]$/));
export type Time = typeof Time.Type;

/** The availability of a stretch of free time a player enters. */
export const RowAvailability = Schema.Literals(['always', 'usually']);
export type RowAvailability = typeof RowAvailability.Type;

/**
 * A stretch of free time, as entered, on the player's local clock. A `to` at
 * or before `from` runs past midnight.
 */
export const Row = Schema.Struct({ from: Time, to: Time, availability: RowAvailability });
export type Row = typeof Row.Type;

/** A response's rows, at most {@link MAX_ROWS}. Overlap is allowed: see {@link normalise}. */
export const Rows = Schema.Array(Row).check(Schema.isMaxLength(MAX_ROWS));
export type Rows = typeof Rows.Type;

const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** Minutes since midnight for an `HH:MM` time. */
export const parseTime = (time: Time): number => {
  const [h, m] = time.split(':').map(Number);
  return h! * 60 + m!;
};

const cellOf = (time: Time): number => parseTime(time) / SLOT_MINUTES;

const rank = { never: 0, usually: 1, always: 2 } as const;
const availabilities = ['never', 'usually', 'always'] as const;

const cellsOf = (rows: ReadonlyArray<Row>): Uint8Array => {
  const cells = new Uint8Array(SLOTS_PER_DAY);
  for (const row of rows) {
    const start = cellOf(row.from);
    const length = mod(cellOf(row.to) - start, SLOTS_PER_DAY) || SLOTS_PER_DAY;
    for (let k = 0; k < length; k++) {
      cells[(start + k) % SLOTS_PER_DAY] = rank[row.availability];
    }
  }
  return cells;
};

/**
 * What the player counts for at each of the 288 five-minute cells of their
 * local day. Index `i` is the cell starting `i * 5` minutes past local
 * midnight.
 */
export const cellAvailability = (rows: ReadonlyArray<Row>): ReadonlyArray<Availability> =>
  Array.from(cellsOf(rows), (cell) => availabilities[cell]!);

/**
 * The availability of each of the 288 windows of the player's local day. Index
 * `i` is the window starting at `i * 5` minutes past local midnight. The
 * weakest availability across the window's 30 minutes wins.
 */
export const slotAvailability = (rows: ReadonlyArray<Row>): ReadonlyArray<Availability> => {
  const cells = cellsOf(rows);
  return Array.from({ length: SLOTS_PER_DAY }, (_, i) => {
    let weakest = 2;
    for (let k = 0; k < WINDOW_CELLS; k++) {
      weakest = Math.min(weakest, cells[(i + k) % SLOTS_PER_DAY]!);
    }
    return availabilities[weakest]!;
  });
};

/** Minutes since midnight to `HH:MM`, wrapping around the clock. */
export const formatTime = (minutes: number): Time => {
  const m = mod(minutes, 24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

interface Run {
  readonly start: number;
  readonly length: number;
  readonly value: number;
}

/**
 * Maximal runs of equal non-zero values around the circular day, sorted by
 * start. A run may wrap past the end of the array.
 */
const circularRuns = (values: ArrayLike<number>): ReadonlyArray<Run> => {
  const first = values[0]!;
  if (Array.from({ length: SLOTS_PER_DAY }, (_, i) => values[i]).every((v) => v === first)) {
    return first === 0 ? [] : [{ start: 0, length: SLOTS_PER_DAY, value: first }];
  }
  let begin = 0;
  while (values[begin] === values[mod(begin - 1, SLOTS_PER_DAY)]) begin++;
  const runs: Run[] = [];
  for (let offset = 0; offset < SLOTS_PER_DAY;) {
    const start = (begin + offset) % SLOTS_PER_DAY;
    let length = 1;
    while (
      offset + length < SLOTS_PER_DAY &&
      values[(start + length) % SLOTS_PER_DAY] === values[start]
    ) {
      length++;
    }
    if (values[start]) runs.push({ start, length, value: values[start]! });
    offset += length;
  }
  return runs.toSorted((a, b) => a.start - b.start);
};

/**
 * Rows that never overlap: later rows replace what they cover, adjacent or
 * overlapping stretches at the same availability merge, and the result is sorted by
 * From. A stretch that runs past midnight stays one row. A whole day is
 * written as `00:00` to `00:00`.
 */
export const normalise = (rows: ReadonlyArray<Row>): ReadonlyArray<Row> =>
  circularRuns(cellsOf(rows)).map(({ start, length, value }) => ({
    from: formatTime(start * SLOT_MINUTES),
    to: formatTime((start + length) * SLOT_MINUTES),
    availability: availabilities[value] as RowAvailability,
  }));

/*
 * The edits below keep the rows as entered: in the order they were added, and overlapping where the
 * player made them overlap, so that no edit takes away a row the player did not touch. Where rows
 * overlap, the later one counts, as in `normalise`, which the server applies when it stores them.
 */

/** Adds a stretch of free time after the others. */
export const addRow = (rows: ReadonlyArray<Row>, row: Row): ReadonlyArray<Row> => [...rows, row];

/**
 * Changes the row at `index` to `row`, keeping its place and every other row, including those the
 * new stretch covers. A position with no row changes nothing.
 */
export const updateRow = (rows: ReadonlyArray<Row>, index: number, row: Row): ReadonlyArray<Row> =>
  rows.map((current, i) => (i === index ? row : current));

/** Removes the row at `index`. A position with no row changes nothing. */
export const removeRow = (rows: ReadonlyArray<Row>, index: number): ReadonlyArray<Row> =>
  rows.filter((_, i) => i !== index);

/**
 * Positions in `rows` of the rows too short to fit a 30-minute
 * hunt. A row is too short when the free time it belongs to, counting
 * neighbouring and overlapping rows at any availability, is under 30 minutes, so it yields no
 * window.
 */
export const tooShortRows = (rows: ReadonlyArray<Row>): ReadonlyArray<number> => {
  const blocks = circularRuns(cellsOf(rows).map((cell) => (cell > 0 ? 1 : 0)));
  const blockOf = (cell: number): Run | undefined =>
    blocks.find((block) => mod(cell - block.start, SLOTS_PER_DAY) < block.length);
  return rows.flatMap((row, index) =>
    (blockOf(cellOf(row.from))?.length ?? 0) < WINDOW_CELLS ? [index] : [],
  );
};

/** A run of consecutive window start times at one availability, both ends included. */
export interface StartRun {
  readonly from: Time;
  readonly to: Time;
  readonly availability: RowAvailability;
}

/**
 * What a player counts for, as runs of window start times by availability, sorted by
 * start. A run may wrap past midnight. Empty when the player counts as never
 * all day.
 */
export const describeCoverage = (rows: ReadonlyArray<Row>): ReadonlyArray<StartRun> =>
  circularRuns(slotAvailability(rows).map((slot) => rank[slot])).map(
    ({ start, length, value }) => ({
      from: formatTime(start * SLOT_MINUTES),
      to: formatTime((start + length - 1) * SLOT_MINUTES),
      availability: availabilities[value] as RowAvailability,
    }),
  );

/**
 * A stretch to offer when the player adds one: two hours of Always from 18:00, or, when that
 * evening is taken, two hours in the middle of the largest gap. Null when no time is free.
 */
export const suggestRow = (rows: ReadonlyArray<Row>): Row | null => {
  const cells = cellsOf(rows);
  const length = (2 * 60) / SLOT_MINUTES;
  const start = (18 * 60) / SLOT_MINUTES;
  if (cells[start] === 0 && cells[start + length - 1] === 0) {
    return { from: '18:00', to: '20:00', availability: 'always' };
  }
  const gaps = circularRuns(cells.map((cell) => (cell === 0 ? 1 : 0)));
  const largest = gaps.reduce<Run | undefined>(
    (best, gap) => (best === undefined || gap.length > best.length ? gap : best),
    undefined,
  );
  if (largest === undefined) return null;
  const fitting = Math.min(length, largest.length);
  const from = (largest.start + Math.max(0, (largest.length - fitting) >> 1)) % SLOTS_PER_DAY;
  return {
    from: formatTime(from * SLOT_MINUTES),
    to: formatTime((from + fitting) * SLOT_MINUTES),
    availability: 'always',
  };
};
