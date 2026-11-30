import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Menu,
  Search,
  Hash,
  Lock,
  Edit,
  Users,
  Plus,
  KeyRound,
  Megaphone,
} from 'lucide-react';
import type {
  BitterIdentity,
  ChannelChatMessage,
  ChannelWireMessage,
  DecryptedMessage,
  DirectoryUser,
  EncryptedEnvelope,
  EncryptedVaultFile,
  GroupInvitePayload,
  LanguageCode,
  PeerContact,
  PublicKeyBundle,
  RelayChannel,
  RelayEndpoint,
  RelayNodeInfo,
  RichContentPayload,
} from './types/bitter';
import {
  computeSafetyNumber,
  decodeGroupInviteToken,
  decodePublicIdToken,
  decodeRichPayload,
  decryptEnvelope,
  decryptGroupMessage,
  encodeRichPayload,
  encryptEnvelope,
  encryptGroupMessage,
  generateGroupKey,
  signChallengeNonce,
  signPublicChannelMessage,
  updateSignedProfile,
  verifyPublicChannelMessage,
  verifyPublicKeyBundle,
} from './crypto/bitterCrypto';
import { getTranslations } from './i18n/translations';
import { OnboardingVaultView } from './components/OnboardingVaultView';
import { ChatViewport } from './components/ChatViewport';
import { ChannelViewport } from './components/ChannelViewport';
import { CreateChannelModal, JoinGroupModal } from './components/ChannelModals';
import {
  EditProfileModal,
  FindFriendsModal,
  KeyIdModal,
  SettingsModal,
  TelegramDrawer,
  UserProfileModal,
} from './components/TelegramDrawerModals';
import { UserAvatar } from './components/UserAvatar';

const VAULT_STORAGE_KEY = 'bitter_vault_v1';
const LANG_STORAGE_KEY = 'bitter_lang_v1';

function getDefaultRelayUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/relay`;
}

function loadStoredVault(): EncryptedVaultFile | null {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EncryptedVaultFile;
    if (parsed.format === 'bitter-vault-v1') return parsed;
    return null;
  } catch {
    return null;
  }
}

function loadStoredLang(): LanguageCode {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY) as LanguageCode | null;
    if (saved && ['id', 'en', 'ja', 'es', 'zh'].includes(saved)) return saved;
  } catch {
    // ignore
  }
  return 'id';
}

type ActiveTarget =
  | { kind: 'channel'; id: string }
  | { kind: 'private'; fingerprint: string };

export default function App() {
  const [lang, setLang] = useState<LanguageCode>(() => loadStoredLang());
  const t = getTranslations(lang);

  const handleChangeLang = (next: LanguageCode) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const [existingVault, setExistingVault] = useState<EncryptedVaultFile | null>(() =>
    loadStoredVault()
  );
  const [identity, setIdentity] = useState<BitterIdentity | null>(null);
  const [storageMode, setStorageMode] = useState<'ephemeral' | 'vault'>('ephemeral');

  const [activeTarget, setActiveTarget] = useState<ActiveTarget>({
    kind: 'channel',
    id: 'ch_general',
  });
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [listFilter, setListFilter] = useState<'all' | 'private' | 'channels'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Drawer & Modals
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [composeMenuOpen, setComposeMenuOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [profileCardBundle, setProfileCardBundle] = useState<PublicKeyBundle | null>(
    null
  );
  const [findFriendsOpen, setFindFriendsOpen] = useState(false);
  const [createChannelOpen, setCreateChannelOpen] = useState(false);
  const [joinGroupOpen, setJoinGroupOpen] = useState(false);
  const [keyIdModalOpen, setKeyIdModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Messaging state
  const [contacts, setContacts] = useState<PeerContact[]>([]);
  const [messagesByPeer, setMessagesByPeer] = useState<
    Record<string, DecryptedMessage[]>
  >({});
  const [channels, setChannels] = useState<RelayChannel[]>([]);
  const [channelMessages, setChannelMessages] = useState<
    Record<string, ChannelChatMessage[]>
  >({});
  const [directoryUsers, setDirectoryUsers] = useState<DirectoryUser[]>([]);

  // Relay state
  const [endpoints, setEndpoints] = useState<RelayEndpoint[]>(() => [
    {
      id: 'primary',
      label: 'Bitter Primary Relay',
      url: getDefaultRelayUrl(),
      builtIn: true,
    },
  ]);
  const [activeEndpointId, setActiveEndpointId] = useState('primary');
  const [relayConnected, setRelayConnected] = useState(false);
  const [relayAuthenticated, setRelayAuthenticated] = useState(false);
  const [relayInfo, setRelayInfo] = useState<RelayNodeInfo | null>(null);
  const [discoverable, setDiscoverable] = useState(true);
  const [reconnectNonce, setReconnectNonce] = useState(0);
  const [relayToast, setRelayToast] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const contactsRef = useRef<PeerContact[]>([]);
  const activeTargetRef = useRef<ActiveTarget>(activeTarget);
  const discoverableRef = useRef(discoverable);
  const groupKeysRef = useRef<Map<string, string>>(new Map());
  const pendingResolveRef = useRef<
    Map<
      string,
      { resolve: (bundle: PublicKeyBundle) => void; reject: (err: Error) => void }
    >
  >(new Map());

  useEffect(() => {
    contactsRef.current = contacts;
  }, [contacts]);

  useEffect(() => {
    activeTargetRef.current = activeTarget;
  }, [activeTarget]);

  useEffect(() => {
    discoverableRef.current = discoverable;
  }, [discoverable]);

  const showToast = useCallback((msg: string) => {
    setRelayToast(msg);
    setTimeout(() => setRelayToast(null), 3500);
  }, []);

  // Disappearing messages auto-purge timer (Private + Channels)
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setMessagesByPeer((prev) => {
        let changed = false;
        const next: Record<string, DecryptedMessage[]> = {};
        for (const [fp, list] of Object.entries(prev)) {
          const filtered = list.filter((m) => !m.expiresAt || m.expiresAt > now);
          if (filtered.length !== list.length) changed = true;
          next[fp] = filtered;
        }
        return changed ? next : prev;
      });
      setChannelMessages((prev) => {
        let changed = false;
        const next: Record<string, ChannelChatMessage[]> = {};
        for (const [chId, list] of Object.entries(prev)) {
          const filtered = list.filter((m) => !m.expiresAt || m.expiresAt > now);
          if (filtered.length !== list.length) changed = true;
          next[chId] = filtered;
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const addOrGetContactFromBundle = useCallback(
    async (
      bundle: PublicKeyBundle,
      aliasOverride?: string
    ): Promise<PeerContact> => {
      if (!identity) throw new Error('Identity is locked.');
      if (bundle.fingerprint === identity.bundle.fingerprint) {
        throw new Error('Cannot add your own identity as a peer.');
      }
      const valid = await verifyPublicKeyBundle(bundle);
      if (!valid) {
        throw new Error('Public Key ID failed ECDSA verification.');
      }

      const existing = contactsRef.current.find(
        (c) => c.fingerprint === bundle.fingerprint
      );
      if (existing) {
        // Refresh signed profile metadata (alias, bio, avatarUrl)
        setContacts((prev) =>
          prev.map((c) =>
            c.fingerprint === bundle.fingerprint
              ? {
                  ...c,
                  alias: aliasOverride?.trim() || bundle.alias || c.alias,
                  bio: bundle.bio,
                  avatarUrl: bundle.avatarUrl,
                  bundle,
                }
              : c
          )
        );
        return existing;
      }

      const safetyNumber = await computeSafetyNumber(identity.bundle, bundle);
      const newContact: PeerContact = {
        fingerprint: bundle.fingerprint,
        alias: aliasOverride?.trim() || bundle.alias || 'Anonymous',
        bio: bundle.bio,
        avatarUrl: bundle.avatarUrl,
        bundle,
        safetyNumber,
        verified: false,
        addedAt: Date.now(),
        online: true,
        ttlSeconds: 0,
        unreadCount: 0,
      };

      setContacts((prev) => {
        if (prev.some((c) => c.fingerprint === bundle.fingerprint)) return prev;
        return [newContact, ...prev];
      });

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'CHECK_PRESENCE',
            fingerprints: [bundle.fingerprint],
          })
        );
      }

      return newContact;
    },
    [identity]
  );

  const decodeWireChannelMessage = useCallback(
    async (wire: ChannelWireMessage): Promise<ChannelChatMessage | null> => {
      try {
        let rawText = '';
        let isEncryptedGroup = false;
        let verifiedSignature = false;
        let wirePreview: { iv: string; ciphertext: string; sig: string } | undefined;

        if (wire.iv && wire.ciphertext) {
          const groupKey = groupKeysRef.current.get(wire.channelId);
          if (!groupKey) return null;
          const res = await decryptGroupMessage(groupKey, wire);
          rawText = res.text;
          verifiedSignature = res.verifiedSignature;
          isEncryptedGroup = true;
          wirePreview = {
            iv: wire.iv,
            ciphertext: wire.ciphertext,
            sig: wire.sig,
          };
        } else if (wire.text !== undefined) {
          const ok = await verifyPublicChannelMessage(wire);
          if (!ok) return null;
          rawText = wire.text;
          verifiedSignature = true;
        } else {
          return null;
        }

        const decodedRich = decodeRichPayload(rawText);
        const expiresAt =
          wire.ttlSeconds && wire.ttlSeconds > 0
            ? wire.timestamp + wire.ttlSeconds * 1000
            : undefined;

        return {
          id: wire.id,
          channelId: wire.channelId,
          from: wire.from,
          senderAlias: wire.senderBundle?.alias || 'User',
          senderAvatarUrl: wire.senderBundle?.avatarUrl,
          senderBundle: wire.senderBundle,
          text: decodedRich.text,
          rich: decodedRich.rich,
          expiresAt,
          timestamp: wire.timestamp,
          verifiedSignature,
          isEncryptedGroup,
          wirePreview,
        };
      } catch {
        return null;
      }
    },
    []
  );

  // WebSocket Relay Node connection
  useEffect(() => {
    if (!identity) return;
    const activeEndpoint =
      endpoints.find((ep) => ep.id === activeEndpointId) || endpoints[0];
    if (!activeEndpoint) return;

    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;

    const connect = () => {
      if (cancelled) return;
      setRelayConnected(false);
      setRelayAuthenticated(false);

      const ws = new WebSocket(activeEndpoint.url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        setRelayConnected(true);
      };

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          if (!msg || typeof msg.type !== 'string') return;

          if (msg.type === 'ERROR') {
            showToast(String(msg.message || 'Relay error'));
            return;
          }

          if (msg.type === 'AUTH_CHALLENGE') {
            if (msg.relayInfo) setRelayInfo(msg.relayInfo);
            const sig = await signChallengeNonce(identity, String(msg.nonce));
            ws.send(
              JSON.stringify({
                type: 'AUTH_RESPONSE',
                bundle: identity.bundle,
                signature: sig,
                discoverable: discoverableRef.current,
              })
            );
            return;
          }

          if (msg.type === 'AUTH_OK') {
            setRelayAuthenticated(true);
            if (msg.relayInfo) setRelayInfo(msg.relayInfo);
            if (Array.isArray(msg.channels)) {
              setChannels(
                (msg.channels as RelayChannel[]).map((ch) => ({
                  ...ch,
                  groupKeyB64: groupKeysRef.current.get(ch.id),
                }))
              );
            }
            const fps = contactsRef.current.map((c) => c.fingerprint);
            if (fps.length > 0) {
              ws.send(JSON.stringify({ type: 'CHECK_PRESENCE', fingerprints: fps }));
            }
            ws.send(JSON.stringify({ type: 'SEARCH_USERS', query: '' }));
            return;
          }

          if (msg.type === 'RELAY_INFO' || msg.type === 'PONG') {
            if (msg.relayInfo) setRelayInfo(msg.relayInfo);
            return;
          }

          if (msg.type === 'SEARCH_USERS_RESULT') {
            setDirectoryUsers((msg.users || []) as DirectoryUser[]);
            return;
          }

          if (msg.type === 'CHANNEL_LIST') {
            if (msg.relayInfo) setRelayInfo(msg.relayInfo);
            setChannels(
              ((msg.channels || []) as RelayChannel[]).map((ch) => ({
                ...ch,
                groupKeyB64: groupKeysRef.current.get(ch.id),
              }))
            );
            return;
          }

          if (msg.type === 'CHANNEL_UPDATED') {
            const ch = msg.channel as RelayChannel;
            if (ch) {
              setChannels((prev) =>
                prev.map((c) =>
                  c.id === ch.id
                    ? { ...ch, groupKeyB64: groupKeysRef.current.get(ch.id) }
                    : c
                )
              );
            }
            return;
          }

          if (msg.type === 'CHANNEL_REMOVED') {
            const chId = String(msg.channelId || '');
            const reason = String(msg.reason || 'removed');
            setChannels((prev) => prev.filter((c) => c.id !== chId));
            showToast(
              reason === 'banned'
                ? t.bannedNotice
                : 'You were removed from the channel/group.'
            );
            return;
          }

          if (msg.type === 'CHANNEL_MESSAGE_DELETED') {
            const chId = String(msg.channelId || '');
            const messageId = String(msg.messageId || '');
            setChannelMessages((prev) => ({
              ...prev,
              [chId]: (prev[chId] || []).filter((m) => m.id !== messageId),
            }));
            return;
          }

          if (msg.type === 'CHANNEL_CREATED') {
            const ch = msg.channel as RelayChannel;
            if (ch) {
              const enriched: RelayChannel = {
                ...ch,
                groupKeyB64: groupKeysRef.current.get(ch.id),
              };
              setChannels((prev) => {
                if (prev.some((c) => c.id === ch.id)) return prev;
                return [...prev, enriched];
              });
              setActiveTarget({ kind: 'channel', id: ch.id });
              setMobileShowChat(true);
            }
            return;
          }

          if (msg.type === 'CHANNEL_HISTORY') {
            const channelId = String(msg.channelId || '');
            const wireList = (msg.messages || []) as ChannelWireMessage[];
            const decoded: ChannelChatMessage[] = [];
            for (const w of wireList) {
              const parsed = await decodeWireChannelMessage(w);
              if (parsed) decoded.push(parsed);
            }
            setChannelMessages((prev) => ({
              ...prev,
              [channelId]: decoded,
            }));
            if (msg.channel) {
              const ch = msg.channel as RelayChannel;
              setChannels((prev) =>
                prev.map((c) =>
                  c.id === ch.id
                    ? { ...ch, groupKeyB64: groupKeysRef.current.get(ch.id) }
                    : c
                )
              );
            }
            return;
          }

          if (msg.type === 'CHANNEL_MESSAGE') {
            const wire = msg.message as ChannelWireMessage;
            if (!wire) return;
            const decoded = await decodeWireChannelMessage(wire);
            if (!decoded) return;
            setChannelMessages((prev) => {
              const existing = prev[wire.channelId] || [];
              if (existing.some((m) => m.id === decoded.id)) return prev;
              return {
                ...prev,
                [wire.channelId]: [...existing, decoded],
              };
            });
            return;
          }

          if (msg.type === 'PRESENCE_STATE') {
            if (msg.relayInfo) setRelayInfo(msg.relayInfo);
            const statuses = (msg.statuses || {}) as Record<string, boolean>;
            setContacts((prev) =>
              prev.map((c) =>
                c.fingerprint in statuses
                  ? { ...c, online: Boolean(statuses[c.fingerprint]) }
                  : c
              )
            );
            return;
          }

          if (msg.type === 'RESOLVE_RESULT') {
            const fp = String(msg.fingerprint || '');
            const pending = pendingResolveRef.current.get(fp);
            if (pending) {
              pendingResolveRef.current.delete(fp);
              if (msg.found && msg.bundle) {
                pending.resolve(msg.bundle as PublicKeyBundle);
              } else {
                pending.reject(
                  new Error(
                    'Fingerprint not discoverable on relay. Ask for their bitter://id/... token.'
                  )
                );
              }
            }
            return;
          }

          if (msg.type === 'RELAY_ACK') {
            const msgId = String(msg.id || '');
            const status = msg.status === 'delivered' ? 'delivered' : 'queued';
            setMessagesByPeer((prev) => {
              const next: Record<string, DecryptedMessage[]> = {};
              for (const [fp, list] of Object.entries(prev)) {
                next[fp] = list.map((m) =>
                  m.id === msgId ? { ...m, deliveryStatus: status } : m
                );
              }
              return next;
            });
            return;
          }

          if (msg.type === 'ENVELOPE') {
            const envelope = msg.envelope as EncryptedEnvelope;
            if (!envelope || !envelope.from) return;

            let senderContact = contactsRef.current.find(
              (c) => c.fingerprint === envelope.from
            );
            const senderBundle = envelope.senderBundle || senderContact?.bundle;

            if (!senderBundle) return;
            const bundleValid = await verifyPublicKeyBundle(senderBundle);
            if (!bundleValid || senderBundle.fingerprint !== envelope.from) {
              return;
            }

            senderContact = await addOrGetContactFromBundle(senderBundle);

            const decrypted = await decryptEnvelope(
              identity,
              senderBundle,
              envelope
            );

            let displayText = decrypted.text;
            let richPayload: RichContentPayload | undefined;

            try {
              const maybeInvite = JSON.parse(decrypted.text) as {
                __bitterGroupInvite?: GroupInvitePayload;
              };
              if (maybeInvite?.__bitterGroupInvite?.type === 'bitter-group-invite') {
                const inv = maybeInvite.__bitterGroupInvite;
                groupKeysRef.current.set(inv.channelId, inv.groupKeyB64);
                ws.send(
                  JSON.stringify({
                    type: 'JOIN_CHANNEL',
                    channelId: inv.channelId,
                    isPrivate: true,
                    channelType: inv.channelType || 'group',
                    name: inv.name,
                    description: inv.description,
                  })
                );
                displayText = `Invited you to encrypted group "${inv.name}" (joined).`;
              } else {
                const decodedRich = decodeRichPayload(decrypted.text);
                displayText = decodedRich.text;
                richPayload = decodedRich.rich;
              }
            } catch {
              const decodedRich = decodeRichPayload(decrypted.text);
              displayText = decodedRich.text;
              richPayload = decodedRich.rich;
            }

            const expiresAt =
              envelope.ttlSeconds && envelope.ttlSeconds > 0
                ? Date.now() + envelope.ttlSeconds * 1000
                : undefined;

            const incomingMsg: DecryptedMessage = {
              id: envelope.id,
              peerFingerprint: envelope.from,
              direction: 'in',
              text: displayText,
              rich: richPayload,
              timestamp: envelope.timestamp,
              expiresAt,
              verifiedSignature: decrypted.verifiedSignature,
              deliveryStatus: 'delivered',
              envelope,
            };

            setMessagesByPeer((prev) => {
              const existing = prev[envelope.from] || [];
              if (existing.some((m) => m.id === incomingMsg.id)) {
                return prev;
              }
              return {
                ...prev,
                [envelope.from]: [...existing, incomingMsg],
              };
            });

            const curr = activeTargetRef.current;
            const viewingThisPeer =
              curr.kind === 'private' && curr.fingerprint === envelope.from;
            if (!viewingThisPeer) {
              setContacts((prev) =>
                prev.map((c) =>
                  c.fingerprint === envelope.from
                    ? { ...c, unreadCount: c.unreadCount + 1, online: true }
                    : c
                )
              );
            }
          }
        } catch {
          // Ignore malformed relay frames
        }
      };

      ws.onclose = () => {
        setRelayConnected(false);
        setRelayAuthenticated(false);
        if (!cancelled) {
          reconnectTimer = setTimeout(connect, 2500);
        }
      };
    };

    connect();

    pingTimer = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        const fps = contactsRef.current.map((c) => c.fingerprint);
        if (fps.length > 0) {
          wsRef.current.send(
            JSON.stringify({ type: 'CHECK_PRESENCE', fingerprints: fps })
          );
        } else {
          wsRef.current.send(JSON.stringify({ type: 'PING' }));
        }
      }
    }, 15000);

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingTimer) clearInterval(pingTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [
    identity,
    endpoints,
    activeEndpointId,
    reconnectNonce,
    addOrGetContactFromBundle,
    decodeWireChannelMessage,
    showToast,
    t.bannedNotice,
  ]);

  const handleSaveProfile = async (updates: {
    alias: string;
    bio: string;
    avatarUrl: string;
  }) => {
    if (!identity) return;
    const nextIdentity = await updateSignedProfile(identity, updates);
    setIdentity(nextIdentity);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'UPDATE_PROFILE',
          bundle: nextIdentity.bundle,
        })
      );
    }
  };

  const handleToggleDiscoverable = (next: boolean) => {
    setDiscoverable(next);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'SET_DISCOVERABLE',
          discoverable: next,
        })
      );
    }
  };

  const handleSearchDirectory = useCallback((query: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'SEARCH_USERS', query }));
    }
  }, []);

  const handleResolveFromRelay = async (
    fingerprint: string
  ): Promise<PublicKeyBundle> => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          pendingResolveRef.current.delete(fingerprint);
          reject(new Error('Relay lookup timed out.'));
        }, 5000);
        pendingResolveRef.current.set(fingerprint, {
          resolve: (bundle) => {
            clearTimeout(timeout);
            resolve(bundle);
          },
          reject: (err) => {
            clearTimeout(timeout);
            reject(err);
          },
        });
        wsRef.current?.send(
          JSON.stringify({ type: 'RESOLVE_KEY', fingerprint })
        );
      });
    }
    const res = await fetch(
      `/api/relay/resolve/${encodeURIComponent(fingerprint)}`
    );
    if (!res.ok) throw new Error('Fingerprint not found on relay.');
    const data = (await res.json()) as { bundle: PublicKeyBundle };
    return data.bundle;
  };

  const handleAddPeerFromInput = async (
    rawInput: string,
    aliasOverride?: string
  ): Promise<PeerContact> => {
    let bundle: PublicKeyBundle;
    if (/^bttr_[a-z2-7]{24}$/.test(rawInput.trim())) {
      bundle = await handleResolveFromRelay(rawInput.trim());
    } else {
      bundle = await decodePublicIdToken(rawInput);
    }
    const contact = await addOrGetContactFromBundle(bundle, aliasOverride);
    setActiveTarget({ kind: 'private', fingerprint: contact.fingerprint });
    setMobileShowChat(true);
    return contact;
  };

  const handleSendPrivateRich = async (
    peerFingerprint: string,
    payload: RichContentPayload,
    overrideTtlSec?: number
  ) => {
    if (!identity) return;
    const peer = contacts.find((c) => c.fingerprint === peerFingerprint);
    if (!peer) return;

    const encodedText = encodeRichPayload(payload);
    const decoded = decodeRichPayload(encodedText);
    const ttl =
      overrideTtlSec && overrideTtlSec > 0
        ? overrideTtlSec
        : peer.ttlSeconds > 0
        ? peer.ttlSeconds
        : undefined;

    const envelope = await encryptEnvelope(
      identity,
      peer.bundle,
      encodedText,
      ttl,
      true
    );

    const outgoingMsg: DecryptedMessage = {
      id: envelope.id,
      peerFingerprint,
      direction: 'out',
      text: decoded.text,
      rich: decoded.rich,
      timestamp: envelope.timestamp,
      expiresAt: ttl ? Date.now() + ttl * 1000 : undefined,
      verifiedSignature: true,
      deliveryStatus: 'sending',
      envelope,
    };

    setMessagesByPeer((prev) => ({
      ...prev,
      [peerFingerprint]: [...(prev[peerFingerprint] || []), outgoingMsg],
    }));

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'RELAY_ENVELOPE',
          envelope,
        })
      );
    } else {
      setMessagesByPeer((prev) => ({
        ...prev,
        [peerFingerprint]: (prev[peerFingerprint] || []).map((m) =>
          m.id === envelope.id ? { ...m, deliveryStatus: 'failed' } : m
        ),
      }));
    }
  };

  const handleConsumePrivateViewOnce = (
    peerFingerprint: string,
    messageId: string
  ) => {
    setMessagesByPeer((prev) => ({
      ...prev,
      [peerFingerprint]: (prev[peerFingerprint] || []).map((m) =>
        m.id === messageId
          ? {
              ...m,
              viewedOnce: true,
              rich:
                m.rich && m.rich.kind === 'media'
                  ? { ...m.rich, dataUrl: '' }
                  : m.rich,
            }
          : m
      ),
    }));
  };

  const handleConsumeChannelViewOnce = (
    channelId: string,
    messageId: string
  ) => {
    setChannelMessages((prev) => ({
      ...prev,
      [channelId]: (prev[channelId] || []).map((m) =>
        m.id === messageId
          ? {
              ...m,
              viewedOnce: true,
              rich:
                m.rich && m.rich.kind === 'media'
                  ? { ...m.rich, dataUrl: '' }
                  : m.rich,
            }
          : m
      ),
    }));
  };

  const handleCreateChannel = (opts: {
    name: string;
    description: string;
    isPrivate: boolean;
    channelType: 'channel' | 'group';
    broadcastOnly: boolean;
    slowModeSec: number;
  }) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) return;
    const randomSlug = Math.random().toString(36).slice(2, 10);
    const channelId = `ch_${randomSlug}`;
    if (opts.isPrivate) {
      const groupKey = generateGroupKey();
      groupKeysRef.current.set(channelId, groupKey);
    }
    wsRef.current.send(
      JSON.stringify({
        type: 'CREATE_CHANNEL',
        channelId,
        name: opts.name,
        description: opts.description,
        isPrivate: opts.isPrivate,
        channelType: opts.channelType,
        broadcastOnly: opts.broadcastOnly,
        slowModeSec: opts.slowModeSec,
      })
    );
  };

  const handleJoinChannel = (ch: RelayChannel) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({
        type: 'JOIN_CHANNEL',
        channelId: ch.id,
        isPrivate: ch.isPrivate,
        channelType: ch.channelType,
        name: ch.name,
        description: ch.description,
      })
    );
  };

  const handleJoinGroupByToken = (token: string) => {
    const invite = decodeGroupInviteToken(token);
    groupKeysRef.current.set(invite.channelId, invite.groupKeyB64);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'JOIN_CHANNEL',
          channelId: invite.channelId,
          isPrivate: true,
          channelType: invite.channelType || 'group',
          name: invite.name,
          description: invite.description,
        })
      );
    }
    setActiveTarget({ kind: 'channel', id: invite.channelId });
    setMobileShowChat(true);
  };

  const handleLeaveChannel = (channelId: string) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'LEAVE_CHANNEL', channelId }));
    setChannels((prev) =>
      prev.map((c) => (c.id === channelId ? { ...c, joined: false } : c))
    );
  };

  const handleSendChannelRich = async (
    channel: RelayChannel,
    payload: RichContentPayload,
    ttlSeconds?: number
  ) => {
    if (!identity || wsRef.current?.readyState !== WebSocket.OPEN) return;
    const encodedText = encodeRichPayload(payload);
    let wire: ChannelWireMessage;
    if (channel.isPrivate) {
      const key = channel.groupKeyB64 || groupKeysRef.current.get(channel.id);
      if (!key) return;
      wire = await encryptGroupMessage(
        identity,
        channel.id,
        key,
        encodedText,
        ttlSeconds
      );
    } else {
      wire = await signPublicChannelMessage(
        identity,
        channel.id,
        encodedText,
        ttlSeconds
      );
    }

    wsRef.current.send(
      JSON.stringify({
        type: 'CHANNEL_MESSAGE',
        message: wire,
      })
    );
  };

  const handleUpdateChannelSettings = (opts: {
    channelId: string;
    name: string;
    description: string;
    broadcastOnly: boolean;
    slowModeSec: number;
  }) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({
        type: 'UPDATE_CHANNEL_SETTINGS',
        ...opts,
      })
    );
  };

  const handleModAction = (opts: {
    channelId: string;
    action:
      | 'kick'
      | 'ban'
      | 'unban'
      | 'mute'
      | 'unmute'
      | 'promote'
      | 'demote'
      | 'pin'
      | 'unpin'
      | 'delete_message';
    targetFingerprint?: string;
    messageId?: string;
  }) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({
        type: 'CHANNEL_MOD_ACTION',
        ...opts,
      })
    );
  };

  const handleInviteContactToGroup = async (
    contactFingerprint: string,
    channel: RelayChannel
  ) => {
    const key = channel.groupKeyB64 || groupKeysRef.current.get(channel.id);
    if (!key) return;
    const peer = contacts.find((c) => c.fingerprint === contactFingerprint);
    if (!peer || !identity || wsRef.current?.readyState !== WebSocket.OPEN) return;

    const rawInvite = JSON.stringify({
      __bitterGroupInvite: {
        type: 'bitter-group-invite',
        channelId: channel.id,
        name: channel.name,
        description: channel.description,
        channelType: channel.channelType,
        groupKeyB64: key,
      },
    });
    const envelope = await encryptEnvelope(identity, peer.bundle, rawInvite, undefined, true);
    wsRef.current.send(JSON.stringify({ type: 'RELAY_ENVELOPE', envelope }));
  };

  const handleStartPrivateChatWithBundle = async (bundle: PublicKeyBundle) => {
    const contact = await addOrGetContactFromBundle(bundle);
    setActiveTarget({ kind: 'private', fingerprint: contact.fingerprint });
    setMobileShowChat(true);
  };

  const handleSelectChannel = (ch: RelayChannel) => {
    setActiveTarget({ kind: 'channel', id: ch.id });
    setMobileShowChat(true);
    if (!ch.joined) {
      handleJoinChannel(ch);
    }
  };

  const handleSelectPeer = (fingerprint: string) => {
    setActiveTarget({ kind: 'private', fingerprint });
    setMobileShowChat(true);
    setContacts((prev) =>
      prev.map((c) =>
        c.fingerprint === fingerprint ? { ...c, unreadCount: 0 } : c
      )
    );
  };

  const handleIdentityReady = (
    newIdentity: BitterIdentity,
    mode: 'ephemeral' | 'vault',
    vaultRecord?: EncryptedVaultFile
  ) => {
    if (mode === 'vault' && vaultRecord) {
      localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vaultRecord));
      setExistingVault(vaultRecord);
    }
    setStorageMode(mode);
    setIdentity(newIdentity);
  };

  const handleSaveVault = (vault: EncryptedVaultFile) => {
    localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vault));
    setExistingVault(vault);
    setStorageMode('vault');
  };

  const handleLockVault = () => {
    wsRef.current?.close();
    setIdentity(null);
    setContacts([]);
    setMessagesByPeer({});
    setChannels([]);
    setChannelMessages({});
    setDirectoryUsers([]);
  };

  const handleBurnIdentity = () => {
    wsRef.current?.close();
    localStorage.removeItem(VAULT_STORAGE_KEY);
    setExistingVault(null);
    setIdentity(null);
    setContacts([]);
    setMessagesByPeer({});
    setChannels([]);
    setChannelMessages({});
    setDirectoryUsers([]);
    setStorageMode('ephemeral');
  };

  if (!identity) {
    return (
      <OnboardingVaultView
        lang={lang}
        onChangeLang={handleChangeLang}
        existingVault={existingVault}
        onIdentityReady={handleIdentityReady}
        onClearExistingVault={() => {
          localStorage.removeItem(VAULT_STORAGE_KEY);
          setExistingVault(null);
        }}
      />
    );
  }

  const qLower = searchQuery.trim().toLowerCase();
  const visibleChannels =
    listFilter === 'private'
      ? []
      : channels.filter(
          (ch) =>
            !qLower ||
            ch.name.toLowerCase().includes(qLower) ||
            ch.description.toLowerCase().includes(qLower)
        );
  const visibleContacts =
    listFilter === 'channels'
      ? []
      : contacts.filter(
          (c) =>
            !qLower ||
            c.alias.toLowerCase().includes(qLower) ||
            c.fingerprint.toLowerCase().includes(qLower)
        );

  const globalPeopleMatches = qLower
    ? directoryUsers.filter(
        (u) =>
          !contacts.some((c) => c.fingerprint === u.fingerprint) &&
          (u.alias.toLowerCase().includes(qLower) ||
            u.fingerprint.toLowerCase().includes(qLower))
      )
    : [];

  const activeChannel =
    activeTarget.kind === 'channel'
      ? channels.find((c) => c.id === activeTarget.id) || channels[0] || null
      : null;

  const activePeer =
    activeTarget.kind === 'private'
      ? contacts.find((c) => c.fingerprint === activeTarget.fingerprint) || null
      : null;

  return (
    <div className="h-screen flex bg-[#06090F] text-slate-100 overflow-hidden relative">
      {relayToast && (
        <div className="fixed top-4 right-4 z-50 px-4 py-2.5 rounded-xl bg-[#0D1420] border border-[#B8E938]/60 text-xs text-[#B8E938] shadow-xl">
          {relayToast}
        </div>
      )}

      {/* Futuristic Telegram Left Pane */}
      <aside
        className={`${
          mobileShowChat ? 'hidden md:flex' : 'flex'
        } w-full md:w-80 lg:w-[340px] flex-col bg-[#0B111B] border-r border-[#182232] shrink-0 relative`}
      >
        <div className="h-14 px-3 flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="p-2 rounded-full text-slate-300 hover:bg-[#162030] hover:text-slate-100 transition-colors shrink-0"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                handleSearchDirectory(e.target.value);
              }}
              placeholder={t.searchPlaceholder}
              className="w-full bg-[#06090F] border border-[#1A2638] focus:border-[#B8E938]/70 focus:outline-none rounded-full pl-9 pr-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500"
            />
          </div>
        </div>

        <div className="px-3 pb-2 border-b border-[#182232] flex items-center gap-1">
          {(
            [
              { id: 'all', label: t.allChats },
              { id: 'private', label: t.privateTab },
              { id: 'channels', label: t.channelsTab },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setListFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                listFilter === tab.id
                  ? 'bg-[#162233] text-[#B8E938]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto pb-20">
          {visibleChannels.map((ch) => {
            const isActive =
              activeTarget.kind === 'channel' && activeChannel?.id === ch.id;
            const msgs = channelMessages[ch.id] || [];
            const lastMsg = msgs[msgs.length - 1];
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleSelectChannel(ch)}
                className={`w-full px-3.5 py-2.5 flex items-center gap-3 text-left transition-colors ${
                  isActive ? 'bg-[#132235]' : 'hover:bg-[#101926]'
                }`}
              >
                <div className="w-11 h-11 rounded-full bg-[#131E2E] border border-[#223248] flex items-center justify-center shrink-0">
                  {ch.isPrivate ? (
                    <Lock className="w-4 h-4 text-[#B8E938]" />
                  ) : ch.channelType === 'channel' ? (
                    <Megaphone className="w-4 h-4 text-[#22D3EE]" />
                  ) : (
                    <Hash className="w-4 h-4 text-[#B8E938]" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-100 truncate">
                      {ch.name}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 shrink-0">
                      {lastMsg
                        ? new Date(lastMsg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : `${ch.memberCount}`}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 truncate mt-0.5">
                    {lastMsg
                      ? `${lastMsg.senderAlias}: ${lastMsg.text}`
                      : ch.description}
                  </div>
                </div>
              </button>
            );
          })}

          {visibleContacts.map((contact) => {
            const isActive =
              activeTarget.kind === 'private' &&
              activePeer?.fingerprint === contact.fingerprint;
            const msgs = messagesByPeer[contact.fingerprint] || [];
            const lastMsg = msgs[msgs.length - 1];
            return (
              <button
                key={contact.fingerprint}
                type="button"
                onClick={() => handleSelectPeer(contact.fingerprint)}
                className={`w-full px-3.5 py-2.5 flex items-center gap-3 text-left transition-colors ${
                  isActive ? 'bg-[#132235]' : 'hover:bg-[#101926]'
                }`}
              >
                <UserAvatar
                  fingerprint={contact.fingerprint}
                  avatarUrl={contact.avatarUrl}
                  alias={contact.alias}
                  size={44}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-100 truncate">
                      {contact.alias}
                    </span>
                    {lastMsg && (
                      <span className="text-[11px] font-mono text-slate-500 shrink-0">
                        {new Date(lastMsg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <span className="text-xs text-slate-400 truncate">
                      {lastMsg
                        ? lastMsg.text
                        : contact.online
                        ? t.online
                        : t.offline}
                    </span>
                    {contact.unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#B8E938] text-[#06090F] text-[10px] font-bold font-mono shrink-0">
                        {contact.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}

          {globalPeopleMatches.length > 0 && (
            <div className="mt-2 pt-2 border-t border-[#182232]">
              <div className="px-4 py-1.5 text-[11px] font-medium text-[#22D3EE]">
                {t.findFriends}
              </div>
              {globalPeopleMatches.map((u) => (
                <button
                  key={u.fingerprint}
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    handleStartPrivateChatWithBundle(u.bundle);
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left hover:bg-[#101926] transition-colors"
                >
                  <UserAvatar
                    fingerprint={u.fingerprint}
                    avatarUrl={u.avatarUrl}
                    alias={u.alias}
                    size={40}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-slate-100 truncate">
                      {u.alias}
                    </div>
                    <div className="text-xs text-[#B8E938] truncate">
                      {u.bio || t.privateChat}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {visibleChannels.length === 0 &&
            visibleContacts.length === 0 &&
            globalPeopleMatches.length === 0 && (
              <div className="p-8 text-center space-y-3">
                <div className="text-xs text-slate-400">{t.noPrivateChats}</div>
                {listFilter === 'private' && (
                  <button
                    type="button"
                    onClick={() => {
                      handleSearchDirectory('');
                      setFindFriendsOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#162233] text-xs font-medium text-[#B8E938]"
                  >
                    {t.findFriends}
                  </button>
                )}
              </div>
            )}
        </div>

        {/* Floating Futuristic Compose Action */}
        <div className="absolute bottom-4 right-4">
          {composeMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setComposeMenuOpen(false)}
              />
              <div className="absolute bottom-14 right-0 z-30 w-56 rounded-xl bg-[#0D1420] border border-[#223248] py-1.5 shadow-2xl text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setComposeMenuOpen(false);
                    setCreateChannelOpen(true);
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-2.5 text-left text-slate-100 hover:bg-[#162030]"
                >
                  <Plus className="w-4 h-4 text-[#B8E938]" />
                  <span>{t.newChannelGroup}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setComposeMenuOpen(false);
                    handleSearchDirectory('');
                    setFindFriendsOpen(true);
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-2.5 text-left text-slate-100 hover:bg-[#162030]"
                >
                  <Users className="w-4 h-4 text-[#22D3EE]" />
                  <span>{t.findFriends}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setComposeMenuOpen(false);
                    setKeyIdModalOpen(true);
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-2.5 text-left text-slate-100 hover:bg-[#162030]"
                >
                  <KeyRound className="w-4 h-4 text-slate-400" />
                  <span>{t.exchangeKeyId}</span>
                </button>
              </div>
            </>
          )}
          <button
            type="button"
            onClick={() => setComposeMenuOpen(!composeMenuOpen)}
            className="w-12 h-12 rounded-full bg-gradient-to-br from-[#B8E938] to-[#22D3EE] text-[#06090F] shadow-[0_0_24px_rgba(184,233,56,0.3)] flex items-center justify-center transition-transform active:scale-95"
            aria-label="New"
          >
            <Edit className="w-5 h-5" />
          </button>
        </div>
      </aside>

      {/* Main Viewport */}
      <main
        className={`${
          mobileShowChat ? 'flex' : 'hidden md:flex'
        } flex-1 min-w-0 bg-[#06090F] flex-col`}
      >
        {activeTarget.kind === 'private' && activePeer ? (
          <ChatViewport
            t={t}
            identity={identity}
            peer={activePeer}
            messages={messagesByPeer[activePeer.fingerprint] || []}
            relayConnected={relayConnected && relayAuthenticated}
            onSendRichMessage={handleSendPrivateRich}
            onConsumeViewOnce={handleConsumePrivateViewOnce}
            onChangeTtl={(fp, ttlSeconds) =>
              setContacts((prev) =>
                prev.map((c) =>
                  c.fingerprint === fp ? { ...c, ttlSeconds } : c
                )
              )
            }
            onToggleVerified={(fp) =>
              setContacts((prev) =>
                prev.map((c) =>
                  c.fingerprint === fp ? { ...c, verified: !c.verified } : c
                )
              )
            }
            onOpenKeyIdModal={() => setKeyIdModalOpen(true)}
            onViewPeerProfile={(bundle) => setProfileCardBundle(bundle)}
            onBackMobile={() => setMobileShowChat(false)}
          />
        ) : activeChannel ? (
          <ChannelViewport
            t={t}
            myFingerprint={identity.bundle.fingerprint}
            channel={activeChannel}
            messages={channelMessages[activeChannel.id] || []}
            contacts={contacts}
            relayConnected={relayConnected && relayAuthenticated}
            onJoinChannel={handleJoinChannel}
            onLeaveChannel={handleLeaveChannel}
            onSendRichMessage={handleSendChannelRich}
            onConsumeViewOnce={handleConsumeChannelViewOnce}
            onStartPrivateChatWithBundle={handleStartPrivateChatWithBundle}
            onViewUserProfile={(bundle) => setProfileCardBundle(bundle)}
            onInviteContactToGroup={handleInviteContactToGroup}
            onUpdateChannelSettings={handleUpdateChannelSettings}
            onModAction={handleModAction}
            onBackMobile={() => setMobileShowChat(false)}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-center text-sm text-slate-500">
            Select a chat or channel to begin.
          </div>
        )}
      </main>

      <TelegramDrawer
        open={drawerOpen}
        t={t}
        lang={lang}
        onChangeLang={handleChangeLang}
        onClose={() => setDrawerOpen(false)}
        identity={identity}
        relayConnected={relayConnected}
        relayAuthenticated={relayAuthenticated}
        onOpenEditProfile={() => setEditProfileOpen(true)}
        onOpenFindFriends={() => {
          handleSearchDirectory('');
          setFindFriendsOpen(true);
        }}
        onOpenCreateChannel={() => setCreateChannelOpen(true)}
        onOpenJoinGroup={() => setJoinGroupOpen(true)}
        onOpenKeyIdModal={() => setKeyIdModalOpen(true)}
        onOpenSettingsModal={() => setSettingsOpen(true)}
      />

      <EditProfileModal
        open={editProfileOpen}
        t={t}
        identity={identity}
        onClose={() => setEditProfileOpen(false)}
        onSaveProfile={handleSaveProfile}
      />

      <UserProfileModal
        bundle={profileCardBundle}
        t={t}
        onClose={() => setProfileCardBundle(null)}
        onStartPrivateChat={handleStartPrivateChatWithBundle}
      />

      <FindFriendsModal
        open={findFriendsOpen}
        t={t}
        onClose={() => setFindFriendsOpen(false)}
        directoryUsers={directoryUsers}
        contacts={contacts}
        onSearchDirectory={handleSearchDirectory}
        onAddFriend={async (bundle) => {
          await addOrGetContactFromBundle(bundle);
        }}
        onStartPrivateChat={handleStartPrivateChatWithBundle}
      />

      <KeyIdModal
        open={keyIdModalOpen}
        t={t}
        onClose={() => setKeyIdModalOpen(false)}
        identity={identity}
        onAddPeerFromInput={handleAddPeerFromInput}
      />

      <CreateChannelModal
        open={createChannelOpen}
        t={t}
        onClose={() => setCreateChannelOpen(false)}
        onCreate={handleCreateChannel}
      />

      <JoinGroupModal
        open={joinGroupOpen}
        t={t}
        onClose={() => setJoinGroupOpen(false)}
        onJoinByToken={handleJoinGroupByToken}
      />

      <SettingsModal
        open={settingsOpen}
        t={t}
        onClose={() => setSettingsOpen(false)}
        identity={identity}
        storageMode={storageMode}
        discoverable={discoverable}
        onToggleDiscoverable={handleToggleDiscoverable}
        endpoints={endpoints}
        activeEndpointId={activeEndpointId}
        relayInfo={relayInfo}
        onSelectEndpoint={(id) => {
          setActiveEndpointId(id);
          setReconnectNonce((n) => n + 1);
        }}
        onAddEndpoint={(label, url) => {
          const id = `custom_${Date.now()}`;
          setEndpoints((prev) => [...prev, { id, label, url }]);
          setActiveEndpointId(id);
          setReconnectNonce((n) => n + 1);
        }}
        onSaveVault={handleSaveVault}
        onLockVault={handleLockVault}
        onBurnIdentity={handleBurnIdentity}
      />
    </div>
  );
}
