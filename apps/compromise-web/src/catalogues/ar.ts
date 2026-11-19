import { pluralize } from '../Language';
import type { Messages } from '../Messages';

/**
 * Arabic runs right to left, but a time zone, a hunt name and `(UTC)` are read left to right.
 * Inside a sentence each one is wrapped in left-to-right isolates (U+2066 and U+2069), so that it
 * keeps its own order and the punctuation around it stays where the sentence puts it. A player name
 * never goes in a sentence at all.
 */
const ltr = (text: string): string => `⁦${text}⁩`;

/**
 * A time, or a range of times, is wrapped in first-strong isolates (U+2068 and U+2069) instead. On
 * the 24-hour clock it is digits only, so it runs left to right, as `ltr` would keep it. On the
 * 12-hour clock it carries the Arabic `ص` or `م`, so it runs right to left with it, and a range
 * reads from its right end.
 */
const time = (text: string): string => `⁨${text}⁩`;

interface Noun {
  readonly one: string;
  readonly two: string;
  readonly few: string;
  readonly many: string;
  readonly other: string;
}

/** A count with its noun, in the form Arabic gives each of the six plural categories. */
const counted = (count: number, noun: Noun): string =>
  pluralize('ar', count, {
    zero: `لا ${noun.few}`,
    one: noun.one,
    two: noun.two,
    few: `${count} ${noun.few}`,
    many: `${count} ${noun.many}`,
    other: `${count} ${noun.other}`,
  });

const player: Noun = {
  one: 'لاعب واحد',
  two: 'لاعبان',
  few: 'لاعبين',
  many: 'لاعبًا',
  other: 'لاعب',
};
const character: Noun = {
  one: 'حرف واحد',
  two: 'حرفان',
  few: 'أحرف',
  many: 'حرفًا',
  other: 'حرف',
};
const stretch: Noun = {
  one: 'فترة واحدة',
  two: 'فترتان',
  few: 'فترات',
  many: 'فترة',
  other: 'فترة',
};
const rule: Noun = {
  one: 'قاعدة واحدة',
  two: 'قاعدتان',
  few: 'قواعد',
  many: 'قاعدة',
  other: 'قاعدة',
};
const day: Noun = { one: 'يوم واحد', two: 'يومان', few: 'أيام', many: 'يومًا', other: 'يوم' };
const digit: Noun = { one: 'رقم واحد', two: 'رقمان', few: 'أرقام', many: 'رقمًا', other: 'رقم' };

