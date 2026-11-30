import express from 'express';
import http from 'http';
import path from 'path';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const FINGERPRINT_REGEX = /^bttr_[a-z2-7]{24}$/;
const CHANNEL_ID_REGEX = /^ch_[a-z0-9_-]{3,40}$/;
const BASE32_ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';
const MAX_ENVELOPE_TTL_MS = 15 * 60 * 1000;
const MAX_QUEUED_PER_RECIPIENT = 100;
const MAX_CHANNEL_HISTORY = 80;
const MAX_PAYLOAD_BYTES = 4 * 1024 * 1024; // 4 MB for E2EE voice notes, photos, short videos

interface PublicKeyBundle {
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

interface EncryptedEnvelope {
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

interface ChannelWireMessage {
  id: string;
  channelId: string;
  from: string;
  senderBundle: PublicKeyBundle;
  timestamp: number;
  sig: string;
  ttlSeconds?: number;
  text?: string;
  iv?: string;
  ciphertext?: string;
}

interface RelayChannel {
  id: string;
  name: string;
  description: string;
  isPrivate: boolean;
  channelType: 'channel' | 'group';
  broadcastOnly: boolean;
  slowModeSec: number;
  creatorFingerprint: string;
  admins: Set<string>;
  muted: Set<string>;
  banned: Set<string>;
  pinnedMessageId: string | null;
  lastPostAt: Map<string, number>;
  createdAt: number;
  members: Set<string>;
  history: ChannelWireMessage[];
}

interface QueuedEnvelope {
  envelope: EncryptedEnvelope;
  queuedAt: number;
}

interface RelayClientMeta {
  ws: WebSocket;
  authenticated: boolean;
  fingerprint: string | null;
  bundle: PublicKeyBundle | null;
  nonce: string;
  discoverable: boolean;
  joinedChannels: Set<string>;
  rateTimestamps: number[];
}

function encodeBase32(bytes: Uint8Array, charLength: number): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length && output.length < charLength; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5 && output.length < charLength) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return output.slice(0, charLength);
}

function canonicalJwkString(jwk: JsonWebKey): string {
  return JSON.stringify({
    crv: jwk.crv,
    kty: jwk.kty,
    x: jwk.x,
    y: jwk.y,
  });
}

function bundleSigningPayload(bundle: Omit<PublicKeyBundle, 'sig'>): Uint8Array {
  const payload = JSON.stringify([
    bundle.version,
    bundle.fingerprint,
    bundle.alias,
    bundle.bio || '',
    bundle.avatarUrl || '',
    canonicalJwkString(bundle.ecdhPubJwk),
    canonicalJwkString(bundle.ecdsaPubJwk),
    bundle.createdAt,
  ]);
  return new TextEncoder().encode(payload);
}

async function verifyBundleServer(bundle: PublicKeyBundle): Promise<boolean> {
  try {
    if (
      !bundle ||
      bundle.version !== 1 ||
      typeof bundle.fingerprint !== 'string' ||
      !FINGERPRINT_REGEX.test(bundle.fingerprint) ||
      typeof bundle.alias !== 'string' ||
      !bundle.ecdhPubJwk ||
      !bundle.ecdsaPubJwk ||
      typeof bundle.sig !== 'string'
    ) {
      return false;
    }

    const subtle = crypto.webcrypto.subtle;
    const fpMaterial = new TextEncoder().encode(
      `${canonicalJwkString(bundle.ecdhPubJwk)}|${canonicalJwkString(bundle.ecdsaPubJwk)}`
    );
    const hash = new Uint8Array(await subtle.digest('SHA-256', fpMaterial));
    const expectedFp = `bttr_${encodeBase32(hash, 24)}`;
    if (expectedFp !== bundle.fingerprint) {
      return false;
    }

    const pubKey = await subtle.importKey(
      'jwk',
      bundle.ecdsaPubJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );

    const { sig, ...unsigned } = bundle;
    const sigBytes = Buffer.from(sig, 'base64');
    return await subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pubKey,
      sigBytes,
      bundleSigningPayload(unsigned)
    );
  } catch {
    return false;
  }
}

