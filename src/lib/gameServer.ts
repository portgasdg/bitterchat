import crypto from 'crypto';
import { getCityConfig } from '../game/levels.ts';
import type {
  AdMonetizationSummary,
  DeviceSecurityState,
  EWalletProvider,
  KidsAdType,
  RedeemTierId,
} from '../types/game.ts';

class GameServerEngine {
  private deviceBindings = new Map<string, string>();
  private claimedMilestones = new Set<string>();
  private adCooldowns = new Map<string, number>();

  private bannerImpressions = 0;
  private interstitialImpressions = 0;
  private rewardedImpressions = 0;

  verifyDevice(params: {
    uid: string;
    deviceHash: string;
    dualAppReasons: string[];
  }): DeviceSecurityState {
    const cleanUid = params.uid.trim();
    const cleanHash = params.deviceHash.trim();
    const reasons = [...params.dualAppReasons];

    const existingOwner = this.deviceBindings.get(cleanHash);
    let isLockedToOtherAccount = false;

    if (existingOwner && existingOwner !== cleanUid) {
      isLockedToOtherAccount = true;
      reasons.push(
        'Perangkat ini sudah terikat ke akun lain. Kebijakan 1 HP maksimal 1 akun aktif memblokir login ganda.'
      );
    } else if (!existingOwner && cleanUid && cleanHash) {
      this.deviceBindings.set(cleanHash, cleanUid);
    }

    return {
      deviceHash: cleanHash,
      isLockedToOtherAccount,
      dualAppSuspected: reasons.length > 0,
      securityReasons: reasons,
      verifiedAt: Date.now(),
    };
  }

  recordAdImpression(params: {
    uid: string;
    format: 'banner' | 'interstitial' | 'rewarded_video';
    network: string;
  }): AdMonetizationSummary {
    if (params.format === 'banner') this.bannerImpressions += 1;
    else if (params.format === 'interstitial') this.interstitialImpressions += 1;
    else this.rewardedImpressions += 1;

    return this.getMonetizationSummary();
  }

  getMonetizationSummary(): AdMonetizationSummary {
    // Realistic Indonesian blended eCPM (IDR per 1,000 impressions):
    // Banner ~Rp4.500, Interstitial ~Rp32.000, Rewarded Video ~Rp68.000
    const estIdr = Math.round(
      (this.bannerImpressions / 1000) * 4500 +
        (this.interstitialImpressions / 1000) * 32000 +
        (this.rewardedImpressions / 1000) * 68000
    );
    const total =
      this.bannerImpressions + this.interstitialImpressions + this.rewardedImpressions;
    return {
      totalImpressions: total,
      bannerImpressions: this.bannerImpressions,
      interstitialImpressions: this.interstitialImpressions,
      rewardedImpressions: this.rewardedImpressions,
      estimatedRevenueIdr: estIdr,
      ecpmBlendIdr: total > 0 ? Math.round((estIdr / total) * 1000) : 34500,
      activeNetworks: ['Google AdMob', 'AppLovin MAX', 'Unity Ads', 'Mintegral'],
    };
  }

  claimMilestoneCoins(params: {
    uid: string;
    level: number;
    milestoneCount: number;
    runId: string;
  }): { valid: boolean; coinsAwarded: number; error?: string } {
    if (params.level < 1 || params.level > 30) {
      return { valid: false, coinsAwarded: 0, error: 'Level tidak valid.' };
    }
    const maxCount = getCityConfig(params.level).vehicleCount;
    if (params.milestoneCount < 5 || params.milestoneCount > maxCount || params.milestoneCount % 5 !== 0) {
      return { valid: false, coinsAwarded: 0, error: 'Milestone kendaraan tidak valid.' };
    }

    const key = `${params.uid}:${params.runId}:${params.level}:${params.milestoneCount}`;
    if (this.claimedMilestones.has(key)) {
      return { valid: false, coinsAwarded: 0, error: 'Koin milestone sudah diklaim.' };
    }
    this.claimedMilestones.add(key);

    if (this.claimedMilestones.size > 5000) {
      this.claimedMilestones.clear();
    }

    const coinsAwarded = Math.floor(Math.random() * 11) + 5;
    return { valid: true, coinsAwarded };
  }

