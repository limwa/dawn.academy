import { pluralize } from '../Language';
import type { Messages } from '../Messages';

export const uk: Messages = {
  pageTitle: 'compromise',
  loading: 'Завантаження…',
  createPollLink: 'Створити опитування',
  languageLabel: 'Мова',
  hourLabel: 'Години',
  minuteLabel: 'Хвилини',
  pageNotFound: 'Сторінку не знайдено',

  createPollHeading: 'Створити опитування',
  utcNotice: 'Усе на цьому екрані вказано за UTC.',
  allianceNameLabel: 'Назва альянсу',
  rosterLabel: 'Список гравців',
  rosterHint: 'Одне ім’я гравця в рядку. Порожні рядки ігноруються.',
  pinLabel: 'PIN-код',
  pinHint: 'Гравці вводять його, щоб відкрити опитування. Від 4 до 8 цифр.',
  createPollButton: 'Створити опитування',
  creatingPoll: 'Створюємо опитування…',
  createFailed: 'Не вдалося створити опитування. Спробуйте ще раз.',

  problemsHeading: 'Опитування поки що не можна створити:',
  invalidAllianceName: (max) =>
    `Назва альянсу має містити від 1 до ${max} ${pluralize('uk', max, { one: 'символу', few: 'символів', many: 'символів', other: 'символу' })}.`,
  emptyRoster: 'У списку має бути принаймні одне ім’я.',
  duplicateNames: 'Ці імена трапляються більше ніж один раз. Кожне ім’я має бути унікальним:',
  tooManyNames: (count, max) => `Імен у списку: ${count}. Дозволено не більше ${max}.`,
  nameTooLong: (max) =>
    `Ім’я може містити не більше ${max} ${pluralize('uk', max, { one: 'символу', few: 'символів', many: 'символів', other: 'символу' })}. Це ім’я задовге:`,
  invalidPin: (min, max) =>
    `PIN-код має складатися з ${min}–${max} ${pluralize('uk', max, { one: 'цифри', few: 'цифр', many: 'цифр', other: 'цифри' })}.`,
  emptyName: 'Ім’я не може бути порожнім.',

  pollCreatedHeading: 'Опитування створено',
  pollLinkLabel: 'Посилання на опитування: поділіться ним з альянсом',
  managementLinkLabel: 'Посилання для керування: залиште його собі',
  managementLinkWarning:
    'Збережіть посилання для керування зараз. Якщо ви його загубите, опитуванням більше не можна буде керувати.',

  pinPromptHeading: 'Введіть PIN-код',
  pinPromptHint: 'Запитайте PIN-код у того, хто поділився посиланням.',
  openPollButton: 'Відкрити опитування',
  wrongPin: 'PIN-код неправильний. Перевірте його й спробуйте ще раз.',
  pinChanged: 'PIN-код змінився. Введіть новий PIN-код.',
  tooManyAttempts: 'Забагато спроб, повторіть за кілька хвилин.',

  noSuchPoll: 'Такого опитування немає',
  pollUnavailable: 'Не вдалося завантажити опитування. Спробуйте пізніше.',
  searchLabel: 'Пошук за іменами',
  responded: (count) => `Відповіли: ${count}`,
  rosterSize: (count) =>
    pluralize('uk', count, {
      one: `${count} ім’я в списку`,
      few: `${count} імені в списку`,
      many: `${count} імен у списку`,
      other: `${count} імені в списку`,
    }),
  noNamesMatch: 'Жодне ім’я не підходить.',

  respondedMark: 'Відповів(ла)',
  savedNotice: 'Вашу відповідь збережено.',
  loadResponseFailed: 'Не вдалося завантажити це ім’я. Спробуйте ще раз.',
  backToNames: 'Назад до імен',
  respondingAs: 'Ви відповідаєте як',
  existingResponseWarning: 'Це ім’я вже має відповідь.',
  pickAnotherName: 'Вибрати інше ім’я',
  editExistingResponse: 'Змінити наявну відповідь',

  timesIn: (zone) => `Час: ${zone}`,
  timeZoneLabel: 'Часовий пояс',
  showUtc: 'Показати UTC',
  showMyTime: 'Показати мій час',
  utcLabel: 'UTC',
  freeQuestion: 'Коли ви можете грати?',
  freeHint:
    'Додайте кожен проміжок, коли ви вільні. Полювання триває 30 хвилин, тож вас враховують для полювань, які в нього вміщуються.',
  noRowsYet:
    'Поки що нічого не додано. Доки ви не додасте час, вас враховують як «Ніколи» весь день.',
  rowFrom: (position) => `Від, проміжок ${position}`,
  rowTo: (position) => `До, проміжок ${position}`,
  rowLevel: (position) => `Як часто, проміжок ${position}`,
  removeRow: (position) => `Видалити проміжок ${position}`,
  levelAlways: 'Завжди',
  levelAlwaysMeaning: 'кожне полювання',
  levelUsually: 'Зазвичай',
  levelUsuallyMeaning: 'щонайменше 3 з 4',
  tooShort: 'Закороткий для полювання на 30 хвилин.',
  runsPastMidnight: 'Переходить за північ.',
  addRow: '+ Додати час',
  rowLimit: (max) =>
    `В одній відповіді може бути не більше ${max} ${pluralize('uk', max, { one: 'проміжку', few: 'проміжків', many: 'проміжків', other: 'проміжку' })}.`,
  dayStrip: 'Весь ваш день, починаючи від опівночі за вашим годинником',
  countsForHeading: 'Вас враховують для полювань, які починаються:',
  countsAsNever: 'Вас враховують як «Ніколи» весь день.',
  timeZoneChanged: (stored, current) =>
    `Ваш часовий пояс змінився з ${stored} на ${current}. Ваш час залишається на тих самих місцях на годиннику. Перевірте, чи він і далі вам підходить. Новий часовий пояс збережеться під час надсилання.`,
  confirmTimeZone: (zone) => `Мій часовий пояс — ${zone}`,
  confirmTimeZoneFirst: 'Підтвердьте часовий пояс перед надсиланням.',
  submitResponse: 'Надіслати відповідь',
  savingResponse: 'Зберігаємо…',
  saveFailed: 'Не вдалося зберегти вашу відповідь. Спробуйте ще раз.',
  pollClosedNotice: 'Це опитування закрите. Воно більше не приймає нових відповідей і змін.',

  manageHeading: 'Керування опитуванням',
  managementLinkInvalid:
    'Це посилання для керування недійсне. Скористайтеся посиланням, яке ви зберегли під час створення опитування.',
  actionFailed: 'Не вийшло. Спробуйте ще раз.',
  savingChanges: 'Зберігаємо…',
  changeRefusedHeading: 'Цю зміну не можна зберегти:',
  cancel: 'Скасувати',
  linksHeading: 'Посилання',

  openingHeading: 'Приймання відповідей',
  pollIsOpen: 'Опитування відкрите.',
  deletesOn: (date) =>
    `Опитування саме видалиться ${date} (UTC), якщо до того ніхто не надішле й не змінить відповідь і не відкриє цю сторінку. Закриття опитування цього не змінює.`,
  pollIsClosed: 'Опитування закрите.',
  openMeans: 'Гравці можуть відповідати й виправляти свої відповіді.',
  closedMeans:
    'Гравці не можуть відповідати й змінювати відповіді. Ви й далі можете змінювати тут усе та можете знову відкрити опитування.',
  closePoll: 'Закрити опитування',
  reopenPoll: 'Знову відкрити опитування',

  settingsHeading: 'Налаштування',
  currentPinLabel: 'PIN-код',
  currentPinHint:
    'Це поточний PIN-код. Якщо його змінити, усі гравці втратять доступ, доки не введуть новий. Від 4 до 8 цифр.',
  saveSettings: 'Зберегти налаштування',
  settingsSaved: 'Збережено.',
  settingsFailed: 'Не вдалося зберегти налаштування. Спробуйте ще раз.',

  rosterHeading: 'Список гравців',
  renameName: 'Перейменувати',
  removeName: 'Прибрати',
  renameLabel: 'Нове ім’я',
  saveName: 'Зберегти ім’я',
  nameSaveFailed: 'Не вдалося зберегти ім’я. Спробуйте ще раз.',
  removeNameWarning:
    'Це ім’я має відповідь. Якщо прибрати ім’я, його відповідь буде видалено назавжди.',
  confirmRemoveName: 'Прибрати ім’я та його відповідь',
  addNameLabel: 'Додати ім’я',
  addName: 'Додати ім’я',
  nameAdded: 'Ім’я додано.',

  responsesHeading: 'Відповіді',
  noResponsesYet: 'Ніхто ще не відповів.',
  readResponse: 'Відкрити',
  closeResponse: 'Закрити цю відповідь',
  noResponseYet: 'Це ім’я не має відповіді.',
  firstSubmitted: 'Вперше надіслано',
  lastChanged: 'Остання зміна',
  deleteResponse: 'Видалити цю відповідь',
  deleteResponseWarning: 'Видалити цю відповідь назавжди? Ім’я залишиться в списку.',
  confirmDeleteResponse: 'Видалити відповідь',

  deletePollHeading: 'Видалити опитування',
  deletePollHint:
    'Видалення назавжди стирає список, усі відповіді й обидва посилання. Це не можна скасувати.',
  deletePollWarning:
    'Видалити це опитування та все, що в ньому є, назавжди? Обидва посилання повідомлятимуть, що такого опитування немає.',
  confirmDeletePoll: 'Видалити опитування назавжди',
  deletePoll: 'Видалити опитування',
  pollDeleted:
    'Опитування видалено. Обидва посилання тепер повідомляють, що такого опитування немає.',

  manageKeyRefused:
    'Це посилання для керування неправильне. Перевірте, чи ви скопіювали його повністю.',
  resultsUnavailable: 'Не вдалося завантажити результати. Спробуйте пізніше.',
  noResultYet: 'Результату поки немає. Ніхто не відповів.',
  yourTime: 'ваш час',
  bestHeading: 'Найкращий час полювання на ведмедя',
  alternativeHeading: 'Інший час',
  backToBest: '← Назад до найкращого часу',
  huntName: (hunt) => `BT${hunt}`,
  playersCount: (count) =>
    pluralize('uk', count, {
      one: `${count} гравець`,
      few: `${count} гравці`,
      many: `${count} гравців`,
      other: `${count} гравця`,
    }),
  tiedStarts: (from, to) => `Будь-який початок з ${from} по ${to} однаково добрий`,
  expectedAttendance: 'очікувана явка',
  moreCanJoinEither: (count) =>
    pluralize('uk', count, {
      one: `Ще ${count} може прийти на будь-яке полювання`,
      few: `Ще ${count} можуть прийти на будь-яке полювання`,
      many: `Ще ${count} можуть прийти на будь-яке полювання`,
      other: `Ще ${count} можуть прийти на будь-яке полювання`,
    }),
  respondedOfRoster: (responded, roster) => `Відповіли: ${responded} з ${roster}`,
  validUntil: (date) => `Цей час діє до ${date}`,
  addsNobody: (hunt) =>
    `${hunt} нікого не додає: немає тих, хто вільний лише тоді, тож інше полювання вже охоплює всіх врахованих гравців.`,
  chartHeading: 'Явка впродовж дня',
  chartLabel: 'Скільки гравців вільні для полювання, що починається в кожну пору доби',
  chartCaption:
    'Гравці, вільні для полювання, що починається в кожен час. Зафарбовані смуги — це 30 хвилин BT1 і BT2.',
  chartDisabledCaption: 'Червоний: вимкнено.',
  usuallyCountsHalf: 'Зазвичай (рахується за половину)',
  whoCanComeHeading: 'Хто може прийти',
  groupOnly: (hunt) => `Лише ${hunt}`,
  groupEither: 'Будь-яке полювання',
  groupNeither: 'Жодне',
  otherOptionsHeading: 'Інші варіанти',
  optionPair: (bt1, bt2) => `${bt1} і ${bt2}`,
  optionBest: 'найкращий',
  optionBelow: (amount) => `−${amount}`,
  noResponseHeading: (count) => `Ще не відповіли · ${count}`,

  slotRulesHeading: 'Правила для слотів',
  slotRulesHint:
    'Правило охоплює діапазон часу початку за UTC. Воно або вимикає ці слоти, або додає нотатку для гравців. Якщо діапазон, що вимикає, і діапазон із нотаткою перетинаються, перемагає вимкнення.',
  noSlotRules: 'Правил поки немає. Можна вибрати будь-який слот.',
  addSlotRule: '+ Додати правило',
  slotRuleLimit: (max) =>
    `В одному опитуванні може бути не більше ${max} ${pluralize('uk', max, { one: 'правила', few: 'правил', many: 'правил', other: 'правила' })}.`,
  slotRuleLabel: (position) => `Правило ${position}`,
  removeSlotRule: (position) => `Видалити правило ${position}`,
  slotRuleKindLabel: (position) => `Що робить правило ${position}`,
  slotRuleKindDisable: 'Вимкнути ці слоти',
  slotRuleKindEarlier: 'Нотатка: іноді раніше',
  slotRuleKindLater: 'Нотатка: іноді пізніше',
  slotRuleFrom: (position) => `Перший початок, правило ${position} (UTC)`,
  slotRuleTo: (position) => `Останній початок, правило ${position} (UTC)`,
  slotRuleNoteTime: (position) => `Початок о, правило ${position} (UTC)`,
  slotRuleNoteTimeHint: 'Час поза діапазоном вище, з точністю до 5 хвилин.',
  tooManySlotRules: (count, max) =>
    `Правил: ${count}. В одному опитуванні дозволено не більше ${max}.`,
  invalidSlotRule: (position) => `У правилі ${position} указано час, не кратний 5 хвилинам.`,
  noteTimeInsideRange: (position) =>
    `Час у правилі ${position} має бути поза діапазоном, який охоплює правило.`,
  saveSlotRules: 'Зберегти правила',
  slotRulesSaved: 'Правила збережено.',
  slotRulesFailed: 'Не вдалося зберегти правила. Спробуйте ще раз.',
  noteUnsavedWarning: (position, count) =>
    pluralize('uk', count, {
      one: `Правило ${position}: ${count} гравець уже відповів і не бачив цієї нотатки.`,
      few: `Правило ${position}: ${count} гравці вже відповіли й не бачили цієї нотатки.`,
      many: `Правило ${position}: ${count} гравців уже відповіли й не бачили цієї нотатки.`,
      other: `Правило ${position}: ${count} гравця вже відповіли й не бачили цієї нотатки.`,
    }),
  noteSavedWarning: (position, count) =>
    pluralize('uk', count, {
      one: `Правило ${position}: ${count} гравець відповів до появи цієї нотатки.`,
      few: `Правило ${position}: ${count} гравці відповіли до появи цієї нотатки.`,
      many: `Правило ${position}: ${count} гравців відповіли до появи цієї нотатки.`,
      other: `Правило ${position}: ${count} гравця відповіли до появи цієї нотатки.`,
    }),

  noteEarlier: (time) => `В окремі дні це полювання починається раніше, о ${time}.`,
  noteLater: (time) => `В окремі дні це полювання починається пізніше, о ${time}.`,
  slotDisabledLine: 'Вашу відповідь збережено, але зараз її не враховують.',
  huntNote: (hunt, note) => `${hunt}: ${note}`,
  noValidPair: 'Усі слоти вимкнено, тож обрати час неможливо.',
};
