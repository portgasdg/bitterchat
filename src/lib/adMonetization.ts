import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  BannerAdPosition,
  BannerAdSize,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';

export const AD_UNIT_CONFIG = {
  bannerId:
    import.meta.env.VITE_ADMOB_BANNER_ID || 'ca-app-pub-3940256099942544/6300978111',
  interstitialId:
    import.meta.env.VITE_ADMOB_INTERSTITIAL_ID || 'ca-app-pub-3940256099942544/1033173712',
  rewardedId:
    import.meta.env.VITE_ADMOB_REWARDED_ID || 'ca-app-pub-3940256099942544/5224354917',
  adsenseClient: import.meta.env.VITE_ADSENSE_CLIENT || '',
  adsenseSlot: import.meta.env.VITE_ADSENSE_SLOT_BANNER || '',
};

let admobInitialized = false;
let bannerShowing = false;

export function isNativeAndroidApp(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function initAdMobIfNative(): Promise<boolean> {
  if (!isNativeAndroidApp()) return false;
  if (admobInitialized) return true;
  try {
    await AdMob.initialize({
      initializeForTesting: AD_UNIT_CONFIG.bannerId.includes('3940256099942544'),
    });
    admobInitialized = true;
    return true;
  } catch {
    return false;
  }
}

export async function showNativeBannerAd(): Promise<void> {
  const ready = await initAdMobIfNative();
  if (!ready || bannerShowing) return;
  try {
    await AdMob.showBanner({
      adId: AD_UNIT_CONFIG.bannerId,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 64,
    });
    bannerShowing = true;
  } catch {
    // Fallback to web banner UI
  }
}

export async function showNativeInterstitialAd(): Promise<boolean> {
  const ready = await initAdMobIfNative();
  if (!ready) return false;
  try {
    await AdMob.prepareInterstitial({
      adId: AD_UNIT_CONFIG.interstitialId,
    });
    await AdMob.showInterstitial();
    return true;
  } catch {
    return false;
  }
}

export async function showNativeRewardedAd(): Promise<boolean> {
  const ready = await initAdMobIfNative();
  if (!ready) return false;
  try {
    let rewarded = false;
    const listener = await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
      rewarded = true;
    });
    await AdMob.prepareRewardVideoAd({
      adId: AD_UNIT_CONFIG.rewardedId,
    });
    await AdMob.showRewardVideoAd();
    await listener.remove();
    return rewarded;
  } catch {
    return false;
  }
}

export async function trackAdImpressionOnServer(params: {
  uid: string;
  format: 'banner' | 'interstitial' | 'rewarded_video';
  network: 'AdMob' | 'AppLovin MAX' | 'Unity Ads' | 'Mintegral';
}): Promise<void> {
  try {
    await fetch('/api/ads/impression', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  } catch {
    // Non-blocking impression tracker
  }
}
