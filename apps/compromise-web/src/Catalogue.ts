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

  readonly respondedMark: string;
  readonly savedNotice: string;
  readonly loadResponseFailed: string;
  readonly backToNames: string;
  readonly respondingAs: string;
  readonly existingResponseWarning: string;
  readonly pickAnotherName: string;
  readonly editExistingResponse: string;

  readonly timesIn: (zone: string) => string;
  readonly timeZoneLabel: string;
  readonly showUtc: string;
  readonly showMyTime: string;
  readonly utcLabel: string;
  readonly freeQuestion: string;
  readonly freeHint: string;
  readonly noRowsYet: string;
  readonly rowFrom: (position: number) => string;
  readonly rowTo: (position: number) => string;
  readonly rowLevel: (position: number) => string;
  readonly removeRow: (position: number) => string;
  readonly levelAlways: string;
  readonly levelAlwaysMeaning: string;
  readonly levelUsually: string;
  readonly levelUsuallyMeaning: string;
  readonly tooShort: string;
  readonly runsPastMidnight: string;
  readonly addRow: string;
  readonly rowLimit: (max: number) => string;
  readonly dayStrip: string;
  readonly countsForHeading: string;
  readonly countsAsNever: string;
  readonly timeZoneChanged: (stored: string, current: string) => string;
  readonly confirmTimeZone: (zone: string) => string;
  readonly confirmTimeZoneFirst: string;
  readonly submitResponse: string;
  readonly savingResponse: string;
  readonly saveFailed: string;

  readonly manageHeading: string;

  readonly manageKeyRefused: string;
  readonly resultsUnavailable: string;
  readonly noResultYet: string;
  readonly yourTime: string;
  readonly bestHeading: string;
  readonly alternativeHeading: string;
  readonly backToBest: string;
  readonly huntName: (hunt: 1 | 2) => string;
  readonly playersCount: (count: number) => string;
  readonly tiedStarts: (from: string, to: string) => string;
  readonly expectedAttendance: string;
  readonly moreCanJoinEither: (count: number) => string;
  readonly respondedOfRoster: (responded: number, roster: number) => string;
  readonly validUntil: (date: string) => string;
  readonly addsNobody: (hunt: string) => string;
  readonly chartHeading: string;
  readonly chartLabel: string;
  readonly chartCaption: string;
  readonly chartDisabledCaption: string;
  readonly usuallyCountsHalf: string;
  readonly whoCanComeHeading: string;
  readonly groupOnly: (hunt: string) => string;
  readonly groupEither: string;
  readonly groupNeither: string;
  readonly otherOptionsHeading: string;
  readonly optionPair: (bt1: string, bt2: string) => string;
  readonly optionBest: string;
  readonly optionBelow: (amount: string) => string;
  readonly noResponseHeading: (count: number) => string;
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

  respondedMark: 'Responded',
  savedNotice: 'Your response was saved.',
  loadResponseFailed: 'Could not load this name. Try again.',
  backToNames: 'Back to the names',
  respondingAs: 'Responding as',
  existingResponseWarning: 'This name already has a response.',
  pickAnotherName: 'Pick another name',
  editExistingResponse: 'Edit the existing response',

  timesIn: (zone) => `Times in ${zone}`,
  timeZoneLabel: 'Time zone',
  showUtc: 'Show UTC',
  showMyTime: 'Show my time',
  utcLabel: 'UTC',
  freeQuestion: 'When are you free to play?',
  freeHint:
    "Add each stretch of time you're free. A hunt lasts 30 minutes, so you're counted for hunts that fit inside it.",
  noRowsYet: 'Nothing added yet. Until you add a time, you count as Never all day.',
  rowFrom: (position) => `From, time ${position}`,
  rowTo: (position) => `To, time ${position}`,
  rowLevel: (position) => `How often, time ${position}`,
  removeRow: (position) => `Remove time ${position}`,
  levelAlways: 'Always',
  levelAlwaysMeaning: 'every hunt',
  levelUsually: 'Usually',
  levelUsuallyMeaning: 'at least 3 of 4',
  tooShort: 'Too short to fit a 30-minute hunt.',
  runsPastMidnight: 'Runs past midnight.',
  addRow: '+ Add a time',
  rowLimit: (max) => `A response can have at most ${max} times.`,
  dayStrip: 'Your whole day, from midnight on your clock',
  countsForHeading: 'You count for hunts starting:',
  countsAsNever: 'You count as Never all day.',
  timeZoneChanged: (stored, current) =>
    `Your time zone changed from ${stored} to ${current}. Your times stay where they are on the clock. Check that they still suit you. The new time zone is saved when you submit.`,
  confirmTimeZone: (zone) => `My time zone is ${zone}`,
  confirmTimeZoneFirst: 'Confirm your time zone before submitting.',
  submitResponse: 'Submit response',
  savingResponse: 'Saving…',
  saveFailed: 'Could not save your response. Try again.',

  manageHeading: 'Manage poll',

  manageKeyRefused: 'This management link is not right. Check that you copied all of it.',
  resultsUnavailable: 'Could not load the results. Try again later.',
  noResultYet: 'No result yet. Nobody has responded.',
  yourTime: 'your time',
  bestHeading: 'Best Bear Hunt schedules',
  alternativeHeading: 'Alternative schedules',
  backToBest: '← Back to the best schedules',
  huntName: (hunt) => `BT${hunt}`,
  playersCount: (count) =>
    pluralize('en', count, { one: `${count} player`, other: `${count} players` }),
  tiedStarts: (from, to) => `Any start from ${from} – ${to} is equally good`,
  expectedAttendance: 'expected attendance',
  moreCanJoinEither: (count) => `${count} more can join either hunt`,
  respondedOfRoster: (responded, roster) => `${responded} of ${roster} players responded`,
  validUntil: (date) => `These schedules are valid until ${date}`,
  addsNobody: (hunt) =>
    `${hunt} adds nobody: no one is available only then, so the other hunt already reaches everyone counted.`,
  chartHeading: 'Attendance across the day',
  chartLabel: 'How many players are free for a hunt starting at each time of the day',
  chartCaption:
    'Players free for a hunt starting at each time. The shaded bands are the 30 minutes of BT1 and BT2.',
  chartDisabledCaption: 'Red: disabled.',
  usuallyCountsHalf: 'Usually (counts as half)',
  whoCanComeHeading: 'Who can come',
  groupOnly: (hunt) => `${hunt} only`,
  groupEither: 'Either hunt',
  groupNeither: 'Neither',
  otherOptionsHeading: 'Other options',
  optionPair: (bt1, bt2) => `${bt1} and ${bt2}`,
  optionBest: 'best',
  optionBelow: (amount) => `−${amount}`,
  noResponseHeading: (count) => `No response yet · ${count}`,
};

/** Declared as a record over every language, so adding a language to `Language` demands its text. */
export const catalogues: Record<Language, Messages> = { en };
