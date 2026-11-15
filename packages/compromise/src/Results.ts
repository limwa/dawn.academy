import * as Schema from 'effect/Schema';

import { RowAvailability, type Row } from './Availability.js';
import {
  alternatives,
  describePair,
  type Member,
  rankPairs,
  type RankedPair,
  type Responder,
  slotCounts,
  tieRuns,
} from './Selection.js';
import {
  disabledSlots,
  NoteDirection,
  type SlotRuleInput,
  resolveSlotRules,
  type SlotRuling,
} from './SlotRules.js';
import { nextClockChange, utcSlotAvailability } from './TimeZone.js';

/**
 * What the poll creator's results screen shows, computed from the stored responses for one day.
 * Nothing here is ever stored: every request computes it again, for the date it is asked on.
 *
 * Times are slot indices (0 to 287, the slot starting `index * 5` minutes past 00:00 UTC), never
 * formatted strings, so the screen can show them in UTC or in the viewer's local time.
 */

/** A run of consecutive start times, both ends included. `from` is after `to` when it wraps past midnight. */
export const SlotRange = Schema.Struct({ from: Schema.Number, to: Schema.Number });
export type SlotRange = typeof SlotRange.Type;

/** A player counted at a hunt, with the availability they count at there. */
export const GroupMember = Schema.Struct({ name: Schema.String, availability: RowAvailability });
export type GroupMember = typeof GroupMember.Type;

/** A slot note on a selected schedule: on some days the hunt starts earlier or later, at `time` (a UTC slot index). */
export const ScheduleNote = Schema.Struct({ direction: NoteDirection, time: Schema.Number });
export type ScheduleNote = typeof ScheduleNote.Type;

/**
 * One pair of schedules, with every number about it and nothing that names a player. A view for
 * someone who must not see names is this, without `groups`.
 */
export const PairSummary = Schema.Struct({
  /** BT1, the earlier slot in the UTC day. */
  bt1: Schema.Number,
  /** BT2. */
  bt2: Schema.Number,
  /** Expected attendance: Always counts 1, Usually 0.5, each player once at their better slot. */
  attendance: Schema.Number,
  /** How many players count as Always at their better slot. */
  always: Schema.Number,
  /** How far expected attendance is below the best pair. 0 for the best. */
  belowBest: Schema.Number,
  /** The runs of start times that tie with each hunt when the other stays put. */
  ties: Schema.Struct({ bt1: SlotRange, bt2: SlotRange }),
  /** How many players are in each group. */
  counts: Schema.Struct({
    bt1Only: Schema.Number,
    bt2Only: Schema.Number,
    flexible: Schema.Number,
    neither: Schema.Number,
  }),
  /**
   * Whether a hunt brings nobody the other does not: nobody is available only there. Either hunt
   * can be the one, as BT1 is only the earlier one.
   */
  addsNobody: Schema.Struct({ bt1: Schema.Boolean, bt2: Schema.Boolean }),
  /** The slot note of each schedule's start, or `null` when its slot has none. */
  notes: Schema.Struct({
    bt1: Schema.NullOr(ScheduleNote),
    bt2: Schema.NullOr(ScheduleNote),
  }),
});
export type PairSummary = typeof PairSummary.Type;

/** A pair of schedules with who can come: what the poll creator sees. */
export const PairView = Schema.Struct({
  ...PairSummary.fields,
  groups: Schema.Struct({
    bt1Only: Schema.Array(GroupMember),
    bt2Only: Schema.Array(GroupMember),
    flexible: Schema.Array(GroupMember),
    /** Never at both: only the name, as there is no availability to show. */
    neither: Schema.Array(Schema.String),
  }),
});
export type PairView = typeof PairView.Type;

/** The Always and Usually players of one slot: one bar of the chart. */
export const SlotCount = Schema.Struct({ always: Schema.Number, usually: Schema.Number });
export type SlotCount = typeof SlotCount.Type;

/** What the search found. */
export const Selected = Schema.Struct({
  /** One entry per slot, 288 in all. */
  slots: Schema.Array(SlotCount),
  /** The slots no schedule can use, in order. */
  disabled: Schema.Array(Schema.Number),
  /** The best pair first, then up to four alternatives that differ meaningfully from it and each other. */
  options: Schema.Array(PairView),
});
export type Selected = typeof Selected.Type;

export const Results = Schema.Struct({
  /** The UTC day the results are computed for, as `YYYY-MM-DD`. */
  date: Schema.String,
  /** How many names the roster has. */
  rosterSize: Schema.Number,
  /** How many of them responded. */
  responseCount: Schema.Number,
  /**
   * The instant of the earliest clock change among the respondents, as an ISO string: the results
   * hold until the date it falls on. `null` when nobody's clocks change.
   */
  validUntil: Schema.NullOr(Schema.String),
  /** The names with no response, in roster order. */
  noResponse: Schema.Array(Schema.String),
  /** `null` while there is nothing to select: nobody responded, or no valid pair is left. */
  selection: Schema.NullOr(Selected),
});
export type Results = typeof Results.Type;

/** What the search found, for someone who must not see names: the same, with options that hold only counts. */
export const PlayerSelected = Schema.Struct({
  ...Selected.fields,
  options: Schema.Array(PairSummary),
});
export type PlayerSelected = typeof PlayerSelected.Type;

