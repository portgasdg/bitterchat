export interface PublicKeyBundle {
  version: 1;
  fingerprint: string;
  alias: string;
  bio?: string;
  avatarUrl?: string;
  ecdhPubJwk: JsonWebKey;
  ecdsaPubJwk: JsonWebKey;
  createdAt: number;
  sig: string;
}

export interface BitterIdentity {
  bundle: PublicKeyBundle;
  ecdhPrivateKey: CryptoKey;
  ecdsaPrivateKey: CryptoKey;
  ecdhPrivJwk: JsonWebKey;
  ecdsaPrivJwk: JsonWebKey;
}

export interface EncryptedVaultFile {
  format: 'bitter-vault-v1';
  fingerprint: string;
  alias: string;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  createdAt: number;
}

export type RichContentPayload =
  | { kind: 'text'; text: string }
  | { kind: 'sticker'; stickerId: string; label: string }
  | { kind: 'gif'; gifId: string; label: string; customUrl?: string }
  | { kind: 'voice'; audioDataUrl: string; durationSec: number }
  | {
      kind: 'media';
      mediaType: 'image' | 'video';
      dataUrl: string;
      caption?: string;
      viewOnce: boolean;
      viewDurationSec?: number;
    };

export interface EncryptedEnvelope {
  id: string;
  version: 1;
  from: string;
  to: string;
  epk: JsonWebKey;
  salt: string;
  iv: string;
  ciphertext: string;
  sig: string;
  timestamp: number;
  ttlSeconds?: number;
  senderBundle?: PublicKeyBundle;
}

export interface PeerContact {
  fingerprint: string;
  alias: string;
  bio?: string;
  avatarUrl?: string;
  bundle: PublicKeyBundle;
  safetyNumber: string;
  verified: boolean;
  addedAt: number;
  online: boolean;
  ttlSeconds: number;
  unreadCount: number;
}

export interface DecryptedMessage {
  id: string;
  peerFingerprint: string;
  direction: 'out' | 'in';
  text: string;
  rich?: RichContentPayload;
  viewedOnce?: boolean;
  timestamp: number;
  expiresAt?: number;
  verifiedSignature: boolean;
  deliveryStatus: 'sending' | 'queued' | 'delivered' | 'failed';
  envelope: EncryptedEnvelope;
}

export interface ChannelMemberInfo {
  fingerprint: string;
  alias: string;
  avatarUrl?: string;
  role: 'owner' | 'admin' | 'member';
  muted: boolean;
}

export interface RelayChannel {
  id: string;
  name: string;
  description: string;
  isPrivate: boolean;
  channelType: 'channel' | 'group';
  broadcastOnly: boolean;
  slowModeSec: number;
  creatorFingerprint: string;
  admins: string[];
  muted: string[];
  banned: string[];
  pinnedMessageId?: string | null;
  createdAt: number;
  memberCount: number;
  membersList?: ChannelMemberInfo[];
  joined: boolean;
  groupKeyB64?: string;
}

export interface ChannelWireMessage {
  id: string;
  channelId: string;
  from: string;
  senderBundle: PublicKeyBundle;
  timestamp: number;
  sig: string;
  ttlSeconds?: number;
  // Present for public channels/groups (JSON-encoded RichContentPayload or plain string)
  text?: string;
  // Present for private encrypted groups
  iv?: string;
  ciphertext?: string;
}

export interface ChannelChatMessage {
  id: string;
  channelId: string;
  from: string;
  senderAlias: string;
  senderAvatarUrl?: string;
  senderBundle: PublicKeyBundle;
  text: string;
  rich?: RichContentPayload;
  viewedOnce?: boolean;
  expiresAt?: number;
  timestamp: number;
  verifiedSignature: boolean;
  isEncryptedGroup: boolean;
  wirePreview?: { iv: string; ciphertext: string; sig: string };
}

export interface DirectoryUser {
  fingerprint: string;
  alias: string;
  bio?: string;
  avatarUrl?: string;
  bundle: PublicKeyBundle;
  online: boolean;
}

export interface GroupInvitePayload {
  type: 'bitter-group-invite';
  channelId: string;
  name: string;
  description: string;
  channelType: 'channel' | 'group';
  groupKeyB64: string;
}

export interface RelayNodeInfo {
  nodeId: string;
  name: string;
  region: string;
  activePeers: number;
  queuedEnvelopes: number;
  registeredKeys: number;
  publicChannels: number;
  uptimeSeconds: number;
  zeroDiskPolicy: boolean;
  envelopeTtlSeconds: number;
  protocol: string;
}

export interface RelayEndpoint {
  id: string;
  label: string;
  url: string;
  builtIn?: boolean;
}

export type LanguageCode = 'id' | 'en' | 'ja' | 'es' | 'zh';
