import type { LanguageCode } from '../types/bitter';

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  id: 'Bahasa Indonesia',
  en: 'English',
  ja: '日本語',
  es: 'Español',
  zh: '中文',
};

export interface Translations {
  appName: string;
  tagline: string;
  enterNameLabel: string;
  enterNamePlaceholder: string;
  startMessaging: string;
  quickNote: string;
  welcomeBack: string;
  unlock: string;
  unlockVault: string;
  newQuickSession: string;
  restoreBackup: string;
  wipeVault: string;
  searchPlaceholder: string;
  allChats: string;
  privateTab: string;
  channelsTab: string;
  findFriends: string;
  newChannelGroup: string;
  joinPrivateGroup: string;
  exchangeKeyId: string;
  editProfile: string;
  privacyRelay: string;
  languageLabel: string;
  writeMessage: string;
  online: string;
  offline: string;
  members: string;
  publicChannel: string;
  publicGroup: string;
  encryptedGroup: string;
  join: string;
  leaveChannel: string;
  manageChannel: string;
  verifySafety: string;
  inspectCipher: string;
  hideCipher: string;
  disappearingTimer: string;
  viewOncePhoto: string;
  viewOnceVideo: string;
  tapToViewOnce: string;
  mediaViewedExpired: string;
  voiceNote: string;
  recording: string;
  stickers: string;
  gifs: string;
  sendPhotoVideo: string;
  viewOnceToggle: string;
  timerLabel: string;
  captionPlaceholder: string;
  sendMedia: string;
  broadcastOnlyNotice: string;
  mutedNotice: string;
  bannedNotice: string;
  pinnedMessage: string;
  pin: string;
  deleteMsg: string;
  saveChanges: string;
  cancel: string;
  close: string;
  displayName: string;
  bioLabel: string;
  bioPlaceholder: string;
  changePhoto: string;
  kick: string;
  ban: string;
  unban: string;
  mute: string;
  unmute: string;
  makeAdmin: string;
  removeAdmin: string;
  slowMode: string;
  broadcastOnly: string;
  noPrivateChats: string;
  privateChat: string;
  encryptedNotice: string;
  copyInvite: string;
  inviteFriend: string;
}

const en: Translations = {
  appName: 'Bitter Chat',
  tagline: 'Futuristic zero-knowledge messaging over private relay nodes.',
  enterNameLabel: 'Display Name',
  enterNamePlaceholder: 'Enter your name...',
  startMessaging: 'Enter Bitter Chat',
  quickNote: 'P-256 encryption keys are generated locally in your browser. No phone or email required.',
  welcomeBack: 'Welcome back',
  unlock: 'Unlock',
  unlockVault: 'Unlock Saved Vault',
  newQuickSession: 'New Quick Session',
  restoreBackup: 'Restore Backup',
  wipeVault: 'Wipe Vault',
  searchPlaceholder: 'Search chats, channels, or friends...',
  allChats: 'All',
  privateTab: 'Private',
  channelsTab: 'Channels',
  findFriends: 'Find Friends',
  newChannelGroup: 'New Channel / Group',
  joinPrivateGroup: 'Join Private Group',
  exchangeKeyId: 'Key ID Exchange',
  editProfile: 'Edit Profile & Photo',
  privacyRelay: 'Privacy, Relay & Vault',
  languageLabel: 'Language',
  writeMessage: 'Write a message...',
  online: 'online',
  offline: 'offline',
  members: 'members',
  publicChannel: 'Public Channel',
  publicGroup: 'Public Group',
  encryptedGroup: 'Encrypted Group',
  join: 'Join',
  leaveChannel: 'Leave',
  manageChannel: 'Manage & Moderation',
  verifySafety: 'Safety Number',
  inspectCipher: 'Inspect Ciphertext',
  hideCipher: 'Hide Ciphertext',
  disappearingTimer: 'Message Timer',
  viewOncePhoto: 'View-Once Photo',
  viewOnceVideo: 'View-Once Video',
  tapToViewOnce: 'Tap to open (1x View Once)',
  mediaViewedExpired: 'Media viewed and erased',
  voiceNote: 'Voice Note',
  recording: 'Recording...',
  stickers: 'Stickers',
  gifs: 'GIFs',
  sendPhotoVideo: 'Send Photo or Video',
  viewOnceToggle: 'View Once (1x)',
  timerLabel: 'Self-destruct timer',
  captionPlaceholder: 'Add a caption (optional)...',
  sendMedia: 'Send Media',
  broadcastOnlyNotice: 'Broadcast channel: only owners and admins can post.',
  mutedNotice: 'You are muted in this channel/group by an admin.',
  bannedNotice: 'You are banned from this channel/group.',
  pinnedMessage: 'Pinned',
  pin: 'Pin',
  deleteMsg: 'Delete',
  saveChanges: 'Save Changes',
  cancel: 'Cancel',
  close: 'Close',
  displayName: 'Display Name',
  bioLabel: 'Bio',
  bioPlaceholder: 'Write a short bio...',
  changePhoto: 'Change Photo',
  kick: 'Kick',
  ban: 'Ban',
  unban: 'Unban',
  mute: 'Mute',
  unmute: 'Unmute',
  makeAdmin: 'Make Admin',
  removeAdmin: 'Remove Admin',
  slowMode: 'Slow Mode',
  broadcastOnly: 'Admin-only posting (Broadcast)',
  noPrivateChats: 'No private chats yet.',
  privateChat: 'Private Chat',
  encryptedNotice: 'End-to-end encrypted private chat',
  copyInvite: 'Copy Invite',
  inviteFriend: 'Invite',
};

