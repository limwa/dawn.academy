import * as Schema from 'effect/Schema';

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
}

/** Why a poll input was refused. Each problem carries what a message needs to name it. */
export const PollInputProblem = Schema.Union([
  Schema.TaggedStruct('InvalidAllianceName', { max: Schema.Number }),
  Schema.TaggedStruct('EmptyRoster', {}),
  Schema.TaggedStruct('DuplicateNames', { names: Schema.Array(Schema.String) }),
  Schema.TaggedStruct('TooManyNames', { count: Schema.Number, max: Schema.Number }),
  Schema.TaggedStruct('NameTooLong', { name: Schema.String, max: Schema.Number }),
  Schema.TaggedStruct('InvalidPin', { min: Schema.Number, max: Schema.Number }),
]);
export type PollInputProblem = typeof PollInputProblem.Type;

export type PollInputResult =
  | {
      readonly _tag: 'Valid';
      readonly value: {
        readonly allianceName: string;
        readonly names: ReadonlyArray<string>;
        readonly pin: string;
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

/**
 * The one set of rules for a new poll. The browser runs it for live feedback and the
 * server runs it again, so the two cannot disagree.
 */
export const validatePollInput = (input: PollInput): PollInputResult => {
  const allianceName = input.allianceName.trim();
  const names = parseRoster(input.roster);
  const problems: Array<PollInputProblem> = [];

  if (allianceName.length === 0 || characterCount(allianceName) > MAX_ALLIANCE_NAME_LENGTH) {
    problems.push({ _tag: 'InvalidAllianceName', max: MAX_ALLIANCE_NAME_LENGTH });
  }

  if (names.length === 0) problems.push({ _tag: 'EmptyRoster' });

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

  if (!PIN_PATTERN.test(input.pin)) {
    problems.push({ _tag: 'InvalidPin', min: MIN_PIN_LENGTH, max: MAX_PIN_LENGTH });
  }

  return problems.length > 0
    ? { _tag: 'Invalid', problems }
    : { _tag: 'Valid', value: { allianceName, names, pin: input.pin } };
};
