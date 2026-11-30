import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Users,
  Plus,
  KeyRound,
  Server,
  Shield,
  Copy,
  Check,
  Search,
  MessageSquare,
  UserPlus,
  Download,
  Lock,
  Flame,
  Radio,
  RefreshCw,
  Camera,
  Globe,
  UserCog,
} from 'lucide-react';
import type {
  BitterIdentity,
  DirectoryUser,
  EncryptedVaultFile,
  LanguageCode,
  PeerContact,
  PublicKeyBundle,
  RelayEndpoint,
  RelayNodeInfo,
} from '../types/bitter';
import {
  encodePublicIdToken,
  encryptVaultBackup,
} from '../crypto/bitterCrypto';
import { LANGUAGE_LABELS, type Translations } from '../i18n/translations';
import { UserAvatar } from './UserAvatar';

interface TelegramDrawerProps {
  open: boolean;
  t: Translations;
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  onClose: () => void;
  identity: BitterIdentity;
  relayConnected: boolean;
  relayAuthenticated: boolean;
  onOpenEditProfile: () => void;
  onOpenFindFriends: () => void;
  onOpenCreateChannel: () => void;
  onOpenJoinGroup: () => void;
  onOpenKeyIdModal: () => void;
  onOpenSettingsModal: () => void;
}

export const TelegramDrawer: React.FC<TelegramDrawerProps> = ({
  open,
  t,
  lang,
  onChangeLang,
  onClose,
  identity,
  relayConnected,
  relayAuthenticated,
  onOpenEditProfile,
  onOpenFindFriends,
  onOpenCreateChannel,
  onOpenJoinGroup,
  onOpenKeyIdModal,
  onOpenSettingsModal,
}) => {
  const [copied, setCopied] = useState(false);
  if (!open) return null;

  const copyId = async () => {
    await navigator.clipboard.writeText(identity.bundle.fingerprint);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-76 max-w-[85vw] h-full bg-[#0B111B] border-r border-[#1E2B3E] flex flex-col">
        <div className="p-5 bg-gradient-to-br from-[#0F1A2B] to-[#0B111B] border-b border-[#1E2B3E] space-y-3">
          <div className="flex items-center justify-between">
            <UserAvatar
              fingerprint={identity.bundle.fingerprint}
              avatarUrl={identity.bundle.avatarUrl}
              alias={identity.bundle.alias}
              size={52}
            />
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100"
              aria-label={t.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-100">
              {identity.bundle.alias}
            </div>
            {identity.bundle.bio && (
              <div className="text-xs text-slate-400 mt-0.5 line-clamp-2">
                {identity.bundle.bio}
              </div>
            )}
            <button
              type="button"
              onClick={copyId}
              className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-400 hover:text-[#B8E938]"
            >
              <span>{identity.bundle.fingerprint.slice(0, 16)}...</span>
              {copied ? (
                <Check className="w-3 h-3 text-[#B8E938]" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
          <div className="text-[11px] font-mono text-[#22D3EE]">
            {relayConnected && relayAuthenticated
              ? 'Relay Node: Online'
              : 'Connecting...'}
          </div>
        </div>

        <nav className="flex-1 py-2 overflow-y-auto">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenEditProfile();
            }}
            className="w-full px-5 py-3 flex items-center gap-3.5 text-sm text-slate-200 hover:bg-[#131E2E] transition-colors text-left"
          >
            <UserCog className="w-4 h-4 text-[#22D3EE]" />
            <span>{t.editProfile}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenCreateChannel();
            }}
            className="w-full px-5 py-3 flex items-center gap-3.5 text-sm text-slate-200 hover:bg-[#131E2E] transition-colors text-left"
          >
            <Plus className="w-4 h-4 text-[#B8E938]" />
            <span>{t.newChannelGroup}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFindFriends();
            }}
            className="w-full px-5 py-3 flex items-center gap-3.5 text-sm text-slate-200 hover:bg-[#131E2E] transition-colors text-left"
          >
            <Users className="w-4 h-4 text-slate-400" />
            <span>{t.findFriends}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenJoinGroup();
            }}
            className="w-full px-5 py-3 flex items-center gap-3.5 text-sm text-slate-200 hover:bg-[#131E2E] transition-colors text-left"
          >
            <Lock className="w-4 h-4 text-slate-400" />
            <span>{t.joinPrivateGroup}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenKeyIdModal();
            }}
            className="w-full px-5 py-3 flex items-center gap-3.5 text-sm text-slate-200 hover:bg-[#131E2E] transition-colors text-left"
          >
            <KeyRound className="w-4 h-4 text-slate-400" />
            <span>{t.exchangeKeyId}</span>
          </button>

          <div className="my-2 border-t border-[#1A2638]" />

          <div className="px-5 py-2.5 flex items-center justify-between gap-2 text-sm text-slate-200">
            <div className="flex items-center gap-3">
              <Globe className="w-4 h-4 text-slate-400" />
              <span className="text-xs">{t.languageLabel}</span>
            </div>
            <select
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as LanguageCode)}
              className="bg-[#06090F] border border-[#1E2B3E] rounded-lg px-2 py-1 text-xs text-slate-100 focus:outline-none focus:border-[#B8E938]"
            >
              {(Object.keys(LANGUAGE_LABELS) as LanguageCode[]).map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_LABELS[code]}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettingsModal();
            }}
            className="w-full px-5 py-3 flex items-center gap-3.5 text-sm text-slate-200 hover:bg-[#131E2E] transition-colors text-left"
          >
            <Shield className="w-4 h-4 text-slate-400" />
            <span>{t.privacyRelay}</span>
          </button>
        </nav>

        <div className="p-4 border-t border-[#1A2638] text-[11px] font-mono text-slate-500">
          {t.appName} · E2EE Zero-Knowledge
        </div>
      </aside>
    </div>
  );
};