export const ar: Messages = {
  pageTitle: 'compromise',
  loading: 'جارٍ التحميل…',
  createPollLink: 'إنشاء استطلاع',
  languageLabel: 'اللغة',
  hourLabel: 'الساعة',
  minuteLabel: 'الدقيقة',
  clockLabel: 'تنسيق الوقت',
  twelveHourClock: '12 ساعة',
  twentyFourHourClock: '24 ساعة',
  periodLabel: 'ص أو م',
  pageNotFound: 'الصفحة غير موجودة',

  createPollHeading: 'إنشاء استطلاع',
  utcNotice: 'كل ما في هذه الشاشة بالتوقيت العالمي UTC.',
  allianceNameLabel: 'اسم التحالف',
  rosterLabel: 'قائمة اللاعبين',
  rosterHint: 'اسم لاعب واحد في كل سطر. تُتجاهل الأسطر الفارغة.',
  pinLabel: 'رمز PIN',
  pinHint: 'يدخله اللاعبون لفتح الاستطلاع. من 4 إلى 8 أرقام.',
  createPollButton: 'إنشاء الاستطلاع',
  creatingPoll: 'جارٍ إنشاء الاستطلاع…',
  createFailed: 'تعذّر إنشاء الاستطلاع. حاول مرة أخرى.',

  problemsHeading: 'لا يمكن إنشاء الاستطلاع بعد:',
  invalidAllianceName: (max) => `يجب أن يتكون اسم التحالف من 1 إلى ${counted(max, character)}.`,
  emptyRoster: 'تحتاج القائمة إلى اسم واحد على الأقل.',
  duplicateNames: 'هذه الأسماء تتكرر أكثر من مرة. يجب أن يكون كل اسم فريدًا:',
  tooManyNames: (count, max) => `تضم القائمة ${count} من الأسماء، والحد الأقصى ${max}.`,
  nameTooLong: (max) => `الحد الأقصى للاسم ${counted(max, character)}. هذا الاسم أطول من ذلك:`,
  invalidPin: (min, max) => `يجب أن يتكون رمز PIN من ${min} إلى ${counted(max, digit)}.`,
  emptyName: 'لا يمكن أن يكون الاسم فارغًا.',

  pollCreatedHeading: 'تم إنشاء الاستطلاع',
  pollLinkLabel: 'رابط الاستطلاع: شاركه مع تحالفك',
  managementLinkLabel: 'رابط الإدارة: احتفظ به لنفسك',
  managementLinkWarning: 'احفظ رابط الإدارة الآن. إذا فقدته فلن يمكن إدارة الاستطلاع بعد ذلك.',

  pinPromptHeading: 'أدخل رمز PIN',
  pinPromptHint: 'اطلب رمز PIN ممّن شاركك هذا الرابط.',
  openPollButton: 'فتح الاستطلاع',
  wrongPin: 'رمز PIN غير صحيح. تحقّق منه وحاول مرة أخرى.',
  pinChanged: 'تغيّر رمز PIN. أدخل الرمز الجديد.',
  tooManyAttempts: 'محاولات كثيرة جدًا، حاول مرة أخرى بعد بضع دقائق.',

  noSuchPoll: 'لا يوجد استطلاع بهذا الرابط',
  pollUnavailable: 'تعذّر تحميل الاستطلاع. حاول لاحقًا.',
  searchLabel: 'ابحث في الأسماء',
  responded: (count) => `أجابوا: ${count}`,
  rosterSize: (count) =>
    pluralize('ar', count, {
      zero: 'لا أسماء في القائمة',
      one: 'اسم واحد في القائمة',
      two: 'اسمان في القائمة',
      few: `${count} أسماء في القائمة`,
      many: `${count} اسمًا في القائمة`,
      other: `${count} اسم في القائمة`,
    }),
  noNamesMatch: 'لا يوجد اسم مطابق.',

  respondedMark: 'أجاب',
  savedNotice: 'تم حفظ إجابتك.',
  loadResponseFailed: 'تعذّر تحميل هذا الاسم. حاول مرة أخرى.',
  backToNames: 'العودة إلى الأسماء',
  respondingAs: 'تجيب باسم',
  existingResponseWarning:
    'لهذا الاسم إجابة بالفعل. لا أحد يستطيع رؤيتها هنا، لكن يمكنك استبدالها بإجابة جديدة.',
  pickAnotherName: 'اختيار اسم آخر',
  replaceResponse: 'استبدالها بإجابة جديدة',

  timesIn: (zone) => `الأوقات بتوقيت ${ltr(zone)}`,
  timeZoneLabel: 'المنطقة الزمنية',
  showUtc: 'عرض UTC',
  showMyTime: 'عرض وقتي',
  utcLabel: 'UTC',
  freeQuestion: 'متى تكون متفرغًا للعب؟',
  freeHint: 'أضف كل فترة تكون فيها متفرغًا. يستغرق الصيد 30 دقيقة، لذلك تُحتسب لكل صيد يتسع له وقتك.',
  noRowsYet: 'لم تضف شيئًا بعد. ما لم تضف وقتًا، تُحتسب «أبدًا» طوال اليوم.',
  rowFrom: (position) => `من، الفترة ${position}`,
  rowTo: (position) => `إلى، الفترة ${position}`,
  rowAvailability: (position) => `كم مرة، الفترة ${position}`,
  removeRow: (position) => `حذف الفترة ${position}`,
  availabilityAlways: 'دائمًا',
  availabilityAlwaysMeaning: 'كل صيد',
  availabilityUsually: 'غالبًا',
  availabilityUsuallyMeaning: '3 من كل 4 على الأقل',
  tooShort: 'قصيرة جدًا ولا تتسع لصيد مدته 30 دقيقة.',
  runsPastMidnight: 'تتجاوز منتصف الليل.',
  addRow: '+ إضافة وقت',
  rowLimit: (max) => `يمكن أن تتضمن الإجابة ${counted(max, stretch)} كحد أقصى.`,
  dayStrip: 'يومك كاملًا، بدءًا من منتصف الليل على ساعتك',
  countsForHeading: 'تُحتسب لعمليات الصيد التي تبدأ:',
  countsAsNever: 'تُحتسب «أبدًا» طوال اليوم.',
  confirmTimeZone: (zone) => `منطقتي الزمنية هي ${ltr(zone)}`,
  confirmTimeZoneFirst: 'أكّد منطقتك الزمنية قبل الإرسال.',
  submitResponse: 'إرسال الإجابة',
  savingResponse: 'جارٍ الحفظ…',
  saveFailed: 'تعذّر حفظ إجابتك. حاول مرة أخرى.',
  pollClosedNotice: 'هذا الاستطلاع مغلق. لم يعد يقبل إجابات جديدة ولا تعديلات.',

  manageHeading: 'إدارة الاستطلاع',
  managementLinkInvalid:
    'رابط الإدارة هذا غير صالح. استخدم رابط الإدارة الذي حفظته عند إنشاء الاستطلاع.',
  actionFailed: 'لم تتم العملية. حاول مرة أخرى.',
  savingChanges: 'جارٍ الحفظ…',
  changeRefusedHeading: 'لا يمكن حفظ هذا التغيير:',
  cancel: 'إلغاء',
  linksHeading: 'الروابط',

  openingHeading: 'استقبال الإجابات',
  pollIsOpen: 'الاستطلاع مفتوح.',
  deletesOn: (date) =>
    `يحذف هذا الاستطلاع نفسه في ${date} ${ltr('(UTC)')} إن لم يرسل أحد أو يعدّل إجابة، ولم يفتح هذه الصفحة قبل ذلك. إغلاق الاستطلاع لا يغيّر هذا.`,
  pollIsClosed: 'الاستطلاع مغلق.',
  openMeans: 'يمكن للاعبين الإجابة واستبدال إجاباتهم بإجابات جديدة.',
  closedMeans:
    'لا يمكن للاعبين الإجابة أو تعديل الإجابات. ما زال بإمكانك تغيير كل شيء هنا، ويمكنك إعادة فتح الاستطلاع.',
  closePoll: 'إغلاق الاستطلاع',
  reopenPoll: 'إعادة فتح الاستطلاع',

  settingsHeading: 'الإعدادات',
  currentPinLabel: 'رمز PIN',
  currentPinHint:
    'هذا هو رمز PIN الحالي. تغييره يمنع كل اللاعبين من الدخول حتى يدخلوا الرمز الجديد. من 4 إلى 8 أرقام.',
  saveSettings: 'حفظ الإعدادات',
  settingsSaved: 'تم الحفظ.',
  settingsFailed: 'تعذّر حفظ الإعدادات. حاول مرة أخرى.',

  rosterHeading: 'قائمة اللاعبين',
  renameName: 'إعادة تسمية',
  removeName: 'إزالة',
  renameLabel: 'الاسم الجديد',
  saveName: 'حفظ الاسم',
  nameSaveFailed: 'تعذّر حفظ الاسم. حاول مرة أخرى.',
  removeNameWarning: 'لهذا الاسم إجابة. إزالة الاسم تحذف إجابته نهائيًا.',
  confirmRemoveName: 'إزالة الاسم وإجابته',
  addNameLabel: 'إضافة اسم',
  addName: 'إضافة الاسم',
  nameAdded: 'تمت إضافة الاسم.',

  responsesHeading: 'الإجابات',
  noResponsesYet: 'لم يجب أحد بعد.',
  readResponse: 'عرض',
  closeResponse: 'إغلاق هذه الإجابة',
  noResponseYet: 'ليس لهذا الاسم إجابة.',
  firstSubmitted: 'أُرسلت أول مرة',
  lastChanged: 'آخر تعديل',
  deleteResponse: 'حذف هذه الإجابة',
  deleteResponseWarning: 'حذف هذه الإجابة نهائيًا؟ يبقى الاسم في القائمة.',
  confirmDeleteResponse: 'حذف الإجابة',

  deletePollHeading: 'حذف الاستطلاع',
  deletePollHint: 'يزيل الحذف القائمة وكل الإجابات والرابطين نهائيًا. لا يمكن التراجع عنه.',
  deletePollWarning: 'حذف هذا الاستطلاع وكل ما فيه نهائيًا؟ سيُظهر الرابطان أنه لا يوجد استطلاع.',
  confirmDeletePoll: 'حذف الاستطلاع نهائيًا',
  deletePoll: 'حذف الاستطلاع',
  pollDeleted: 'تم حذف الاستطلاع. يُظهر الرابطان الآن أنه لا يوجد استطلاع.',

  manageKeyRefused: 'رابط الإدارة هذا غير صحيح. تأكد أنك نسخته كاملًا.',
  resultsUnavailable: 'تعذّر تحميل النتائج. حاول لاحقًا.',
  noResultYet: 'لا توجد نتيجة بعد. لم يجب أحد.',
  yourTime: 'وقتك',
  bestHeading: 'أفضل مواعيد صيد الدب',
  alternativeHeading: 'مواعيد بديلة',
  backToBest: 'العودة إلى أفضل المواعيد →',
  huntName: (hunt) => `BT${hunt}`,
  onlyAtThisHunt: (count) => `${counted(count, player)} في هذا الصيد فقط`,
  tiedStarts: (from, to) => `أي بداية من ${time(`${from} – ${to}`)} جيدة بالقدر نفسه`,
  expectedAttendance: 'الحضور المتوقع',
  canJoinEither: (count) =>
    pluralize('ar', count, {
      zero: 'لا أحد يمكنه الانضمام إلى أي من الصيدين',
      one: 'لاعب واحد يمكنه الانضمام إلى أي من الصيدين',
      two: 'لاعبان يمكنهما الانضمام إلى أي من الصيدين',
      few: `${count} لاعبين يمكنهم الانضمام إلى أي من الصيدين`,
      many: `${count} لاعبًا يمكنهم الانضمام إلى أي من الصيدين`,
      other: `${count} لاعب يمكنهم الانضمام إلى أي من الصيدين`,
    }),
  respondedOfRoster: (responded, roster) => `أجاب ${responded} من أصل ${counted(roster, player)}`,
  validUntil: (date) => `هذه المواعيد صالحة حتى ${date}`,
  addsNobody: (hunt) =>
    `${ltr(hunt)} لا يضيف أحدًا: لا يوجد من يتفرغ في ذلك الوقت وحده، فيكفي الصيد الآخر لبلوغ كل اللاعبين المحتسبين.`,
  chartHeading: 'الحضور على مدار اليوم',
  chartLabel: 'عدد اللاعبين المتفرغين لصيد يبدأ في كل وقت من اليوم',
  chartCaption: `اللاعبون المتفرغون لصيد يبدأ في كل وقت. المساحات المظلّلة هي الـ30 دقيقة لكل من ${ltr('BT1')} و ${ltr('BT2')}.`,
  chartDisabledCaption: 'الأحمر: معطّل.',
  usuallyCountsHalf: 'غالبًا (تُحتسب نصفًا)',
  whoCanComeHeading: 'من يستطيع الحضور',
  groupOnly: (hunt) => `${ltr(hunt)} فقط`,
  groupEither: 'أي من الصيدين',
  groupNeither: 'لا أيٌّ منهما',
  otherOptionsHeading: 'خيارات أخرى',
  optionPair: (bt1, bt2) => `${time(bt1)} و ${time(bt2)}`,
  optionBest: 'الأفضل',
  optionBelow: (amount) => ltr(`−${amount}`),
  noResponseHeading: (count) => `لم يجيبوا بعد · ${count}`,

  slotRulesHeading: 'قواعد الأوقات',
  slotRulesHint:
    'تشمل القاعدة نطاقًا من أوقات البدء بالتوقيت العالمي UTC. إما أن تعطّل هذه الأوقات أو تضيف ملاحظة للاعبين. عندما يتداخل نطاق التعطيل مع نطاق ملاحظة، يتغلّب التعطيل.',
  noSlotRules: 'لا توجد قواعد بعد. يمكن اختيار أي وقت.',
  addSlotRule: '+ إضافة قاعدة',
  slotRuleLimit: (max) => `يمكن أن يتضمن الاستطلاع ${counted(max, rule)} كحد أقصى.`,
  slotRuleLabel: (position) => `القاعدة ${position}`,
  removeSlotRule: (position) => `حذف القاعدة ${position}`,
  slotRuleKindLabel: (position) => `ما تفعله القاعدة ${position}`,
  slotRuleKindDisable: 'تعطيل هذه الأوقات',
  slotRuleKindEarlier: 'ملاحظة: يبدأ مبكرًا أحيانًا',
  slotRuleKindLater: 'ملاحظة: يبدأ متأخرًا أحيانًا',
  slotRuleFrom: (position) => `أول بدء، القاعدة ${position} ${ltr('(UTC)')}`,
  slotRuleTo: (position) => `آخر بدء، القاعدة ${position} ${ltr('(UTC)')}`,
  slotRuleNoteTime: (position) => `يبدأ في، القاعدة ${position} ${ltr('(UTC)')}`,
  slotRuleNoteTimeHint: 'وقت خارج النطاق أعلاه، بدقة 5 دقائق.',
  tooManySlotRules: (count, max) => `يوجد ${count} من القواعد، والحد الأقصى للاستطلاع ${max}.`,
  invalidSlotRule: (position) => `في القاعدة ${position} وقت ليس من مضاعفات 5 دقائق.`,
  noteTimeInsideRange: (position) =>
    `يجب أن يقع الوقت في القاعدة ${position} خارج النطاق الذي تشمله القاعدة.`,
  saveSlotRules: 'حفظ القواعد',
  slotRulesSaved: 'تم حفظ القواعد.',
  slotRulesFailed: 'تعذّر حفظ القواعد. حاول مرة أخرى.',
  noteUnsavedWarning: (position, count) =>
    pluralize('ar', count, {
      zero: `القاعدة ${position}: لم يجب أي لاعب من قبل.`,
      one: `القاعدة ${position}: لاعب واحد أجاب من قبل ولم يرَ هذه الملاحظة.`,
      two: `القاعدة ${position}: لاعبان أجابا من قبل ولم يريا هذه الملاحظة.`,
      few: `القاعدة ${position}: ${count} لاعبين أجابوا من قبل ولم يروا هذه الملاحظة.`,
      many: `القاعدة ${position}: ${count} لاعبًا أجابوا من قبل ولم يروا هذه الملاحظة.`,
      other: `القاعدة ${position}: ${count} لاعب أجابوا من قبل ولم يروا هذه الملاحظة.`,
    }),
  noteSavedWarning: (position, count) =>
    pluralize('ar', count, {
      zero: `القاعدة ${position}: لم يجب أي لاعب قبل وجود هذه الملاحظة.`,
      one: `القاعدة ${position}: لاعب واحد أجاب قبل وجود هذه الملاحظة.`,
      two: `القاعدة ${position}: لاعبان أجابا قبل وجود هذه الملاحظة.`,
      few: `القاعدة ${position}: ${count} لاعبين أجابوا قبل وجود هذه الملاحظة.`,
      many: `القاعدة ${position}: ${count} لاعبًا أجابوا قبل وجود هذه الملاحظة.`,
      other: `القاعدة ${position}: ${count} لاعب أجابوا قبل وجود هذه الملاحظة.`,
    }),

  noteEarlier: (at) => `في بعض الأيام يبدأ هذا الصيد مبكرًا، في ${time(at)}.`,
  noteLater: (at) => `في بعض الأيام يبدأ هذا الصيد متأخرًا، في ${time(at)}.`,
  slotDisabledLine: 'إجابتك محفوظة، لكنها غير محتسبة الآن.',
  huntNote: (hunt, note) => `${ltr(hunt)}: ${note}`,
  huntsStarting: (times) => `عمليات الصيد التي تبدأ ${time(times)}:`,
  noValidPair: 'جميع الأوقات معطّلة، لذلك لا يمكن اختيار أي موعد.',

  privacyLink: 'الخصوصية',
  privacyHeading: 'الخصوصية',
  privacyIntro: `ما الذي يحتفظ به ${ltr('compromise')}، ومن يستطيع رؤيته، وكيف تطلب حذفه.`,
  privacyStoredHeading: 'ما الذي يُحفظ',
  privacyStored:
    'الأسماء التي كتبها منشئ الاستطلاع: اسم التحالف وقائمة اللاعبين. ولكل لاعب يجيب: توفّره (الأوقات الفارغة التي أدخلها) ومنطقته الزمنية. ويحتفظ الاستطلاع أيضًا برمز PIN وقواعد الأوقات ووقت إرسال كل إجابة لأول مرة ووقت آخر تعديل لها.',
  privacySeenHeading: 'من يستطيع رؤيته',
  privacySeenPlayers:
    'كل من لديه رابط الاستطلاع ورمز PIN يستطيع رؤية أسماء القائمة ومن أجاب. والأسماء غير مرتبطة بجهاز، لذا يستطيع أيضًا استبدال إجابة أي اسم بإجابة جديدة، لكنه لا يستطيع رؤية ما كانت تقوله. وما دام الاستطلاع مفتوحًا لا يرى نتائج. وبعد إغلاقه يرى النتائج، مع أعداد بدل الأسماء لمن يستطيع الحضور.',
  privacySeenCreator:
    'منشئ الاستطلاع، وهو من يملك رابط الإدارة، يستطيع في أي وقت رؤية كل إجابة مع وقت إرسالها لأول مرة ووقت آخر تعديل، ورمز PIN، والنتائج.',
  privacyDeletedHeading: 'متى يُحذف',
  privacyDeleted: (days) =>
    `يُحذف الاستطلاع وكل ما فيه عندما يحذفه منشئه، وتلقائيًا بعد ${counted(days, day)} دون نشاط. النشاط هو إرسال إجابة أو تعديلها، أو فتح رابط الإدارة. إغلاق الاستطلاع لا يقصّر هذه المدة.`,
  privacyRemovalHeading: 'كيف تطلب حذف شيء',
  privacyRemovalCreator:
    'اطلب ذلك من منشئ الاستطلاع. يستطيع إزالة اسم، فتُحذف إجابة ذلك اللاعب، أو حذف الاستطلاع كله.',
  privacyRemovalWrite: 'أو اكتب إلى',
  privacyNoneHeading: 'ما لا يفعله',
  privacyNoTracking: 'لا توجد تحليلات ولا تتبّع، ولا يرسل التطبيق أي طلبات إلى مواقع أخرى.',
  privacyAddresses:
    'تُستخدم عناوين الزوار فقط للحد من عدد مرات محاولة الزائر الواحد إدخال رمز PIN أو إنشاء استطلاعات. ولا تُخزَّن أبدًا.',
  privacyBrowser:
    'يحفظ متصفحك فقط اللغة وتنسيق الوقت (12 أو 24 ساعة) اللذين اخترتهما، ورمز PIN لكل استطلاع تفتحه.',
};
