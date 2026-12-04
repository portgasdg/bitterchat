export type VehicleType = 'bus_akap' | 'transjakarta' | 'bus_sekolah' | 'angkot' | 'bajaj';

export type Orientation = 'H' | 'V';

export interface VehicleSpec {
  id: string;
  type: VehicleType;
  liveryName: string;
  x: number;
  z: number;
  orientation: Orientation;
  dir: 1 | -1;
  length: 2 | 3;
  colorHex: number;
  accentHex: number;
  exited: boolean;
}

export type CityLandmark =
  | 'monas'
  | 'bundaran_hi'
  | 'gedung_sate'
  | 'tugu_jogja'
  | 'suramadu'
  | 'ampera'
  | 'jam_gadang'
  | 'pinisi'
  | 'candi_bentar'
  | 'khatulistiwa'
  | 'simpang_lima'
  | 'baiturrahman';

export type CityEnvStyle =
  | 'metro_day'
  | 'metro_night'
  | 'highland_pine'
  | 'heritage_jogja'
  | 'coastal_beach'
  | 'river_water'
  | 'rainforest';

export interface CityLevelConfig {
  level: number;
  city: string;
  district: string;
  province: string;
  landmark: CityLandmark;
  envStyle: CityEnvStyle;
  timeLabel: string;
  difficultyLabel: string;
  skyHex: number;
  groundHex: number;
  roadHex: number;
  padColorCss: string;
  accentHex: number;
  isNight: boolean;
  gridSize: number;
  vehicleCount: number;
}

export interface PlayerProfile {
  uid: string;
  displayName: string;
  coins: number;
  highestLevel: number;
  totalCleared: number;
  referralCode: string;
  referredBy?: string;
  deviceHash: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaderboardEntry {
  id: string;
  uid: string;
  cycleId: string;
  displayName: string;
  highestLevel: number;
  totalCleared: number;
  bestTimeMs: number;
  coordinatorCode?: string;
}

export type RedeemTierId = '30k' | '50k' | '100k';
export type EWalletProvider = 'DANA' | 'OVO';

export interface RedemptionRecord {
  id: string;
  uid: string;
  ewallet: EWalletProvider;
  phoneNumber: string;
  tierId: RedeemTierId;
  amountIdr: number;
  coinsSpent: number;
  status: 'pending' | 'processing' | 'completed';
  createdAtLabel: string;
}

export interface DeviceSecurityState {
  deviceHash: string;
  isLockedToOtherAccount: boolean;
  dualAppSuspected: boolean;
  securityReasons: string[];
  verifiedAt: number;
}

export type KidsAdType = 'interstitial' | 'rewarded_life' | 'rewarded_coins';

export interface AdMonetizationSummary {
  totalImpressions: number;
  bannerImpressions: number;
  interstitialImpressions: number;
  rewardedImpressions: number;
  estimatedRevenueIdr: number;
  ecpmBlendIdr: number;
  activeNetworks: string[];
}