async function verifyAuthChallenge(
  bundle: PublicKeyBundle,
  nonce: string,
  signatureB64: string
): Promise<boolean> {
  try {
    const bundleOk = await verifyBundleServer(bundle);
    if (!bundleOk) return false;

    const subtle = crypto.webcrypto.subtle;
    const pubKey = await subtle.importKey(
      'jwk',
      bundle.ecdsaPubJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    const msg = new TextEncoder().encode(
      `bitter-relay-auth:${nonce}:${bundle.fingerprint}`
    );
    const sigBytes = Buffer.from(signatureB64, 'base64');
    return await subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pubKey,
      sigBytes,
      msg
    );
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  const serverStartedAt = Date.now();
  const relayNodeId = `relay_${encodeBase32(crypto.randomBytes(16), 16)}`;

  const activeClients = new Map<string, RelayClientMeta>();
  const discoverableDirectory = new Map<string, PublicKeyBundle>();
  const blindDeadDropQueue = new Map<string, QueuedEnvelope[]>();
  const channels = new Map<string, RelayChannel>();

  channels.set('ch_general', {
    id: 'ch_general',
    name: 'Public Lounge',
    description: 'Open public group for everyone on this Bitter relay node.',
    isPrivate: false,
    channelType: 'group',
    broadcastOnly: false,
    slowModeSec: 0,
    creatorFingerprint: relayNodeId,
    admins: new Set<string>(),
    muted: new Set<string>(),
    banned: new Set<string>(),
    pinnedMessageId: null,
    lastPostAt: new Map<string, number>(),
    createdAt: serverStartedAt,
    members: new Set<string>(),
    history: [],
  });
  channels.set('ch_privacy_lab', {
    id: 'ch_privacy_lab',
    name: 'Privacy & Relay Updates',
    description: 'Security announcements and zero-knowledge relay discussions.',
    isPrivate: false,
    channelType: 'channel',
    broadcastOnly: false,
    slowModeSec: 0,
    creatorFingerprint: relayNodeId,
    admins: new Set<string>(),
    muted: new Set<string>(),
    banned: new Set<string>(),
    pinnedMessageId: null,
    lastPostAt: new Map<string, number>(),
    createdAt: serverStartedAt,
    members: new Set<string>(),
    history: [],
  });

  function getQueuedCount(): number {
    let total = 0;
    for (const q of blindDeadDropQueue.values()) {
      total += q.length;
    }
    return total;
  }

  function getPublicChannelCount(): number {
    let count = 0;
    for (const ch of channels.values()) {
      if (!ch.isPrivate) count++;
    }
    return count;
  }

  function isChannelAdmin(ch: RelayChannel, fp: string | null): boolean {
    if (!fp) return false;
    return ch.creatorFingerprint === fp || ch.admins.has(fp);
  }

  function serializeChannelForClient(ch: RelayChannel, viewerFp: string | null) {
    const membersList = [];
    for (const fp of ch.members) {
      const client = activeClients.get(fp);
      membersList.push({
        fingerprint: fp,
        alias: client?.bundle?.alias || fp.slice(0, 12),
        avatarUrl: client?.bundle?.avatarUrl || '',
        role:
          fp === ch.creatorFingerprint
            ? 'owner'
            : ch.admins.has(fp)
            ? 'admin'
            : 'member',
        muted: ch.muted.has(fp),
      });
    }

    return {
      id: ch.id,
      name: ch.name,
      description: ch.description,
      isPrivate: ch.isPrivate,
      channelType: ch.channelType,
      broadcastOnly: ch.broadcastOnly,
      slowModeSec: ch.slowModeSec,
      creatorFingerprint: ch.creatorFingerprint,
      admins: Array.from(ch.admins),
      muted: Array.from(ch.muted),
      banned: Array.from(ch.banned),
      pinnedMessageId: ch.pinnedMessageId,
      createdAt: ch.createdAt,
      memberCount: ch.members.size,
      membersList,
      joined: viewerFp ? ch.members.has(viewerFp) : false,
    };
  }

  function getChannelsVisibleTo(viewerFp: string | null) {
    const list = [];
    for (const ch of channels.values()) {
      if (viewerFp && ch.banned.has(viewerFp)) continue;
      if (!ch.isPrivate || (viewerFp && ch.members.has(viewerFp))) {
        list.push(serializeChannelForClient(ch, viewerFp));
      }
    }
    return list;
  }

  function getRelayInfo() {
    return {
      nodeId: relayNodeId,
      name: 'Bitter Primary Relay',
      region: 'Ephemeral Edge Node',
      activePeers: activeClients.size,
      queuedEnvelopes: getQueuedCount(),
      registeredKeys: discoverableDirectory.size,
      publicChannels: getPublicChannelCount(),
      uptimeSeconds: Math.floor((Date.now() - serverStartedAt) / 1000),
      zeroDiskPolicy: true,
      envelopeTtlSeconds: MAX_ENVELOPE_TTL_MS / 1000,
      protocol: 'Bitter-ZK-Relay/2',
    };
  }

  const purgeInterval = setInterval(() => {
    const now = Date.now();
    for (const [recipient, list] of blindDeadDropQueue.entries()) {
      const fresh = list.filter((item) => now - item.queuedAt < MAX_ENVELOPE_TTL_MS);
      if (fresh.length === 0) {
        blindDeadDropQueue.delete(recipient);
      } else if (fresh.length !== list.length) {
        blindDeadDropQueue.set(recipient, fresh);
      }
    }
  }, 30_000);
  purgeInterval.unref();

  app.get('/api/relay/info', (_req, res) => {
    res.json(getRelayInfo());
  });

  app.get('/api/relay/resolve/:fingerprint', (req, res) => {
    const { fingerprint } = req.params;
    if (!FINGERPRINT_REGEX.test(fingerprint)) {
      res.status(400).json({ error: 'Invalid Bitter fingerprint format.' });
      return;
    }
    const bundle = discoverableDirectory.get(fingerprint);
    if (!bundle) {
      res.status(404).json({ error: 'Key bundle not discoverable on this relay node.' });
      return;
    }
    res.json({ bundle, online: activeClients.has(fingerprint) });
  });

  app.get('/api/relay/users', (req, res) => {
    const query = String(req.query.q || '').trim().toLowerCase();
    const results = [];
    for (const [fp, bundle] of discoverableDirectory.entries()) {
      if (
        !query ||
        bundle.alias.toLowerCase().includes(query) ||
        fp.toLowerCase().includes(query)
      ) {
        results.push({
          fingerprint: fp,
          alias: bundle.alias,
          bio: bundle.bio || '',
          avatarUrl: bundle.avatarUrl || '',
          bundle,
          online: activeClients.has(fp),
        });
      }
      if (results.length >= 30) break;
    }
    res.json({ users: results });
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/relay',
    maxPayload: MAX_PAYLOAD_BYTES,
  });

  function sendJson(ws: WebSocket, payload: unknown) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function broadcastPublicChannelList() {
    for (const client of activeClients.values()) {
      sendJson(client.ws, {
        type: 'CHANNEL_LIST',
        channels: getChannelsVisibleTo(client.fingerprint),
        relayInfo: getRelayInfo(),
      });
    }
  }

  function broadcastChannelUpdate(ch: RelayChannel) {
    if (!ch.isPrivate) {
      broadcastPublicChannelList();
    } else {
      for (const memberFp of ch.members) {
        const client = activeClients.get(memberFp);
        if (client) {
          sendJson(client.ws, {
            type: 'CHANNEL_UPDATED',
            channel: serializeChannelForClient(ch, memberFp),
          });
        }
      }
    }
  }

  wss.on('connection', (ws) => {
    const nonce = crypto.randomBytes(24).toString('base64url');
    const meta: RelayClientMeta = {
      ws,
      authenticated: false,
      fingerprint: null,
      bundle: null,
      nonce,
      discoverable: true,
      joinedChannels: new Set<string>(),
      rateTimestamps: [],
    };

    sendJson(ws, {
      type: 'AUTH_CHALLENGE',
      nonce,
      relayInfo: getRelayInfo(),
    });

    ws.on('message', async (raw) => {
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        if (text.length > MAX_PAYLOAD_BYTES) {
          sendJson(ws, { type: 'ERROR', message: 'Payload exceeds 4MB limit.' });
          return;
        }
        const msg = JSON.parse(text);
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'AUTH_RESPONSE') {
          const bundle = msg.bundle as PublicKeyBundle;
          const signature = String(msg.signature || '');
          const discoverable = msg.discoverable !== false;

          const ok = await verifyAuthChallenge(bundle, meta.nonce, signature);
          if (!ok) {
            sendJson(ws, {
              type: 'AUTH_ERROR',
              message: 'ECDSA key ownership challenge failed.',
            });
            ws.close(4001, 'Auth failed');
            return;
          }

          const prev = activeClients.get(bundle.fingerprint);
          if (prev && prev.ws !== ws) {
            prev.ws.close(4002, 'Replaced by newer session');
          }

          meta.authenticated = true;
          meta.fingerprint = bundle.fingerprint;
          meta.bundle = bundle;
          meta.discoverable = discoverable;
          activeClients.set(bundle.fingerprint, meta);

          if (discoverable) {
            discoverableDirectory.set(bundle.fingerprint, bundle);
          } else {
            discoverableDirectory.delete(bundle.fingerprint);
          }

          const defaultCh = channels.get('ch_general');
          if (defaultCh && !defaultCh.banned.has(bundle.fingerprint)) {
            defaultCh.members.add(bundle.fingerprint);
            meta.joinedChannels.add(defaultCh.id);
          }

          sendJson(ws, {
            type: 'AUTH_OK',
            fingerprint: bundle.fingerprint,
            relayInfo: getRelayInfo(),
            channels: getChannelsVisibleTo(bundle.fingerprint),
          });

          if (defaultCh && defaultCh.members.has(bundle.fingerprint)) {
            sendJson(ws, {
              type: 'CHANNEL_HISTORY',
              channelId: defaultCh.id,
              messages: defaultCh.history,
              channel: serializeChannelForClient(defaultCh, bundle.fingerprint),
            });
          }

          const pending = blindDeadDropQueue.get(bundle.fingerprint);
          if (pending && pending.length > 0) {
            const now = Date.now();
            for (const item of pending) {
              if (now - item.queuedAt < MAX_ENVELOPE_TTL_MS) {
                sendJson(ws, { type: 'ENVELOPE', envelope: item.envelope });
              }
            }
            blindDeadDropQueue.delete(bundle.fingerprint);
          }

          broadcastPublicChannelList();
          return;
        }

        if (!meta.authenticated || !meta.fingerprint) {
          sendJson(ws, { type: 'ERROR', message: 'Authenticate with ECDSA key first.' });
          return;
        }

        if (msg.type === 'UPDATE_PROFILE') {
          const updatedBundle = msg.bundle as PublicKeyBundle;
          if (!updatedBundle || updatedBundle.fingerprint !== meta.fingerprint) {
            sendJson(ws, { type: 'ERROR', message: 'Fingerprint mismatch.' });
            return;
          }
          if ((updatedBundle.avatarUrl || '').length > 150_000) {
            sendJson(ws, { type: 'ERROR', message: 'Profile photo too large.' });
            return;
          }
          const ok = await verifyBundleServer(updatedBundle);
          if (!ok) {
            sendJson(ws, { type: 'ERROR', message: 'Invalid signed profile update.' });
            return;
          }
          meta.bundle = updatedBundle;
          if (meta.discoverable) {
            discoverableDirectory.set(meta.fingerprint, updatedBundle);
          }
          for (const chId of meta.joinedChannels) {
            const ch = channels.get(chId);
            if (ch) broadcastChannelUpdate(ch);
          }
          return;
        }

        if (msg.type === 'SET_DISCOVERABLE') {
          const discoverable = Boolean(msg.discoverable);
          meta.discoverable = discoverable;
          if (discoverable && meta.bundle) {
            discoverableDirectory.set(meta.fingerprint, meta.bundle);
          } else {
            discoverableDirectory.delete(meta.fingerprint);
          }
          sendJson(ws, { type: 'RELAY_INFO', relayInfo: getRelayInfo() });
          return;
        }

        if (msg.type === 'SEARCH_USERS') {
          const query = String(msg.query || '').trim().toLowerCase();
          const users = [];
          for (const [fp, bundle] of discoverableDirectory.entries()) {
            if (fp === meta.fingerprint) continue;
            if (
              !query ||
              bundle.alias.toLowerCase().includes(query) ||
              fp.toLowerCase().includes(query)
            ) {
              users.push({
                fingerprint: fp,
                alias: bundle.alias,
                bio: bundle.bio || '',
                avatarUrl: bundle.avatarUrl || '',
                bundle,
                online: activeClients.has(fp),
              });
            }
            if (users.length >= 30) break;
          }
          sendJson(ws, { type: 'SEARCH_USERS_RESULT', users, query });
          return;
        }

        if (msg.type === 'LIST_CHANNELS') {
          sendJson(ws, {
            type: 'CHANNEL_LIST',
            channels: getChannelsVisibleTo(meta.fingerprint),
            relayInfo: getRelayInfo(),
          });
          return;
        }

        if (msg.type === 'CREATE_CHANNEL') {
          const name = String(msg.name || '').trim().slice(0, 40);
          const description = String(msg.description || '').trim().slice(0, 140);
          const isPrivate = Boolean(msg.isPrivate);
          const channelType = msg.channelType === 'channel' ? 'channel' : 'group';
          const broadcastOnly =
            channelType === 'channel' ? msg.broadcastOnly !== false : Boolean(msg.broadcastOnly);
          const slowModeSec = Math.max(0, Math.min(300, Number(msg.slowModeSec || 0)));

          const requestedId =
            typeof msg.channelId === 'string' && CHANNEL_ID_REGEX.test(msg.channelId)
              ? msg.channelId
              : `ch_${encodeBase32(crypto.randomBytes(8), 10)}`;

          if (name.length < 2) {
            sendJson(ws, { type: 'ERROR', message: 'Name must be at least 2 characters.' });
            return;
          }

          if (channels.has(requestedId)) {
            sendJson(ws, { type: 'ERROR', message: 'Channel ID already exists.' });
            return;
          }

          const newCh: RelayChannel = {
            id: requestedId,
            name,
            description:
              description ||
              (isPrivate
                ? 'End-to-end encrypted private group.'
                : channelType === 'channel'
                ? 'Public broadcast channel.'
                : 'Public community group.'),
            isPrivate,
            channelType,
            broadcastOnly,
            slowModeSec,
            creatorFingerprint: meta.fingerprint,
            admins: new Set([meta.fingerprint]),
            muted: new Set<string>(),
            banned: new Set<string>(),
            pinnedMessageId: null,
            lastPostAt: new Map<string, number>(),
            createdAt: Date.now(),
            members: new Set([meta.fingerprint]),
            history: [],
          };
          channels.set(newCh.id, newCh);
          meta.joinedChannels.add(newCh.id);

          sendJson(ws, {
            type: 'CHANNEL_CREATED',
            channel: serializeChannelForClient(newCh, meta.fingerprint),
          });
          broadcastChannelUpdate(newCh);
          return;
        }

        if (msg.type === 'UPDATE_CHANNEL_SETTINGS') {
          const ch = channels.get(String(msg.channelId || ''));
          if (!ch || !isChannelAdmin(ch, meta.fingerprint)) {
            sendJson(ws, { type: 'ERROR', message: 'Only admins can update channel settings.' });
            return;
          }
          if (typeof msg.name === 'string' && msg.name.trim().length >= 2) {
            ch.name = msg.name.trim().slice(0, 40);
          }
          if (typeof msg.description === 'string') {
            ch.description = msg.description.trim().slice(0, 140);
          }
          if (typeof msg.broadcastOnly === 'boolean') {
            ch.broadcastOnly = msg.broadcastOnly;
          }
          if (typeof msg.slowModeSec === 'number') {
            ch.slowModeSec = Math.max(0, Math.min(300, Math.floor(msg.slowModeSec)));
          }
          broadcastChannelUpdate(ch);
          return;
        }

        if (msg.type === 'CHANNEL_MOD_ACTION') {
          const ch = channels.get(String(msg.channelId || ''));
          const action = String(msg.action || '');
          const targetFp = String(msg.targetFingerprint || '');
          const messageId = String(msg.messageId || '');

          if (!ch) return;

          // Author can delete their own message; admins can delete any
          if (action === 'delete_message' && messageId) {
            const targetMsg = ch.history.find((m) => m.id === messageId);
            if (!targetMsg) return;
            if (targetMsg.from !== meta.fingerprint && !isChannelAdmin(ch, meta.fingerprint)) {
              sendJson(ws, { type: 'ERROR', message: 'Cannot delete another user message.' });
              return;
            }
            ch.history = ch.history.filter((m) => m.id !== messageId);
            if (ch.pinnedMessageId === messageId) ch.pinnedMessageId = null;
            for (const memberFp of ch.members) {
              const client = activeClients.get(memberFp);
              if (client) {
                sendJson(client.ws, {
                  type: 'CHANNEL_MESSAGE_DELETED',
                  channelId: ch.id,
                  messageId,
                });
              }
            }
            broadcastChannelUpdate(ch);
            return;
          }

          if (!isChannelAdmin(ch, meta.fingerprint)) {
            sendJson(ws, { type: 'ERROR', message: 'Admin permission required.' });
            return;
          }

          if (action === 'pin' && messageId) {
            ch.pinnedMessageId = messageId;
            broadcastChannelUpdate(ch);
            return;
          }
          if (action === 'unpin') {
            ch.pinnedMessageId = null;
            broadcastChannelUpdate(ch);
            return;
          }

          if (!FINGERPRINT_REGEX.test(targetFp) || targetFp === ch.creatorFingerprint) {
            sendJson(ws, { type: 'ERROR', message: 'Cannot moderate channel owner.' });
            return;
          }

          if (action === 'mute') {
            ch.muted.add(targetFp);
          } else if (action === 'unmute') {
            ch.muted.delete(targetFp);
          } else if (action === 'kick') {
            ch.members.delete(targetFp);
            ch.admins.delete(targetFp);
            const targetClient = activeClients.get(targetFp);
            if (targetClient) {
              targetClient.joinedChannels.delete(ch.id);
              sendJson(targetClient.ws, {
                type: 'CHANNEL_REMOVED',
                channelId: ch.id,
                reason: 'kicked',
              });
            }
          } else if (action === 'ban') {
            ch.banned.add(targetFp);
            ch.members.delete(targetFp);
            ch.admins.delete(targetFp);
            const targetClient = activeClients.get(targetFp);
            if (targetClient) {
              targetClient.joinedChannels.delete(ch.id);
              sendJson(targetClient.ws, {
                type: 'CHANNEL_REMOVED',
                channelId: ch.id,
                reason: 'banned',
              });
            }
          } else if (action === 'unban') {
            ch.banned.delete(targetFp);
          } else if (action === 'promote' && meta.fingerprint === ch.creatorFingerprint) {
            ch.admins.add(targetFp);
          } else if (action === 'demote' && meta.fingerprint === ch.creatorFingerprint) {
            ch.admins.delete(targetFp);
          }

          broadcastChannelUpdate(ch);
          return;
        }

        if (msg.type === 'JOIN_CHANNEL') {
          const channelId = String(msg.channelId || '');
          let ch = channels.get(channelId);
          if (!ch && msg.isPrivate && CHANNEL_ID_REGEX.test(channelId)) {
            const name = String(msg.name || 'Encrypted Group').trim().slice(0, 40);
            const description = String(msg.description || '').trim().slice(0, 140);
            const channelType = msg.channelType === 'channel' ? 'channel' : 'group';
            ch = {
              id: channelId,
              name,
              description: description || 'End-to-end encrypted private group.',
              isPrivate: true,
              channelType,
              broadcastOnly: false,
              slowModeSec: 0,
              creatorFingerprint: meta.fingerprint,
              admins: new Set([meta.fingerprint]),
              muted: new Set<string>(),
              banned: new Set<string>(),
              pinnedMessageId: null,
              lastPostAt: new Map<string, number>(),
              createdAt: Date.now(),
              members: new Set([meta.fingerprint]),
              history: [],
            };
            channels.set(channelId, ch);
          }

          if (!ch) {
            sendJson(ws, { type: 'ERROR', message: 'Channel not found on this relay.' });
            return;
          }

          if (ch.banned.has(meta.fingerprint)) {
            sendJson(ws, {
              type: 'ERROR',
              message: 'You are banned from this channel/group.',
            });
            return;
          }

          ch.members.add(meta.fingerprint);
          meta.joinedChannels.add(ch.id);

          sendJson(ws, {
            type: 'CHANNEL_HISTORY',
            channelId: ch.id,
            messages: ch.history,
            channel: serializeChannelForClient(ch, meta.fingerprint),
          });

          broadcastChannelUpdate(ch);
          return;
        }

        if (msg.type === 'LEAVE_CHANNEL') {
          const channelId = String(msg.channelId || '');
          const ch = channels.get(channelId);
          if (ch) {
            ch.members.delete(meta.fingerprint);
            meta.joinedChannels.delete(channelId);
            broadcastChannelUpdate(ch);
          }
          return;
        }

        if (msg.type === 'CHANNEL_MESSAGE') {
          const now = Date.now();
          meta.rateTimestamps = meta.rateTimestamps.filter((t) => now - t < 10_000);
          if (meta.rateTimestamps.length >= 30) {
            sendJson(ws, { type: 'ERROR', message: 'Rate limit exceeded.' });
            return;
          }
          meta.rateTimestamps.push(now);

          const wire = msg.message as ChannelWireMessage;
          if (!wire || typeof wire.channelId !== 'string' || wire.from !== meta.fingerprint) {
            sendJson(ws, { type: 'ERROR', message: 'Invalid channel message.' });
            return;
          }
          const ch = channels.get(wire.channelId);
          if (!ch || !ch.members.has(meta.fingerprint)) {
            sendJson(ws, { type: 'ERROR', message: 'Join the channel before posting.' });
            return;
          }
          if (ch.banned.has(meta.fingerprint)) {
            sendJson(ws, { type: 'ERROR', message: 'You are banned from this channel.' });
            return;
          }
          if (ch.muted.has(meta.fingerprint)) {
            sendJson(ws, { type: 'ERROR', message: 'You are muted in this channel.' });
            return;
          }
          if (ch.broadcastOnly && !isChannelAdmin(ch, meta.fingerprint)) {
            sendJson(ws, {
              type: 'ERROR',
              message: 'Only admins can post in this broadcast channel.',
            });
            return;
          }
          if (ch.slowModeSec > 0 && !isChannelAdmin(ch, meta.fingerprint)) {
            const last = ch.lastPostAt.get(meta.fingerprint) || 0;
            if (now - last < ch.slowModeSec * 1000) {
              const waitSec = Math.ceil((ch.slowModeSec * 1000 - (now - last)) / 1000);
              sendJson(ws, {
                type: 'ERROR',
                message: `Slow mode active. Wait ${waitSec}s before posting again.`,
              });
              return;
            }
          }
          ch.lastPostAt.set(meta.fingerprint, now);

          if (ch.isPrivate) {
            if (!wire.iv || !wire.ciphertext || !wire.sig) {
              sendJson(ws, { type: 'ERROR', message: 'Encrypted group requires ciphertext.' });
              return;
            }
          } else {
            if (typeof wire.text !== 'string' || !wire.text.trim()) {
              sendJson(ws, { type: 'ERROR', message: 'Empty message.' });
              return;
            }
          }

          ch.history.push(wire);
          if (ch.history.length > MAX_CHANNEL_HISTORY) {
            ch.history.shift();
          }

          for (const memberFp of ch.members) {
            const memberClient = activeClients.get(memberFp);
            if (memberClient && memberClient.ws.readyState === WebSocket.OPEN) {
              sendJson(memberClient.ws, {
                type: 'CHANNEL_MESSAGE',
                message: wire,
              });
            }
          }
          return;
        }

        if (msg.type === 'CHECK_PRESENCE') {
          const targets = Array.isArray(msg.fingerprints)
            ? (msg.fingerprints as unknown[])
                .filter((f): f is string => typeof f === 'string' && FINGERPRINT_REGEX.test(f))
                .slice(0, 50)
            : [];
          const statuses: Record<string, boolean> = {};
          for (const fp of targets) {
            statuses[fp] = activeClients.has(fp);
          }
          sendJson(ws, {
            type: 'PRESENCE_STATE',
            statuses,
            relayInfo: getRelayInfo(),
          });
          return;
        }

        if (msg.type === 'RESOLVE_KEY') {
          const targetFp = String(msg.fingerprint || '');
          if (!FINGERPRINT_REGEX.test(targetFp)) {
            sendJson(ws, { type: 'RESOLVE_RESULT', fingerprint: targetFp, found: false });
            return;
          }
          const bundle = discoverableDirectory.get(targetFp);
          sendJson(ws, {
            type: 'RESOLVE_RESULT',
            fingerprint: targetFp,
            found: Boolean(bundle),
            bundle: bundle || null,
            online: activeClients.has(targetFp),
          });
          return;
        }

        if (msg.type === 'RELAY_ENVELOPE') {
          const now = Date.now();
          meta.rateTimestamps = meta.rateTimestamps.filter((t) => now - t < 10_000);
          if (meta.rateTimestamps.length >= 30) {
            sendJson(ws, { type: 'ERROR', message: 'Rate limit exceeded.' });
            return;
          }
          meta.rateTimestamps.push(now);

          const envelope = msg.envelope as EncryptedEnvelope;
          if (
            !envelope ||
            typeof envelope.id !== 'string' ||
            envelope.from !== meta.fingerprint ||
            typeof envelope.to !== 'string' ||
            !FINGERPRINT_REGEX.test(envelope.to) ||
            typeof envelope.ciphertext !== 'string' ||
            typeof envelope.iv !== 'string' ||
            typeof envelope.salt !== 'string' ||
            typeof envelope.sig !== 'string'
          ) {
            sendJson(ws, { type: 'ERROR', message: 'Malformed encrypted envelope.' });
            return;
          }

          const recipientClient = activeClients.get(envelope.to);
          if (recipientClient && recipientClient.ws.readyState === WebSocket.OPEN) {
            sendJson(recipientClient.ws, { type: 'ENVELOPE', envelope });
            sendJson(ws, {
              type: 'RELAY_ACK',
              id: envelope.id,
              status: 'delivered',
            });
          } else {
            const queue = blindDeadDropQueue.get(envelope.to) || [];
            if (queue.length >= MAX_QUEUED_PER_RECIPIENT) {
              queue.shift();
            }
            queue.push({ envelope, queuedAt: now });
            blindDeadDropQueue.set(envelope.to, queue);
            sendJson(ws, {
              type: 'RELAY_ACK',
              id: envelope.id,
              status: 'queued',
            });
          }
          return;
        }

        if (msg.type === 'PING') {
          sendJson(ws, { type: 'PONG', relayInfo: getRelayInfo() });
        }
      } catch {
        sendJson(ws, { type: 'ERROR', message: 'Invalid relay frame.' });
      }
    });

    ws.on('close', () => {
      if (meta.fingerprint) {
        const current = activeClients.get(meta.fingerprint);
        if (current && current.ws === ws) {
          activeClients.delete(meta.fingerprint);
          discoverableDirectory.delete(meta.fingerprint);
          for (const chId of meta.joinedChannels) {
            const ch = channels.get(chId);
            if (ch) {
              ch.members.delete(meta.fingerprint);
            }
          }
          broadcastPublicChannelList();
        }
      }
    });
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Bitter Chat Relay Node (${relayNodeId}) listening on port ${PORT}`);
  });
}

startServer();
