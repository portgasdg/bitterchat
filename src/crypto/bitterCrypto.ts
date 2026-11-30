import type {
  BitterIdentity,
  ChannelWireMessage,
  EncryptedEnvelope,
  EncryptedVaultFile,
  GroupInvitePayload,
  PublicKeyBundle,
  RichContentPayload,
} from '../types/bitter';

const BASE32_ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';
const FINGERPRINT_REGEX = /^bttr_[a-z2-7]{24}$/;

function getSubtle(): SubtleCrypto {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    return window.crypto.subtle;
  }
  throw new Error('Web Crypto API is unavailable in this browser context.');
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function base64UrlToBytes(b64url: string): Uint8Array {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  return base64ToBytes(b64 + pad);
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

export function canonicalJwkString(jwk: JsonWebKey): string {
  return JSON.stringify({
    crv: jwk.crv,
    kty: jwk.kty,
    x: jwk.x,
    y: jwk.y,
  });
}

export function bundleSigningPayload(
  bundle: Omit<PublicKeyBundle, 'sig'>
): Uint8Array {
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

export function isValidFingerprint(fp: string): boolean {
  return FINGERPRINT_REGEX.test(fp);
}

export async function computeFingerprint(
  ecdhPubJwk: JsonWebKey,
  ecdsaPubJwk: JsonWebKey
): Promise<string> {
  const subtle = getSubtle();
  const data = new TextEncoder().encode(
    `${canonicalJwkString(ecdhPubJwk)}|${canonicalJwkString(ecdsaPubJwk)}`
  );
  const hash = new Uint8Array(await subtle.digest('SHA-256', data));
  return `bttr_${encodeBase32(hash, 24)}`;
}

export async function generateBitterIdentity(
  aliasInput: string
): Promise<BitterIdentity> {
  const subtle = getSubtle();
  const alias = aliasInput.trim().slice(0, 32) || 'Guest';

  const ecdhPair = await subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );

  const ecdsaPair = await subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );

  const ecdhPubJwk = await subtle.exportKey('jwk', ecdhPair.publicKey);
  const ecdsaPubJwk = await subtle.exportKey('jwk', ecdsaPair.publicKey);
  const ecdhPrivJwk = await subtle.exportKey('jwk', ecdhPair.privateKey);
  const ecdsaPrivJwk = await subtle.exportKey('jwk', ecdsaPair.privateKey);

  const fingerprint = await computeFingerprint(ecdhPubJwk, ecdsaPubJwk);
  const createdAt = Date.now();

  const unsignedBundle: Omit<PublicKeyBundle, 'sig'> = {
    version: 1,
    fingerprint,
    alias,
    bio: '',
    avatarUrl: '',
    ecdhPubJwk: {
      kty: ecdhPubJwk.kty,
      crv: ecdhPubJwk.crv,
      x: ecdhPubJwk.x,
      y: ecdhPubJwk.y,
    },
    ecdsaPubJwk: {
      kty: ecdsaPubJwk.kty,
      crv: ecdsaPubJwk.crv,
      x: ecdsaPubJwk.x,
      y: ecdsaPubJwk.y,
    },
    createdAt,
  };

  const sigBytes = new Uint8Array(
    await subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      ecdsaPair.privateKey,
      bundleSigningPayload(unsignedBundle) as BufferSource
    )
  );

  return {
    bundle: {
      ...unsignedBundle,
      sig: bytesToBase64(sigBytes),
    },
    ecdhPrivateKey: ecdhPair.privateKey,
    ecdsaPrivateKey: ecdsaPair.privateKey,
    ecdhPrivJwk,
    ecdsaPrivJwk,
  };
}

export async function updateSignedProfile(
  identity: BitterIdentity,
  updates: { alias: string; bio: string; avatarUrl: string }
): Promise<BitterIdentity> {
  const subtle = getSubtle();
  const unsignedBundle: Omit<PublicKeyBundle, 'sig'> = {
    version: 1,
    fingerprint: identity.bundle.fingerprint,
    alias: updates.alias.trim().slice(0, 32) || identity.bundle.alias,
    bio: updates.bio.trim().slice(0, 160),
    avatarUrl: updates.avatarUrl,
    ecdhPubJwk: identity.bundle.ecdhPubJwk,
    ecdsaPubJwk: identity.bundle.ecdsaPubJwk,
    createdAt: identity.bundle.createdAt,
  };

  const sigBytes = new Uint8Array(
    await subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      identity.ecdsaPrivateKey,
      bundleSigningPayload(unsignedBundle) as BufferSource
    )
  );

  return {
    ...identity,
    bundle: {
      ...unsignedBundle,
      sig: bytesToBase64(sigBytes),
    },
  };
}

