import { pluralize } from '../Language';
import type { Messages } from '../Messages';

export const ru: Messages = {
  pageTitle: 'compromise',
  loading: 'Загрузка…',
  createPollLink: 'Создать опрос',
  languageLabel: 'Язык',
  hourLabel: 'Часы',
  minuteLabel: 'Минуты',
  clockLabel: 'Формат времени',
  twelveHourClock: '12 ч',
  twentyFourHourClock: '24 ч',
  periodLabel: 'AM или PM',
  pageNotFound: 'Страница не найдена',

  createPollHeading: 'Создать опрос',
  utcNotice: 'Всё на этом экране указано по UTC.',
  allianceNameLabel: 'Название альянса',
  rosterLabel: 'Список игроков',
  rosterHint: 'Одно имя игрока в строке. Пустые строки игнорируются.',
  pinLabel: 'PIN-код',
  pinHint: 'Игроки вводят его, чтобы открыть опрос. От 4 до 8 цифр.',
  createPollButton: 'Создать опрос',
  creatingPoll: 'Создаём опрос…',
  createFailed: 'Не удалось создать опрос. Попробуйте ещё раз.',

  problemsHeading: 'Пока нельзя создать опрос:',
  invalidAllianceName: (max) =>
    `Название альянса должно содержать от 1 до ${max} ${pluralize('ru', max, { one: 'символа', few: 'символов', many: 'символов', other: 'символов' })}.`,
  emptyRoster: 'В списке должно быть хотя бы одно имя.',
  duplicateNames: 'Эти имена встречаются больше одного раза. Каждое имя должно быть уникальным:',
  tooManyNames: (count, max) => `Имён в списке: ${count}. Допустимо не больше ${max}.`,
  nameTooLong: (max) =>
    `Имя может содержать не больше ${max} ${pluralize('ru', max, { one: 'символа', few: 'символов', many: 'символов', other: 'символов' })}. Это имя слишком длинное:`,
  invalidPin: (min, max) =>
    `PIN-код должен состоять из ${min}–${max} ${pluralize('ru', max, { one: 'цифры', few: 'цифр', many: 'цифр', other: 'цифр' })}.`,
  emptyName: 'Имя не может быть пустым.',

  pollCreatedHeading: 'Опрос создан',
  pollLinkLabel: 'Ссылка на опрос: поделитесь ею с альянсом',
  managementLinkLabel: 'Ссылка для управления: оставьте её себе',
  managementLinkWarning:
    'Сохраните ссылку для управления сейчас. Если вы её потеряете, опросом больше нельзя будет управлять.',

  pinPromptHeading: 'Введите PIN-код',
  pinPromptHint: 'Спросите PIN-код у того, кто поделился ссылкой.',
  openPollButton: 'Открыть опрос',
  wrongPin: 'Неверный PIN-код. Проверьте его и попробуйте ещё раз.',
  pinChanged: 'PIN-код изменился. Введите новый PIN-код.',
  tooManyAttempts: 'Слишком много попыток, повторите через несколько минут.',

  noSuchPoll: 'Такого опроса нет',
  pollUnavailable: 'Не удалось загрузить опрос. Попробуйте позже.',
  searchLabel: 'Поиск по именам',
  responded: (count) => `Ответили: ${count}`,
  rosterSize: (count) =>
    pluralize('ru', count, {
      one: `${count} имя в списке`,
      few: `${count} имени в списке`,
      many: `${count} имён в списке`,
      other: `${count} имени в списке`,
    }),
  noNamesMatch: 'Подходящих имён нет.',

  respondedMark: 'Ответил(а)',
  savedNotice: 'Ваш ответ сохранён.',
  loadResponseFailed: 'Не удалось загрузить это имя. Попробуйте ещё раз.',
  backToNames: 'Назад к именам',
  respondingAs: 'Вы отвечаете как',
  existingResponseWarning:
    'У этого имени уже есть ответ. Здесь его никто не видит, но вы можете заменить его новым.',
  pickAnotherName: 'Выбрать другое имя',
  replaceResponse: 'Заменить новым ответом',

  timesIn: (zone) => `Время: ${zone}`,
  timeZoneLabel: 'Часовой пояс',
  showUtc: 'Показать UTC',
  showMyTime: 'Показать моё время',
  utcLabel: 'UTC',
  freeQuestion: 'Когда вы можете играть?',
  freeHint:
    'Добавьте каждый промежуток, когда вы свободны. Охота длится 30 минут, поэтому вас учтут для охот, которые в него помещаются.',
  noRowsYet:
    'Пока ничего не добавлено. Пока вы не добавите время, вас учитывают как «Никогда» весь день.',
  rowFrom: (position) => `С, промежуток ${position}`,
  rowTo: (position) => `До, промежуток ${position}`,
  rowAvailability: (position) => `Как часто, промежуток ${position}`,
  removeRow: (position) => `Удалить промежуток ${position}`,
  availabilityAlways: 'Всегда',
  availabilityAlwaysMeaning: 'каждая охота',
  availabilityUsually: 'Обычно',
  availabilityUsuallyMeaning: 'минимум 3 из 4',
  tooShort: 'Слишком коротко для охоты в 30 минут.',
  runsPastMidnight: 'Заходит за полночь.',
  addRow: '+ Добавить время',
  rowLimit: (max) =>
    `В одном ответе может быть не больше ${max} ${pluralize('ru', max, { one: 'промежутка', few: 'промежутков', many: 'промежутков', other: 'промежутков' })}.`,
  dayStrip: 'Весь ваш день, начиная с полуночи по вашим часам',
  countsForHeading: 'Вас учитывают для охот, которые начинаются:',
  countsAsNever: 'Вас учитывают как «Никогда» весь день.',
  confirmTimeZone: (zone) => `Мой часовой пояс — ${zone}`,
  confirmTimeZoneFirst: 'Подтвердите часовой пояс перед отправкой.',
  submitResponse: 'Отправить ответ',
  savingResponse: 'Сохраняем…',
  saveFailed: 'Не удалось сохранить ваш ответ. Попробуйте ещё раз.',
  pollClosedNotice: 'Этот опрос закрыт. Он больше не принимает новые ответы и изменения.',

  manageHeading: 'Управление опросом',
  managementLinkInvalid:
    'Эта ссылка для управления недействительна. Используйте ссылку, которую вы сохранили при создании опроса.',
  actionFailed: 'Не получилось. Попробуйте ещё раз.',
  savingChanges: 'Сохраняем…',
  changeRefusedHeading: 'Это изменение нельзя сохранить:',
  cancel: 'Отмена',
  linksHeading: 'Ссылки',

  openingHeading: 'Приём ответов',
  pollIsOpen: 'Опрос открыт.',
  deletesOn: (date) =>
    `Опрос удалится сам ${date} (UTC), если до этого никто не отправит и не изменит ответ и не откроет эту страницу. Закрытие опроса этого не меняет.`,
  pollIsClosed: 'Опрос закрыт.',
  openMeans: 'Игроки могут отвечать и заменять свои ответы новыми.',
  closedMeans:
    'Игроки не могут отвечать и менять ответы. Вы по-прежнему можете менять здесь всё и можете снова открыть опрос.',
  closePoll: 'Закрыть опрос',
  reopenPoll: 'Открыть опрос снова',

  settingsHeading: 'Настройки',
  currentPinLabel: 'PIN-код',
  currentPinHint:
    'Это текущий PIN-код. Если его сменить, все игроки потеряют доступ, пока не введут новый. От 4 до 8 цифр.',
  saveSettings: 'Сохранить настройки',
  settingsSaved: 'Сохранено.',
  settingsFailed: 'Не удалось сохранить настройки. Попробуйте ещё раз.',

  rosterHeading: 'Список игроков',
  renameName: 'Переименовать',
  removeName: 'Убрать',
  renameLabel: 'Новое имя',
  saveName: 'Сохранить имя',
  nameSaveFailed: 'Не удалось сохранить имя. Попробуйте ещё раз.',
  removeNameWarning: 'У этого имени есть ответ. Если убрать имя, его ответ будет удалён навсегда.',
  confirmRemoveName: 'Убрать имя и его ответ',
  addNameLabel: 'Добавить имя',
  addName: 'Добавить имя',
  nameAdded: 'Имя добавлено.',

  responsesHeading: 'Ответы',
  noResponsesYet: 'Пока никто не ответил.',
  readResponse: 'Открыть',
  closeResponse: 'Закрыть этот ответ',
  noResponseYet: 'У этого имени нет ответа.',
  firstSubmitted: 'Впервые отправлен',
  lastChanged: 'Последнее изменение',
  deleteResponse: 'Удалить этот ответ',
  deleteResponseWarning: 'Удалить этот ответ навсегда? Имя останется в списке.',
  confirmDeleteResponse: 'Удалить ответ',

  deletePollHeading: 'Удалить опрос',
  deletePollHint: 'Удаление навсегда стирает список, все ответы и обе ссылки. Это нельзя отменить.',
  deletePollWarning:
    'Удалить этот опрос и всё, что в нём есть, навсегда? Обе ссылки будут сообщать, что такого опроса нет.',
  confirmDeletePoll: 'Удалить опрос навсегда',
  deletePoll: 'Удалить опрос',
  pollDeleted: 'Опрос удалён. Обе ссылки теперь сообщают, что такого опроса нет.',

  manageKeyRefused: 'Эта ссылка для управления неверна. Проверьте, что вы скопировали её целиком.',
  resultsUnavailable: 'Не удалось загрузить результаты. Попробуйте позже.',
  noResultYet: 'Результата пока нет. Никто не ответил.',
  yourTime: 'ваше время',
  bestHeading: 'Лучшее время охоты на медведя',
  alternativeHeading: 'Другое время',
  backToBest: '← Назад к лучшему времени',
  huntName: (hunt) => `BT${hunt}`,
  onlyAtThisHunt: (count) =>
    pluralize('ru', count, {
      one: `${count} игрок только на этой охоте`,
      few: `${count} игрока только на этой охоте`,
      many: `${count} игроков только на этой охоте`,
      other: `${count} игрока только на этой охоте`,
    }),
  tiedStarts: (from, to) => `Любое начало с ${from} по ${to} одинаково хорошо`,
  expectedAttendance: 'ожидаемая явка',
  canJoinEither: (count) =>
    pluralize('ru', count, {
      one: `${count} игрок может прийти на любую охоту`,
      few: `${count} игрока могут прийти на любую охоту`,
      many: `${count} игроков могут прийти на любую охоту`,
      other: `${count} игрока могут прийти на любую охоту`,
    }),
  respondedOfRoster: (responded, roster) => `Ответили: ${responded} из ${roster}`,
  validUntil: (date) => `Это время действует до ${date}`,
  addsNobody: (hunt) =>
    `${hunt} никого не добавляет: нет тех, кто свободен только тогда, поэтому другая охота уже охватывает всех учтённых игроков.`,
  chartHeading: 'Явка в течение дня',
  chartLabel: 'Сколько игроков свободно для охоты, начинающейся в каждое время суток',
  chartCaption:
    'Игроки, свободные для охоты, начинающейся в каждое время. Закрашенные полосы — 30 минут BT1 и BT2.',
  chartDisabledCaption: 'Красный: отключено.',
  usuallyCountsHalf: 'Обычно (считается за половину)',
  whoCanComeHeading: 'Кто может прийти',
  groupOnly: (hunt) => `Только ${hunt}`,
  groupEither: 'Любая охота',
  groupNeither: 'Никакая',
  otherOptionsHeading: 'Другие варианты',
  optionPair: (bt1, bt2) => `${bt1} и ${bt2}`,
  optionBest: 'лучший',
  optionBelow: (amount) => `−${amount}`,
  noResponseHeading: (count) => `Ещё не ответили · ${count}`,

  slotRulesHeading: 'Правила для слотов',
  slotRulesHint:
    'Правило охватывает диапазон времени начала по UTC. Оно либо отключает эти слоты, либо добавляет заметку для игроков. Если отключающий диапазон и диапазон с заметкой пересекаются, побеждает отключение.',
  noSlotRules: 'Правил пока нет. Можно выбрать любой слот.',
  addSlotRule: '+ Добавить правило',
  slotRuleLimit: (max) =>
    `В одном опросе может быть не больше ${max} ${pluralize('ru', max, { one: 'правила', few: 'правил', many: 'правил', other: 'правил' })}.`,
  slotRuleLabel: (position) => `Правило ${position}`,
  removeSlotRule: (position) => `Удалить правило ${position}`,
  slotRuleKindLabel: (position) => `Что делает правило ${position}`,
  slotRuleKindDisable: 'Отключить эти слоты',
  slotRuleKindEarlier: 'Заметка: иногда раньше',
  slotRuleKindLater: 'Заметка: иногда позже',
  slotRuleFrom: (position) => `Первое начало, правило ${position} (UTC)`,
  slotRuleTo: (position) => `Последнее начало, правило ${position} (UTC)`,
  slotRuleNoteTime: (position) => `Начало в, правило ${position} (UTC)`,
  slotRuleNoteTimeHint: 'Время вне диапазона выше, с точностью до 5 минут.',
  tooManySlotRules: (count, max) => `Правил: ${count}. В одном опросе допустимо не больше ${max}.`,
  invalidSlotRule: (position) => `В правиле ${position} указано время, не кратное 5 минутам.`,
  noteTimeInsideRange: (position) =>
    `Время в правиле ${position} должно быть вне диапазона, который охватывает правило.`,
  saveSlotRules: 'Сохранить правила',
  slotRulesSaved: 'Правила сохранены.',
  slotRulesFailed: 'Не удалось сохранить правила. Попробуйте ещё раз.',
  noteUnsavedWarning: (position, count) =>
    pluralize('ru', count, {
      one: `Правило ${position}: ${count} игрок уже ответил и не видел этой заметки.`,
      few: `Правило ${position}: ${count} игрока уже ответили и не видели этой заметки.`,
      many: `Правило ${position}: ${count} игроков уже ответили и не видели этой заметки.`,
      other: `Правило ${position}: ${count} игрока уже ответили и не видели этой заметки.`,
    }),
  noteSavedWarning: (position, count) =>
    pluralize('ru', count, {
      one: `Правило ${position}: ${count} игрок ответил до появления этой заметки.`,
      few: `Правило ${position}: ${count} игрока ответили до появления этой заметки.`,
      many: `Правило ${position}: ${count} игроков ответили до появления этой заметки.`,
      other: `Правило ${position}: ${count} игрока ответили до появления этой заметки.`,
    }),

  noteEarlier: (time) => `В некоторые дни эта охота начинается раньше, в ${time}.`,
  noteLater: (time) => `В некоторые дни эта охота начинается позже, в ${time}.`,
  slotDisabledLine: 'Ваш ответ сохранён, но сейчас не учитывается.',
  huntNote: (hunt, note) => `${hunt}: ${note}`,
  huntsStarting: (times) => `Охоты, которые начинаются ${times}:`,
  noValidPair: 'Все слоты отключены, поэтому выбрать время нельзя.',

  privacyLink: 'Конфиденциальность',
  privacyHeading: 'Конфиденциальность',
  privacyIntro: 'Что хранит compromise, кто это видит и как это удалить.',
  privacyStoredHeading: 'Что хранится',
  privacyStored:
    'Имена, которые ввёл создатель опроса: название альянса и список игроков. Для каждого ответившего игрока — его доступность (свободное время, которое он указал) и часовой пояс. Опрос также хранит свой PIN-код, правила для слотов и время, когда каждый ответ был впервые отправлен и в последний раз изменён.',
  privacySeenHeading: 'Кто это видит',
  privacySeenPlayers:
    'Любой, у кого есть ссылка на опрос и PIN-код, видит имена из списка и то, кто уже ответил. Имена не привязаны к устройству, поэтому такой человек может также заменить ответ любого имени новым, но не может увидеть, что в нём было. Пока опрос открыт, результатов он не видит. После закрытия он видит результаты, где вместо имён показано число тех, кто может прийти.',
  privacySeenCreator:
    'Создатель опроса, у которого есть ссылка для управления, в любой момент видит каждый ответ со временем первой отправки и последнего изменения, PIN-код и результаты.',
  privacyDeletedHeading: 'Когда это удаляется',
  privacyDeleted: (days) =>
    `Опрос и всё, что в нём есть, удаляются, когда создатель удаляет опрос, и автоматически через ${pluralize('ru', days, { one: `${days} день`, few: `${days} дня`, many: `${days} дней`, other: `${days} дня` })} без активности. Активность — это отправка или изменение ответа либо открытие ссылки для управления. Закрытие опроса этот срок не сокращает.`,
  privacyRemovalHeading: 'Как удалить данные',
  privacyRemovalCreator:
    'Попросите создателя опроса. Он может убрать имя — тогда ответ этого игрока удаляется — или удалить весь опрос.',
  privacyRemovalWrite: 'Или напишите на',
  privacyNoneHeading: 'Чего здесь нет',
  privacyNoTracking: 'Нет ни аналитики, ни слежения, и приложение не обращается к другим сайтам.',
  privacyAddresses:
    'Адреса посетителей используются только для ограничения того, как часто один посетитель может пробовать PIN-коды или создавать опросы. Они нигде не хранятся.',
  privacyBrowser:
    'Ваш браузер хранит только выбранные вами язык и формат времени (12 или 24 часа), а также PIN-код каждого открытого вами опроса.',
};