  claimAdReward(params: {
    uid: string;
    adType: KidsAdType;
  }): { valid: boolean; coinsAwarded: number; extraLife: boolean; error?: string } {
    const now = Date.now();
    const last = this.adCooldowns.get(params.uid) || 0;
    if (now - last < 3000) {
      return { valid: false, coinsAwarded: 0, extraLife: false, error: 'Tunggu sebentar sebelum klaim iklan berikutnya.' };
    }
    this.adCooldowns.set(params.uid, now);
    if (this.adCooldowns.size > 5000) {
      this.adCooldowns.clear();
    }

    if (params.adType === 'rewarded_life') {
      this.rewardedImpressions += 1;
      return { valid: true, coinsAwarded: 0, extraLife: true };
    }
    if (params.adType === 'rewarded_coins') {
      this.rewardedImpressions += 1;
    } else {
      this.interstitialImpressions += 1;
    }
    const coinsAwarded = Math.floor(Math.random() * 11) + 5;
    return { valid: true, coinsAwarded, extraLife: false };
  }

  validateLevelClear(params: {
    uid: string;
    level: number;
    vehiclesCleared: number;
    elapsedMs: number;
    mistakes: number;
  }): { valid: boolean; reason?: string; verifiedToken?: string } {
    if (params.level < 1 || params.level > 30) {
      return { valid: false, reason: 'Level di luar jangkauan (1-30).' };
    }
    const expectedCount = getCityConfig(params.level).vehicleCount;
    if (params.vehiclesCleared !== expectedCount) {
      return { valid: false, reason: `Jumlah kendaraan keluar harus ${expectedCount}.` };
    }
    if (params.mistakes > 4) {
      return { valid: false, reason: 'Jumlah kesalahan melebihi batas nyawa.' };
    }
    const minMs = Math.max(3000, expectedCount * 220);
    if (params.elapsedMs < minMs) {
      return {
        valid: false,
        reason: `Validasi server: durasi terlalu cepat (<${Math.round(minMs / 1000)} detik).`,
      };
    }

    const verifiedToken = crypto
      .createHash('sha256')
      .update(`${params.uid}:${params.level}:${params.elapsedMs}:${Date.now()}`)
      .digest('hex')
      .slice(0, 24);

    return { valid: true, verifiedToken };
  }

  validateRedemption(params: {
    uid: string;
    ewallet: EWalletProvider;
    phoneNumber: string;
    tierId: RedeemTierId;
    currentCoins: number;
  }): {
    valid: boolean;
    amountIdr: number;
    coinsSpent: number;
    error?: string;
  } {
    const tierMap: Record<RedeemTierId, { amountIdr: number; coinsSpent: number }> = {
      '30k': { amountIdr: 30000, coinsSpent: 3000 },
      '50k': { amountIdr: 50000, coinsSpent: 5000 },
      '100k': { amountIdr: 100000, coinsSpent: 10000 },
    };
    const tier = tierMap[params.tierId];
    if (!tier) {
      return { valid: false, amountIdr: 0, coinsSpent: 0, error: 'Nominal penukaran tidak valid.' };
    }
    if (params.ewallet !== 'DANA' && params.ewallet !== 'OVO') {
      return { valid: false, amountIdr: 0, coinsSpent: 0, error: 'Pilih DANA atau OVO.' };
    }
    if (!/^08[0-9]{8,13}$/.test(params.phoneNumber.trim())) {
      return {
        valid: false,
        amountIdr: 0,
        coinsSpent: 0,
        error: 'Nomor HP e-wallet harus diawali 08 (10-15 digit).',
      };
    }
    if (params.currentCoins < tier.coinsSpent) {
      return {
        valid: false,
        amountIdr: 0,
        coinsSpent: 0,
        error: `Koin belum cukup (butuh ${tier.coinsSpent.toLocaleString('id-ID')} koin).`,
      };
    }

    return {
      valid: true,
      amountIdr: tier.amountIdr,
      coinsSpent: tier.coinsSpent,
    };
  }
}

export const gameServer = new GameServerEngine();