export async function importIdentityFromJwks(
  bundle: PublicKeyBundle,
  ecdhPrivJwk: JsonWebKey,
  ecdsaPrivJwk: JsonWebKey
): Promise<BitterIdentity> {
  const valid = await verifyPublicKeyBundle(bundle);
  if (!valid) {
    throw new Error('Identity public key bundle failed cryptographic verification.');
  }
  const subtle = getSubtle();
  const ecdhPrivateKey = await subtle.importKey(
    'jwk',
    ecdhPrivJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );
  const ecdsaPrivateKey = await subtle.importKey(
    'jwk',
    ecdsaPrivJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign']
  );
  return {
    bundle,
    ecdhPrivateKey,
    ecdsaPrivateKey,
    ecdhPrivJwk,
    ecdsaPrivJwk,
  };
}

export async function verifyPublicKeyBundle(
  bundle: PublicKeyBundle
): Promise<boolean> {
  try {
    if (
      !bundle ||
      bundle.version !== 1 ||
      !isValidFingerprint(bundle.fingerprint) ||
      !bundle.ecdhPubJwk ||
      !bundle.ecdsaPubJwk ||
      !bundle.sig
    ) {
      return false;
    }

    const expectedFp = await computeFingerprint(
      bundle.ecdhPubJwk,
      bundle.ecdsaPubJwk
    );
    if (expectedFp !== bundle.fingerprint) {
      return false;
    }

    const subtle = getSubtle();
    const ecdsaPubKey = await subtle.importKey(
      'jwk',
      bundle.ecdsaPubJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );

    const { sig, ...unsigned } = bundle;
    return await subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      ecdsaPubKey,
      base64ToBytes(sig) as BufferSource,
      bundleSigningPayload(unsigned) as BufferSource
    );
  } catch {
    return false;
  }
}

export async function signChallengeNonce(
  identity: BitterIdentity,
  nonce: string
): Promise<string> {
  const subtle = getSubtle();
  const data = new TextEncoder().encode(
    `bitter-relay-auth:${nonce}:${identity.bundle.fingerprint}`
  );
  const sig = new Uint8Array(
    await subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      identity.ecdsaPrivateKey,
      data
    )
  );
  return bytesToBase64(sig);
}

export function encodePublicIdToken(bundle: PublicKeyBundle): string {
  const json = JSON.stringify(bundle);
  const bytes = new TextEncoder().encode(json);
  return `bitter://id/${bytesToBase64Url(bytes)}`;
}

export async function decodePublicIdToken(
  rawInput: string
): Promise<PublicKeyBundle> {
  const trimmed = rawInput.trim();
  let parsed: unknown;
  if (trimmed.startsWith('bitter://id/')) {
    const encoded = trimmed.slice('bitter://id/'.length);
    const bytes = base64UrlToBytes(encoded);
    const json = new TextDecoder().decode(bytes);
    parsed = JSON.parse(json);
  } else {
    parsed = JSON.parse(trimmed);
  }

  const bundle = parsed as PublicKeyBundle;
  const ok = await verifyPublicKeyBundle(bundle);
  if (!ok) {
    throw new Error('Invalid or tampered Public Key ID signature.');
  }
  return bundle;
}