const id: Translations = {
  appName: 'Bitter Chat',
  tagline: 'Messenger futuristik berenkripsi penuh lewat relay node zero-knowledge.',
  enterNameLabel: 'Nama Tampilan',
  enterNamePlaceholder: 'Masukkan nama Anda...',
  startMessaging: 'Masuk ke Bitter Chat',
  quickNote: 'Kunci enkripsi P-256 dibuat langsung di browser Anda. Tanpa nomor HP atau email.',
  welcomeBack: 'Selamat datang kembali',
  unlock: 'Buka Kunci',
  unlockVault: 'Buka Vault Tersimpan',
  newQuickSession: 'Sesi Cepat Baru',
  restoreBackup: 'Pulihkan Cadangan',
  wipeVault: 'Hapus Vault',
  searchPlaceholder: 'Cari chat, saluran, atau teman...',
  allChats: 'Semua',
  privateTab: 'Pribadi',
  channelsTab: 'Saluran',
  findFriends: 'Cari Teman',
  newChannelGroup: 'Buat Saluran / Grup',
  joinPrivateGroup: 'Gabung Grup Privat',
  exchangeKeyId: 'Tukar Key ID',
  editProfile: 'Edit Profil & Foto',
  privacyRelay: 'Privasi, Relay & Vault',
  languageLabel: 'Bahasa',
  writeMessage: 'Tulis pesan...',
  online: 'online',
  offline: 'offline',
  members: 'anggota',
  publicChannel: 'Saluran Publik',
  publicGroup: 'Grup Publik',
  encryptedGroup: 'Grup Terenkripsi',
  join: 'Gabung',
  leaveChannel: 'Keluar',
  manageChannel: 'Kelola & Moderasi',
  verifySafety: 'Nomor Keamanan',
  inspectCipher: 'Lihat Ciphertext',
  hideCipher: 'Tutup Ciphertext',
  disappearingTimer: 'Timer Pesan Hilang',
  viewOncePhoto: 'Foto Sekali Lihat',
  viewOnceVideo: 'Video Sekali Lihat',
  tapToViewOnce: 'Ketuk untuk lihat (1x Sekali Lihat)',
  mediaViewedExpired: 'Media sudah dilihat & dihapus',
  voiceNote: 'Pesan Suara',
  recording: 'Merekam...',
  stickers: 'Stiker',
  gifs: 'GIF',
  sendPhotoVideo: 'Kirim Foto atau Video',
  viewOnceToggle: 'Sekali Lihat (1x)',
  timerLabel: 'Timer hapus otomatis',
  captionPlaceholder: 'Tambahkan keterangan (opsional)...',
  sendMedia: 'Kirim Media',
  broadcastOnlyNotice: 'Mode Siaran: hanya pemilik & admin yang dapat mengirim pesan.',
  mutedNotice: 'Anda sedang dibisukan (mute) di saluran/grup ini oleh admin.',
  bannedNotice: 'Anda telah diblokir (banned) dari saluran/grup ini.',
  pinnedMessage: 'Disematkan',
  pin: 'Sematkan',
  deleteMsg: 'Hapus',
  saveChanges: 'Simpan Perubahan',
  cancel: 'Batal',
  close: 'Tutup',
  displayName: 'Nama Tampilan',
  bioLabel: 'Bio',
  bioPlaceholder: 'Tulis bio singkat...',
  changePhoto: 'Ganti Foto',
  kick: 'Keluarkan',
  ban: 'Blokir (Ban)',
  unban: 'Buka Blokir',
  mute: 'Bisukan',
  unmute: 'Bunyikan',
  makeAdmin: 'Jadikan Admin',
  removeAdmin: 'Copot Admin',
  slowMode: 'Mode Lambat (Slow Mode)',
  broadcastOnly: 'Hanya Admin yang Bisa Kirim (Siaran)',
  noPrivateChats: 'Belum ada chat pribadi.',
  privateChat: 'Chat Pribadi',
  encryptedNotice: 'Chat pribadi terenkripsi end-to-end',
  copyInvite: 'Salin Undangan',
  inviteFriend: 'Undang',
};

