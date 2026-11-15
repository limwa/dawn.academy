import { Schema } from 'effect';

/** The languages the app is written in. English is the fallback, so it is the only one for now. */
export const Language = Schema.Literals(['en']);
export type Language = typeof Language.Type;

export const fallbackLanguage: Language = 'en';

/** Which way the page runs in a language. */
export const directionOf = (_language: Language): 'Ltr' | 'Rtl' => 'Ltr';

/**
 * Every piece of visible text. A language that lacks one of these does not compile, so
 * that no screen shows a hole. A name is never placed inside one of these sentences:
 * a name always gets an element of its own.
 */
export interface Messages {
  readonly pageTitle: string;
  readonly loading: string;
  readonly createPollLink: string;
  readonly pageNotFound: string;

  readonly createPollHeading: string;
  readonly utcNotice: string;
  readonly allianceNameLabel: string;
  readonly rosterLabel: string;
  readonly rosterHint: string;
  readonly pinLabel: string;
  readonly pinHint: string;
  readonly createPollButton: string;
  readonly creatingPoll: string;
  readonly createFailed: string;

  readonly problemsHeading: string;
  readonly invalidAllianceName: (max: number) => string;
  readonly emptyRoster: string;
  readonly duplicateNames: string;
  readonly tooManyNames: (count: number, max: number) => string;
  readonly nameTooLong: (max: number) => string;
  readonly invalidPin: (min: number, max: number) => string;

  readonly pollCreatedHeading: string;
  readonly pollLinkLabel: string;
  readonly managementLinkLabel: string;
  readonly managementLinkWarning: string;

  readonly pinPromptHeading: string;
  readonly pinPromptHint: string;
  readonly openPollButton: string;
  readonly wrongPin: string;
  readonly pinChanged: string;

  readonly noSuchPoll: string;
  readonly pollUnavailable: string;
  readonly searchLabel: string;
  readonly responded: (count: number) => string;
  readonly rosterSize: (count: number) => string;
  readonly noNamesMatch: string;

  readonly manageHeading: string;
  readonly manageUnavailable: string;
}

type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { readonly other: string };

/** Picks the form a language uses for a count, from the platform's plural rules. */
export const pluralize = (language: Language, count: number, forms: PluralForms): string =>
  forms[new Intl.PluralRules(language).select(count)] ?? forms.other;

const en: Messages = {
  pageTitle: 'compromise',
  loading: 'Loading…',
  createPollLink: 'Create a poll',
  pageNotFound: 'Page not found',

  createPollHeading: 'Create a poll',
  utcNotice: 'Everything on this screen is in UTC.',
  allianceNameLabel: 'Alliance name',
  rosterLabel: 'Roster',
  rosterHint: 'One player name per line. Blank lines are ignored.',
  pinLabel: 'PIN',
  pinHint: 'Players enter this to open the poll. 4 to 8 digits.',
  createPollButton: 'Create poll',
  creatingPoll: 'Creating poll…',
  createFailed: 'Could not create the poll. Try again.',

  problemsHeading: 'The poll cannot be created yet:',
  invalidAllianceName: (max) => `The alliance name must be 1 to ${max} characters.`,
  emptyRoster: 'The roster needs at least one name.',
  duplicateNames: 'These names appear more than once. Every name must be unique:',
  tooManyNames: (count, max) => `The roster has ${count} names. It can have at most ${max}.`,
  nameTooLong: (max) => `Names can be at most ${max} characters. This name is too long:`,
  invalidPin: (min, max) => `The PIN must be ${min} to ${max} digits.`,

  pollCreatedHeading: 'Poll created',
  pollLinkLabel: 'Poll link: share this with your alliance',
  managementLinkLabel: 'Management link: keep this to yourself',
  managementLinkWarning:
    'Save the management link now. If you lose it, the poll can no longer be managed.',

  pinPromptHeading: 'Enter the PIN',
  pinPromptHint: 'Ask whoever shared this link for the PIN.',
  openPollButton: 'Open poll',
  wrongPin: 'That PIN is not right. Check it and try again.',
  pinChanged: 'The PIN has changed. Enter the new PIN.',

  noSuchPoll: 'No such poll',
  pollUnavailable: 'Could not load the poll. Try again later.',
  searchLabel: 'Search names',
  responded: (count) => `${count} responded`,
  rosterSize: (count) =>
    pluralize('en', count, {
      one: `${count} name on the roster`,
      other: `${count} names on the roster`,
    }),
  noNamesMatch: 'No names match.',

  manageHeading: 'Manage poll',
  manageUnavailable: 'Managing a poll is not available yet.',
};

/** Declared as a record over every language, so adding a language to `Language` demands its text. */
export const catalogues: Record<Language, Messages> = { en };