export async function computeSafetyNumber(
  bundleA: PublicKeyBundle,
  bundleB: PublicKeyBundle
): Promise<string> {
  const subtle = getSubtle();
  const pair = [bundleA, bundleB].sort((a, b) =>
    a.fingerprint.localeCompare(b.fingerprint)
  );
  const material = new TextEncoder().encode(
    pair
      .map(
        (b) =>
          `${b.fingerprint}|${canonicalJwkString(b.ecdhPubJwk)}|${canonicalJwkString(
            b.ecdsaPubJwk
          )}`
      )
      .join('::')
  );
  const digest = new Uint8Array(await subtle.digest('SHA-256', material));
  const groups: string[] = [];
  for (let i = 0; i < 12; i++) {
    const a = digest[(i * 2) % digest.length];
    const b = digest[(i * 2 + 1) % digest.length];
    const c = digest[(i * 2 + 7) % digest.length];
    const num = ((a << 16) | (b << 8) | c) % 100000;
    groups.push(String(num).padStart(5, '0'));
  }
  return `${groups.slice(0, 6).join(' ')}\n${groups.slice(6, 12).join(' ')}`;
}

// --- Rich Payload Serialization (Stickers, GIFs, Voice Notes, View-Once Media) ---

export function encodeRichPayload(rich: RichContentPayload): string {
  if (rich.kind === 'text') return rich.text;
  return JSON.stringify({ __bitterRich: rich });
}

export function decodeRichPayload(raw: string): {
  text: string;
  rich?: RichContentPayload;
} {
  if (!raw.startsWith('{')) {
    return { text: raw };
  }
  try {
    const parsed = JSON.parse(raw) as { __bitterRich?: RichContentPayload };
    if (parsed && parsed.__bitterRich && parsed.__bitterRich.kind) {
      const r = parsed.__bitterRich;
      let summary = '';
      if (r.kind === 'sticker') summary = `[Sticker: ${r.label}]`;
      else if (r.kind === 'gif') summary = `[GIF: ${r.label}]`;
      else if (r.kind === 'voice') summary = `[Voice Note ${r.durationSec}s]`;
      else if (r.kind === 'media') {
        summary = r.viewOnce
          ? `[View-Once ${r.mediaType === 'video' ? 'Video' : 'Photo'}]`
          : r.caption || `[${r.mediaType === 'video' ? 'Video' : 'Photo'}]`;
      } else {
        summary = r.text;
      }
      return { text: summary, rich: r };
    }
  } catch {
    // Plain text starting with '{'
  }
  return { text: raw };
}

async function deriveMessageAesKey(
  ephemeralBits: ArrayBuffer,
  staticBits: ArrayBuffer,
  salt: Uint8Array,
  fromFp: string,
  toFp: string
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const ephArr = new Uint8Array(ephemeralBits);
  const staArr = new Uint8Array(staticBits);
  const ikm = new Uint8Array(ephArr.length + staArr.length);
  ikm.set(ephArr, 0);
  ikm.set(staArr, ephArr.length);

  const baseKey = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveKey']);
  const sorted = [fromFp, toFp].sort().join('|');
  const info = new TextEncoder().encode(`bitter-chat-e2ee-v1:${sorted}`);

  return subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: salt as BufferSource,
      info,
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function envelopeSigningPayload(
  id: string,
  from: string,
  to: string,
  timestamp: number,
  epk: JsonWebKey,
  salt: string,
  iv: string,
  ciphertext: string,
  ttlSeconds?: number
): Uint8Array {
  return new TextEncoder().encode(
    JSON.stringify([
      1,
      id,
      from,
      to,
      timestamp,
      canonicalJwkString(epk),
      salt,
      iv,
      ciphertext,
      ttlSeconds ?? 0,
    ])
  );
}

export async function encryptEnvelope(
  identity: BitterIdentity,
  recipientBundle: PublicKeyBundle,
  plaintext: string,
  ttlSeconds?: number,
  includeSenderBundle = true
): Promise<EncryptedEnvelope> {
  const subtle = getSubtle();
  const id = crypto.randomUUID();
  const timestamp = Date.now();

  const ephemeralPair = await subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );
  const epk = await subtle.exportKey('jwk', ephemeralPair.publicKey);
  const epkPublic: JsonWebKey = {
    kty: epk.kty,
    crv: epk.crv,
    x: epk.x,
    y: epk.y,
  };

  const recipientEcdhPub = await subtle.importKey(
    'jwk',
    recipientBundle.ecdhPubJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const ephemeralBits = await subtle.deriveBits(
    { name: 'ECDH', public: recipientEcdhPub },
    ephemeralPair.privateKey,
    256
  );

  const staticBits = await subtle.deriveBits(
    { name: 'ECDH', public: recipientEcdhPub },
    identity.ecdhPrivateKey,
    256
  );

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const aesKey = await deriveMessageAesKey(
    ephemeralBits,
    staticBits,
    salt,
    identity.bundle.fingerprint,
    recipientBundle.fingerprint
  );

  const aad = new TextEncoder().encode(
    `${id}|${identity.bundle.fingerprint}|${recipientBundle.fingerprint}|${timestamp}`
  );
  const encodedPayload = new TextEncoder().encode(
    JSON.stringify({
      text: plaintext,
      nonce: bytesToBase64(crypto.getRandomValues(new Uint8Array(12))),
    })
  );

  const encryptedBuffer = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv as BufferSource,
      additionalData: aad as BufferSource,
    },
    aesKey,
    encodedPayload
  );

  const saltB64 = bytesToBase64(salt);
  const ivB64 = bytesToBase64(iv);
  const ciphertextB64 = bytesToBase64(new Uint8Array(encryptedBuffer));

  const sigBytes = new Uint8Array(
    await subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      identity.ecdsaPrivateKey,
      envelopeSigningPayload(
        id,
        identity.bundle.fingerprint,
        recipientBundle.fingerprint,
        timestamp,
        epkPublic,
        saltB64,
        ivB64,
        ciphertextB64,
        ttlSeconds
      ) as BufferSource
    )
  );

  return {
    id,
    version: 1,
    from: identity.bundle.fingerprint,
    to: recipientBundle.fingerprint,
    epk: epkPublic,
    salt: saltB64,
    iv: ivB64,
    ciphertext: ciphertextB64,
    sig: bytesToBase64(sigBytes),
    timestamp,
    ttlSeconds,
    ...(includeSenderBundle ? { senderBundle: identity.bundle } : {}),
  };
}

