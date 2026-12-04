import type { DeviceSecurityState } from '../types/game';

const DEVICE_SALT_STORAGE_KEY = 'pn3d_hw_salt_v1';

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = Array.from(new Uint8Array(digest));
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}

function getOrCreateHardwareToken(): string {
  try {
    const existing = localStorage.getItem(DEVICE_SALT_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{16,64}$/.test(existing)) {
      return existing;
    }
    const randomBytes = new Uint8Array(16);
    crypto.getRandomValues(randomBytes);
    const created = Array.from(randomBytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    localStorage.setItem(DEVICE_SALT_STORAGE_KEY, created);
    return created;
  } catch {
    return 'fallback_hw_token_001';
  }
}

export function detectDualAppIndicators(): string[] {
  const reasons: string[] = [];
  if (typeof window === 'undefined') return reasons;

  const ua = navigator.userAgent || '';
  if (/ParallelSpace|DualApp|CloneApp|Island|Shelter|MultiParallel|2Face/i.test(ua)) {
    reasons.push('Lingkungan kloning / Dual Apps terdeteksi pada User-Agent.');
  }

  // Check if running inside abnormal cloned storage or tampered globals
  try {
    const testKey = '__pn3d_probe__';
    localStorage.setItem(testKey, '1');
    localStorage.removeItem(testKey);
  } catch {
    reasons.push('Akses penyimpanan lokal terisolasi / sandbox kloning.');
  }

  // Detect WebDriver / headless tampering when non-standard
  const nav = navigator as Navigator & { webdriver?: boolean };
  if (nav.webdriver && !/HeadlessChrome/i.test(ua)) {
    reasons.push('Otomasi injeksi browser terdeteksi.');
  }

  return reasons;
}

export async function computeDeviceFingerprint(): Promise<{
  deviceHash: string;
  dualAppReasons: string[];
}> {
  const hwToken = getOrCreateHardwareToken();
  const screenSig = `${window.screen.width}x${window.screen.height}x${window.screen.colorDepth}`;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';
  const cores = navigator.hardwareConcurrency || 4;
  const lang = navigator.language || 'id-ID';
  const raw = `PN3D|${hwToken}|${screenSig}|${tz}|${cores}|${lang}`;
  const hex = await sha256Hex(raw);
  const deviceHash = `dev_${hex.slice(0, 36)}`;
  const dualAppReasons = detectDualAppIndicators();

  return { deviceHash, dualAppReasons };
}

export async function verifyDeviceWithServer(
  uid: string
): Promise<DeviceSecurityState> {
  const { deviceHash, dualAppReasons } = await computeDeviceFingerprint();
  const res = await fetch('/api/security/verify-device', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      uid,
      deviceHash,
      dualAppReasons,
      userAgent: navigator.userAgent,
    }),
  });
  if (!res.ok) {
    throw new Error('Gagal memverifikasi integritas perangkat.');
  }
  return (await res.json()) as DeviceSecurityState;
}
