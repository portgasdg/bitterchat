import crypto from 'crypto';
import WebSocket from 'ws';
import {
  SPEED_MODE_LEVERAGE_CAPS,
  type CatapultConfig,
  type CatapultLogEntry,
  type CatapultMarketToken,
  type CatapultMode,
  type CatapultPosition,
  type CatapultSniperState,
  type CatapultSpeedMode,
  type CatapultTickPoint,
  type CatapultTrade,
  type CatapultWsStatus,
} from '../types/catapult.ts';

const GQL_ENDPOINT = 'https://public-api.catapult.trade/graphql';
const WSS_ENDPOINT = 'wss://public-api.catapult.trade/graphql';
const MAX_MUTATIONS_PER_MIN = 60;
const ROUND_TRIP_FEE_RATE = 0.02;

const Q_BAL =
  'query { userBalance { balanceUsdtDrops inPositionsBalanceUsdtDrops } }';
const Q_TURBO_TOKEN = `query ($id: ID!) {
  turboToken(tokenId: $id) {
    id
    symbol
    name
    speedMode
    isExpired
    initialPrice
    rank
    endDate
  }
}`;
const Q_TOKENS = `query ($i: PublicTokenListInput!) {
  tokens(input: $i) {
    items {
      id
      symbol
      name
      price
      initialPrice
      speedMode
      rank
      endDate
      buysCount
      sellsCount
      uniqueTradersCount
      volumeUsdtDrops
    }
  }
}`;
const M_OPEN =
  'mutation ($i: PublicTradeOpenInput!) { tradeOpen(input: $i) { id } }';
const M_CLOSE =
  'mutation ($i: PublicTradeCloseInput!) { tradeClose(input: $i) { __typename } }';
const Q_INTROSPECT = `query CatapultIntrospect {
  __schema {
    queryType { fields { name } }
    mutationType { fields { name } }
    subscriptionType { fields { name } }
  }
  priceTickType: __type(name: "PublicPriceTick") { fields { name type { name kind ofType { name } } } }
  balanceType: __type(name: "PublicBalanceOutput") { fields { name type { name kind ofType { name } } } }
  tokenDetailsType: __type(name: "PublicTokenDetailsOutput") { fields { name type { name kind ofType { name } } } }
}`;

const CATAPULT_FALLBACK_MARKETS: CatapultMarketToken[] = [
  {
    id: 'catapult-btc-normal',
    symbol: 'BTC',
    name: 'Bitcoin Synthetic Normal',
    speedMode: 'NORMAL',
    rank: 'Public',
    price: 96420.5,
    initialPrice: 95800.0,
    volumeUsdt: 4820400,
    buysCount: 1842,
    sellsCount: 1715,
    uniqueTradersCount: 642,
    maxLeverage: SPEED_MODE_LEVERAGE_CAPS.NORMAL,
    isExpired: false,
    endDate: null,
    source: 'catapult_catalog',
  },
  {
    id: 'catapult-eth-normal',
    symbol: 'ETH',
    name: 'Ethereum Synthetic Normal',
    speedMode: 'NORMAL',
    rank: 'Public',
    price: 3420.8,
    initialPrice: 3395.0,
    volumeUsdt: 3190200,
    buysCount: 1410,
    sellsCount: 1304,
    uniqueTradersCount: 518,
    maxLeverage: SPEED_MODE_LEVERAGE_CAPS.NORMAL,
    isExpired: false,
    endDate: null,
    source: 'catapult_catalog',
  },
  {
    id: 'catapult-sol-fast',
    symbol: 'SOL',
    name: 'Solana Fast Synthetic',
    speedMode: 'FAST',
    rank: 'Public',
    price: 238.45,
    initialPrice: 234.1,
    volumeUsdt: 2684500,
    buysCount: 1654,
    sellsCount: 1490,
    uniqueTradersCount: 489,
    maxLeverage: SPEED_MODE_LEVERAGE_CAPS.FAST,
    isExpired: false,
    endDate: null,
    source: 'catapult_catalog',
  },
  {
    id: 'catapult-doge-fast',
    symbol: 'DOGE',
    name: 'Dogecoin Fast Synthetic',
    speedMode: 'FAST',
    rank: 'Public',
    price: 0.4125,
    initialPrice: 0.401,
    volumeUsdt: 1540300,
    buysCount: 1120,
    sellsCount: 1058,
    uniqueTradersCount: 392,
    maxLeverage: SPEED_MODE_LEVERAGE_CAPS.FAST,
    isExpired: false,
    endDate: null,
    source: 'catapult_catalog',
  },
  {
    id: 'catapult-pult-flash',
    symbol: 'PULT',
    name: 'Catapult Turbo Flash',
    speedMode: 'FLASH',
    rank: 'Competition',
    price: 1.842,
    initialPrice: 1.5,
    volumeUsdt: 894100,
    buysCount: 942,
    sellsCount: 830,
    uniqueTradersCount: 274,
    maxLeverage: SPEED_MODE_LEVERAGE_CAPS.FLASH,
    isExpired: false,
    endDate: null,
    source: 'catapult_catalog',
  },
  {
    id: 'catapult-pepe-flash',
    symbol: 'PEPE',
    name: 'Pepe Flash Synthetic',
    speedMode: 'FLASH',
    rank: 'Public',
    price: 0.0214,
    initialPrice: 0.0195,
    volumeUsdt: 472300,
    buysCount: 580,
    sellsCount: 522,
    uniqueTradersCount: 154,
    maxLeverage: SPEED_MODE_LEVERAGE_CAPS.FLASH,
    isExpired: false,
    endDate: null,
    source: 'catapult_catalog',
  },
  {
    id: 'catapult-crack-synth',
    symbol: 'CRACK',
    name: 'HyperVol Crack Market',
    speedMode: 'CRACK',
    rank: 'Public',
    price: 42.18,
    initialPrice: 38.0,
    volumeUsdt: 642800,
    buysCount: 785,
    sellsCount: 760,
    uniqueTradersCount: 198,
    maxLeverage: SPEED_MODE_LEVERAGE_CAPS.CRACK,
    isExpired: false,
    endDate: null,
    source: 'catapult_catalog',
  },
  {
    id: 'catapult-mayhem-synth',
    symbol: 'MAYHEM',
    name: 'Mayhem 1m Synthetic',
    speedMode: 'MAYHEM',
    rank: 'Public',
    price: 12.64,
    initialPrice: 10.0,
    volumeUsdt: 518900,
    buysCount: 690,
    sellsCount: 645,
    uniqueTradersCount: 176,
    maxLeverage: SPEED_MODE_LEVERAGE_CAPS.MAYHEM,
    isExpired: false,
    endDate: null,
    source: 'catapult_catalog',
  },
];