export async function decryptEnvelope(
  identity: BitterIdentity,
  senderBundle: PublicKeyBundle,
  envelope: EncryptedEnvelope
): Promise<{ text: string; verifiedSignature: boolean }> {
  const subtle = getSubtle();
  if (envelope.from !== senderBundle.fingerprint) {
    throw new Error('Sender fingerprint mismatch.');
  }
  if (envelope.to !== identity.bundle.fingerprint) {
    throw new Error('Envelope not addressed to this identity.');
  }

  const senderEcdsaPub = await subtle.importKey(
    'jwk',
    senderBundle.ecdsaPubJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify']
  );

  const verifiedSignature = await subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    senderEcdsaPub,
    base64ToBytes(envelope.sig) as BufferSource,
    envelopeSigningPayload(
      envelope.id,
      envelope.from,
      envelope.to,
      envelope.timestamp,
      envelope.epk,
      envelope.salt,
      envelope.iv,
      envelope.ciphertext,
      envelope.ttlSeconds
    ) as BufferSource
  );

  if (!verifiedSignature) {
    throw new Error('ECDSA message signature verification failed.');
  }

  const epkKey = await subtle.importKey(
    'jwk',
    envelope.epk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  const senderStaticEcdh = await subtle.importKey(
    'jwk',
    senderBundle.ecdhPubJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const ephemeralBits = await subtle.deriveBits(
    { name: 'ECDH', public: epkKey },
    identity.ecdhPrivateKey,
    256
  );
  const staticBits = await subtle.deriveBits(
    { name: 'ECDH', public: senderStaticEcdh },
    identity.ecdhPrivateKey,
    256
  );

  const aesKey = await deriveMessageAesKey(
    ephemeralBits,
    staticBits,
    base64ToBytes(envelope.salt),
    envelope.from,
    envelope.to
  );

  const aad = new TextEncoder().encode(
    `${envelope.id}|${envelope.from}|${envelope.to}|${envelope.timestamp}`
  );
  const decryptedBuffer = await subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: base64ToBytes(envelope.iv) as BufferSource,
      additionalData: aad as BufferSource,
    },
    aesKey,
    base64ToBytes(envelope.ciphertext) as BufferSource
  );

  const parsed = JSON.parse(new TextDecoder().decode(decryptedBuffer)) as {
    text: string;
  };
  return { text: parsed.text, verifiedSignature };
}

// --- Channel & Encrypted Group Cryptography ---

export function generateGroupKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return bytesToBase64(bytes);
}