const ja: Translations = {
  ...en,
  tagline: 'ゼロ知識リレーノードによる次世代暗号化メッセンジャー。',
  enterNameLabel: '表示名',
  enterNamePlaceholder: '名前を入力...',
  startMessaging: 'Bitter Chat を始める',
  searchPlaceholder: 'チャット・チャンネル・友達を検索...',
  allChats: 'すべて',
  privateTab: '個人',
  channelsTab: 'チャンネル',
  findFriends: '友達を探す',
  newChannelGroup: 'チャンネル / グループ作成',
  joinPrivateGroup: '非公開グループに参加',
  exchangeKeyId: 'Key ID 交換',
  editProfile: 'プロフィール・写真編集',
  privacyRelay: 'プライバシー・リレー・Vault',
  languageLabel: '言語',
  writeMessage: 'メッセージを入力...',
  manageChannel: '管理・モデレーション',
  viewOnceToggle: '1回のみ表示',
  sendPhotoVideo: '写真・動画を送信',
  voiceNote: 'ボイスメッセージ',
  saveChanges: '保存',
  cancel: 'キャンセル',
  close: '閉じる',
};

const es: Translations = {
  ...en,
  tagline: 'Mensajería futurista cifrada de extremo a extremo sobre nodos relay.',
  enterNameLabel: 'Nombre visible',
  enterNamePlaceholder: 'Escribe tu nombre...',
  startMessaging: 'Entrar a Bitter Chat',
  searchPlaceholder: 'Buscar chats, canales o amigos...',
  allChats: 'Todos',
  privateTab: 'Privado',
  channelsTab: 'Canales',
  findFriends: 'Buscar Amigos',
  newChannelGroup: 'Nuevo Canal / Grupo',
  joinPrivateGroup: 'Unirse a Grupo Privado',
  exchangeKeyId: 'Intercambio Key ID',
  editProfile: 'Editar Perfil y Foto',
  privacyRelay: 'Privacidad, Relay y Bóveda',
  languageLabel: 'Idioma',
  writeMessage: 'Escribe un mensaje...',
  manageChannel: 'Administrar y Moderar',
  viewOnceToggle: 'Ver una vez (1x)',
  sendPhotoVideo: 'Enviar Foto o Video',
  voiceNote: 'Nota de Voz',
  saveChanges: 'Guardar',
  cancel: 'Cancelar',
  close: 'Cerrar',
};

const zh: Translations = {
  ...en,
  tagline: '基于零知识中继节点的未来感端到端加密聊天。',
  enterNameLabel: '显示名称',
  enterNamePlaceholder: '输入你的昵称...',
  startMessaging: '进入 Bitter Chat',
  searchPlaceholder: '搜索聊天、频道或好友...',
  allChats: '全部',
  privateTab: '私聊',
  channelsTab: '频道',
  findFriends: '查找好友',
  newChannelGroup: '创建频道 / 群组',
  joinPrivateGroup: '加入私密群组',
  exchangeKeyId: '密钥 ID 交换',
  editProfile: '编辑资料与头像',
  privacyRelay: '隐私、中继与保险库',
  languageLabel: '语言',
  writeMessage: '输入消息...',
  manageChannel: '管理与权限设置',
  viewOnceToggle: '阅后即焚 (1次)',
  sendPhotoVideo: '发送照片或视频',
  voiceNote: '语音消息',
  saveChanges: '保存更改',
  cancel: '取消',
  close: '关闭',
};

const DICTIONARIES: Record<LanguageCode, Translations> = {
  id,
  en,
  ja,
  es,
  zh,
};

export function getTranslations(lang: LanguageCode): Translations {
  return DICTIONARIES[lang] || DICTIONARIES.id;
}
