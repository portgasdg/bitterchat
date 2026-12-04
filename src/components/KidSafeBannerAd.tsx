import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  AD_UNIT_CONFIG,
  isNativeAndroidApp,
  showNativeBannerAd,
  trackAdImpressionOnServer,
} from '../lib/adMonetization';

const BANNERS = [
  { network: 'AdMob', brand: 'TiketBus ID', text: 'Promo perjalanan bus nyaman antar kota.' },
  { network: 'AppLovin MAX', brand: 'Pustaka Ceria', text: 'Buku cerita & edukasi keluarga Nusantara.' },
  { network: 'Unity Ads', brand: 'Wisata Indonesia', text: 'Jelajahi 30 kota indah dari Aceh ke Papua.' },
];

interface KidSafeBannerAdProps {
  uid?: string;
  onTapBonus?: () => void;
}

export const KidSafeBannerAd: React.FC<KidSafeBannerAdProps> = ({
  uid = 'guest_player',
  onTapBonus,
}) => {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (isNativeAndroidApp()) {
      void showNativeBannerAd();
    }
    void trackAdImpressionOnServer({
      uid,
      format: 'banner',
      network: 'AdMob',
    });

    const id = window.setInterval(() => {
      setIdx((i) => {
        const next = (i + 1) % BANNERS.length;
        void trackAdImpressionOnServer({
          uid,
          format: 'banner',
          network: BANNERS[next].network as 'AdMob' | 'AppLovin MAX' | 'Unity Ads',
        });
        return next;
      });
    }, 10000);
    return () => window.clearInterval(id);
  }, [uid]);

  const item = BANNERS[idx];

  // If AdSense Web Publisher ID is provided in env, render real Google AdSense unit
  if (AD_UNIT_CONFIG.adsenseClient && AD_UNIT_CONFIG.adsenseSlot) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-[11px] text-slate-700">
        <ins
          className="adsbygoogle block flex-1"
          data-ad-client={AD_UNIT_CONFIG.adsenseClient}
          data-ad-slot={AD_UNIT_CONFIG.adsenseSlot}
          data-ad-format="horizontal"
        />
        {onTapBonus && (
          <button
            type="button"
            onClick={onTapBonus}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300 shrink-0 whitespace-nowrap"
          >
            <Sparkles className="h-3 w-3" />
            <span>+Koin</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-[11px] text-slate-700">
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="font-bold text-sky-700 shrink-0">Iklan ({item.network}):</span>
        <span className="font-semibold text-slate-900 shrink-0">{item.brand}</span>
        <span className="truncate text-slate-600">· {item.text}</span>
      </div>
      {onTapBonus && (
        <button
          type="button"
          onClick={onTapBonus}
          className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300 shrink-0 whitespace-nowrap"
        >
          <Sparkles className="h-3 w-3" />
          <span>+Koin</span>
        </button>
      )}
    </div>
  );
};
