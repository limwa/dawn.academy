import * as Schema from 'effect/Schema';

import type { Row } from './Availability.js';
import { formatTime, parseTime, SLOT_MINUTES, SLOTS_PER_DAY } from './Availability.js';
import { utcOffsetMinutes, utcSlotAvailability } from './TimeZone.js';

/*
 * Slot rules (spec 3.4): the poll creator's instructions over ranges of slot start times in UTC.
 *
 * A rule either disables its slots or attaches a slot note: one of two presets, "on some days this
 * hunt starts earlier / later, at HH:MM". Notes are information for people and never affect the
 * selection. Everything here is in UTC and in slot indices (0 to 287, the slot starting
 * `index * 5` minutes past 00:00 UTC), so a rule is the same for every viewer; the screens turn
 * the indices into the viewer's clock.
 */

/** The most rules a poll holds. */
export const MAX_SLOT_RULES = 15;

/** A slot start time of the UTC day: the index of a 5-minute mark. */
const SlotIndex = Schema.Number.check(
  Schema.isInt(),
  Schema.isBetween({ minimum: 0, maximum: SLOTS_PER_DAY - 1 }),
);

/**
 * A range of slot start times, both ends included. `from` is after `to` when the range wraps past
 * midnight. A single slot has `from` equal to `to`.
 */
const range = { from: SlotIndex, to: SlotIndex } as const;

/** A rule that rules its slots out: no schedule can start there. */
export const DisableInput = Schema.TaggedStruct('Disable', range);

/** Which way a note says a hunt moves. */
export const NoteDirection = Schema.Literals(['earlier', 'later']);
export type NoteDirection = typeof NoteDirection.Type;

/**
 * A preset remark: "on some days, this hunt starts earlier / later, at `time`". `time` is a UTC
 * 5-minute mark, as a slot index, outside the rule's own range.
 */
export const NoteInput = Schema.TaggedStruct('Note', {
  ...range,
  direction: NoteDirection,
  time: SlotIndex,
});

/** A rule as the poll creator sends it. The server stamps the time it was added, so none comes from here. */
export const SlotRuleInput = Schema.Union([DisableInput, NoteInput]);
export type SlotRuleInput = typeof SlotRuleInput.Type;

/** A rule as stored: with the time it was added, in milliseconds since the epoch. */
export const SlotRule = Schema.Union([
  Schema.TaggedStruct('Disable', { ...range, addedAt: Schema.Number }),
  Schema.TaggedStruct('Note', {
    ...range,
    direction: NoteDirection,
    time: SlotIndex,
    addedAt: Schema.Number,
  }),
]);
export type SlotRule = typeof SlotRule.Type;

/** The rules of a poll, in the order the poll creator listed them. */
export const SlotRules = Schema.Array(SlotRule);

/** Why a list of slot rules was refused. `position` counts from 0 in the list sent. */
export const SlotRuleProblem = Schema.Union([
  Schema.TaggedStruct('TooManySlotRules', { count: Schema.Number, max: Schema.Number }),
  Schema.TaggedStruct('InvalidSlotRule', { position: Schema.Number }),
  Schema.TaggedStruct('NoteTimeInsideRange', { position: Schema.Number }),
]);
export type SlotRuleProblem = typeof SlotRuleProblem.Type;

export type SlotRulesResult =
  | { readonly _tag: 'Valid' }
  | { readonly _tag: 'Invalid'; readonly problems: ReadonlyArray<SlotRuleProblem> };

/** Whether `slot` lies in the range from `from` to `to`, both ends included, wrapping past midnight. */
export const slotInRange = (slot: number, from: number, to: number): boolean =>
  from <= to ? slot >= from && slot <= to : slot >= from || slot <= to;

const isSlot = (value: number): boolean =>
  Number.isInteger(value) && value >= 0 && value < SLOTS_PER_DAY;

/**
 * The one set of rules for a list of slot rules, run by the browser for live feedback and by the
 * server again. At most 15 rules, each over real slots, and a note's time a 5-minute mark outside
 * the rule's own range. Nothing else is checked: the game's limit of 25 minutes on bringing a hunt
 * forward is deliberately not enforced.
 */