async function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to load photo.'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result));
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/webp', 0.78));
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface EditProfileModalProps {
  open: boolean;
  t: Translations;
  identity: BitterIdentity;
  onClose: () => void;
  onSaveProfile: (updates: {
    alias: string;
    bio: string;
    avatarUrl: string;
  }) => Promise<void>;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  open,
  t,
  identity,
  onClose,
  onSaveProfile,
}) => {
  const [alias, setAlias] = useState(identity.bundle.alias);
  const [bio, setBio] = useState(identity.bundle.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(identity.bundle.avatarUrl || '');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setAlias(identity.bundle.alias);
      setBio(identity.bundle.bio || '');
      setAvatarUrl(identity.bundle.avatarUrl || '');
    }
  }, [open, identity.bundle]);

  if (!open) return null;

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const compressed = await compressAvatarFile(f);
    setAvatarUrl(compressed);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile({ alias, bio, avatarUrl });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#0D1420] border border-[#223248] p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-100">
            {t.editProfile}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-4">
            <UserAvatar
              fingerprint={identity.bundle.fingerprint}
              avatarUrl={avatarUrl}
              alias={alias}
              size={64}
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handlePhoto}
              className="hidden"
            />
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#162030] hover:bg-[#1E2B40] text-xs font-medium text-slate-100"
              >
                <Camera className="w-3.5 h-3.5 text-[#B8E938]" />
                {t.changePhoto}
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  className="block text-[11px] text-slate-400 hover:text-red-300"
                >
                  Remove photo
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {t.displayName}
            </label>
            <input
              type="text"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              maxLength={32}
              required
              className="w-full bg-[#06090F] border border-[#1E2B3E] focus:border-[#B8E938] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {t.bioLabel}
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={160}
              placeholder={t.bioPlaceholder}
              className="w-full resize-none bg-[#06090F] border border-[#1E2B3E] focus:border-[#B8E938] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#162030] text-xs text-slate-300"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#B8E938] hover:bg-[#c8f355] text-[#06090F] text-xs font-semibold"
            >
              {saving ? '...' : t.saveChanges}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface UserProfileModalProps {
  bundle: PublicKeyBundle | null;
  t: Translations;
  onClose: () => void;
  onStartPrivateChat: (bundle: PublicKeyBundle) => Promise<void>;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  bundle,
  t,
  onClose,
  onStartPrivateChat,
}) => {
  if (!bundle) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-[#0D1420] border border-[#223248] p-6 space-y-5">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3.5">
            <UserAvatar
              fingerprint={bundle.fingerprint}
              avatarUrl={bundle.avatarUrl}
              alias={bundle.alias}
              size={56}
            />
            <div>
              <div className="text-base font-semibold text-slate-100">
                {bundle.alias}
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                {bundle.fingerprint.slice(0, 18)}...
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-[#06090F] border border-[#1E2B3E] text-xs text-slate-300 leading-relaxed">
          {bundle.bio || 'No bio yet.'}
        </div>

        <button
          type="button"
          onClick={async () => {
            await onStartPrivateChat(bundle);
            onClose();
          }}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#B8E938] hover:bg-[#c8f355] text-[#06090F] text-xs font-semibold"
        >
          <MessageSquare className="w-4 h-4" />
          {t.privateChat}
        </button>
      </div>
    </div>
  );
};

interface FindFriendsModalProps {
  open: boolean;
  t: Translations;
  onClose: () => void;
  directoryUsers: DirectoryUser[];
  contacts: PeerContact[];
  onSearchDirectory: (q: string) => void;
  onAddFriend: (bundle: PublicKeyBundle) => Promise<void>;
  onStartPrivateChat: (bundle: PublicKeyBundle) => Promise<void>;
}

export const FindFriendsModal: React.FC<FindFriendsModalProps> = ({
  open,
  t,
  onClose,
  directoryUsers,
  contacts,
  onSearchDirectory,
  onAddFriend,
  onStartPrivateChat,
}) => {
  const [q, setQ] = useState('');
  const [added, setAdded] = useState<Record<string, boolean>>({});

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#0D1420] border border-[#223248] overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-4 border-b border-[#1A2638] flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-100">
            {t.findFriends}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSearchDirectory(q)}
              className="p-1.5 text-slate-400 hover:text-slate-100"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 border-b border-[#1A2638]">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                onSearchDirectory(e.target.value);
              }}
              placeholder={t.searchPlaceholder}
              autoFocus
              className="w-full bg-[#06090F] border border-[#1E2B3E] focus:border-[#B8E938] focus:outline-none rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#151F2E]">
          {directoryUsers.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No public users found right now.
            </div>
          ) : (
            directoryUsers.map((u) => {
              const isContact =
                contacts.some((c) => c.fingerprint === u.fingerprint) ||
                added[u.fingerprint];
              return (
                <div
                  key={u.fingerprint}
                  className="px-5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar
                      fingerprint={u.fingerprint}
                      avatarUrl={u.avatarUrl}
                      alias={u.alias}
                      size={40}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-100 truncate">
                        {u.alias}
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {u.bio || `${u.online ? t.online : t.offline}`}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isContact}
                      onClick={async () => {
                        await onAddFriend(u.bundle);
                        setAdded((p) => ({ ...p, [u.fingerprint]: true }));
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#06090F] border border-[#1E2B3E] hover:border-[#B8E938] text-xs text-slate-200 disabled:opacity-50"
                    >
                      {isContact ? 'Added' : 'Add'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onStartPrivateChat(u.bundle);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#B8E938] hover:bg-[#c8f355] text-[#06090F] text-xs font-semibold"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Chat
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

interface KeyIdModalProps {
  open: boolean;
  t: Translations;
  onClose: () => void;
  identity: BitterIdentity;
  onAddPeerFromInput: (raw: string, alias?: string) => Promise<PeerContact>;
}

export const KeyIdModal: React.FC<KeyIdModalProps> = ({
  open,
  t,
  onClose,
  identity,
  onAddPeerFromInput,
}) => {
  const [peerInput, setPeerInput] = useState('');
  const [alias, setAlias] = useState('');
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const fullToken = encodePublicIdToken(identity.bundle);

  const handleCopyToken = async () => {
    await navigator.clipboard.writeText(fullToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await onAddPeerFromInput(peerInput, alias);
      setPeerInput('');
      setAlias('');
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Invalid Key ID.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#0D1420] border border-[#223248] p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-100">
            {t.exchangeKeyId}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Shareable ID Token</span>
            <button
              type="button"
              onClick={handleCopyToken}
              className="inline-flex items-center gap-1 text-[#B8E938] hover:underline"
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copied ? 'Copied' : 'Copy Token'}
            </button>
          </div>
          <textarea
            readOnly
            rows={2}
            value={fullToken}
            className="w-full resize-none rounded-xl bg-[#06090F] border border-[#1E2B3E] p-2.5 font-mono text-[11px] text-slate-400 focus:outline-none"
          />
        </div>

        <form onSubmit={handleAdd} className="space-y-3 pt-3 border-t border-[#1A2638]">
          {err && (
            <div className="p-2.5 rounded-lg bg-red-950/50 border border-red-800/60 text-xs text-red-200">
              {err}
            </div>
          )}
          <textarea
            rows={3}
            value={peerInput}
            onChange={(e) => setPeerInput(e.target.value)}
            placeholder="bitter://id/... or bttr_..."
            className="w-full resize-none rounded-xl bg-[#06090F] border border-[#1E2B3E] focus:border-[#B8E938] focus:outline-none p-3 font-mono text-xs text-slate-100 placeholder:text-slate-500"
            required
          />
          <input
            type="text"
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            placeholder="Nickname (optional)"
            className="w-full rounded-xl bg-[#06090F] border border-[#1E2B3E] focus:border-[#B8E938] focus:outline-none px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={busy || !peerInput.trim()}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#B8E938] hover:bg-[#c8f355] text-[#06090F] text-xs font-semibold disabled:opacity-50"
          >
            <UserPlus className="w-3.5 h-3.5" />
            {busy ? '...' : t.privateChat}
          </button>
        </form>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  open: boolean;
  t: Translations;
  onClose: () => void;
  identity: BitterIdentity;
  storageMode: 'ephemeral' | 'vault';
  discoverable: boolean;
  onToggleDiscoverable: (next: boolean) => void;
  endpoints: RelayEndpoint[];
  activeEndpointId: string;
  relayInfo: RelayNodeInfo | null;
  onSelectEndpoint: (id: string) => void;
  onAddEndpoint: (label: string, url: string) => void;
  onSaveVault: (vault: EncryptedVaultFile) => void;
  onLockVault: () => void;
  onBurnIdentity: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  t,
  onClose,
  identity,
  storageMode,
  discoverable,
  onToggleDiscoverable,
  endpoints,
  activeEndpointId,
  relayInfo,
  onSelectEndpoint,
  onAddEndpoint,
  onSaveVault,
  onLockVault,
  onBurnIdentity,
}) => {
  const [vaultPass, setVaultPass] = useState('');
  const [relayUrl, setRelayUrl] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!open) return null;

  const handleSavePass = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const vault = await encryptVaultBackup(identity, vaultPass);
      onSaveVault(vault);
      setVaultPass('');
      setFeedback('Keys encrypted & saved in browser vault.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to save vault.');
    }
  };

  const handleDownloadBackup = async () => {
    const pass = vaultPass.trim() || 'bitter-backup';
    if (pass.length < 6) {
      setFeedback('Enter at least 6 characters in the passphrase field first.');
      return;
    }
    const backup = await encryptVaultBackup(identity, pass);
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${identity.bundle.fingerprint}.bitterkey`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('Encrypted .bitterkey backup downloaded.');
  };

  const handleAddRelay = (e: React.FormEvent) => {
    e.preventDefault();
    const u = relayUrl.trim();
    if (!u.startsWith('ws://') && !u.startsWith('wss://')) {
      setFeedback('Relay URL must start with ws:// or wss://');
      return;
    }
    onAddEndpoint('Custom Relay', u);
    setRelayUrl('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#0D1420] border border-[#223248] overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-4 border-b border-[#1A2638] flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-100">
            {t.privacyRelay}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-6">
          {feedback && (
            <div className="p-3 rounded-xl bg-[#06090F] border border-[#B8E938]/40 text-xs text-[#B8E938]">
              {feedback}
            </div>
          )}

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                <Radio className="w-4 h-4 text-[#B8E938]" />
                Public Search Visibility
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {discoverable
                  ? 'Discoverable in Find Friends.'
                  : 'Ghost Mode: hidden from search.'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggleDiscoverable(!discoverable)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                discoverable
                  ? 'bg-[#B8E938] text-[#06090F]'
                  : 'bg-[#06090F] border border-[#1E2B3E] text-slate-300'
              }`}
            >
              {discoverable ? 'Public' : 'Ghost Mode'}
            </button>
          </div>

          <div className="pt-4 border-t border-[#1A2638] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                <Server className="w-4 h-4 text-[#22D3EE]" />
                Relay Node
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                {relayInfo
                  ? `${relayInfo.activePeers} online · RAM-Only`
                  : 'Connecting'}
              </span>
            </div>

            <div className="space-y-2">
              {endpoints.map((ep) => (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => onSelectEndpoint(ep.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs transition-colors ${
                    ep.id === activeEndpointId
                      ? 'bg-[#12221E] border-[#B8E938]/70 text-slate-100'
                      : 'bg-[#06090F] border-[#1E2B3E] text-slate-400'
                  }`}
                >
                  <div className="font-semibold">{ep.label}</div>
                  <div className="font-mono text-[11px] truncate opacity-80">
                    {ep.url}
                  </div>
                </button>
              ))}
            </div>

            <form onSubmit={handleAddRelay} className="flex gap-2">
              <input
                type="text"
                value={relayUrl}
                onChange={(e) => setRelayUrl(e.target.value)}
                placeholder="Custom wss:// relay URL"
                className="flex-1 bg-[#06090F] border border-[#1E2B3E] rounded-xl px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#B8E938]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-[#06090F] border border-[#1E2B3E] hover:border-[#B8E938] text-xs font-medium text-slate-200"
              >
                Connect
              </button>
            </form>
          </div>

          <form
            onSubmit={handleSavePass}
            className="pt-4 border-t border-[#1A2638] space-y-3"
          >
            <div className="text-sm font-medium text-slate-100">
              Encrypted Vault & .bitterkey Backup
            </div>
            <input
              type="password"
              value={vaultPass}
              onChange={(e) => setVaultPass(e.target.value)}
              placeholder="Passphrase (min 6 chars)"
              className="w-full bg-[#06090F] border border-[#1E2B3E] focus:border-[#B8E938] focus:outline-none rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={vaultPass.length < 6}
                className="flex-1 py-2 px-3 rounded-xl bg-[#B8E938] text-[#06090F] text-xs font-semibold disabled:opacity-40"
              >
                Save Vault
              </button>
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#06090F] border border-[#1E2B3E] text-xs text-slate-200"
              >
                <Download className="w-3.5 h-3.5" />
                .bitterkey
              </button>
              {storageMode === 'vault' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLockVault();
                  }}
                  className="inline-flex items-center gap-1.5 py-2 px-3 rounded-xl bg-[#06090F] border border-[#1E2B3E] text-xs text-slate-200"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Lock
                </button>
              )}
            </div>
          </form>

          <div className="pt-4 border-t border-[#1A2638] flex items-center justify-between">
            <span className="text-xs text-slate-400">
              Wipe keys & start fresh
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onBurnIdentity();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-950/60 border border-red-800/60 hover:bg-red-900/60 text-xs font-semibold text-red-200"
            >
              <Flame className="w-3.5 h-3.5" />
              Reset Session
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
