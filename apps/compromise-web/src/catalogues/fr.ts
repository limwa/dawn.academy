import { pluralize } from '../Language';
import type { Messages } from '../Messages';

export const fr: Messages = {
  pageTitle: 'compromise',
  loading: 'Chargement…',
  createPollLink: 'Créer un sondage',
  languageLabel: 'Langue',
  hourLabel: 'Heure',
  minuteLabel: 'Minute',
  clockLabel: "Format de l'heure",
  twelveHourClock: '12 h',
  twentyFourHourClock: '24 h',
  periodLabel: 'AM ou PM',
  pageNotFound: 'Page introuvable',

  createPollHeading: 'Créer un sondage',
  utcNotice: 'Tout ce qui figure sur cet écran est en UTC.',
  allianceNameLabel: "Nom de l'alliance",
  rosterLabel: 'Liste des joueurs',
  rosterHint: 'Un nom de joueur par ligne. Les lignes vides sont ignorées.',
  pinLabel: 'Code PIN',
  pinHint: 'Les joueurs le saisissent pour ouvrir le sondage. De 4 à 8 chiffres.',
  createPollButton: 'Créer le sondage',
  creatingPoll: 'Création du sondage…',
  createFailed: 'Impossible de créer le sondage. Réessayez.',

  problemsHeading: 'Le sondage ne peut pas encore être créé :',
  invalidAllianceName: (max) =>
    `Le nom de l'alliance doit comporter de 1 à ${max} ${pluralize('fr', max, { one: 'caractère', many: 'caractères', other: 'caractères' })}.`,
  emptyRoster: 'La liste doit contenir au moins un nom.',
  duplicateNames: 'Ces noms apparaissent plusieurs fois. Chaque nom doit être unique :',
  tooManyNames: (count, max) =>
    `La liste compte ${count} noms. Elle peut en compter ${max} au maximum.`,
  nameTooLong: (max) =>
    `Un nom peut comporter ${max} caractères au maximum. Ce nom est trop long :`,
  invalidPin: (min, max) => `Le code PIN doit comporter de ${min} à ${max} chiffres.`,
  emptyName: 'Un nom ne peut pas être vide.',

  pollCreatedHeading: 'Sondage créé',
  pollLinkLabel: 'Lien du sondage : à partager avec votre alliance',
  managementLinkLabel: 'Lien de gestion : à garder pour vous',
  managementLinkWarning:
    'Enregistrez le lien de gestion maintenant. Si vous le perdez, le sondage ne pourra plus être géré.',

  pinPromptHeading: 'Saisissez le code PIN',
  pinPromptHint: 'Demandez le code PIN à la personne qui a partagé ce lien.',
  openPollButton: 'Ouvrir le sondage',
  wrongPin: "Ce code PIN n'est pas correct. Vérifiez-le et réessayez.",
  pinChanged: 'Le code PIN a changé. Saisissez le nouveau code.',
  tooManyAttempts: 'Trop de tentatives, réessayez dans quelques minutes.',

  noSuchPoll: "Ce sondage n'existe pas",
  pollUnavailable: 'Impossible de charger le sondage. Réessayez plus tard.',
  searchLabel: 'Rechercher un nom',
  responded: (count) => `Ont répondu : ${count}`,
  rosterSize: (count) =>
    pluralize('fr', count, {
      one: `${count} nom dans la liste`,
      many: `${count} noms dans la liste`,
      other: `${count} noms dans la liste`,
    }),
  noNamesMatch: 'Aucun nom ne correspond.',

  respondedMark: 'A répondu',
  savedNotice: 'Votre réponse a été enregistrée.',
  loadResponseFailed: 'Impossible de charger ce nom. Réessayez.',
  backToNames: 'Retour aux noms',
  respondingAs: 'Vous répondez en tant que',
  existingResponseWarning:
    'Ce nom a déjà une réponse. Personne ne peut la voir ici, mais vous pouvez la remplacer par une nouvelle.',
  pickAnotherName: 'Choisir un autre nom',
  replaceResponse: 'La remplacer par une nouvelle réponse',

  timesIn: (zone) => `Heures en ${zone}`,
  timeZoneLabel: 'Fuseau horaire',
  showUtc: "Afficher l'UTC",
  showMyTime: 'Afficher mon heure',
  utcLabel: 'UTC',
  freeQuestion: 'Quand êtes-vous disponible pour jouer ?',
  freeHint:
    'Ajoutez chaque plage où vous êtes disponible. Une chasse dure 30 minutes : vous comptez pour les chasses qui tiennent dans la plage.',
  noRowsYet:
    "Rien n'a été ajouté. Tant que vous n'ajoutez pas d'heure, vous comptez comme Jamais toute la journée.",
  rowFrom: (position) => `De, plage ${position}`,
  rowTo: (position) => `À, plage ${position}`,
  rowAvailability: (position) => `À quelle fréquence, plage ${position}`,
  removeRow: (position) => `Supprimer la plage ${position}`,
  availabilityAlways: 'Toujours',
  availabilityAlwaysMeaning: 'chaque chasse',
  availabilityUsually: 'Souvent',
  availabilityUsuallyMeaning: 'au moins 3 sur 4',
  tooShort: 'Trop court pour une chasse de 30 minutes.',
  runsPastMidnight: 'Passe minuit.',
  addRow: '+ Ajouter une heure',
  rowLimit: (max) => `Une réponse peut comporter ${max} plages au maximum.`,
  dayStrip: 'Toute votre journée, à partir de minuit sur votre horloge',
  countsForHeading: 'Vous comptez pour les chasses qui commencent :',
  countsAsNever: 'Vous comptez comme Jamais toute la journée.',
  confirmTimeZone: (zone) => `Mon fuseau horaire est ${zone}`,
  confirmTimeZoneFirst: "Confirmez votre fuseau horaire avant d'envoyer.",
  submitResponse: 'Envoyer la réponse',
  savingResponse: 'Enregistrement…',
  saveFailed: "Impossible d'enregistrer votre réponse. Réessayez.",
  pollClosedNotice: 'Ce sondage est clos. Il ne prend plus ni nouvelles réponses ni modifications.',

  manageHeading: 'Gérer le sondage',
  managementLinkInvalid:
    "Ce lien de gestion n'est pas valide. Utilisez le lien de gestion enregistré à la création du sondage.",
  actionFailed: "Cela n'a pas abouti. Réessayez.",
  savingChanges: 'Enregistrement…',
  changeRefusedHeading: 'Cette modification ne peut pas être enregistrée :',
  cancel: 'Annuler',
  linksHeading: 'Liens',

  openingHeading: 'Réception des réponses',
  pollIsOpen: 'Le sondage est ouvert.',
  deletesOn: (date) =>
    `Ce sondage se supprime tout seul le ${date} (UTC) si personne n'envoie ni ne modifie de réponse, ni n'ouvre cette page d'ici là. La clôture du sondage n'y change rien.`,
  pollIsClosed: 'Le sondage est clos.',
  openMeans: 'Les joueurs peuvent répondre et remplacer leurs réponses par de nouvelles.',
  closedMeans:
    'Les joueurs ne peuvent ni répondre ni modifier une réponse. Vous pouvez encore tout modifier ici et rouvrir le sondage.',
  closePoll: 'Clore le sondage',
  reopenPoll: 'Rouvrir le sondage',

  settingsHeading: 'Réglages',
  currentPinLabel: 'Code PIN',
  currentPinHint:
    "Voici le code PIN actuel. Le changer bloque tous les joueurs jusqu'à ce qu'ils saisissent le nouveau. De 4 à 8 chiffres.",
  saveSettings: 'Enregistrer les réglages',
  settingsSaved: 'Enregistré.',
  settingsFailed: "Impossible d'enregistrer les réglages. Réessayez.",

  rosterHeading: 'Liste des joueurs',
  renameName: 'Renommer',
  removeName: 'Retirer',
  renameLabel: 'Nouveau nom',
  saveName: 'Enregistrer le nom',
  nameSaveFailed: "Impossible d'enregistrer le nom. Réessayez.",
  removeNameWarning: 'Ce nom a une réponse. Retirer le nom supprime sa réponse définitivement.',
  confirmRemoveName: 'Retirer le nom et sa réponse',
  addNameLabel: 'Ajouter un nom',
  addName: 'Ajouter le nom',
  nameAdded: 'Nom ajouté.',

  responsesHeading: 'Réponses',
  noResponsesYet: "Personne n'a encore répondu.",
  readResponse: 'Lire',
  closeResponse: 'Fermer cette réponse',
  noResponseYet: "Ce nom n'a pas de réponse.",
  firstSubmitted: 'Premier envoi',
  lastChanged: 'Dernière modification',
  deleteResponse: 'Supprimer cette réponse',
  deleteResponseWarning: 'Supprimer cette réponse définitivement ? Le nom reste dans la liste.',
  confirmDeleteResponse: 'Supprimer la réponse',

  deletePollHeading: 'Supprimer le sondage',
  deletePollHint:
    'La suppression efface la liste, toutes les réponses et les deux liens, définitivement. Elle est irréversible.',
  deletePollWarning:
    "Supprimer ce sondage et tout son contenu définitivement ? Les deux liens indiqueront que le sondage n'existe pas.",
  confirmDeletePoll: 'Supprimer le sondage définitivement',
  deletePoll: 'Supprimer le sondage',
  pollDeleted: "Le sondage a été supprimé. Les deux liens indiquent désormais qu'il n'existe pas.",

  manageKeyRefused:
    "Ce lien de gestion n'est pas correct. Vérifiez que vous l'avez copié en entier.",
  resultsUnavailable: 'Impossible de charger les résultats. Réessayez plus tard.',
  noResultYet: "Pas encore de résultat. Personne n'a répondu.",
  yourTime: 'votre heure',
  bestHeading: "Meilleurs horaires de chasse à l'ours",
  alternativeHeading: 'Horaires alternatifs',
  backToBest: '← Retour aux meilleurs horaires',
  huntName: (hunt) => `BT${hunt}`,
  onlyAtThisHunt: (count) =>
    pluralize('fr', count, {
      one: `${count} joueur seulement à cette chasse`,
      many: `${count} joueurs seulement à cette chasse`,
      other: `${count} joueurs seulement à cette chasse`,
    }),
  tiedStarts: (from, to) => `Tout départ de ${from} à ${to} est aussi bon`,
  expectedAttendance: 'participation attendue',
  canJoinEither: (count) =>
    pluralize('fr', count, {
      one: `${count} joueur peut rejoindre l'une ou l'autre chasse`,
      many: `${count} joueurs peuvent rejoindre l'une ou l'autre chasse`,
      other: `${count} joueurs peuvent rejoindre l'une ou l'autre chasse`,
    }),
  respondedOfRoster: (responded, roster) => `${responded} joueurs sur ${roster} ont répondu`,
  validUntil: (date) => `Ces horaires sont valables jusqu'au ${date}`,
  addsNobody: (hunt) =>
    `${hunt} n'ajoute personne : nul n'est disponible uniquement à ce moment, donc l'autre chasse atteint déjà tous les joueurs comptés.`,
  chartHeading: 'Participation au fil de la journée',
  chartLabel:
    'Combien de joueurs sont libres pour une chasse commençant à chaque heure de la journée',
  chartCaption:
    'Joueurs libres pour une chasse commençant à chaque heure. Les bandes colorées sont les 30 minutes de BT1 et BT2.',
  chartDisabledCaption: 'Rouge : désactivé.',
  usuallyCountsHalf: 'Souvent (compte pour moitié)',
  whoCanComeHeading: 'Qui peut venir',
  groupOnly: (hunt) => `${hunt} seulement`,
  groupEither: "L'une ou l'autre chasse",
  groupNeither: 'Aucune des deux',
  otherOptionsHeading: 'Autres options',
  optionPair: (bt1, bt2) => `${bt1} et ${bt2}`,
  optionBest: 'meilleure',
  optionBelow: (amount) => `−${amount}`,
  noResponseHeading: (count) => `Pas encore de réponse · ${count}`,

  slotRulesHeading: 'Règles de créneaux',
  slotRulesHint:
    "Une règle couvre une plage d'heures de début, en UTC. Elle désactive ces créneaux ou ajoute une note pour les joueurs. Quand une plage qui désactive et une plage avec note se chevauchent, la désactivation l'emporte.",
  noSlotRules: "Aucune règle pour l'instant. Tous les créneaux peuvent être choisis.",
  addSlotRule: '+ Ajouter une règle',
  slotRuleLimit: (max) => `Un sondage peut comporter ${max} règles au maximum.`,
  slotRuleLabel: (position) => `Règle ${position}`,
  removeSlotRule: (position) => `Supprimer la règle ${position}`,
  slotRuleKindLabel: (position) => `Ce que fait la règle ${position}`,
  slotRuleKindDisable: 'Désactiver ces créneaux',
  slotRuleKindEarlier: 'Note : parfois plus tôt',
  slotRuleKindLater: 'Note : parfois plus tard',
  slotRuleFrom: (position) => `Premier début, règle ${position} (UTC)`,
  slotRuleTo: (position) => `Dernier début, règle ${position} (UTC)`,
  slotRuleNoteTime: (position) => `Commence à, règle ${position} (UTC)`,
  slotRuleNoteTimeHint: 'Une heure hors de la plage ci-dessus, à 5 minutes près.',
  tooManySlotRules: (count, max) =>
    `Il y a ${count} règles. Un sondage peut en comporter ${max} au maximum.`,
  invalidSlotRule: (position) =>
    `La règle ${position} comporte une heure qui n'est pas un multiple de 5 minutes.`,
  noteTimeInsideRange: (position) =>
    `L'heure de la règle ${position} doit se trouver hors de la plage que la règle couvre.`,
  saveSlotRules: 'Enregistrer les règles',
  slotRulesSaved: 'Règles enregistrées.',
  slotRulesFailed: "Impossible d'enregistrer les règles. Réessayez.",
  noteUnsavedWarning: (position, count) =>
    pluralize('fr', count, {
      one: `Règle ${position} : ${count} joueur a déjà répondu et n'aura pas vu cette note.`,
      many: `Règle ${position} : ${count} joueurs ont déjà répondu et n'auront pas vu cette note.`,
      other: `Règle ${position} : ${count} joueurs ont déjà répondu et n'auront pas vu cette note.`,
    }),
  noteSavedWarning: (position, count) =>
    pluralize('fr', count, {
      one: `Règle ${position} : ${count} joueur a répondu avant que cette note existe.`,
      many: `Règle ${position} : ${count} joueurs ont répondu avant que cette note existe.`,
      other: `Règle ${position} : ${count} joueurs ont répondu avant que cette note existe.`,
    }),

  noteEarlier: (time) => `Certains jours, cette chasse commence plus tôt, à ${time}.`,
  noteLater: (time) => `Certains jours, cette chasse commence plus tard, à ${time}.`,
  slotDisabledLine:
    "Votre réponse est conservée, mais elle n'est pas prise en compte pour le moment.",
  huntNote: (hunt, note) => `${hunt} : ${note}`,
  huntsStarting: (times) => `Chasses qui commencent ${times} :`,
  noValidPair: 'Tous les créneaux sont désactivés : aucun horaire ne peut être choisi.',

  privacyLink: 'Confidentialité',
  privacyHeading: 'Confidentialité',
  privacyIntro: 'Ce que compromise conserve, qui peut le voir et comment le faire supprimer.',
  privacyStoredHeading: 'Ce qui est conservé',
  privacyStored:
    'Les noms saisis par la personne qui a créé le sondage : le nom de l’alliance et la liste des joueurs. Pour chaque joueur qui répond, sa disponibilité (les plages libres qu’il a saisies) et son fuseau horaire. Le sondage conserve aussi son code PIN, ses règles de créneaux, ainsi que le moment du premier envoi et de la dernière modification de chaque réponse.',
  privacySeenHeading: 'Qui peut le voir',
  privacySeenPlayers:
    'Toute personne qui a le lien du sondage et le code PIN voit les noms de la liste et qui a répondu. Les noms ne sont pas liés à un appareil : elle peut donc aussi remplacer la réponse de n’importe quel nom par une nouvelle, sans pouvoir voir ce qu’elle disait. Tant que le sondage est ouvert, elle ne voit aucun résultat. Une fois clos, elle voit les résultats, avec des nombres au lieu de noms pour qui peut venir.',
  privacySeenCreator:
    'La personne qui a créé le sondage et détient le lien de gestion voit à tout moment chaque réponse avec ses dates de premier envoi et de dernière modification, le code PIN et les résultats.',
  privacyDeletedHeading: 'Quand c’est supprimé',
  privacyDeleted: (days) =>
    `Un sondage et tout ce qu’il contient sont supprimés quand la personne qui l’a créé le supprime, et automatiquement après ${pluralize('fr', days, { one: `${days} jour`, many: `${days} jours`, other: `${days} jours` })} sans activité. Une activité est l’envoi ou la modification d’une réponse, ou l’ouverture du lien de gestion. Clore un sondage ne raccourcit pas ce délai.`,
  privacyRemovalHeading: 'Faire supprimer quelque chose',
  privacyRemovalCreator:
    'Demandez à la personne qui a créé le sondage. Elle peut retirer un nom, ce qui supprime la réponse de ce joueur, ou supprimer tout le sondage.',
  privacyRemovalWrite: 'Ou écrivez à',
  privacyNoneHeading: 'Ce qu’il ne fait pas',
  privacyNoTracking:
    'Il n’y a ni analyse d’audience ni suivi, et l’application ne fait aucune requête vers d’autres sites.',
  privacyAddresses:
    'Les adresses des visiteurs servent uniquement à limiter la fréquence à laquelle un visiteur peut essayer des codes PIN ou créer des sondages. Elles ne sont jamais conservées.',
  privacyBrowser:
    "Votre navigateur ne conserve que vos choix de langue et de format d'heure (12 ou 24 heures), et le code PIN de chaque sondage que vous ouvrez.",
};
