import { pluralize } from '../Language';
import type { Messages } from '../Messages';

export const en: Messages = {
  pageTitle: 'compromise',
  loading: 'Loading…',
  createPollLink: 'Create a poll',
  languageLabel: 'Language',
  hourLabel: 'Hour',
  minuteLabel: 'Minute',
  clockLabel: 'Time format',
  twelveHourClock: '12h',
  twentyFourHourClock: '24h',
  periodLabel: 'AM or PM',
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
  existingResponseWarning:
    'This name already has a response. Nobody can see it here, but you can replace it with a new one.',
  pickAnotherName: 'Pick another name',
  replaceResponse: 'Replace it with a new response',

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
  rowAvailability: (position) => `How often, time ${position}`,
  removeRow: (position) => `Remove time ${position}`,
  availabilityAlways: 'Always',
  availabilityAlwaysMeaning: 'every hunt',
  availabilityUsually: 'Usually',
  availabilityUsuallyMeaning: 'at least 3 of 4',
  tooShort: 'Too short to fit a 30-minute hunt.',
  runsPastMidnight: 'Runs past midnight.',
  addRow: '+ Add a time',
  rowLimit: (max) => `A response can have at most ${max} times.`,
  dayStrip: 'Your whole day, from midnight on your clock',
  countsForHeading: 'You count for hunts starting:',
  countsAsNever: 'You count as Never all day.',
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
  openMeans: 'Players can respond and replace their responses with new ones.',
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
  onlyAtThisHunt: (count) =>
    pluralize('en', count, {
      one: `${count} player only at this hunt`,
      other: `${count} players only at this hunt`,
    }),
  tiedStarts: (from, to) => `Any start from ${from} – ${to} is equally good`,
  expectedAttendance: 'expected attendance',
  canJoinEither: (count) =>
    pluralize('en', count, {
      one: `${count} player can join either hunt`,
      other: `${count} players can join either hunt`,
    }),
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
  huntsStarting: (times) => `Hunts starting ${times}:`,
  noValidPair: 'Every slot is disabled, so no schedule can be selected.',

  privacyLink: 'Privacy',
  privacyHeading: 'Privacy',
  privacyIntro: 'What compromise keeps, who can see it, and how to get it removed.',
  privacyStoredHeading: 'What is stored',
  privacyStored:
    'The names the poll creator typed: the alliance name and the roster of player names. For each player who responds, their availability (the free times they entered) and their time zone. The poll also keeps its PIN, its slot rules, and when each response was first sent and last changed.',
  privacySeenHeading: 'Who can see it',
  privacySeenPlayers:
    'Anyone who has the poll link and the PIN can see the roster names and who has responded. Names are not tied to a device, so they can also replace any name’s response with a new one, but they cannot see what it said. While the poll is open they see no results. After it closes they see the results, with counts instead of names for who can come.',
  privacySeenCreator:
    'The poll creator, who holds the management link, can see every response with the times it was first sent and last changed, the PIN, and the results at any time.',
  privacyDeletedHeading: 'When it is deleted',
  privacyDeleted: (days) =>
    `A poll and everything in it is deleted when the poll creator deletes it, and automatically after ${pluralize('en', days, { one: `${days} day`, other: `${days} days` })} with no activity. Activity is a response being sent or changed, or the management link being opened. Closing a poll does not shorten this.`,
  privacyRemovalHeading: 'Getting something removed',
  privacyRemovalCreator:
    'Ask the poll creator. They can remove a name, which deletes that player’s response, or delete the whole poll.',
  privacyRemovalWrite: 'Or write to',
  privacyNoneHeading: 'What it does not do',
  privacyNoTracking:
    'There is no analytics and no tracking, and the app makes no requests to other sites.',
  privacyAddresses:
    'Visitor addresses are used only to limit how often one visitor can try PINs or create polls. They are never stored.',
  privacyBrowser:
    'Your browser stores only your choices of language and of 12- or 24-hour clock, and the PIN of each poll you open.',
};