/**
 * The results as players see them once the poll is closed. Every option is a `PairSummary`, so no
 * name of a player who responded exists in this type. Only `noResponse` holds names: players
 * already see who has responded, so who has not adds nothing new.
 */
export const PlayerResults = Schema.Struct({
  ...Results.fields,
  selection: Schema.NullOr(PlayerSelected),
});
export type PlayerResults = typeof PlayerResults.Type;

/**
 * Drops the names from results. Each field of an option is copied by name rather than dropping
 * `groups` from a spread, so a field added to `PairView` later reaches players only on purpose.
 */
export const forPlayers = (results: Results): PlayerResults => ({
  ...results,
  selection:
    results.selection === null
      ? null
      : {
          ...results.selection,
          options: results.selection.options.map(
            ({ bt1, bt2, attendance, always, belowBest, ties, counts, addsNobody, notes }) => ({
              bt1,
              bt2,
              attendance,
              always,
              belowBest,
              ties,
              counts,
              addsNobody,
              notes,
            }),
          ),
        },
});

/** A stored response, as the results need it. */
export interface ResultsResponse {
  readonly entryId: string;
  readonly rows: ReadonlyArray<Row>;
  readonly timeZone: string;
}

export interface ResultsInput {
  /** In roster order. */
  readonly roster: ReadonlyArray<{ readonly id: string; readonly name: string }>;
  /** At most one per roster entry. An entry nobody on the roster has is ignored. */
  readonly responses: ReadonlyArray<ResultsResponse>;
  /** The poll's slot rules: they say which slots no schedule can use, and which carry a note. */
  readonly rules: ReadonlyArray<SlotRuleInput>;
  /** Results are for the UTC day of this instant. */
  readonly now: Date;
}

const noteOf = (ruling: SlotRuling | undefined): ScheduleNote | null =>
  ruling?._tag === 'Note' ? { direction: ruling.direction, time: ruling.time } : null;

const viewOf = (
  responders: ReadonlyArray<Responder>,
  disabled: ReadonlySet<number>,
  resolved: ReadonlyArray<SlotRuling | undefined>,
  names: ReadonlyMap<string, string>,
  pair: RankedPair,
  belowBest: number,
): PairView => {
  const nameOf = (id: string): string => names.get(id) ?? id;
  const named = (members: ReadonlyArray<Member>): ReadonlyArray<GroupMember> =>
    members.map(({ id, availability }) => ({ name: nameOf(id), availability }));
  const groups = describePair(responders, pair.bt1, pair.bt2);
  return {
    bt1: pair.bt1,
    bt2: pair.bt2,
    attendance: pair.attendance,
    always: pair.always,
    belowBest,
    ties: tieRuns(responders, disabled, pair.bt1, pair.bt2),
    counts: {
      bt1Only: groups.bt1Only.length,
      bt2Only: groups.bt2Only.length,
      flexible: groups.flexible.length,
      neither: groups.neither.length,
    },
    addsNobody: groups.addsNobody,
    notes: { bt1: noteOf(resolved[pair.bt1]), bt2: noteOf(resolved[pair.bt2]) },
    groups: {
      bt1Only: named(groups.bt1Only),
      bt2Only: named(groups.bt2Only),
      flexible: named(groups.flexible),
      neither: groups.neither.map(nameOf),
    },
  };
};

/**
 * The results of a poll on the day of `now`: each respondent's free time is read on their own
 * clock for that day, every valid pair of slots is searched, and the best pair and the
 * alternatives are described.
 *
 * Only players who responded take part; a roster name without a response counts for nothing and
 * is listed apart.
 */
export const computeResults = ({ roster, responses, rules, now }: ResultsInput): Results => {
  const disabled = disabledSlots(rules);
  const resolved = resolveSlotRules(rules);
  const names = new Map(roster.map(({ id, name }) => [id, name]));
  const responded = responses.filter(({ entryId }) => names.has(entryId));
  const respondedIds = new Set(responded.map(({ entryId }) => entryId));

  const responders: ReadonlyArray<Responder> = responded.map(({ entryId, rows, timeZone }) => ({
    id: entryId,
    slots: utcSlotAvailability(rows, timeZone, now),
  }));

  const ranked = responders.length === 0 ? [] : rankPairs(responders, disabled);
  const best = ranked[0];
  const options =
    best === undefined
      ? []
      : [
          viewOf(responders, disabled, resolved, names, best, 0),
          ...alternatives(ranked).map((option) =>
            viewOf(responders, disabled, resolved, names, option, option.belowBest),
          ),
        ];

  const change = nextClockChange(
    responded.map(({ timeZone }) => timeZone),
    now,
  );

  return {
    date: now.toISOString().slice(0, 10),
    rosterSize: roster.length,
    responseCount: responded.length,
    validUntil: change === undefined ? null : change.toISOString(),
    noResponse: roster.filter(({ id }) => !respondedIds.has(id)).map(({ name }) => name),
    selection:
      best === undefined
        ? null
        : {
            slots: slotCounts(responders),
            disabled: [...disabled].toSorted((a, b) => a - b),
            options,
          },
  };
};