export function encodeGroupInviteToken(invite: GroupInvitePayload): string {
  const bytes = new TextEncoder().encode(JSON.stringify(invite));
  return `bitter://group/${bytesToBase64Url(bytes)}`;
}

export function decodeGroupInviteToken(raw: string): GroupInvitePayload {
  const trimmed = raw.trim();
  let parsed: unknown;
  if (trimmed.startsWith('bitter://group/')) {
    const encoded = trimmed.slice('bitter://group/'.length);
    const json = new TextDecoder().decode(base64UrlToBytes(encoded));
    parsed = JSON.parse(json);
  } else {
    parsed = JSON.parse(trimmed);
  }
  const invite = parsed as GroupInvitePayload;
  if (
    !invite ||
    invite.type !== 'bitter-group-invite' ||
    !invite.channelId ||
    !invite.name ||
    !invite.groupKeyB64
  ) {
    throw new Error('Invalid Bitter encrypted group invite token.');
  }
  return invite;
}

function publicChannelPayload(
  channelId: string,
  id: string,
  from: string,
  timestamp: number,
  text: string
): Uint8Array {
  return new TextEncoder().encode(
    JSON.stringify(['public-ch-v1', channelId, id, from, timestamp, text])
  );
}

export async function signPublicChannelMessage(
  identity: BitterIdentity,
  channelId: string,
  text: string,
  ttlSeconds?: number
): Promise<ChannelWireMessage> {
  const subtle = getSubtle();
  const id = crypto.randomUUID();
  const timestamp = Date.now();
  const sigBytes = new Uint8Array(
    await subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      identity.ecdsaPrivateKey,
      publicChannelPayload(
        channelId,
        id,
        identity.bundle.fingerprint,
        timestamp,
        text
      ) as BufferSource
    )
  );
  return {
    id,
    channelId,
    from: identity.bundle.fingerprint,
    senderBundle: identity.bundle,
    timestamp,
    text,
    ttlSeconds,
    sig: bytesToBase64(sigBytes),
  };
}

export async function verifyPublicChannelMessage(
  msg: ChannelWireMessage
): Promise<boolean> {
  try {
    if (!msg.senderBundle || msg.text === undefined) return false;
    const bundleOk = await verifyPublicKeyBundle(msg.senderBundle);
    if (!bundleOk || msg.senderBundle.fingerprint !== msg.from) return false;

    const subtle = getSubtle();
    const pubKey = await subtle.importKey(
      'jwk',
      msg.senderBundle.ecdsaPubJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    return await subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pubKey,
      base64ToBytes(msg.sig) as BufferSource,
      publicChannelPayload(
        msg.channelId,
        msg.id,
        msg.from,
        msg.timestamp,
        msg.text
      ) as BufferSource
    );
  } catch {
    return false;
  }
}

function encryptedGroupPayload(
  channelId: string,
  id: string,
  from: string,
  timestamp: number,
  iv: string,
  ciphertext: string
): Uint8Array {
  return new TextEncoder().encode(
    JSON.stringify(['priv-grp-v1', channelId, id, from, timestamp, iv, ciphertext])
  );
}

export async function encryptGroupMessage(
  identity: BitterIdentity,
  channelId: string,
  groupKeyB64: string,
  plaintext: string,
  ttlSeconds?: number
): Promise<ChannelWireMessage> {
  const subtle = getSubtle();
  const id = crypto.randomUUID();
  const timestamp = Date.now();
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const aesKey = await subtle.importKey(
    'raw',
    base64ToBytes(groupKeyB64) as BufferSource,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );

  const aad = new TextEncoder().encode(
    `${channelId}|${id}|${identity.bundle.fingerprint}|${timestamp}`
  );
  const cipherBuf = await subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, additionalData: aad },
    aesKey,
    new TextEncoder().encode(JSON.stringify({ text: plaintext }))
  );

  const ivB64 = bytesToBase64(iv);
  const ciphertextB64 = bytesToBase64(new Uint8Array(cipherBuf));
  const sigBytes = new Uint8Array(
    await subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      identity.ecdsaPrivateKey,
      encryptedGroupPayload(
        channelId,
        id,
        identity.bundle.fingerprint,
        timestamp,
        ivB64,
        ciphertextB64
      ) as BufferSource
    )
  );

  return {
    id,
    channelId,
    from: identity.bundle.fingerprint,
    senderBundle: identity.bundle,
    timestamp,
    iv: ivB64,
    ciphertext: ciphertextB64,
    ttlSeconds,
    sig: bytesToBase64(sigBytes),
  };
}

