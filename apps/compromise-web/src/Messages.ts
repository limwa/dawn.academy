/**
 * Every piece of visible text. A language that lacks one of these does not compile, so
 * that no screen shows a hole. A name is never placed inside one of these sentences:
 * a name always gets an element of its own.
 */
export interface Messages {
  readonly pageTitle: string;
  readonly loading: string;
  readonly createPollLink: string;
  /** The name of the language switcher, said to screen readers. */
  readonly languageLabel: string;
  /** The two halves of a time of day, said to screen readers after the name of the time. */
  readonly hourLabel: string;
  readonly minuteLabel: string;
  /** The 12/24-hour toggle next to the language switcher: its name, and its two short buttons. */
  readonly clockLabel: string;
  readonly twelveHourClock: string;
  readonly twentyFourHourClock: string;
  /** The AM or PM half of a time on the 12-hour clock, said to screen readers like `hourLabel`. */
  readonly periodLabel: string;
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
  readonly replaceResponse: string;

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
  readonly rowAvailability: (position: number) => string;
  readonly removeRow: (position: number) => string;
  readonly availabilityAlways: string;
  readonly availabilityAlwaysMeaning: string;
  readonly availabilityUsually: string;
  readonly availabilityUsuallyMeaning: string;
  readonly tooShort: string;
  readonly runsPastMidnight: string;
  readonly addRow: string;
  readonly rowLimit: (max: number) => string;
  readonly dayStrip: string;
  readonly countsForHeading: string;
  readonly countsAsNever: string;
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
  /** On a hunt card: the players who can come to that hunt and not the other. */
  readonly onlyAtThisHunt: (count: number) => string;
  readonly tiedStarts: (from: string, to: string) => string;
  readonly expectedAttendance: string;
  /** Flexible players, who are already counted in the expected attendance. */
  readonly canJoinEither: (count: number) => string;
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
  /** Which hunts of a time a slot rule is about: their start times, as the screen shows them. */
  readonly huntsStarting: (times: string) => string;
  readonly noValidPair: string;

  /** The privacy page, and the link to it that every screen shows. */
  readonly privacyLink: string;
  readonly privacyHeading: string;
  readonly privacyIntro: string;
  readonly privacyStoredHeading: string;
  readonly privacyStored: string;
  readonly privacySeenHeading: string;
  readonly privacySeenPlayers: string;
  readonly privacySeenCreator: string;
  readonly privacyDeletedHeading: string;
  /** `days` is how long a poll with no activity lasts before it deletes itself. */
  readonly privacyDeleted: (days: number) => string;
  readonly privacyRemovalHeading: string;
  readonly privacyRemovalCreator: string;
  /** Said just before the e-mail address, which has an element of its own. */
  readonly privacyRemovalWrite: string;
  readonly privacyNoneHeading: string;
  readonly privacyNoTracking: string;
  readonly privacyAddresses: string;
  readonly privacyBrowser: string;
}