export const validateSlotRules = (rules: ReadonlyArray<SlotRuleInput>): SlotRulesResult => {
  const problems: Array<SlotRuleProblem> = [];
  if (rules.length > MAX_SLOT_RULES) {
    problems.push({ _tag: 'TooManySlotRules', count: rules.length, max: MAX_SLOT_RULES });
  }
  rules.forEach((rule, position) => {
    const slots = rule._tag === 'Note' ? [rule.from, rule.to, rule.time] : [rule.from, rule.to];
    if (!slots.every(isSlot)) {
      problems.push({ _tag: 'InvalidSlotRule', position });
    } else if (rule._tag === 'Note' && slotInRange(rule.time, rule.from, rule.to)) {
      problems.push({ _tag: 'NoteTimeInsideRange', position });
    }
  });
  return problems.length === 0 ? { _tag: 'Valid' } : { _tag: 'Invalid', problems };
};

/** What the one rule of a slot says. `rule` is the position of that rule in the list. */
export type SlotRuling =
  | { readonly _tag: 'Disabled'; readonly rule: number }
  | {
      readonly _tag: 'Note';
      readonly rule: number;
      readonly direction: NoteDirection;
      readonly time: number;
    };

/** A run of slot start times, both ends included. `from` is after `to` when it wraps past midnight. */
export interface StartRange {
  readonly from: number;
  readonly to: number;
}

/** What one rule says about some hunts of a row, and the start times of those hunts. */
export type RowRuling = SlotRuling & { readonly starts: ReadonlyArray<StartRange> };

/**
 * The rule of each of the 288 slots, or undefined for a slot no rule covers. A slot gets at most
 * one rule. Where a disabling range and a note range overlap, disabled wins. Where two notes
 * overlap, the one listed first wins, so the same list always means the same thing.
 */
export const resolveSlotRules = (
  rules: ReadonlyArray<SlotRuleInput>,
): ReadonlyArray<SlotRuling | undefined> => {
  const resolved: Array<SlotRuling | undefined> = Array.from(
    { length: SLOTS_PER_DAY },
    () => undefined,
  );
  rules.forEach((rule, position) => {
    for (let slot = 0; slot < SLOTS_PER_DAY; slot++) {
      if (!slotInRange(slot, rule.from, rule.to)) continue;
      const current = resolved[slot];
      if (rule._tag === 'Disable') {
        if (current?._tag !== 'Disabled') resolved[slot] = { _tag: 'Disabled', rule: position };
      } else if (current === undefined) {
        resolved[slot] = {
          _tag: 'Note',
          rule: position,
          direction: rule.direction,
          time: rule.time,
        };
      }
    }
  });
  return resolved;
};

/** The slots no schedule can use. */
export const disabledSlots = (rules: ReadonlyArray<SlotRuleInput>): ReadonlySet<number> =>
  new Set(
    resolveSlotRules(rules).flatMap((ruling, slot) => (ruling?._tag === 'Disabled' ? [slot] : [])),
  );

const sameContent = (a: SlotRuleInput, b: SlotRuleInput): boolean =>
  a._tag === b._tag &&
  a.from === b.from &&
  a.to === b.to &&
  (a._tag !== 'Note' || (b._tag === 'Note' && a.direction === b.direction && a.time === b.time));

/**
 * For each rule of a new list, the position of the stored rule it leaves as it was, or undefined
 * for a rule that is new or changed. Each stored rule is matched at most once, so a copy of it
 * counts as new.
 */
export const matchStoredRules = (
  stored: ReadonlyArray<SlotRuleInput>,
  incoming: ReadonlyArray<SlotRuleInput>,
): ReadonlyArray<number | undefined> => {
  const claimed = new Set<number>();
  return incoming.map((rule) => {
    const at = stored.findIndex(
      (candidate, position) => !claimed.has(position) && sameContent(candidate, rule),
    );
    if (at === -1) return undefined;
    claimed.add(at);
    return at;
  });
};

/**
 * The stored form of a list the poll creator sent. A rule identical to one already stored keeps
 * the time it was added, wherever it moved in the list. A new or changed rule is stamped `now`.
 */
export const stampRules = (
  stored: ReadonlyArray<SlotRule>,
  incoming: ReadonlyArray<SlotRuleInput>,
  now: number,
): ReadonlyArray<SlotRule> =>
  matchStoredRules(stored, incoming).map((at, position): SlotRule => ({
    ...incoming[position]!,
    addedAt: at === undefined ? now : stored[at]!.addedAt,
  }));

/** A stored rule without the time it was added. */
export const withoutTime = (rule: SlotRule): SlotRuleInput => {
  const { addedAt: _addedAt, ...input } = rule;
  return input;
};