export async function decryptGroupMessage(
  groupKeyB64: string,
  msg: ChannelWireMessage
): Promise<{ text: string; verifiedSignature: boolean }> {
  const subtle = getSubtle();
  if (!msg.senderBundle || !msg.iv || !msg.ciphertext) {
    throw new Error('Malformed encrypted group message.');
  }
  const bundleOk = await verifyPublicKeyBundle(msg.senderBundle);
  if (!bundleOk || msg.senderBundle.fingerprint !== msg.from) {
    throw new Error('Invalid group sender public key.');
  }

  const pubKey = await subtle.importKey(
    'jwk',
    msg.senderBundle.ecdsaPubJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify']
  );

  const verifiedSignature = await subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    pubKey,
    base64ToBytes(msg.sig) as BufferSource,
    encryptedGroupPayload(
      msg.channelId,
      msg.id,
      msg.from,
      msg.timestamp,
      msg.iv,
      msg.ciphertext
    ) as BufferSource
  );

  if (!verifiedSignature) {
    throw new Error('Group message ECDSA signature failed.');
  }

  const aesKey = await subtle.importKey(
    'raw',
    base64ToBytes(groupKeyB64) as BufferSource,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );

  const aad = new TextEncoder().encode(
    `${msg.channelId}|${msg.id}|${msg.from}|${msg.timestamp}`
  );
  const plainBuf = await subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: base64ToBytes(msg.iv) as BufferSource,
      additionalData: aad,
    },
    aesKey,
    base64ToBytes(msg.ciphertext) as BufferSource
  );

  const parsed = JSON.parse(new TextDecoder().decode(plainBuf)) as {
    text: string;
  };
  return { text: parsed.text, verifiedSignature };
}

export async function encryptVaultBackup(
  identity: BitterIdentity,
  passphrase: string
): Promise<EncryptedVaultFile> {
  if (!passphrase || passphrase.length < 6) {
    throw new Error('Vault passphrase must be at least 6 characters.');
  }
  const subtle = getSubtle();
  const iterations = 310000;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const keyMaterial = await subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  const aesKey = await subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );

  const secretPayload = new TextEncoder().encode(
    JSON.stringify({
      bundle: identity.bundle,
      ecdhPrivJwk: identity.ecdhPrivJwk,
      ecdsaPrivJwk: identity.ecdsaPrivJwk,
    })
  );

  const encrypted = new Uint8Array(
    await subtle.encrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      aesKey,
      secretPayload
    )
  );

  return {
    format: 'bitter-vault-v1',
    fingerprint: identity.bundle.fingerprint,
    alias: identity.bundle.alias,
    kdf: 'PBKDF2-SHA256',
    iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(encrypted),
    createdAt: Date.now(),
  };
}

export async function decryptVaultBackup(
  vaultFile: EncryptedVaultFile,
  passphrase: string
): Promise<BitterIdentity> {
  if (vaultFile.format !== 'bitter-vault-v1') {
    throw new Error('Unsupported vault file format.');
  }
  const subtle = getSubtle();
  const keyMaterial = await subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  const aesKey = await subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: base64ToBytes(vaultFile.salt) as BufferSource,
      iterations: vaultFile.iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );

  let decrypted: ArrayBuffer;
  try {
    decrypted = await subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(vaultFile.iv) as BufferSource },
      aesKey,
      base64ToBytes(vaultFile.ciphertext) as BufferSource
    );
  } catch {
    throw new Error('Incorrect vault passphrase or corrupted key file.');
  }

  const parsed = JSON.parse(new TextDecoder().decode(decrypted)) as {
    bundle: PublicKeyBundle;
    ecdhPrivJwk: JsonWebKey;
    ecdsaPrivJwk: JsonWebKey;
  };

  return importIdentityFromJwks(
    parsed.bundle,
    parsed.ecdhPrivJwk,
    parsed.ecdsaPrivJwk
  );
}