function getServerApiKey(): string {
  return String(
    process.env.CATAPULT_API_KEY || process.env.API_KEY || ''
  ).trim();
}

function drops(u: number): string {
  return String(Math.round(u * 1e6));
}

function formatPrice(val: number): number {
  if (val >= 1000) return Number(val.toFixed(2));
  if (val >= 1) return Number(val.toFixed(4));
  return Number(val.toFixed(6));
}

function normalizeSpeedMode(raw?: string): CatapultSpeedMode {
  if (
    raw === 'NORMAL' ||
    raw === 'FAST' ||
    raw === 'FLASH' ||
    raw === 'CRACK' ||
    raw === 'MAYHEM'
  ) {
    return raw;
  }
  return 'NORMAL';
}

function getCapForSpeedMode(speedMode: CatapultSpeedMode): number {
  return SPEED_MODE_LEVERAGE_CAPS[speedMode] || 5;
}

export class CatapultSniperEngine {
  private running = false;
  private wsStatus: CatapultWsStatus = 'disconnected';
  private ws: WebSocket | null = null;
  private paperTimer: NodeJS.Timeout | null = null;

  private tokens: CatapultMarketToken[] = [...CATAPULT_FALLBACK_MARKETS];
  private tokensSource: 'catapult_live' | 'catapult_catalog' = 'catapult_catalog';

  private config: CatapultConfig = {
    tokenId: String(
      process.env.CATAPULT_TOKEN_ID ||
        process.env.TOKEN_ID ||
        'catapult-sol-fast'
    ).trim(),
    tokenSymbol: 'SOL',
    tokenName: 'Solana Fast Synthetic',
    speedMode: 'FAST',
    maxLeverage: SPEED_MODE_LEVERAGE_CAPS.FAST,
    collateralUsdt: Math.max(1, Number(process.env.COLLATERAL || 25)),
    leverage: Math.min(
      SPEED_MODE_LEVERAGE_CAPS.FAST,
      Math.max(1, Number(process.env.LEVERAGE || 40))
    ),
    tpPct: 4,
    slPct: 70,
    recoveryFactor: 1.8,
    maxRecovery: 8,
    cooldownMs: 1500,
    maxNotionalUsdt: 20000,
    mode: getServerApiKey() ? 'live' : 'paper',
  };

  private balanceUsdt: number | null = null;
  private inPositionsUsdt: number | null = null;
  private paperBalanceUsdt = 1000;
  private recoveryMultiplier = 1;
  private lastDir: -1 | 0 | 1 = 0;
  private basePrice = 0;
  private lastPrice = 0;
  private coolUntil = 0;
  private opening = false;
  private closing = false;
  private mutationTimestamps: number[] = [];

  private position: CatapultPosition | null = null;
  private ticks: CatapultTickPoint[] = [];
  private trades: CatapultTrade[] = [];
  private logs: CatapultLogEntry[] = [];
  private introspectionResult: string | null = null;

  private paperAnchorPrice = 238.45;
  private paperCurrentPrice = 238.45;
  private paperSpikeCooldown = 0;

