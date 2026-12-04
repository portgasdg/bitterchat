import React, { useEffect, useState } from 'react';
import { BookOpen, Bus, Compass, Sparkles, ShoppingBag } from 'lucide-react';
import {
  AD_UNIT_CONFIG,
  isNativeAndroidApp,
  showNativeInterstitialAd,
  showNativeRewardedAd,
  trackAdImpressionOnServer,
} from '../lib/adMonetization';
import type { KidsAdType } from '../types/game';

interface AdCreative {
  id: string;
  network: 'AdMob' | 'AppLovin MAX' | 'Unity Ads' | 'Mintegral';
  brand: string;
  title: string;
  tagline: string;
  accentBg: string;
}

const AD_MEDIATION_CREATIVES: AdCreative[] = [
  {
    id: 'tiket_bus',
    network: 'AdMob',
    brand: 'TiketBus Nusantara',
    title: 'Booking Bus AKAP Antar Kota Lebih Mudah',
    tagline: 'Pilih kursi favoritmu dengan promo perjalanan hemat tiap hari.',
    accentBg: 'bg-sky-600',
  },
  {
    id: 'buku_pintar',
    network: 'AppLovin MAX',
    brand: 'Pustaka Ceria',
    title: 'Koleksi Buku & Edukasi Keluarga',
    tagline: 'Teman belajar kreatif untuk anak dan orang tua di rumah.',
    accentBg: 'bg-amber-500',
  },
  {
    id: 'wisata_lokal',
    network: 'Unity Ads',
    brand: 'Jelajah Wisata ID',
    title: 'Inspirasi Liburan 30 Kota Indonesia',
    tagline: 'Temukan kuliner dan destinasi seru dari Aceh hingga Papua.',
    accentBg: 'bg-emerald-600',
  },
  {
    id: 'perlengkapan',
    network: 'Mintegral',
    brand: 'Toko Rapi Keluarga',
    title: 'Perlengkapan Sekolah & Kantor Lengkap',
    tagline: 'Kualitas tahan lama, pengiriman cepat ke seluruh Indonesia.',
    accentBg: 'bg-indigo-600',
  },
];

interface KidsAdModalProps {
  open: boolean;
  adType: KidsAdType;
  uid: string;
  onComplete: (result: { coinsAwarded: number; extraLife: boolean }) => void;
  onClose: () => void;
}

export const KidsAdModal: React.FC<KidsAdModalProps> = ({
  open,
  adType,
  uid,
  onComplete,
  onClose,
}) => {
  const [countdown, setCountdown] = useState(5);
  const [claiming, setClaiming] = useState(false);
  const [creativeIdx, setCreativeIdx] = useState(0);

  useEffect(() => {
    if (!open) return;
    const picked = Math.floor(Math.random() * AD_MEDIATION_CREATIVES.length);
    setCreativeIdx(picked);
    setCountdown(5);
    setClaiming(false);

    const creative = AD_MEDIATION_CREATIVES[picked];
    const format = adType === 'interstitial' ? 'interstitial' : 'rewarded_video';
    void trackAdImpressionOnServer({ uid, format, network: creative.network });

    // If running inside Capacitor Android APK, attempt native Google AdMob SDK first
    if (isNativeAndroidApp()) {
      void (async () => {
        const shown =
          adType === 'interstitial'
            ? await showNativeInterstitialAd()
            : await showNativeRewardedAd();
        if (shown) {
          setCountdown(0);
        }
      })();
    }
  }, [open, adType, uid]);

  useEffect(() => {
    if (!open || countdown <= 0) return;
    const t = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [open, countdown]);

  if (!open) return null;

  const creative = AD_MEDIATION_CREATIVES[creativeIdx];
  const unitId =
    adType === 'interstitial'
      ? AD_UNIT_CONFIG.interstitialId
      : AD_UNIT_CONFIG.rewardedId;

  const handleClaim = async () => {
    setClaiming(true);
    try {
      const res = await fetch('/api/ads/reward', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid, adType }),
      });
      const data = (await res.json()) as {
        valid?: boolean;
        coinsAwarded?: number;
        extraLife?: boolean;
      };
      onComplete({
        coinsAwarded: data.coinsAwarded ?? (adType === 'rewarded_life' ? 0 : 8),
        extraLife: Boolean(data.extraLife || adType === 'rewarded_life'),
      });
    } catch {
      onComplete({
        coinsAwarded: adType === 'rewarded_life' ? 0 : 8,
        extraLife: adType === 'rewarded_life',
      });
    } finally {
      setClaiming(false);
    }
  };

  const renderIcon = () => {
    if (creative.id === 'tiket_bus') return <Bus className="h-9 w-9 text-white" />;
    if (creative.id === 'buku_pintar') return <BookOpen className="h-9 w-9 text-white" />;
    if (creative.id === 'wisata_lokal') return <Compass className="h-9 w-9 text-white" />;
    return <ShoppingBag className="h-9 w-9 text-white" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="animate-pop-in w-full max-w-sm overflow-hidden rounded-2xl border-2 border-sky-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-sky-50 px-4 py-2.5 text-xs">
          <span className="font-semibold text-sky-800">
            Iklan · {creative.network}
          </span>
          <span className="font-mono font-bold tabular-nums text-amber-600">
            {countdown > 0 ? `Tunggu ${countdown} dtk` : 'Hadiah Siap!'}
          </span>
        </div>

        <div className="p-5 text-center space-y-4">
          <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${creative.accentBg} shadow-md`}>
            {renderIcon()}
          </div>

          <div>
            <div className="text-xs font-semibold text-sky-700">{creative.brand}</div>
            <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
              {creative.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {creative.tagline}
            </p>
          </div>

          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-medium text-amber-900">
            {adType === 'rewarded_life'
              ? 'Hadiah Iklan: +1 Nyawa Hati untuk melanjutkan level!'
              : 'Hadiah Iklan: Bonus acak 5–15 Koin ke saldo Anda!'}
          </div>

          <div className="text-[10px] font-mono text-slate-400 truncate">
            Unit: {unitId}
          </div>

          <div className="flex items-center gap-2 pt-1">
            {adType !== 'interstitial' && (
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Tutup
              </button>
            )}
            <button
              type="button"
              disabled={countdown > 0 || claiming}
              onClick={() => void handleClaim()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 py-3 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:bg-slate-200 disabled:text-slate-500 active:scale-95 transition-transform"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {claiming
                  ? 'Mengambil...'
                  : countdown > 0
                  ? `Tunggu (${countdown})`
                  : adType === 'rewarded_life'
                  ? 'Ambil +1 Nyawa'
                  : 'Klaim Koin'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
