import * as Schema from 'effect/Schema';

import { SlotRuleProblem, type SlotRuleInput, validateSlotRules } from './SlotRules.js';

export const MAX_ALLIANCE_NAME_LENGTH = 60;
export const MAX_PLAYER_NAME_LENGTH = 40;
export const MAX_ROSTER_SIZE = 100;
export const MIN_PIN_LENGTH = 4;
export const MAX_PIN_LENGTH = 8;

/** What the poll creator typed on the creation screen, before any cleaning. */
export interface PollInput {
  readonly allianceName: string;
  /** The roster pasted as one name per line. */
  readonly roster: string;
  readonly pin: string;
  /** The slot rules, added at creation or later. None when left out. */
  readonly slotRules?: ReadonlyArray<SlotRuleInput> | undefined;
}

/** Why a poll input was refused. Each problem carries what a message needs to name it. */
export const PollInputProblem = Schema.Union([
  Schema.TaggedStruct('InvalidAllianceName', { max: Schema.Number }),
  Schema.TaggedStruct('EmptyRoster', {}),
  Schema.TaggedStruct('EmptyName', {}),
  Schema.TaggedStruct('DuplicateNames', { names: Schema.Array(Schema.String) }),
  Schema.TaggedStruct('TooManyNames', { count: Schema.Number, max: Schema.Number }),
  Schema.TaggedStruct('NameTooLong', { name: Schema.String, max: Schema.Number }),
  Schema.TaggedStruct('InvalidPin', { min: Schema.Number, max: Schema.Number }),
  ...SlotRuleProblem.members,
]);
export type PollInputProblem = typeof PollInputProblem.Type;

export type PollInputResult =
  | {
      readonly _tag: 'Valid';
      readonly value: {
        readonly allianceName: string;
        readonly names: ReadonlyArray<string>;
        readonly pin: string;
        readonly slotRules: ReadonlyArray<SlotRuleInput>;
      };
    }
  | { readonly _tag: 'Invalid'; readonly problems: ReadonlyArray<PollInputProblem> };

const characterCount = (text: string): number => Array.from(text).length;

/** Splits on any line ending, trims every line and drops the blank ones. */
export const parseRoster = (roster: string): ReadonlyArray<string> =>
  roster
    .split(/\r?\n|\r/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

const duplicatesOf = (names: ReadonlyArray<string>): ReadonlyArray<string> => {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const name of names) {
    if (seen.has(name)) duplicates.add(name);
    seen.add(name);
  }
  return Array.from(duplicates);
};

const PIN_PATTERN = new RegExp(`^[0-9]{${MIN_PIN_LENGTH},${MAX_PIN_LENGTH}}$`);

const allianceNameProblems = (allianceName: string): ReadonlyArray<PollInputProblem> =>
  allianceName.length === 0 || characterCount(allianceName) > MAX_ALLIANCE_NAME_LENGTH
    ? [{ _tag: 'InvalidAllianceName', max: MAX_ALLIANCE_NAME_LENGTH }]
    : [];

const pinProblems = (pin: string): ReadonlyArray<PollInputProblem> =>
  PIN_PATTERN.test(pin) ? [] : [{ _tag: 'InvalidPin', min: MIN_PIN_LENGTH, max: MAX_PIN_LENGTH }];

/** The rules for a list of slot rules, as problems of a poll input. */
export const slotRuleProblems = (
  rules: ReadonlyArray<SlotRuleInput>,
): ReadonlyArray<PollInputProblem> => {
  const result = validateSlotRules(rules);
  return result._tag === 'Valid' ? [] : result.problems;
};

/** The size and duplicate rules for a whole roster. The same rules apply to a roster that changes later. */
const rosterProblems = (names: ReadonlyArray<string>): ReadonlyArray<PollInputProblem> => {
  const problems: Array<PollInputProblem> = [];

  const duplicates = duplicatesOf(names);
  if (duplicates.length > 0) problems.push({ _tag: 'DuplicateNames', names: duplicates });

  if (names.length > MAX_ROSTER_SIZE) {
    problems.push({ _tag: 'TooManyNames', count: names.length, max: MAX_ROSTER_SIZE });
  }

  for (const name of names) {
    if (characterCount(name) > MAX_PLAYER_NAME_LENGTH) {
      problems.push({ _tag: 'NameTooLong', name, max: MAX_PLAYER_NAME_LENGTH });
    }
  }
  return problems;
};

/**
 * The one set of rules for a new poll. The browser runs it for live feedback and the
 * server runs it again, so the two cannot disagree.
 */
export const validatePollInput = (input: PollInput): PollInputResult => {
  const allianceName = input.allianceName.trim();
  const names = parseRoster(input.roster);
  const slotRules = input.slotRules ?? [];
  const problems: Array<PollInputProblem> = [
    ...allianceNameProblems(allianceName),
    ...(names.length === 0 ? [{ _tag: 'EmptyRoster' } as const] : []),
    ...rosterProblems(names),
    ...pinProblems(input.pin),
    ...slotRuleProblems(slotRules),
  ];

  return problems.length > 0
    ? { _tag: 'Invalid', problems }
    : { _tag: 'Valid', value: { allianceName, names, pin: input.pin, slotRules } };
};

/** What the poll creator can change on a poll's settings. */
export interface PollSettings {
  readonly allianceName: string;
  readonly pin: string;
}

export type PollSettingsResult =
  | { readonly _tag: 'Valid'; readonly value: PollSettings }
  | { readonly _tag: 'Invalid'; readonly problems: ReadonlyArray<PollInputProblem> };

/** The creation rules for the alliance name and the PIN, applied again when they are changed. */
export const validateSettings = (input: PollSettings): PollSettingsResult => {
  const allianceName = input.allianceName.trim();
  const problems = [...allianceNameProblems(allianceName), ...pinProblems(input.pin)];
  return problems.length > 0
    ? { _tag: 'Invalid', problems }
    : { _tag: 'Valid', value: { allianceName, pin: input.pin } };
};

export type RosterNameResult =
  | { readonly _tag: 'Valid'; readonly name: string }
  | { readonly _tag: 'Invalid'; readonly problems: ReadonlyArray<PollInputProblem> };

/**
 * The creation rules for one name being added to a roster, or replacing another name. `others` is
 * every name the roster keeps besides this one. The name is trimmed, as a pasted line is.
 */
export const validateRosterName = (
  others: ReadonlyArray<string>,
  name: string,
): RosterNameResult => {
  const trimmed = name.trim();
  if (trimmed.length === 0) return { _tag: 'Invalid', problems: [{ _tag: 'EmptyName' }] };
  const problems = rosterProblems([...others, trimmed]).filter(
    (problem) => problem._tag !== 'NameTooLong' || problem.name === trimmed,
  );
  return problems.length > 0 ? { _tag: 'Invalid', problems } : { _tag: 'Valid', name: trimmed };
};
