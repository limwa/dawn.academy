import { pluralize } from '../Language';
import type { Messages } from '../Messages';

export const es: Messages = {
  pageTitle: 'compromise',
  loading: 'Cargando…',
  createPollLink: 'Crear una encuesta',
  languageLabel: 'Idioma',
  hourLabel: 'Hora',
  minuteLabel: 'Minutos',
  clockLabel: 'Formato de hora',
  twelveHourClock: '12 h',
  twentyFourHourClock: '24 h',
  periodLabel: 'a. m. o p. m.',
  pageNotFound: 'Página no encontrada',

  createPollHeading: 'Crear una encuesta',
  utcNotice: 'Todo en esta pantalla está en UTC.',
  allianceNameLabel: 'Nombre de la alianza',
  rosterLabel: 'Lista de jugadores',
  rosterHint: 'Un nombre de jugador por línea. Las líneas en blanco se ignoran.',
  pinLabel: 'PIN',
  pinHint: 'Los jugadores lo introducen para abrir la encuesta. De 4 a 8 dígitos.',
  createPollButton: 'Crear encuesta',
  creatingPoll: 'Creando la encuesta…',
  createFailed: 'No se pudo crear la encuesta. Inténtalo de nuevo.',

  problemsHeading: 'Todavía no se puede crear la encuesta:',
  invalidAllianceName: (max) =>
    `El nombre de la alianza debe tener de 1 a ${max} ${pluralize('es', max, { one: 'carácter', many: 'caracteres', other: 'caracteres' })}.`,
  emptyRoster: 'La lista necesita al menos un nombre.',
  duplicateNames: 'Estos nombres aparecen más de una vez. Cada nombre debe ser único:',
  tooManyNames: (count, max) => `La lista tiene ${count} nombres. Puede tener como máximo ${max}.`,
  nameTooLong: (max) =>
    `Los nombres pueden tener como máximo ${max} caracteres. Este nombre es demasiado largo:`,
  invalidPin: (min, max) => `El PIN debe tener de ${min} a ${max} dígitos.`,
  emptyName: 'Un nombre no puede estar en blanco.',

  pollCreatedHeading: 'Encuesta creada',
  pollLinkLabel: 'Enlace de la encuesta: compártelo con tu alianza',
  managementLinkLabel: 'Enlace de gestión: guárdalo solo para ti',
  managementLinkWarning:
    'Guarda ahora el enlace de gestión. Si lo pierdes, ya no podrás gestionar la encuesta.',

  pinPromptHeading: 'Introduce el PIN',
  pinPromptHint: 'Pide el PIN a quien compartió este enlace.',
  openPollButton: 'Abrir encuesta',
  wrongPin: 'Ese PIN no es correcto. Compruébalo e inténtalo de nuevo.',
  pinChanged: 'El PIN ha cambiado. Introduce el nuevo PIN.',
  tooManyAttempts: 'Demasiados intentos. Prueba de nuevo en unos minutos.',

  noSuchPoll: 'No existe esa encuesta',
  pollUnavailable: 'No se pudo cargar la encuesta. Inténtalo más tarde.',
  searchLabel: 'Buscar nombres',
  responded: (count) => `Han respondido: ${count}`,
  rosterSize: (count) =>
    pluralize('es', count, {
      one: `${count} nombre en la lista`,
      many: `${count} nombres en la lista`,
      other: `${count} nombres en la lista`,
    }),
  noNamesMatch: 'Ningún nombre coincide.',

  respondedMark: 'Ha respondido',
  savedNotice: 'Tu respuesta se ha guardado.',
  loadResponseFailed: 'No se pudo cargar este nombre. Inténtalo de nuevo.',
  backToNames: 'Volver a los nombres',
  respondingAs: 'Respondiendo como',
  existingResponseWarning:
    'Este nombre ya tiene una respuesta. Nadie puede verla aquí, pero puedes reemplazarla por una nueva.',
  pickAnotherName: 'Elegir otro nombre',
  replaceResponse: 'Reemplazarla por una respuesta nueva',

  timesIn: (zone) => `Horas en ${zone}`,
  timeZoneLabel: 'Zona horaria',
  showUtc: 'Mostrar UTC',
  showMyTime: 'Mostrar mi hora',
  utcLabel: 'UTC',
  freeQuestion: '¿Cuándo estás libre para jugar?',
  freeHint:
    'Añade cada tramo en el que estés libre. Una caza dura 30 minutos, así que cuentas para las cazas que caben dentro.',
  noRowsYet:
    'Todavía no has añadido nada. Hasta que añadas una hora, cuentas como Nunca todo el día.',
  rowFrom: (position) => `Desde, tramo ${position}`,
  rowTo: (position) => `Hasta, tramo ${position}`,
  rowAvailability: (position) => `Con qué frecuencia, tramo ${position}`,
  removeRow: (position) => `Quitar el tramo ${position}`,
  availabilityAlways: 'Siempre',
  availabilityAlwaysMeaning: 'todas las cazas',
  availabilityUsually: 'Casi siempre',
  availabilityUsuallyMeaning: 'al menos 3 de cada 4',
  tooShort: 'Demasiado corto para una caza de 30 minutos.',
  runsPastMidnight: 'Pasa de medianoche.',
  addRow: '+ Añadir una hora',
  rowLimit: (max) => `Una respuesta puede tener como máximo ${max} tramos.`,
  dayStrip: 'Todo tu día, desde la medianoche de tu reloj',
  countsForHeading: 'Cuentas para las cazas que empiezan:',
  countsAsNever: 'Cuentas como Nunca todo el día.',
  confirmTimeZone: (zone) => `Mi zona horaria es ${zone}`,
  confirmTimeZoneFirst: 'Confirma tu zona horaria antes de enviar.',
  submitResponse: 'Enviar respuesta',
  savingResponse: 'Guardando…',
  saveFailed: 'No se pudo guardar tu respuesta. Inténtalo de nuevo.',
  pollClosedNotice: 'Esta encuesta está cerrada. Ya no admite respuestas nuevas ni cambios.',

  manageHeading: 'Gestionar la encuesta',
  managementLinkInvalid:
    'Este enlace de gestión no es válido. Usa el enlace de gestión que guardaste al crear la encuesta.',
  actionFailed: 'No se pudo completar. Inténtalo de nuevo.',
  savingChanges: 'Guardando…',
  changeRefusedHeading: 'No se puede guardar ese cambio:',
  cancel: 'Cancelar',
  linksHeading: 'Enlaces',

  openingHeading: 'Recibiendo respuestas',
  pollIsOpen: 'La encuesta está abierta.',
  deletesOn: (date) =>
    `Esta encuesta se borra sola el ${date} (UTC) si antes nadie envía ni cambia una respuesta, ni abre esta página. Cerrar la encuesta no cambia esto.`,
  pollIsClosed: 'La encuesta está cerrada.',
  openMeans: 'Los jugadores pueden responder y reemplazar sus respuestas por otras nuevas.',
  closedMeans:
    'Los jugadores no pueden responder ni cambiar una respuesta. Tú puedes seguir cambiando todo aquí y puedes reabrir la encuesta.',
  closePoll: 'Cerrar la encuesta',
  reopenPoll: 'Reabrir la encuesta',

  settingsHeading: 'Ajustes',
  currentPinLabel: 'PIN',
  currentPinHint:
    'Este es el PIN actual. Si lo cambias, ningún jugador podrá entrar hasta que introduzca el nuevo. De 4 a 8 dígitos.',
  saveSettings: 'Guardar ajustes',
  settingsSaved: 'Guardado.',
  settingsFailed: 'No se pudieron guardar los ajustes. Inténtalo de nuevo.',

  rosterHeading: 'Lista de jugadores',
  renameName: 'Renombrar',
  removeName: 'Quitar',
  renameLabel: 'Nombre nuevo',
  saveName: 'Guardar nombre',
  nameSaveFailed: 'No se pudo guardar el nombre. Inténtalo de nuevo.',
  removeNameWarning:
    'Este nombre tiene una respuesta. Si lo quitas, su respuesta se borra para siempre.',
  confirmRemoveName: 'Quitar el nombre y su respuesta',
  addNameLabel: 'Añadir un nombre',
  addName: 'Añadir nombre',
  nameAdded: 'Nombre añadido.',

  responsesHeading: 'Respuestas',
  noResponsesYet: 'Todavía no ha respondido nadie.',
  readResponse: 'Ver',
  closeResponse: 'Cerrar esta respuesta',
  noResponseYet: 'Este nombre no tiene respuesta.',
  firstSubmitted: 'Enviada por primera vez',
  lastChanged: 'Último cambio',
  deleteResponse: 'Borrar esta respuesta',
  deleteResponseWarning: '¿Borrar esta respuesta para siempre? El nombre sigue en la lista.',
  confirmDeleteResponse: 'Borrar la respuesta',

  deletePollHeading: 'Borrar la encuesta',
  deletePollHint:
    'Al borrarla se eliminan la lista, todas las respuestas y los dos enlaces, para siempre. No se puede deshacer.',
  deletePollWarning:
    '¿Borrar esta encuesta y todo lo que contiene para siempre? Los dos enlaces dirán que la encuesta no existe.',
  confirmDeletePoll: 'Borrar la encuesta para siempre',
  deletePoll: 'Borrar la encuesta',
  pollDeleted: 'La encuesta se ha borrado. Los dos enlaces dicen ahora que no existe.',

  manageKeyRefused: 'Este enlace de gestión no es correcto. Comprueba que lo copiaste entero.',
  resultsUnavailable: 'No se pudieron cargar los resultados. Inténtalo más tarde.',
  noResultYet: 'Todavía no hay resultado. Nadie ha respondido.',
  yourTime: 'tu hora',
  bestHeading: 'Mejores horarios de caza del oso',
  alternativeHeading: 'Horarios alternativos',
  backToBest: '← Volver a los mejores horarios',
  huntName: (hunt) => `BT${hunt}`,
  onlyAtThisHunt: (count) =>
    pluralize('es', count, {
      one: `${count} jugador solo en esta caza`,
      many: `${count} jugadores solo en esta caza`,
      other: `${count} jugadores solo en esta caza`,
    }),
  tiedStarts: (from, to) => `Cualquier inicio de ${from} a ${to} es igual de bueno`,
  expectedAttendance: 'asistencia esperada',
  canJoinEither: (count) =>
    pluralize('es', count, {
      one: `${count} jugador puede unirse a cualquiera de las cazas`,
      many: `${count} jugadores pueden unirse a cualquiera de las cazas`,
      other: `${count} jugadores pueden unirse a cualquiera de las cazas`,
    }),
  respondedOfRoster: (responded, roster) => `Han respondido ${responded} de ${roster} jugadores`,
  validUntil: (date) => `Estos horarios son válidos hasta el ${date}`,
  addsNobody: (hunt) =>
    `${hunt} no suma a nadie: nadie está disponible solo en esa, así que la otra caza ya alcanza a todos los contados.`,
  chartHeading: 'Asistencia a lo largo del día',
  chartLabel: 'Cuántos jugadores están libres para una caza que empieza a cada hora del día',
  chartCaption:
    'Jugadores libres para una caza que empieza a cada hora. Las franjas sombreadas son los 30 minutos de BT1 y BT2.',
  chartDisabledCaption: 'Rojo: desactivado.',
  usuallyCountsHalf: 'Casi siempre (cuenta como la mitad)',
  whoCanComeHeading: 'Quién puede venir',
  groupOnly: (hunt) => `Solo ${hunt}`,
  groupEither: 'Cualquiera de las dos',
  groupNeither: 'Ninguna',
  otherOptionsHeading: 'Otras opciones',
  optionPair: (bt1, bt2) => `${bt1} y ${bt2}`,
  optionBest: 'la mejor',
  optionBelow: (amount) => `−${amount}`,
  noResponseHeading: (count) => `Sin respuesta · ${count}`,

  slotRulesHeading: 'Reglas de horarios',
  slotRulesHint:
    'Una regla abarca un rango de horas de inicio, en UTC. Desactiva esos horarios o añade una nota para los jugadores. Si un rango que desactiva y uno con nota se solapan, gana el que desactiva.',
  noSlotRules: 'Todavía no hay reglas. Se puede elegir cualquier horario.',
  addSlotRule: '+ Añadir una regla',
  slotRuleLimit: (max) => `Una encuesta puede tener como máximo ${max} reglas.`,
  slotRuleLabel: (position) => `Regla ${position}`,
  removeSlotRule: (position) => `Quitar la regla ${position}`,
  slotRuleKindLabel: (position) => `Qué hace la regla ${position}`,
  slotRuleKindDisable: 'Desactivar estos horarios',
  slotRuleKindEarlier: 'Nota: a veces empieza antes',
  slotRuleKindLater: 'Nota: a veces empieza después',
  slotRuleFrom: (position) => `Primer inicio, regla ${position} (UTC)`,
  slotRuleTo: (position) => `Último inicio, regla ${position} (UTC)`,
  slotRuleNoteTime: (position) => `Empieza a las, regla ${position} (UTC)`,
  slotRuleNoteTimeHint: 'Una hora fuera del rango de arriba, de 5 en 5 minutos.',
  tooManySlotRules: (count, max) =>
    `Hay ${count} reglas. Una encuesta puede tener como máximo ${max}.`,
  invalidSlotRule: (position) =>
    `La regla ${position} tiene una hora que no es múltiplo de 5 minutos.`,
  noteTimeInsideRange: (position) =>
    `La hora de la regla ${position} debe quedar fuera del rango que cubre la regla.`,
  saveSlotRules: 'Guardar reglas',
  slotRulesSaved: 'Reglas guardadas.',
  slotRulesFailed: 'No se pudieron guardar las reglas. Inténtalo de nuevo.',
  noteUnsavedWarning: (position, count) =>
    pluralize('es', count, {
      one: `Regla ${position}: ${count} jugador ya respondió y no habrá visto esta nota.`,
      many: `Regla ${position}: ${count} jugadores ya respondieron y no habrán visto esta nota.`,
      other: `Regla ${position}: ${count} jugadores ya respondieron y no habrán visto esta nota.`,
    }),
  noteSavedWarning: (position, count) =>
    pluralize('es', count, {
      one: `Regla ${position}: ${count} jugador respondió antes de que existiera esta nota.`,
      many: `Regla ${position}: ${count} jugadores respondieron antes de que existiera esta nota.`,
      other: `Regla ${position}: ${count} jugadores respondieron antes de que existiera esta nota.`,
    }),

  noteEarlier: (time) => `Algunos días, esta caza empieza antes, a las ${time}.`,
  noteLater: (time) => `Algunos días, esta caza empieza más tarde, a las ${time}.`,
  slotDisabledLine: 'Tu respuesta se conserva, pero ahora mismo no se tiene en cuenta.',
  huntNote: (hunt, note) => `${hunt}: ${note}`,
  huntsStarting: (times) => `Cazas que empiezan ${times}:`,
  noValidPair: 'Todos los horarios están desactivados, así que no se puede elegir ninguno.',

  privacyLink: 'Privacidad',
  privacyHeading: 'Privacidad',
  privacyIntro: 'Qué guarda compromise, quién puede verlo y cómo pedir que se elimine.',
  privacyStoredHeading: 'Qué se guarda',
  privacyStored:
    'Los nombres que escribió quien creó la encuesta: el nombre de la alianza y la lista de jugadores. De cada jugador que responde, su disponibilidad (los tramos libres que introdujo) y su zona horaria. La encuesta también guarda su PIN, sus reglas de horarios y cuándo se envió por primera vez y se modificó por última vez cada respuesta.',
  privacySeenHeading: 'Quién puede verlo',
  privacySeenPlayers:
    'Quien tenga el enlace de la encuesta y el PIN puede ver los nombres de la lista y quién ha respondido. Los nombres no están ligados a un dispositivo, así que también puede reemplazar la respuesta de cualquier nombre por una nueva, pero no puede ver lo que decía. Mientras la encuesta está abierta no ve resultados. Cuando se cierra, ve los resultados, con recuentos en lugar de nombres para quién puede venir.',
  privacySeenCreator:
    'Quien creó la encuesta y guarda el enlace de gestión puede ver en cualquier momento cada respuesta con la hora de su primer envío y de su último cambio, el PIN y los resultados.',
  privacyDeletedHeading: 'Cuándo se borra',
  privacyDeleted: (days) =>
    `Una encuesta y todo lo que contiene se borran cuando quien la creó la elimina, y automáticamente tras ${pluralize('es', days, { one: `${days} día`, many: `${days} días`, other: `${days} días` })} sin actividad. Actividad es que se envíe o cambie una respuesta, o que se abra el enlace de gestión. Cerrar la encuesta no acorta este plazo.`,
  privacyRemovalHeading: 'Pedir que se elimine algo',
  privacyRemovalCreator:
    'Pídeselo a quien creó la encuesta. Puede quitar un nombre, lo que borra la respuesta de ese jugador, o eliminar la encuesta entera.',
  privacyRemovalWrite: 'O escribe a',
  privacyNoneHeading: 'Lo que no hace',
  privacyNoTracking:
    'No hay analítica ni seguimiento, y la aplicación no hace peticiones a otros sitios.',
  privacyAddresses:
    'Las direcciones de los visitantes solo sirven para limitar con qué frecuencia un visitante puede probar PIN o crear encuestas. Nunca se guardan.',
  privacyBrowser:
    'Tu navegador solo guarda el idioma y el formato de hora (12 o 24 horas) que elegiste, y el PIN de cada encuesta que abres.',
};
