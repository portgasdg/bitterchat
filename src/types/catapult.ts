export type CatapultMode = 'paper' | 'live';

export type CatapultSpeedMode = 'NORMAL' | 'FAST' | 'FLASH' | 'CRACK' | 'MAYHEM';

export const SPEED_MODE_LEVERAGE_CAPS: Record<CatapultSpeedMode, number> = {
  NORMAL: 125,
  FAST: 40,
  FLASH: 15,
  CRACK: 5,
  MAYHEM: 5,
};

export type CatapultWsStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'paper_stream'
  | 'error';

export interface CatapultMarketToken {
  id: string;
  symbol: string;
  name: string;
  speedMode: CatapultSpeedMode;
  rank: 'Public' | 'Competition' | 'Private' | string;
  price: number;
  initialPrice: number;
  volumeUsdt: number;
  buysCount: number;
  sellsCount: number;
  uniqueTradersCount: number;
  maxLeverage: number;
  isExpired: boolean;
  endDate: string | null;
  source: 'catapult_live' | 'catapult_catalog';
}

export interface CatapultConfig {
  tokenId: string;
  tokenSymbol: string;
  tokenName: string;
  speedMode: CatapultSpeedMode;
  maxLeverage: number;
  collateralUsdt: number;
  leverage: number;
  tpPct: number;
  slPct: number;
  recoveryFactor: number;
  maxRecovery: number;
  cooldownMs: number;
  maxNotionalUsdt: number;
  mode: CatapultMode;
}

export interface CatapultPosition {
  id: string;
  side: 'LONG' | 'SHORT';
  entryPrice: number;
  collateralUsdt: number;
  leverage: number;
  notionalUsdt: number;
  openedAt: number;
  currentPnlPct: number;
  currentPnlUsdt: number;
}

export interface CatapultTrade {
  id: string;
  positionId: string;
  tokenId: string;
  tokenSymbol: string;
  speedMode: CatapultSpeedMode;
  side: 'LONG' | 'SHORT';
  entryPrice: number;
  exitPrice: number;
  collateralUsdt: number;
  notionalUsdt: number;
  leverage: number;
  reason: 'tp' | 'sl' | 'manual';
  netPnlUsdt: number;
  feeUsdt: number;
  recoveryAfter: number;
  mode: CatapultMode;
  timestamp: number;
}

export interface CatapultLogEntry {
  id: string;
  timestamp: number;
  level: 'info' | 'success' | 'warning' | 'error';
  event: string;
  detail: string;
}

export interface CatapultTickPoint {
  t: number;
  p: number;
  base: number;
}

export interface CatapultSniperState {
  running: boolean;
  wsStatus: CatapultWsStatus;
  hasServerApiKey: boolean;
  config: CatapultConfig;
  balanceUsdt: number | null;
  inPositionsUsdt: number | null;
  paperBalanceUsdt: number;
  recoveryMultiplier: number;
  lastDir: -1 | 0 | 1;
  basePrice: number;
  lastPrice: number;
  cooldownRemainingMs: number;
  mutationsLastMinute: number;
  position: CatapultPosition | null;
  ticks: CatapultTickPoint[];
  trades: CatapultTrade[];
  logs: CatapultLogEntry[];
  tokens: CatapultMarketToken[];
  tokensSource: 'catapult_live' | 'catapult_catalog';
  stats: {
    totalTrades: number;
    wins: number;
    losses: number;
    netPnlUsdt: number;
    totalVolumeUsdt: number;
  };
  introspectionResult: string | null;
}
