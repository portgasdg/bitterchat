import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  UserCheck,
  Package,
  TrendingUp,
} from 'lucide-react';
import { AD_UNIT_CONFIG } from '../lib/adMonetization';
import type {
  AdMonetizationSummary,
  DeviceSecurityState,
  PlayerProfile,
} from '../types/game';
import { PWAInstallButton } from './PWAInstallPrompt';
import { KidSafeBannerAd } from './KidSafeBannerAd';

interface ProfileSecurityViewProps {
  profile: PlayerProfile | null;
  isSignedIn: boolean;
  deviceSecurity: DeviceSecurityState | null;
  onAuthAction: () => void;
  onOpenBonusAd: () => void;
}

export const ProfileSecurityView: React.FC<ProfileSecurityViewProps> = ({
  profile,
  isSignedIn,
  deviceSecurity,
  onAuthAction,
  onOpenBonusAd,
}) => {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedAssetUrl, setCopiedAssetUrl] = useState(false);
  const [adStats, setAdStats] = useState<AdMonetizationSummary | null>(null);

  const [assetPackageName, setAssetPackageName] = useState('id.parkirnusantara.bus3d');
  const [assetFingerprints, setAssetFingerprints] = useState('');
  const [assetJsonPreview, setAssetJsonPreview] = useState('');
  const [assetStatusMsg, setAssetStatusMsg] = useState<string | null>(null);
  const [assetBusy, setAssetBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const [statsRes, assetRes] = await Promise.all([
          fetch('/api/ads/stats'),
          fetch('/api/pwa/assetlinks'),
        ]);
        if (statsRes.ok) {
          setAdStats((await statsRes.json()) as AdMonetizationSummary);
        }
        if (assetRes.ok) {
          const data = (await assetRes.json()) as Array<{
            target?: { package_name?: string; sha256_cert_fingerprints?: string[] };
          }>;
          const first = data[0]?.target;
          if (first?.package_name) setAssetPackageName(first.package_name);
          if (first?.sha256_cert_fingerprints?.length) {
            setAssetFingerprints(first.sha256_cert_fingerprints.join('\n'));
          }
          setAssetJsonPreview(JSON.stringify(data, null, 2));
        }
      } catch {
        // Ignored
      }
    })();
  }, []);

  const shareUrl =
    typeof window !== 'undefined'
      ? window.location.origin.replace('://ais-dev-', '://ais-pre-')
      : 'https://ais-pre-yxjxkfy2rzncsjlbizatlo-211166907815.asia-east1.run.app';

  const assetLinksLiveUrl = `${shareUrl}/.well-known/assetlinks.json`;

  const handleCopyAppUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCopyAssetUrl = async () => {
    try {
      await navigator.clipboard.writeText(assetLinksLiveUrl);
      setCopiedAssetUrl(true);
      setTimeout(() => setCopiedAssetUrl(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleGenerateAndDeployAssetLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssetBusy(true);
    setAssetStatusMsg(null);
    try {
      const res = await fetch('/api/pwa/assetlinks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packageName: assetPackageName.trim(),
          fingerprints: assetFingerprints.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        assetlinks?: unknown;
      };
      if (!res.ok || !json.ok) {
        setAssetStatusMsg(json.error || 'Gagal menyimpan assetlinks.json.');
        return;
      }
      setAssetJsonPreview(JSON.stringify(json.assetlinks, null, 2));
      setAssetStatusMsg('Berhasil di-generate dan aktif live di /.well-known/assetlinks.json!');
    } catch {
      setAssetStatusMsg('Gagal menghubungi server.');
    } finally {
      setAssetBusy(false);
    }
  };

  const handleDownloadAssetLinks = () => {
    if (!assetJsonPreview) return;
    const blob = new Blob([assetJsonPreview + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'assetlinks.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="mx-auto max-w-[1400px] px-5 py-6 pb-24 md:pb-10 lg:px-8 space-y-6">
      <KidSafeBannerAd uid={profile?.uid} onTapBonus={onOpenBonusAd} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Monetisasi Iklan, APK &amp; Akun
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pantau impresi iklan AdMob/Mediasi, siapkan APK Android, dan kelola profil pemain.
          </p>
        </div>
        <PWAInstallButton />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Ad Revenue & AdMob / AdSense Monetization Panel */}
        <div className="lg:col-span-6 rounded-2xl border border-emerald-200 bg-white p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              <span>Monetisasi Iklan (AdMob &amp; Mediasi)</span>
            </div>
            <span className="text-xs font-mono font-semibold text-emerald-700">
              4 Jaringan Aktif
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-emerald-50 p-3.5">
              <div className="text-slate-600">Total Impresi Iklan</div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-700">
                {(adStats?.totalImpressions ?? 0).toLocaleString('id-ID')}
              </div>
            </div>
            <div className="rounded-xl bg-amber-50 p-3.5">
              <div className="text-slate-600">Estimasi eCPM Blend</div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-700">
                Rp{(adStats?.ecpmBlendIdr ?? 34500).toLocaleString('id-ID')}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-slate-500">Banner / Interstitial</div>
              <div className="mt-1 font-mono font-bold tabular-nums text-slate-900">
                {adStats?.bannerImpressions ?? 0} / {adStats?.interstitialImpressions ?? 0}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-slate-500">Rewarded Video</div>
              <div className="mt-1 font-mono font-bold tabular-nums text-slate-900">
                {adStats?.rewardedImpressions ?? 0} tayangan
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 space-y-1.5">
            <div className="font-bold text-slate-900">
              Cara Mulai Menghasilkan Uang Nyata:
            </div>
            <p className="leading-relaxed">
              1. Untuk Android APK: ganti ID Test AdMob di <span className="font-mono">android/app/src/main/res/values/strings.xml</span> (<span className="font-mono">admob_app_id</span>) serta <span className="font-mono">VITE_ADMOB_*</span> dengan Unit ID akun AdMob Anda.<br />
              2. Untuk Web/PWA: isi <span className="font-mono">VITE_ADSENSE_CLIENT</span> dan <span className="font-mono">VITE_ADSENSE_SLOT_BANNER</span> di environment.
            </p>
            <div className="pt-1 font-mono text-[11px] text-slate-500 truncate">
              Unit Banner Aktif: {AD_UNIT_CONFIG.bannerId}
            </div>
          </div>
        </div>

        {/* Android APK Packaging & PWA Install */}
        <div className="lg:col-span-6 rounded-2xl border border-sky-200 bg-white p-5 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Package className="h-4 w-4 text-sky-600" />
            <span>Pasang App &amp; Export APK Android</span>
          </div>

          <div className="rounded-xl border border-sky-100 bg-sky-50 p-4 space-y-2.5 text-xs text-slate-700">
            <div className="font-bold text-sky-900">
              1. Proyek Capacitor Android + AdMob SDK Siap Compile
            </div>
            <p className="leading-relaxed">
              Folder <span className="font-mono">/android</span> (<span className="font-mono">id.parkirnusantara.bus3d</span>) sudah terpasang plugin <span className="font-mono">@capacitor-community/admob</span> dan workflow <span className="font-mono">.github/workflows/build-apk.yml</span> untuk menghasilkan <span className="font-mono font-semibold">app-debug.apk</span>.
            </p>
            <div className="rounded-lg bg-white border border-sky-200 p-2.5 font-mono text-[11px] text-slate-800">
              npm run cap:sync &amp;&amp; cd android &amp;&amp; ./gradlew assembleDebug
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2.5 text-xs text-slate-700">
            <div className="font-bold text-amber-900">
              2. Export APK Instan Tanpa Android Studio (PWABuilder)
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2">
              <span className="font-mono text-[11px] text-slate-700 truncate">
                {shareUrl}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyAppUrl()}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-300 shrink-0"
              >
                {copiedUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin URL</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Digital Asset Links (/.well-known/assetlinks.json) Generator & Live Deployer */}
        <div className="lg:col-span-12 rounded-2xl border border-indigo-200 bg-white p-5 space-y-4 shadow-xs">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FileCode2 className="h-4 w-4 text-indigo-600" />
              <span>Digital Asset Links (assetlinks.json) — Aktif Live</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyAssetUrl()}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
              >
                {copiedAssetUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedAssetUrl ? 'URL Tersalin' : 'Salin URL assetlinks.json'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadAssetLinks}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-200"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Unduh JSON</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <form onSubmit={(e) => void handleGenerateAndDeployAssetLinks(e)} className="lg:col-span-7 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Package Name Android (Capacitor / PWABuilder / Play Store)
                </label>
                <input
                  type="text"
                  value={assetPackageName}
                  onChange={(e) => setAssetPackageName(e.target.value)}
                  placeholder="id.parkirnusantara.bus3d"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-indigo-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  SHA-256 Certificate Fingerprint (dari PWABuilder signing-key-info.txt / Play Console)
                </label>
                <textarea
                  rows={2}
                  value={assetFingerprints}
                  onChange={(e) => setAssetFingerprints(e.target.value)}
                  placeholder="D5:82:3D:E4:..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-indigo-400 focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={assetBusy}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-60"
                >
                  {assetBusy ? 'Menyimpan...' : 'Generate & Deploy ke /.well-known/assetlinks.json'}
                </button>
                {assetStatusMsg && (
                  <span className="text-xs font-semibold text-emerald-700">
                    {assetStatusMsg}
                  </span>
                )}
              </div>
            </form>

            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-950 p-3.5 text-[11px] font-mono text-emerald-300 overflow-x-auto">
              <div className="text-slate-400 mb-1.5 truncate">
                GET /.well-known/assetlinks.json
              </div>
              <pre className="whitespace-pre-wrap break-all leading-relaxed">
                {assetJsonPreview || 'Memuat assetlinks.json...'}
              </pre>
            </div>
          </div>
        </div>

        {/* Player Profile */}
        <div className="lg:col-span-6 rounded-2xl border border-sky-200 bg-white p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <UserCheck className="h-4 w-4 text-sky-600" />
              <span>Profil Pemain</span>
            </div>
            <button
              type="button"
              onClick={onAuthAction}
              className="rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
            >
              {isSignedIn ? 'Keluar' : 'Masuk Google'}
            </button>
          </div>

          {profile ? (
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-sky-50 p-3.5">
                <div className="text-slate-500">Nama</div>
                <div className="mt-1 font-bold text-slate-900 truncate">
                  {profile.displayName}
                </div>
              </div>
              <div className="rounded-xl bg-amber-50 p-3.5">
                <div className="text-slate-500">Koin</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-amber-600">
                  {profile.coins.toLocaleString('id-ID')}
                </div>
              </div>
              <div className="rounded-xl bg-sky-50 p-3.5">
                <div className="text-slate-500">Kota Terbuka</div>
                <div className="mt-1 font-mono font-bold tabular-nums text-slate-900">
                  Level {profile.highestLevel} / 30
                </div>
              </div>
              <div className="rounded-xl bg-sky-50 p-3.5">
                <div className="text-slate-500">Kendaraan Keluar</div>
                <div className="mt-1 font-mono font-bold tabular-nums text-slate-900">
                  {profile.totalCleared.toLocaleString('id-ID')}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-sky-50 p-4 text-xs text-slate-700">
              Masuk dengan Google agar koin, progres 30 level, papan juara, dan penukaran hadiah tersimpan permanen.
            </div>
          )}
        </div>

        {/* Device Integrity & Anti Dual Apps */}
        <div className="lg:col-span-6 rounded-2xl border border-sky-200 bg-white p-5 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Smartphone className="h-4 w-4 text-sky-600" />
            <span>Keamanan Perangkat (1 HP 1 Akun)</span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
              <span className="text-slate-600">Fingerprint Perangkat</span>
              <span className="font-mono text-slate-800 truncate max-w-[180px]">
                {deviceSecurity?.deviceHash || 'Memeriksa...'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
              <span className="text-slate-600">Proteksi Anti Dual Apps</span>
              <span
                className={`inline-flex items-center gap-1 font-bold ${
                  deviceSecurity?.isLockedToOtherAccount || deviceSecurity?.dualAppSuspected
                    ? 'text-red-600'
                    : 'text-emerald-600'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>
                  {deviceSecurity?.isLockedToOtherAccount || deviceSecurity?.dualAppSuspected
                    ? 'Diblokir'
                    : 'Aman'}
                </span>
              </span>
            </div>
          </div>

          {deviceSecurity?.securityReasons && deviceSecurity.securityReasons.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <ShieldAlert className="h-4 w-4" />
                <span>Catatan Keamanan</span>
              </div>
              {deviceSecurity.securityReasons.map((r, i) => (
                <p key={i}>{r}</p>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
