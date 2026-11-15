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
  /** Said for a visitor who tried too many PINs or created too many polls, and for a poll that refuses every PIN for a while. */
  readonly tooManyAttempts: string;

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
  readonly pollClosedNotice: string;

  readonly manageHeading: string;
  readonly managementLinkInvalid: string;
  readonly actionFailed: string;
  readonly savingChanges: string;
  readonly changeRefusedHeading: string;
  readonly emptyName: string;
  readonly cancel: string;
  readonly linksHeading: string;

  readonly openingHeading: string;
  readonly pollIsOpen: string;
  /** When a poll nobody uses deletes itself. `date` is a day in UTC. */
  readonly deletesOn: (date: string) => string;
  readonly pollIsClosed: string;
  readonly openMeans: string;
  readonly closedMeans: string;
  readonly closePoll: string;
  readonly reopenPoll: string;

  readonly settingsHeading: string;
  readonly currentPinLabel: string;
  readonly currentPinHint: string;
  readonly saveSettings: string;
  readonly settingsSaved: string;
  readonly settingsFailed: string;

  readonly rosterHeading: string;
  readonly renameName: string;
  readonly removeName: string;
  readonly renameLabel: string;
  readonly saveName: string;
  readonly nameSaveFailed: string;
  readonly removeNameWarning: string;
  readonly confirmRemoveName: string;
  readonly addNameLabel: string;
  readonly addName: string;
  readonly nameAdded: string;

  readonly responsesHeading: string;
  readonly noResponsesYet: string;
  readonly readResponse: string;
  readonly closeResponse: string;
  readonly noResponseYet: string;
  readonly firstSubmitted: string;
  readonly lastChanged: string;
  readonly deleteResponse: string;
  readonly deleteResponseWarning: string;
  readonly confirmDeleteResponse: string;

  readonly deletePollHeading: string;
  readonly deletePollHint: string;
  readonly deletePollWarning: string;
  readonly confirmDeletePoll: string;
  readonly deletePoll: string;
  readonly pollDeleted: string;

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

  /** Slot rules: the editor, shown on the creation screen and the management page. */
  readonly slotRulesHeading: string;
  readonly slotRulesHint: string;
  readonly noSlotRules: string;
  readonly addSlotRule: string;
  readonly slotRuleLimit: (max: number) => string;
  readonly slotRuleLabel: (position: number) => string;
  readonly removeSlotRule: (position: number) => string;
  readonly slotRuleKindLabel: (position: number) => string;
  readonly slotRuleKindDisable: string;
  readonly slotRuleKindEarlier: string;
  readonly slotRuleKindLater: string;
  readonly slotRuleFrom: (position: number) => string;
  readonly slotRuleTo: (position: number) => string;
  readonly slotRuleNoteTime: (position: number) => string;
  readonly slotRuleNoteTimeHint: string;
  readonly tooManySlotRules: (count: number, max: number) => string;
  readonly invalidSlotRule: (position: number) => string;
  readonly noteTimeInsideRange: (position: number) => string;
  readonly saveSlotRules: string;
  readonly slotRulesSaved: string;
  readonly slotRulesFailed: string;
  /** Warns that players answered before a note existed: `count` is how many. */
  readonly noteUnsavedWarning: (position: number, count: number) => string;
  readonly noteSavedWarning: (position: number, count: number) => string;

  /** What a slot rule says to the people who see it. A time is passed in, never a name. */
  readonly noteEarlier: (time: string) => string;
  readonly noteLater: (time: string) => string;
  readonly slotDisabledLine: string;
  readonly huntNote: (hunt: string, note: string) => string;
  readonly noValidPair: string;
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
  emptyName: 'A name cannot be blank.',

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
  tooManyAttempts: 'Too many attempts, try again in a few minutes.',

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
  pollClosedNotice: 'This poll is closed. It no longer takes new responses or changes.',

  manageHeading: 'Manage poll',
  managementLinkInvalid:
    'This management link is not valid. Use the management link you saved when you created the poll.',
  actionFailed: 'That did not go through. Try again.',
  savingChanges: 'Saving…',
  changeRefusedHeading: 'That change cannot be saved:',
  cancel: 'Cancel',
  linksHeading: 'Links',

  openingHeading: 'Taking responses',
  pollIsOpen: 'The poll is open.',
  deletesOn: (date) =>
    `This poll deletes itself on ${date} (UTC) if nobody submits or changes a response, or opens this page, before then. Closing the poll does not change this.`,
  pollIsClosed: 'The poll is closed.',
  openMeans: 'Players can respond and correct their responses.',
  closedMeans:
    'Players cannot respond or change a response. You can still change everything here, and you can reopen the poll.',
  closePoll: 'Close the poll',
  reopenPoll: 'Reopen the poll',

  settingsHeading: 'Settings',
  currentPinLabel: 'PIN',
  currentPinHint:
    'This is the current PIN. Changing it locks every player out until they enter the new one. 4 to 8 digits.',
  saveSettings: 'Save settings',
  settingsSaved: 'Saved.',
  settingsFailed: 'Could not save the settings. Try again.',

  rosterHeading: 'Roster',
  renameName: 'Rename',
  removeName: 'Remove',
  renameLabel: 'New name',
  saveName: 'Save name',
  nameSaveFailed: 'Could not save the name. Try again.',
  removeNameWarning: 'This name has a response. Removing the name deletes its response for good.',
  confirmRemoveName: 'Remove the name and its response',
  addNameLabel: 'Add a name',
  addName: 'Add name',
  nameAdded: 'Name added.',

  responsesHeading: 'Responses',
  noResponsesYet: 'Nobody has responded yet.',
  readResponse: 'Read',
  closeResponse: 'Close this response',
  noResponseYet: 'This name has no response.',
  firstSubmitted: 'First submitted',
  lastChanged: 'Last changed',
  deleteResponse: 'Delete this response',
  deleteResponseWarning: 'Delete this response for good? The name stays on the roster.',
  confirmDeleteResponse: 'Delete the response',

  deletePollHeading: 'Delete the poll',
  deletePollHint:
    'Deleting removes the roster, every response and both links, for good. This cannot be undone.',
  deletePollWarning:
    'Delete this poll and everything in it for good? Both links will report no such poll.',
  confirmDeletePoll: 'Delete the poll for good',
  deletePoll: 'Delete the poll',
  pollDeleted: 'The poll was deleted. Both links now report no such poll.',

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

  slotRulesHeading: 'Slot rules',
  slotRulesHint:
    'A rule covers a range of start times, in UTC. It either disables those slots or adds a note for players. Where a disabling range and a note overlap, disabled wins.',
  noSlotRules: 'No rules yet. Every slot can be selected.',
  addSlotRule: '+ Add a rule',
  slotRuleLimit: (max) => `A poll can have at most ${max} rules.`,
  slotRuleLabel: (position) => `Rule ${position}`,
  removeSlotRule: (position) => `Remove rule ${position}`,
  slotRuleKindLabel: (position) => `What rule ${position} does`,
  slotRuleKindDisable: 'Disable these slots',
  slotRuleKindEarlier: 'Note: on some days the hunt starts earlier',
  slotRuleKindLater: 'Note: on some days the hunt starts later',
  slotRuleFrom: (position) => `First start, rule ${position} (UTC)`,
  slotRuleTo: (position) => `Last start, rule ${position} (UTC)`,
  slotRuleNoteTime: (position) => `Starts at, rule ${position} (UTC)`,
  slotRuleNoteTimeHint: 'A time outside the range above, to 5 minutes.',
  tooManySlotRules: (count, max) => `There are ${count} rules. A poll can have at most ${max}.`,
  invalidSlotRule: (position) => `Rule ${position} has a time that is not a 5-minute mark.`,
  noteTimeInsideRange: (position) =>
    `The time in rule ${position} must be outside the range the rule covers.`,
  saveSlotRules: 'Save rules',
  slotRulesSaved: 'Rules saved.',
  slotRulesFailed: 'Could not save the rules. Try again.',
  noteUnsavedWarning: (position, count) =>
    pluralize('en', count, {
      one: `Rule ${position}: ${count} player already responded and will not have seen this note.`,
      other: `Rule ${position}: ${count} players already responded and will not have seen this note.`,
    }),
  noteSavedWarning: (position, count) =>
    pluralize('en', count, {
      one: `Rule ${position}: ${count} player responded before this note existed.`,
      other: `Rule ${position}: ${count} players responded before this note existed.`,
    }),

  noteEarlier: (time) => `On some days, this hunt starts earlier, at ${time}.`,
  noteLater: (time) => `On some days, this hunt starts later, at ${time}.`,
  slotDisabledLine: 'Your answer is kept, but it is not being considered right now.',
  huntNote: (hunt, note) => `${hunt}: ${note}`,
  noValidPair: 'Every slot is disabled, so no schedule can be selected.',
};

/** Declared as a record over every language, so adding a language to `Language` demands its text. */
export const catalogues: Record<Language, Messages> = { en };