  constructor() {
    const matched = this.tokens.find((t) => t.id === this.config.tokenId);
    if (matched) {
      this.config.tokenSymbol = matched.symbol;
      this.config.tokenName = matched.name;
      this.config.speedMode = matched.speedMode;
      this.config.maxLeverage = matched.maxLeverage;
      this.config.leverage = Math.min(
        this.config.leverage || matched.maxLeverage,
        matched.maxLeverage
      );
      this.paperAnchorPrice = matched.price;
      this.paperCurrentPrice = matched.price;
    }

    this.appendLog(
      'info',
      'Engine Siap',
      getServerApiKey()
        ? 'API Key Catapult terdeteksi di environment server. Leverage otomatis dikunci sesuai speedMode token.'
        : 'API Key belum diset di environment server. Mode Paper aktif dengan batas leverage per SpeedMode Catapult.'
    );
  }

  private appendLog(
    level: CatapultLogEntry['level'],
    event: string,
    detail: string
  ) {
    this.logs.unshift({
      id: `clog_${crypto.randomBytes(4).toString('hex')}`,
      timestamp: Date.now(),
      level,
      event,
      detail,
    });
    if (this.logs.length > 100) {
      this.logs = this.logs.slice(0, 100);
    }
  }

  private pruneMutations(): number {
    const cutoff = Date.now() - 60_000;
    while (
      this.mutationTimestamps.length > 0 &&
      this.mutationTimestamps[0] < cutoff
    ) {
      this.mutationTimestamps.shift();
    }
    return this.mutationTimestamps.length;
  }

  private canMutate(): boolean {
    return this.pruneMutations() < MAX_MUTATIONS_PER_MIN;
  }

  private recordMutation() {
    this.mutationTimestamps.push(Date.now());
  }

