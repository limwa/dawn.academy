import { pluralize } from '../Language';
import type { Messages } from '../Messages';

export const id: Messages = {
  pageTitle: 'compromise',
  loading: 'Memuat…',
  createPollLink: 'Buat polling',
  languageLabel: 'Bahasa',
  hourLabel: 'Jam',
  minuteLabel: 'Menit',
  clockLabel: 'Format jam',
  twelveHourClock: '12 jam',
  twentyFourHourClock: '24 jam',
  periodLabel: 'AM atau PM',
  pageNotFound: 'Halaman tidak ditemukan',

  createPollHeading: 'Buat polling',
  utcNotice: 'Semua yang ada di layar ini memakai UTC.',
  allianceNameLabel: 'Nama aliansi',
  rosterLabel: 'Daftar pemain',
  rosterHint: 'Satu nama pemain per baris. Baris kosong diabaikan.',
  pinLabel: 'PIN',
  pinHint: 'Pemain memasukkannya untuk membuka polling. 4 sampai 8 digit.',
  createPollButton: 'Buat polling',
  creatingPoll: 'Membuat polling…',
  createFailed: 'Polling tidak bisa dibuat. Coba lagi.',

  problemsHeading: 'Polling belum bisa dibuat:',
  invalidAllianceName: (max) => `Nama aliansi harus 1 sampai ${max} karakter.`,
  emptyRoster: 'Daftar pemain harus berisi minimal satu nama.',
  duplicateNames: 'Nama-nama ini muncul lebih dari sekali. Setiap nama harus unik:',
  tooManyNames: (count, max) => `Daftar berisi ${count} nama. Maksimal ${max} nama.`,
  nameTooLong: (max) => `Nama maksimal ${max} karakter. Nama ini terlalu panjang:`,
  invalidPin: (min, max) => `PIN harus ${min} sampai ${max} digit.`,
  emptyName: 'Nama tidak boleh kosong.',

  pollCreatedHeading: 'Polling dibuat',
  pollLinkLabel: 'Tautan polling: bagikan ke aliansimu',
  managementLinkLabel: 'Tautan pengelolaan: simpan untuk dirimu sendiri',
  managementLinkWarning:
    'Simpan tautan pengelolaan sekarang. Jika hilang, polling tidak bisa dikelola lagi.',

  pinPromptHeading: 'Masukkan PIN',
  pinPromptHint: 'Tanyakan PIN kepada orang yang membagikan tautan ini.',
  openPollButton: 'Buka polling',
  wrongPin: 'PIN itu salah. Periksa lalu coba lagi.',
  pinChanged: 'PIN telah berubah. Masukkan PIN yang baru.',
  tooManyAttempts: 'Terlalu banyak percobaan, coba lagi beberapa menit lagi.',

  noSuchPoll: 'Polling tidak ditemukan',
  pollUnavailable: 'Polling tidak bisa dimuat. Coba lagi nanti.',
  searchLabel: 'Cari nama',
  responded: (count) => `Sudah menjawab: ${count}`,
  rosterSize: (count) => pluralize('id', count, { other: `${count} nama dalam daftar` }),
  noNamesMatch: 'Tidak ada nama yang cocok.',

  respondedMark: 'Sudah menjawab',
  savedNotice: 'Jawabanmu sudah disimpan.',
  loadResponseFailed: 'Nama ini tidak bisa dimuat. Coba lagi.',
  backToNames: 'Kembali ke daftar nama',
  respondingAs: 'Menjawab sebagai',
  existingResponseWarning:
    'Nama ini sudah punya jawaban. Tidak ada yang bisa melihatnya di sini, tetapi kamu bisa menggantinya dengan jawaban baru.',
  pickAnotherName: 'Pilih nama lain',
  replaceResponse: 'Ganti dengan jawaban baru',

  timesIn: (zone) => `Waktu dalam ${zone}`,
  timeZoneLabel: 'Zona waktu',
  showUtc: 'Tampilkan UTC',
  showMyTime: 'Tampilkan waktuku',
  utcLabel: 'UTC',
  freeQuestion: 'Kapan kamu bisa bermain?',
  freeHint:
    'Tambahkan setiap rentang waktu saat kamu senggang. Satu perburuan berlangsung 30 menit, jadi kamu dihitung untuk perburuan yang muat di dalamnya.',
  noRowsYet:
    'Belum ada yang ditambahkan. Sebelum menambah waktu, kamu dihitung Tidak pernah sepanjang hari.',
  rowFrom: (position) => `Dari, waktu ${position}`,
  rowTo: (position) => `Sampai, waktu ${position}`,
  rowAvailability: (position) => `Seberapa sering, waktu ${position}`,
  removeRow: (position) => `Hapus waktu ${position}`,
  availabilityAlways: 'Selalu',
  availabilityAlwaysMeaning: 'setiap perburuan',
  availabilityUsually: 'Biasanya',
  availabilityUsuallyMeaning: 'minimal 3 dari 4',
  tooShort: 'Terlalu pendek untuk perburuan 30 menit.',
  runsPastMidnight: 'Melewati tengah malam.',
  addRow: '+ Tambah waktu',
  rowLimit: (max) => `Satu jawaban maksimal berisi ${max} waktu.`,
  dayStrip: 'Seluruh harimu, mulai dari tengah malam di jam kamu',
  countsForHeading: 'Kamu dihitung untuk perburuan yang dimulai:',
  countsAsNever: 'Kamu dihitung Tidak pernah sepanjang hari.',
  confirmTimeZone: (zone) => `Zona waktuku adalah ${zone}`,
  confirmTimeZoneFirst: 'Konfirmasi zona waktumu sebelum mengirim.',
  submitResponse: 'Kirim jawaban',
  savingResponse: 'Menyimpan…',
  saveFailed: 'Jawabanmu tidak bisa disimpan. Coba lagi.',
  pollClosedNotice:
    'Polling ini sudah ditutup. Polling tidak menerima jawaban baru atau perubahan lagi.',

  manageHeading: 'Kelola polling',
  managementLinkInvalid:
    'Tautan pengelolaan ini tidak valid. Pakai tautan pengelolaan yang kamu simpan saat membuat polling.',
  actionFailed: 'Itu belum berhasil. Coba lagi.',
  savingChanges: 'Menyimpan…',
  changeRefusedHeading: 'Perubahan itu tidak bisa disimpan:',
  cancel: 'Batal',
  linksHeading: 'Tautan',

  openingHeading: 'Menerima jawaban',
  pollIsOpen: 'Polling sedang dibuka.',
  deletesOn: (date) =>
    `Polling ini terhapus sendiri pada ${date} (UTC) jika sebelum itu tidak ada yang mengirim atau mengubah jawaban, atau membuka halaman ini. Menutup polling tidak mengubah hal ini.`,
  pollIsClosed: 'Polling sudah ditutup.',
  openMeans: 'Pemain bisa menjawab dan mengganti jawabannya dengan yang baru.',
  closedMeans:
    'Pemain tidak bisa menjawab atau mengubah jawaban. Kamu masih bisa mengubah semuanya di sini, dan kamu bisa membuka polling lagi.',
  closePoll: 'Tutup polling',
  reopenPoll: 'Buka polling lagi',

  settingsHeading: 'Pengaturan',
  currentPinLabel: 'PIN',
  currentPinHint:
    'Ini PIN saat ini. Mengubahnya mengunci semua pemain sampai mereka memasukkan PIN yang baru. 4 sampai 8 digit.',
  saveSettings: 'Simpan pengaturan',
  settingsSaved: 'Tersimpan.',
  settingsFailed: 'Pengaturan tidak bisa disimpan. Coba lagi.',

  rosterHeading: 'Daftar pemain',
  renameName: 'Ganti nama',
  removeName: 'Hapus',
  renameLabel: 'Nama baru',
  saveName: 'Simpan nama',
  nameSaveFailed: 'Nama tidak bisa disimpan. Coba lagi.',
  removeNameWarning: 'Nama ini punya jawaban. Menghapus nama ini menghapus jawabannya selamanya.',
  confirmRemoveName: 'Hapus nama dan jawabannya',
  addNameLabel: 'Tambah nama',
  addName: 'Tambah nama',
  nameAdded: 'Nama ditambahkan.',

  responsesHeading: 'Jawaban',
  noResponsesYet: 'Belum ada yang menjawab.',
  readResponse: 'Lihat',
  closeResponse: 'Tutup jawaban ini',
  noResponseYet: 'Nama ini belum punya jawaban.',
  firstSubmitted: 'Pertama dikirim',
  lastChanged: 'Terakhir diubah',
  deleteResponse: 'Hapus jawaban ini',
  deleteResponseWarning: 'Hapus jawaban ini selamanya? Namanya tetap ada di daftar.',
  confirmDeleteResponse: 'Hapus jawaban',

  deletePollHeading: 'Hapus polling',
  deletePollHint:
    'Menghapus akan menghilangkan daftar, semua jawaban, dan kedua tautan selamanya. Ini tidak bisa dibatalkan.',
  deletePollWarning:
    'Hapus polling ini beserta seluruh isinya selamanya? Kedua tautan akan menyatakan polling tidak ditemukan.',
  confirmDeletePoll: 'Hapus polling selamanya',
  deletePoll: 'Hapus polling',
  pollDeleted: 'Polling sudah dihapus. Kedua tautan sekarang menyatakan polling tidak ditemukan.',

  manageKeyRefused: 'Tautan pengelolaan ini salah. Pastikan kamu menyalinnya seluruhnya.',
  resultsUnavailable: 'Hasil tidak bisa dimuat. Coba lagi nanti.',
  noResultYet: 'Belum ada hasil. Belum ada yang menjawab.',
  yourTime: 'waktumu',
  bestHeading: 'Jadwal Perburuan Beruang terbaik',
  alternativeHeading: 'Jadwal alternatif',
  backToBest: '← Kembali ke jadwal terbaik',
  huntName: (hunt) => `BT${hunt}`,
  onlyAtThisHunt: (count) =>
    pluralize('id', count, { other: `${count} pemain hanya di perburuan ini` }),
  tiedStarts: (from, to) => `Mulai kapan pun dari ${from} – ${to} sama baiknya`,
  expectedAttendance: 'perkiraan kehadiran',
  canJoinEither: (count) =>
    pluralize('id', count, { other: `${count} pemain bisa ikut perburuan mana pun` }),
  respondedOfRoster: (responded, roster) => `${responded} dari ${roster} pemain sudah menjawab`,
  validUntil: (date) => `Jadwal ini berlaku sampai ${date}`,
  addsNobody: (hunt) =>
    `${hunt} tidak menambah siapa pun: tidak ada yang hanya bisa di waktu itu, jadi perburuan lainnya sudah menjangkau semua pemain yang dihitung.`,
  chartHeading: 'Kehadiran sepanjang hari',
  chartLabel: 'Berapa pemain yang senggang untuk perburuan yang dimulai pada tiap jam dalam sehari',
  chartCaption:
    'Pemain yang senggang untuk perburuan yang dimulai pada tiap jam. Pita berwarna adalah 30 menit BT1 dan BT2.',
  chartDisabledCaption: 'Merah: dinonaktifkan.',
  usuallyCountsHalf: 'Biasanya (dihitung setengah)',
  whoCanComeHeading: 'Siapa yang bisa datang',
  groupOnly: (hunt) => `Hanya ${hunt}`,
  groupEither: 'Perburuan mana pun',
  groupNeither: 'Tidak keduanya',
  otherOptionsHeading: 'Pilihan lain',
  optionPair: (bt1, bt2) => `${bt1} dan ${bt2}`,
  optionBest: 'terbaik',
  optionBelow: (amount) => `−${amount}`,
  noResponseHeading: (count) => `Belum menjawab · ${count}`,

  slotRulesHeading: 'Aturan slot',
  slotRulesHint:
    'Satu aturan mencakup rentang jam mulai, dalam UTC. Aturan ini menonaktifkan slot-slot itu atau menambahkan catatan untuk pemain. Jika rentang yang menonaktifkan dan rentang catatan tumpang tindih, yang menonaktifkan menang.',
  noSlotRules: 'Belum ada aturan. Semua slot bisa dipilih.',
  addSlotRule: '+ Tambah aturan',
  slotRuleLimit: (max) => `Satu polling maksimal berisi ${max} aturan.`,
  slotRuleLabel: (position) => `Aturan ${position}`,
  removeSlotRule: (position) => `Hapus aturan ${position}`,
  slotRuleKindLabel: (position) => `Fungsi aturan ${position}`,
  slotRuleKindDisable: 'Nonaktifkan slot-slot ini',
  slotRuleKindEarlier: 'Catatan: kadang lebih awal',
  slotRuleKindLater: 'Catatan: kadang lebih lambat',
  slotRuleFrom: (position) => `Mulai paling awal, aturan ${position} (UTC)`,
  slotRuleTo: (position) => `Mulai paling akhir, aturan ${position} (UTC)`,
  slotRuleNoteTime: (position) => `Mulai pukul, aturan ${position} (UTC)`,
  slotRuleNoteTimeHint: 'Jam di luar rentang di atas, kelipatan 5 menit.',
  tooManySlotRules: (count, max) => `Ada ${count} aturan. Satu polling maksimal ${max} aturan.`,
  invalidSlotRule: (position) => `Aturan ${position} punya jam yang bukan kelipatan 5 menit.`,
  noteTimeInsideRange: (position) =>
    `Jam pada aturan ${position} harus berada di luar rentang yang dicakup aturan itu.`,
  saveSlotRules: 'Simpan aturan',
  slotRulesSaved: 'Aturan tersimpan.',
  slotRulesFailed: 'Aturan tidak bisa disimpan. Coba lagi.',
  noteUnsavedWarning: (position, count) =>
    pluralize('id', count, {
      other: `Aturan ${position}: ${count} pemain sudah menjawab dan belum melihat catatan ini.`,
    }),
  noteSavedWarning: (position, count) =>
    pluralize('id', count, {
      other: `Aturan ${position}: ${count} pemain menjawab sebelum catatan ini ada.`,
    }),

  noteEarlier: (time) => `Pada beberapa hari, perburuan ini dimulai lebih awal, pukul ${time}.`,
  noteLater: (time) => `Pada beberapa hari, perburuan ini dimulai lebih lambat, pukul ${time}.`,
  slotDisabledLine: 'Jawabanmu disimpan, tetapi saat ini tidak dipertimbangkan.',
  huntNote: (hunt, note) => `${hunt}: ${note}`,
  huntsStarting: (times) => `Perburuan yang dimulai ${times}:`,
  noValidPair: 'Semua slot dinonaktifkan, jadi tidak ada jadwal yang bisa dipilih.',

  privacyLink: 'Privasi',
  privacyHeading: 'Privasi',
  privacyIntro: 'Apa yang disimpan compromise, siapa yang bisa melihatnya, dan cara menghapusnya.',
  privacyStoredHeading: 'Apa yang disimpan',
  privacyStored:
    'Nama yang diketik pembuat polling: nama aliansi dan daftar nama pemain. Untuk setiap pemain yang menjawab, ketersediaannya (waktu luang yang ia isi) dan zona waktunya. Polling juga menyimpan PIN-nya, aturan slotnya, serta kapan setiap jawaban pertama kali dikirim dan terakhir diubah.',
  privacySeenHeading: 'Siapa yang bisa melihat',
  privacySeenPlayers:
    'Siapa pun yang punya tautan polling dan PIN dapat melihat nama-nama dalam daftar dan siapa yang sudah menjawab. Nama tidak terikat pada perangkat, jadi mereka juga dapat mengganti jawaban nama mana pun dengan jawaban baru, tetapi tidak dapat melihat isinya. Selama polling terbuka, mereka tidak melihat hasil. Setelah ditutup, mereka melihat hasil, dengan jumlah, bukan nama, untuk siapa yang bisa datang.',
  privacySeenCreator:
    'Pembuat polling, yang memegang tautan pengelolaan, dapat melihat kapan saja setiap jawaban beserta waktu pertama dikirim dan terakhir diubah, PIN, dan hasilnya.',
  privacyDeletedHeading: 'Kapan dihapus',
  privacyDeleted: (days) =>
    `Polling beserta seluruh isinya dihapus saat pembuat polling menghapusnya, dan otomatis setelah ${days} hari tanpa aktivitas. Aktivitas berarti jawaban dikirim atau diubah, atau tautan pengelolaan dibuka. Menutup polling tidak mempersingkat waktu ini.`,
  privacyRemovalHeading: 'Meminta sesuatu dihapus',
  privacyRemovalCreator:
    'Minta kepada pembuat polling. Ia dapat menghapus sebuah nama, yang juga menghapus jawaban pemain itu, atau menghapus seluruh polling.',
  privacyRemovalWrite: 'Atau tulis ke',
  privacyNoneHeading: 'Yang tidak dilakukan',
  privacyNoTracking:
    'Tidak ada analitik dan tidak ada pelacakan, dan aplikasi tidak mengirim permintaan ke situs lain.',
  privacyAddresses:
    'Alamat pengunjung hanya dipakai untuk membatasi seberapa sering satu pengunjung dapat mencoba PIN atau membuat polling. Alamat itu tidak pernah disimpan.',
  privacyBrowser:
    'Browsermu hanya menyimpan pilihan bahasa dan format jam (12 atau 24 jam) milikmu, serta PIN setiap polling yang kamu buka.',
};