/**
 * How many players answered before a rule existed: those whose response was last changed before it
 * was added. A player who changed their response since has seen the rule.
 */
export const answeredBefore = (addedAt: number, lastChangedAt: ReadonlyArray<number>): number =>
  lastChangedAt.filter((changed) => changed < addedAt).length;

const MINUTES_PER_DAY = 24 * 60;

const mod = (a: number, n: number): number => ((a % n) + n) % n;

/**
 * Minutes past local midnight of a UTC slot, on the clock of `timeZone` on the UTC day of `date`.
 * Rules are fixed in UTC, so what a player reads moves when their clocks change.
 */
export const localMinutesOf = (slot: number, timeZone: string, date: Date): number =>
  (((slot * SLOT_MINUTES + utcOffsetMinutes(timeZone, date)) % MINUTES_PER_DAY) + MINUTES_PER_DAY) %
  MINUTES_PER_DAY;

/** How far past its end a row can still start a hunt: a hunt lasts 30 minutes, a start is a 5-minute mark. */
const HUNT_OVERHANG_MINUTES = 25;

/**
 * The same row, extended so that its free time reaches the last hunt that can start inside it:
 * the hunts that fit in the extended row are exactly those starting in the row.
 */
const reachOf = (row: Row): Row => {
  const length =
    (((parseTime(row.to) - parseTime(row.from)) % MINUTES_PER_DAY) + MINUTES_PER_DAY) %
      MINUTES_PER_DAY || MINUTES_PER_DAY;
  // A row that reaches nearly all the day starts hunts all day: take the whole day.
  return length + HUNT_OVERHANG_MINUTES >= MINUTES_PER_DAY
    ? { ...row, to: row.from }
    : { ...row, to: formatTime(parseTime(row.to) + HUNT_OVERHANG_MINUTES) };
};

/**
 * What the rules say about the hunts each row of a player's free time brings, one list per row, in
 * the order of `rows`. A hunt belongs to the row it starts in, and is counted only when the player
 * counts for it: its whole 30 minutes lie in free time, which may run on into the next row. Each
 * list has at most one entry for a disabling rule and one for each note, in the order the rules
 * were listed, however many hunts of the row they cover. Each entry carries the start times of the
 * hunts it is about, and a note its own time, as UTC slot indices for the screen to show on the
 * player's clock.
 */
export const rulesForRows = (
  rows: ReadonlyArray<Row>,
  timeZone: string,
  date: Date,
  rules: ReadonlyArray<SlotRuleInput>,
): ReadonlyArray<ReadonlyArray<RowRuling>> => {
  if (rules.length === 0) return rows.map(() => []);
  const resolved = resolveSlotRules(rules);
  const counted = utcSlotAvailability(rows, timeZone, date);
  const offset = utcOffsetMinutes(timeZone, date);
  return rows.map((row) => {
    const starting = utcSlotAvailability([reachOf(row)], timeZone, date);
    // However many disabling rules the hunts meet, a row says only once that a slot is disabled.
    const found = new Map<number | 'disabled', { rule: SlotRuling; starts: Array<StartRange> }>();
    // Walk the slots from the row's first start, so that the ranges come in the row's order.
    const first = mod(Math.floor((parseTime(row.from) - offset) / SLOT_MINUTES), SLOTS_PER_DAY);
    for (let step = 0; step < SLOTS_PER_DAY; step++) {
      const slot = (first + step) % SLOTS_PER_DAY;
      const ruling = resolved[slot];
      if (ruling === undefined || starting[slot] === 'never' || counted[slot] === 'never') continue;
      const key = ruling._tag === 'Disabled' ? 'disabled' : ruling.rule;
      const entry = found.get(key);
      if (entry === undefined) {
        found.set(key, { rule: ruling, starts: [{ from: slot, to: slot }] });
        continue;
      }
      if (ruling.rule < entry.rule.rule) entry.rule = ruling;
      const last = entry.starts[entry.starts.length - 1]!;
      if ((last.to + 1) % SLOTS_PER_DAY === slot) {
        entry.starts[entry.starts.length - 1] = { from: last.from, to: slot };
      } else {
        entry.starts.push({ from: slot, to: slot });
      }
    }
    return [...found.values()]
      .map(({ rule, starts }): RowRuling => ({ ...rule, starts }))
      .toSorted((x, y) => x.rule - y.rule);
  });
};