  private async gql<T = Record<string, unknown>>(
    query: string,
    variables: Record<string, unknown> = {},
    requireAuth = true
  ): Promise<T> {
    const key = getServerApiKey();
    if (requireAuth && !key) {
      throw new Error(
        'CATAPULT_API_KEY belum dikonfigurasi di environment server.'
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const headers: Record<string, string> = {
        'content-type': 'application/json',
      };
      if (key) {
        headers.authorization = `Bearer ${key}`;
      }
      const res = await fetch(GQL_ENDPOINT, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({ query, variables }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} dari Catapult GraphQL`);
      }
      const json = (await res.json()) as { data?: T; errors?: unknown[] };
      if (json.errors && json.errors.length > 0) {
        throw new Error(JSON.stringify(json.errors));
      }
      if (!json.data) {
        throw new Error('Respons GraphQL kosong.');
      }
      return json.data;
    } finally {
      clearTimeout(timeout);
    }
  }

  private async fetchLiveBalance(): Promise<number> {
    const data = await this.gql<{
      userBalance?: {
        balanceUsdtDrops?: string | number;
        inPositionsBalanceUsdtDrops?: string | number;
      };
    }>(Q_BAL, {}, true);
    const avail = Number(data?.userBalance?.balanceUsdtDrops ?? 0) / 1e6;
    const inPos =
      Number(data?.userBalance?.inPositionsBalanceUsdtDrops ?? 0) / 1e6;
    this.balanceUsdt = Number(avail.toFixed(2));
    this.inPositionsUsdt = Number(inPos.toFixed(2));
    return this.balanceUsdt;
  }

  private async initLiveToken(): Promise<void> {
    const d = await this.gql<{
      turboToken?: {
        id: string;
        symbol: string;
        name: string;
        speedMode: string;
        isExpired: boolean;
        initialPrice: string;
      };
    }>(Q_TURBO_TOKEN, { id: this.config.tokenId }, true);

    const t = d?.turboToken;
    if (!t) {
      throw new Error(`Token ${this.config.tokenId} tidak ditemukan di Catapult.`);
    }
    if (t.isExpired) {
      throw new Error(`Token ${t.symbol} sudah kedaluwarsa (isExpired).`);
    }

    const mode = normalizeSpeedMode(t.speedMode);
    const cap = getCapForSpeedMode(mode);
    this.config.tokenSymbol = t.symbol;
    this.config.tokenName = t.name;
    this.config.speedMode = mode;
    this.config.maxLeverage = cap;
    if (!this.config.leverage || this.config.leverage > cap) {
      this.config.leverage = cap;
    }

    this.appendLog(
      'info',
      'Init Token',
      `token ${t.symbol} ${mode} · leverage dikunci ${this.config.leverage}x (maks ${cap}x)`
    );
  }

  public async refreshTokens(): Promise<{
    tokens: CatapultMarketToken[];
    source: 'catapult_live' | 'catapult_catalog';
    error?: string;
  }> {
    const key = getServerApiKey();
    if (!key) {
      this.tokensSource = 'catapult_catalog';
      return {
        tokens: this.tokens,
        source: this.tokensSource,
      };
    }

    try {
      const data = await this.gql<{
        tokens?: {
          items?: Array<{
            id: string;
            symbol: string;
            name: string;
            price: number;
            initialPrice: number;
            speedMode: string;
            rank: string;
            endDate: string | null;
            buysCount: number;
            sellsCount: number;
            uniqueTradersCount: number;
            volumeUsdtDrops: string;
          }>;
        };
      }>(
        Q_TOKENS,
        {
          i: {
            pagination: { limit: 40 },
            sort: { field: 'Volume', direction: 'Desc' },
          },
        },
        true
      );

      const items = data?.tokens?.items || [];
      if (items.length > 0) {
        this.tokens = items.map((t) => {
          const speedMode = normalizeSpeedMode(t.speedMode);
          return {
            id: t.id,
            symbol: t.symbol,
            name: t.name,
            speedMode,
            rank: t.rank || 'Public',
            price: Number(t.price),
            initialPrice: Number(t.initialPrice),
            volumeUsdt: Number(
              (Number(t.volumeUsdtDrops || 0) / 1e6).toFixed(2)
            ),
            buysCount: Number(t.buysCount || 0),
            sellsCount: Number(t.sellsCount || 0),
            uniqueTradersCount: Number(t.uniqueTradersCount || 0),
            maxLeverage: getCapForSpeedMode(speedMode),
            isExpired: t.endDate ? new Date(t.endDate).getTime() <= Date.now() : false,
            endDate: t.endDate || null,
            source: 'catapult_live',
          };
        });
        this.tokensSource = 'catapult_live';
        this.appendLog(
          'success',
          'Token Live Tersinkron',
          `Berhasil memuat ${this.tokens.length} token aktif langsung dari Catapult API.`
        );
      }
      return { tokens: this.tokens, source: this.tokensSource };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal memuat token live';
      this.appendLog('warning', 'Sinkron Token Gagal', msg);
      return { tokens: this.tokens, source: this.tokensSource, error: msg };
    }
  }

  public async selectToken(params: {
    tokenId: string;
    tokenSymbol?: string;
    tokenName?: string;
    speedMode?: CatapultSpeedMode;
    price?: number;
  }): Promise<CatapultSniperState> {
    if (this.running) {
      this.stop();
    }

    const cleanId = params.tokenId.trim().slice(0, 80);
    if (!cleanId) return this.getState();

    let matched = this.tokens.find((t) => t.id === cleanId);

    // If API key exists and token isn't in the loaded list, inspect it via turboToken query
    if (!matched && getServerApiKey()) {
      try {
        const d = await this.gql<{
          turboToken?: {
            id: string;
            symbol: string;
            name: string;
            speedMode: string;
            isExpired: boolean;
            initialPrice: string;
            rank: string;
            endDate: string | null;
          };
        }>(Q_TURBO_TOKEN, { id: cleanId }, true);

        if (d?.turboToken) {
          if (d.turboToken.isExpired) {
            throw new Error(`Token ${d.turboToken.symbol} sudah kedaluwarsa.`);
          }
          const mode = normalizeSpeedMode(d.turboToken.speedMode);
          matched = {
            id: d.turboToken.id,
            symbol: d.turboToken.symbol,
            name: d.turboToken.name,
            speedMode: mode,
            rank: d.turboToken.rank || 'Public',
            price: Number(d.turboToken.initialPrice || 1),
            initialPrice: Number(d.turboToken.initialPrice || 1),
            volumeUsdt: 0,
            buysCount: 0,
            sellsCount: 0,
            uniqueTradersCount: 0,
            maxLeverage: getCapForSpeedMode(mode),
            isExpired: d.turboToken.isExpired,
            endDate: d.turboToken.endDate,
            source: 'catapult_live',
          };
          this.tokens.unshift(matched);
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Gagal memeriksa turboToken';
        this.appendLog('warning', 'Lookup Token', msg);
      }
    }

    const mode = matched?.speedMode || normalizeSpeedMode(params.speedMode);
    const cap = getCapForSpeedMode(mode);

    this.config.tokenId = cleanId;
    this.config.tokenSymbol =
      matched?.symbol ||
      params.tokenSymbol?.trim().slice(0, 16) ||
      cleanId.slice(0, 10).toUpperCase();
    this.config.tokenName =
      matched?.name || params.tokenName?.trim().slice(0, 48) || cleanId;
    this.config.speedMode = mode;
    this.config.maxLeverage = cap;

    // Kunci leverage sesuai batas speedMode (CAPS)
    if (!this.config.leverage || this.config.leverage > cap) {
      this.config.leverage = cap;
    }

    const seedPrice = matched?.price || params.price || 100;
    this.paperAnchorPrice = seedPrice;
    this.paperCurrentPrice = seedPrice;
    this.ticks = [];
    this.lastPrice = 0;
    this.basePrice = 0;
    this.lastDir = 0;
    this.position = null;

    this.appendLog(
      'info',
      'Token Dipilih',
      `token ${this.config.tokenSymbol} ${mode} · leverage ${this.config.leverage}x (maks ${cap}x).`
    );

    return this.getState();
  }

  private async openPosition(side: 'LONG' | 'SHORT') {
    if (this.opening || this.position || !this.running) return;
    if (!this.canMutate()) {
      this.appendLog(
        'warning',
        'Rate Limit',
        'Batas aman <= 60 mutasi/menit tercapai. Menunggu slot berikutnya.'
      );
      return;
    }

    this.opening = true;
    try {
      const cap = getCapForSpeedMode(this.config.speedMode);
      const lev = Math.min(cap, Math.max(1, this.config.leverage));
      let col = this.config.collateralUsdt * this.recoveryMultiplier;
      if (col * lev > this.config.maxNotionalUsdt) {
        col = this.config.maxNotionalUsdt / lev;
      }
      col = Number(col.toFixed(2));
      const notional = Number((col * lev).toFixed(2));
      const entryPrice = this.lastPrice;
      if (!Number.isFinite(entryPrice) || entryPrice <= 0) return;

      let posId = `paper_${crypto.randomBytes(4).toString('hex')}`;

      if (this.config.mode === 'live') {
        const avail = await this.fetchLiveBalance();
        if (avail < col * 1.02) {
          this.appendLog(
            'warning',
            'Saldo Kurang',
            `Saldo tersedia $${avail.toFixed(2)} < $${(col * 1.02).toFixed(2)} (buffer 2%).`
          );
          this.coolUntil = Date.now() + this.config.cooldownMs;
          return;
        }
        this.recordMutation();
        const data = await this.gql<{ tradeOpen?: { id?: string } }>(
          M_OPEN,
          {
            i: {
              tokenId: this.config.tokenId,
              side,
              type: 'FUTURES',
              leverageX10: Math.round(lev * 10),
              usdtDrops: drops(col),
            },
          },
          true
        );
        posId = String(data?.tradeOpen?.id || posId);
      } else {
        if (this.paperBalanceUsdt < col * 1.02) {
          this.appendLog(
            'warning',
            'Saldo Paper Kurang',
            `Saldo paper $${this.paperBalanceUsdt.toFixed(2)} tidak cukup untuk collateral $${col.toFixed(2)}.`
          );
          this.coolUntil = Date.now() + this.config.cooldownMs;
          return;
        }
        this.recordMutation();
      }

      this.position = {
        id: posId,
        side,
        entryPrice,
        collateralUsdt: col,
        leverage: lev,
        notionalUsdt: notional,
        openedAt: Date.now(),
        currentPnlPct: 0,
        currentPnlUsdt: 0,
      };

      this.appendLog(
        'info',
        `OPEN ${side} ${this.config.tokenSymbol}`,
        `Entry @ ${entryPrice} · Collateral $${col.toFixed(2)} · Leverage ${lev}x (${this.config.speedMode}) · Notional $${notional.toLocaleString('en-US')}`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuka posisi';
      this.appendLog('error', 'Open Error', msg);
      this.coolUntil = Date.now() + this.config.cooldownMs;
    } finally {
      this.opening = false;
    }
  }

  public async closePosition(reason: 'tp' | 'sl' | 'manual'): Promise<void> {
    if (this.closing || !this.position) return;
    if (!this.canMutate() && reason !== 'manual') return;

    this.closing = true;
    const p = this.position;
    this.position = null;

    try {
      if (this.config.mode === 'live') {
        this.recordMutation();
        await this.gql(
          M_CLOSE,
          {
            i: {
              positionId: p.id,
              tokenId: this.config.tokenId,
            },
          },
          true
        );
        this.fetchLiveBalance().catch(() => {});
      } else {
        this.recordMutation();
      }

      const exitPrice = this.lastPrice || p.entryPrice;
      const dir = p.side === 'LONG' ? 1 : -1;
      const move = ((exitPrice - p.entryPrice) / p.entryPrice) * dir;
      const feeUsdt = Number((p.collateralUsdt * ROUND_TRIP_FEE_RATE).toFixed(2));
      const grossUsdt = p.collateralUsdt * move * p.leverage;
      const netPnlUsdt = Number((grossUsdt - feeUsdt).toFixed(2));

      if (this.config.mode === 'paper') {
        this.paperBalanceUsdt = Number(
          Math.max(0, this.paperBalanceUsdt + netPnlUsdt).toFixed(2)
        );
      }

      if (netPnlUsdt > 0) {
        this.recoveryMultiplier = 1;
        this.appendLog(
          'success',
          `WIN (${reason.toUpperCase()})`,
          `${this.config.tokenSymbol} ${p.side} @ ${p.entryPrice} -> ${exitPrice} · Net +$${netPnlUsdt.toFixed(2)} · Recovery 1.00x`
        );
      } else {
        this.recoveryMultiplier = Number(
          Math.min(
            this.recoveryMultiplier * this.config.recoveryFactor,
            this.config.maxRecovery
          ).toFixed(2)
        );
        this.appendLog(
          'warning',
          `LOSS (${reason.toUpperCase()})`,
          `${this.config.tokenSymbol} ${p.side} @ ${p.entryPrice} -> ${exitPrice} · Net -$${Math.abs(netPnlUsdt).toFixed(2)} · Recovery ${this.recoveryMultiplier.toFixed(2)}x`
        );
      }

      const trade: CatapultTrade = {
        id: `ctrd_${crypto.randomBytes(4).toString('hex')}`,
        positionId: p.id,
        tokenId: this.config.tokenId,
        tokenSymbol: this.config.tokenSymbol,
        speedMode: this.config.speedMode,
        side: p.side,
        entryPrice: p.entryPrice,
        exitPrice,
        collateralUsdt: p.collateralUsdt,
        notionalUsdt: p.notionalUsdt,
        leverage: p.leverage,
        reason,
        netPnlUsdt,
        feeUsdt,
        recoveryAfter: this.recoveryMultiplier,
        mode: this.config.mode,
        timestamp: Date.now(),
      };
      this.trades.unshift(trade);
      if (this.trades.length > 100) {
        this.trades = this.trades.slice(0, 100);
      }

      this.coolUntil = Date.now() + this.config.cooldownMs;
    } catch (err) {
      this.position = p;
      const msg = err instanceof Error ? err.message : 'Gagal menutup posisi';
      this.appendLog('error', 'Close Error', msg);
    } finally {
      this.closing = false;
    }
  }

  private onTick(price: number) {
    if (!Number.isFinite(price) || price <= 0) return;

    this.lastPrice = formatPrice(price);
    const winStart = Math.max(0, this.ticks.length - 119);
    let sum = this.lastPrice;
    let count = 1;
    for (let i = winStart; i < this.ticks.length; i++) {
      sum += this.ticks[i].p;
      count++;
    }
    this.basePrice = formatPrice(sum / count);

    this.ticks.push({
      t: Date.now(),
      p: this.lastPrice,
      base: this.basePrice,
    });
    if (this.ticks.length > 240) {
      this.ticks.shift();
    }

    if (this.ticks.length < 30) return;

    const ref = this.ticks[this.ticks.length - 4].p;
    const chg = (this.lastPrice - ref) / ref;
    if (chg < -0.0025) this.lastDir = -1;
    else if (chg > 0.0025) this.lastDir = 1;

    if (this.position) {
      const dir = this.position.side === 'LONG' ? 1 : -1;
      const pnlFrac =
        ((this.lastPrice - this.position.entryPrice) /
          this.position.entryPrice) *
        dir *
        this.position.leverage;
      this.position.currentPnlPct = Number((pnlFrac * 100).toFixed(2));
      this.position.currentPnlUsdt = Number(
        (this.position.collateralUsdt * pnlFrac).toFixed(2)
      );

      if (pnlFrac >= this.config.tpPct / 100) {
        void this.closePosition('tp');
        return;
      }
      if (pnlFrac <= -(this.config.slPct / 100)) {
        void this.closePosition('sl');
        return;
      }
      return;
    }

    if (!this.running || Date.now() < this.coolUntil || this.opening) return;

    if (this.lastDir === -1 && this.lastPrice < this.basePrice * 0.9985) {
      void this.openPosition('LONG');
    } else if (this.lastDir === 1 && this.lastPrice > this.basePrice * 1.0015) {
      void this.openPosition('SHORT');
    }
  }

  private getVolatilityBySpeedMode(mode: CatapultSpeedMode): {
    noise: number;
    spikeChance: number;
    spikeSize: number;
  } {
    switch (mode) {
      case 'MAYHEM':
        return { noise: 0.0018, spikeChance: 0.34, spikeSize: 0.0046 };
      case 'CRACK':
        return { noise: 0.0015, spikeChance: 0.3, spikeSize: 0.004 };
      case 'FLASH':
        return { noise: 0.0012, spikeChance: 0.26, spikeSize: 0.0035 };
      case 'FAST':
        return { noise: 0.0009, spikeChance: 0.22, spikeSize: 0.003 };
      default:
        return { noise: 0.0007, spikeChance: 0.2, spikeSize: 0.0028 };
    }
  }

  private startPaperStream() {
    this.stopStreams();
    this.wsStatus = 'paper_stream';
    if (this.ticks.length === 0) {
      let p = this.paperAnchorPrice;
      const now = Date.now();
      for (let i = 32; i >= 1; i--) {
        p =
          p +
          (this.paperAnchorPrice - p) * 0.16 +
          (Math.random() - 0.5) * this.paperAnchorPrice * 0.0008;
        this.ticks.push({
          t: now - i * 450,
          p: formatPrice(p),
          base: formatPrice(this.paperAnchorPrice),
        });
      }
      this.paperCurrentPrice = p;
      this.lastPrice = formatPrice(p);
      this.basePrice = formatPrice(this.paperAnchorPrice);
    }

    this.appendLog(
      'info',
      'Paper Stream Aktif',
      `token ${this.config.tokenSymbol} ${this.config.speedMode} · leverage ${this.config.leverage}x (maks ${this.config.maxLeverage}x).`
    );

    this.paperTimer = setInterval(() => {
      if (!this.running) return;
      const profile = this.getVolatilityBySpeedMode(this.config.speedMode);
      const meanPull = (this.paperAnchorPrice - this.paperCurrentPrice) * 0.16;
      let shock = (Math.random() - 0.5) * this.paperCurrentPrice * profile.noise;
      this.paperSpikeCooldown++;
      if (this.paperSpikeCooldown > 14 && Math.random() < profile.spikeChance) {
        const dir = Math.random() < 0.5 ? -1 : 1;
        shock =
          dir *
          this.paperCurrentPrice *
          (profile.spikeSize + Math.random() * 0.0014);
        this.paperSpikeCooldown = 0;
      }
      this.paperCurrentPrice = Math.max(
        0.000001,
        this.paperCurrentPrice + meanPull + shock
      );
      this.onTick(this.paperCurrentPrice);
    }, 450);
    this.paperTimer.unref();
  }

  private async startLiveWs() {
    this.stopStreams();
    const key = getServerApiKey();
    if (!key) {
      this.wsStatus = 'error';
      this.running = false;
      this.appendLog(
        'error',
        'API Key Kosong',
        'Set CATAPULT_API_KEY atau API_KEY di environment server untuk mode Live.'
      );
      return;
    }

    this.wsStatus = 'connecting';
    try {
      await this.initLiveToken();
    } catch (err) {
      this.wsStatus = 'error';
      this.running = false;
      this.appendLog(
        'error',
        'Init Token Gagal',
        err instanceof Error ? err.message : 'Gagal membaca info turboToken'
      );
      return;
    }

    this.appendLog(
      'info',
      'Menghubungkan WS',
      `Membuka koneksi ke ${WSS_ENDPOINT} untuk ${this.config.tokenSymbol} (${this.config.tokenId})...`
    );

    this.fetchLiveBalance().catch((err) => {
      this.appendLog(
        'warning',
        'Cek Saldo Gagal',
        err instanceof Error ? err.message : 'Gagal membaca userBalance'
      );
    });

    const ws = new WebSocket(WSS_ENDPOINT, 'graphql-transport-ws');
    this.ws = ws;

    ws.on('open', () => {
      if (this.ws !== ws) return;
      ws.send(
        JSON.stringify({
          type: 'connection_init',
          payload: { Authorization: `Bearer ${key}` },
        })
      );
    });

    ws.on('message', (raw) => {
      if (this.ws !== ws) return;
      try {
        const m = JSON.parse(raw.toString()) as {
          type?: string;
          payload?: {
            data?: { priceTicks?: { price?: number | string } };
            message?: string;
          };
        };
        if (m.type === 'connection_ack') {
          this.wsStatus = 'connected';
          ws.send(
            JSON.stringify({
              id: '1',
              type: 'subscribe',
              payload: {
                query:
                  'subscription ($t: ID!) { priceTicks(tokenId: $t) { price } }',
                variables: { t: this.config.tokenId },
              },
            })
          );
          this.appendLog(
            'success',
            'Subscribe OK',
            `Langganan priceTicks aktif untuk ${this.config.tokenSymbol} (${this.config.tokenId}).`
          );
        } else if (m.type === 'next') {
          const priceVal = m.payload?.data?.priceTicks?.price;
          if (priceVal !== undefined) {
            this.onTick(Number(priceVal));
          }
        } else if (m.type === 'error') {
          this.wsStatus = 'error';
          this.appendLog(
            'error',
            'WS Error',
            JSON.stringify(m.payload || 'Subscription error')
          );
        }
      } catch (err) {
        this.appendLog(
          'error',
          'Parse Error',
          err instanceof Error ? err.message : 'Invalid WS frame'
        );
      }
    });

    ws.on('close', (code) => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.wsStatus = 'disconnected';
      this.appendLog(
        'warning',
        'WS Closed',
        `Koneksi WebSocket ditutup (code ${code}).`
      );
      if (this.running) {
        this.running = false;
      }
    });

    ws.on('error', (err) => {
      if (this.ws !== ws) return;
      this.wsStatus = 'error';
      this.appendLog('error', 'WS Transport Error', err.message);
    });
  }

  private stopStreams() {
    if (this.paperTimer) {
      clearInterval(this.paperTimer);
      this.paperTimer = null;
    }
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      try {
        old.close();
      } catch {
        // Ignore close error
      }
    }
    this.wsStatus = 'disconnected';
  }

  public async start(patch: Partial<CatapultConfig>): Promise<CatapultSniperState> {
    if (
      typeof patch.tokenId === 'string' &&
      patch.tokenId.trim() &&
      patch.tokenId.trim() !== this.config.tokenId
    ) {
      await this.selectToken({
        tokenId: patch.tokenId,
        tokenSymbol: patch.tokenSymbol,
        tokenName: patch.tokenName,
        speedMode: patch.speedMode,
      });
    }

    const requestedMode: CatapultMode =
      patch.mode === 'live' && getServerApiKey()
        ? 'live'
        : patch.mode === 'live'
        ? 'paper'
        : patch.mode || this.config.mode;

    if (patch.mode === 'live' && !getServerApiKey()) {
      this.appendLog(
        'warning',
        'Fallback ke Paper',
        'CATAPULT_API_KEY belum diset di environment server. Menjalankan mode Paper.'
      );
    }

    const cap = getCapForSpeedMode(this.config.speedMode);
    const requestedLev = Number(patch.leverage ?? this.config.leverage);
    const clampedLev =
      !requestedLev || requestedLev <= 0
        ? cap
        : Math.min(cap, Math.max(1, Math.round(requestedLev)));

    this.config = {
      ...this.config,
      maxLeverage: cap,
      collateralUsdt: Math.max(
        1,
        Math.min(5000, Number(patch.collateralUsdt ?? this.config.collateralUsdt))
      ),
      leverage: clampedLev,
      tpPct: Math.max(
        2.1,
        Math.min(500, Number(patch.tpPct ?? this.config.tpPct))
      ),
      slPct: Math.max(
        5,
        Math.min(95, Number(patch.slPct ?? this.config.slPct))
      ),
      recoveryFactor: Math.max(
        1,
        Math.min(3, Number(patch.recoveryFactor ?? this.config.recoveryFactor))
      ),
      maxRecovery: Math.max(
        1,
        Math.min(16, Number(patch.maxRecovery ?? this.config.maxRecovery))
      ),
      cooldownMs: Math.max(
        1500,
        Math.min(60_000, Number(patch.cooldownMs ?? this.config.cooldownMs))
      ),
      maxNotionalUsdt: Math.max(
        100,
        Math.min(
          20000,
          Number(patch.maxNotionalUsdt ?? this.config.maxNotionalUsdt)
        )
      ),
      mode: requestedMode,
    };

    this.running = true;
    if (this.config.mode === 'live') {
      await this.startLiveWs();
    } else {
      this.startPaperStream();
    }
    return this.getState();
  }

  public stop(): CatapultSniperState {
    this.running = false;
    this.stopStreams();
    this.appendLog(
      'info',
      'Bot Dihentikan',
      'Sniper mean-reversion dihentikan oleh pengguna.'
    );
    return this.getState();
  }

  public resetStats(): CatapultSniperState {
    if (this.running) {
      this.stop();
    }
    this.position = null;
    this.ticks = [];
    this.trades = [];
    this.recoveryMultiplier = 1;
    this.paperBalanceUsdt = 1000;
    this.lastDir = 0;
    this.basePrice = 0;
    this.lastPrice = 0;
    this.coolUntil = 0;
    this.appendLog(
      'info',
      'Reset Sesi',
      'Statistik, buffer tick, dan multiplier direset ke 1.00x.'
    );
    return this.getState();
  }

  public async runIntrospection(): Promise<CatapultSniperState> {
    try {
      const data = await this.gql(Q_INTROSPECT, {}, false);
      const formatted = JSON.stringify(data, null, 2);
      this.introspectionResult = formatted;
      this.appendLog(
        'success',
        'Introspection OK',
        'Schema GraphQL Catapult berhasil diambil dari public-api.catapult.trade.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Introspection gagal';
      this.introspectionResult = `Error: ${msg}`;
      this.appendLog('warning', 'Introspection Gagal', msg);
    }
    return this.getState();
  }

  public getState(): CatapultSniperState {
    const wins = this.trades.filter((t) => t.netPnlUsdt > 0).length;
    const losses = this.trades.length - wins;
    const netPnlUsdt = Number(
      this.trades.reduce((acc, t) => acc + t.netPnlUsdt, 0).toFixed(2)
    );
    const totalVolumeUsdt = Number(
      this.trades.reduce((acc, t) => acc + t.notionalUsdt, 0).toFixed(2)
    );

    return {
      running: this.running,
      wsStatus: this.wsStatus,
      hasServerApiKey: Boolean(getServerApiKey()),
      config: { ...this.config },
      balanceUsdt: this.balanceUsdt,
      inPositionsUsdt: this.inPositionsUsdt,
      paperBalanceUsdt: this.paperBalanceUsdt,
      recoveryMultiplier: this.recoveryMultiplier,
      lastDir: this.lastDir,
      basePrice: this.basePrice,
      lastPrice: this.lastPrice,
      cooldownRemainingMs: Math.max(0, this.coolUntil - Date.now()),
      mutationsLastMinute: this.pruneMutations(),
      position: this.position ? { ...this.position } : null,
      ticks: this.ticks.slice(-120),
      trades: this.trades.slice(0, 40),
      logs: this.logs.slice(0, 40),
      tokens: this.tokens,
      tokensSource: this.tokensSource,
      stats: {
        totalTrades: this.trades.length,
        wins,
        losses,
        netPnlUsdt,
        totalVolumeUsdt,
      },
      introspectionResult: this.introspectionResult,
    };
  }
}

export const catapultSniper = new CatapultSniperEngine();
