export type WalletType = 'injected' | 'burner';

export interface DiscoveredProvider {
  id: string;
  name: string;
  rdns: string;
  icon?: string;
  provider: EIP1193Provider;
}

export interface EIP1193Provider {
  request: (args: { method: string; params?: unknown[] | Record<string, unknown> }) => Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
  isMetaMask?: boolean;
  isRabby?: boolean;
  isOkxWallet?: boolean;
  isCoinbaseWallet?: boolean;
  isPhantom?: boolean;
}

export interface WalletState {
  isConnected: boolean;
  address: string;
  chainId: number;
  chainName: string;
  providerName: string;
  walletType: WalletType;
  balanceEth: string;
  verifiedSignature?: string;
}

export interface TestnetNetwork {
  chainId: number;
  chainHex: string;
  name: string;
  shortName: string;
  symbol: string;
  rpcUrl: string;
  explorerUrl: string;
  faucetUrl: string;
}

export interface NetworkBalance {
  chainId: number;
  name: string;
  shortName: string;
  symbol: string;
  balanceEth: string;
  blockNumber: string;
  faucetUrl: string;
  rpcHealthy: boolean;
}

export type FarmStepType =
  | 'faucet_check'
  | 'rpc_verify'
  | 'daily_checkin'
  | 'onchain_ping'
  | 'quest_sync'
  | 'dex_swap'
  | 'add_liquidity';

export type FarmStepStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'needs_faucet'
  | 'failed';

export interface FarmTaskStep {
  id: string;
  label: string;
  description: string;
  type: FarmStepType;
  status: FarmStepStatus;
  lastRunAt: number | null;
  txOrRef: string | null;
  detail: string;
}

export type CampaignStatus = 'running' | 'paused';

export type AirdropCategory =
  | 'Testnet'
  | 'Faucet & Daily'
  | 'Quest Sosial'
  | 'DePIN / Node';

export interface AirdropCampaign {
  id: string;
  url: string;
  domain: string;
  name: string;
  description: string;
  category: AirdropCategory;
  networkName: string;
  chainId: number;
  faucetUrl: string;
  status: CampaignStatus;
  autoIntervalMinutes: number;
  nextRunAt: number;
  lastRunAt: number | null;
  runsCount: number;
  pointsEarned: number;
  currentStepIndex: number;
  steps: FarmTaskStep[];
  createdAt: number;
  lastSummary: string;
  walletAddress: string;
}

export interface FarmExecutionLog {
  id: string;
  campaignId: string;
  campaignName: string;
  walletAddress: string;
  timestamp: number;
  stepLabel: string;
  status: 'success' | 'info' | 'warning' | 'error';
  message: string;
  txOrRef?: string;
  rpcBlock?: string;
}

export interface CatalogAirdropItem {
  id: string;
  name: string;
  url: string;
  category: AirdropCategory;
  networkName: string;
  chainId: number;
  faucetUrl: string;
  description: string;
  estimatedReward: string;
  defaultIntervalMinutes: number;
}

export type TradingStrategy = 'grid' | 'dca' | 'momentum';

export interface TradingBot {
  id: string;
  name: string;
  networkName: string;
  chainId: number;
  pair: string;
  strategy: TradingStrategy;
  tradeSizeEth: number;
  intervalMinutes: number;
  status: 'running' | 'paused';
  tradesCount: number;
  winCount: number;
  totalVolumeUsd: number;
  realizedPnlUsd: number;
  lastPriceUsd: number;
  nextRunAt: number;
  lastRunAt: number | null;
  walletAddress: string;
  createdAt: number;
}

export interface TradeExecution {
  id: string;
  botId: string;
  botName: string;
  pair: string;
  side: 'BUY' | 'SELL' | 'SWAP';
  priceUsd: number;
  amountEth: number;
  valueUsd: number;
  pnlUsd: number;
  mode: 'onchain' | 'simulated';
  txHash: string;
  explorerUrl?: string;
  timestamp: number;
  walletAddress: string;
}

export interface LiquidityPosition {
  id: string;
  poolName: string;
  dexName: string;
  networkName: string;
  chainId: number;
  tokenA: string;
  tokenB: string;
  amountEth: number;
  amountUsd: number;
  aprPercent: number;
  feesEarnedUsd: number;
  lpPoints: number;
  autoCompound: boolean;
  status: 'active' | 'paused';
  mode: 'onchain' | 'simulated';
  txHash: string;
  explorerUrl?: string;
  lastCompoundAt: number | null;
  nextRunAt: number;
  walletAddress: string;
  createdAt: number;
}

export interface FarmerStateResponse {
  campaigns: AirdropCampaign[];
  logs: FarmExecutionLog[];
  catalog: CatalogAirdropItem[];
  tradingBots: TradingBot[];
  trades: TradeExecution[];
  liquidityPositions: LiquidityPosition[];
  liveEthPriceUsd: number;
  stats: {
    activeCount: number;
    pausedCount: number;
    totalRuns: number;
    totalPoints: number;
    activeBotsCount: number;
    totalTradePnlUsd: number;
    totalTradeVolumeUsd: number;
    totalLiquidityUsd: number;
    totalLpFeesUsd: number;
  };
  serverTime: number;
}

export type CatapultMode = 'paper' | 'live';

export type CatapultWsStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'paper_stream'
  | 'error';

export interface CatapultConfig {
  tokenId: string;
  collateralUsdt: number;
  leverageX10: number;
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
  leverageX10: number;
  notionalUsdt: number;
  openedAt: number;
  currentPnlPct: number;
  currentPnlUsdt: number;
}

export interface CatapultTrade {
  id: string;
  positionId: string;
  tokenId: string;
  side: 'LONG' | 'SHORT';
  entryPrice: number;
  exitPrice: number;
  collateralUsdt: number;
  notionalUsdt: number;
  leverageX10: number;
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
  stats: {
    totalTrades: number;
    wins: number;
    losses: number;
    netPnlUsdt: number;
    totalVolumeUsdt: number;
  };
  introspectionResult: string | null;
}

