import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ChevronRight,
  Loader2,
  Play,
  RotateCcw,
  SearchCode,
  Square,
  XCircle,
} from 'lucide-react';
import {
  SPEED_MODE_LEVERAGE_CAPS,
  type CatapultConfig,
  type CatapultMode,
  type CatapultSniperState,
  type CatapultSpeedMode,
  type CatapultTickPoint,
} from '../types/catapult';

interface CatapultSniperPanelProps {
  state: CatapultSniperState | null;
  loading: boolean;
  onStart: (config: Partial<CatapultConfig>) => Promise<void>;
  onStop: () => Promise<void>;
  onClosePosition: () => Promise<void>;
  onReset: () => Promise<void>;
  onIntrospect: () => Promise<void>;
  onSelectToken: (token: {
    tokenId: string;
    tokenSymbol?: string;
    tokenName?: string;
    speedMode?: CatapultSpeedMode;
    price?: number;
  }) => Promise<void>;
  onOpenTokenCatalog: () => void;
}

const ALL_PRESETS = [1, 2, 3, 4, 5, 10, 15, 20, 25, 40, 50, 75, 100, 125];

const TickBaselineChart: React.FC<{
  ticks: CatapultTickPoint[];
  entryPrice?: number;
  positionSide?: 'LONG' | 'SHORT';
}> = ({ ticks, entryPrice, positionSide }) => {
  const width = 760;
  const height = 220;
  const padX = 12;
  const padY = 18;

  const geometry = useMemo(() => {
    if (ticks.length < 2) return null;
    const values: number[] = [];
    for (const pt of ticks) {
      values.push(pt.p, pt.base, pt.base * 1.0015, pt.base * 0.9985);
    }
    if (entryPrice && entryPrice > 0) values.push(entryPrice);

    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const span = Math.max(maxVal - minVal, minVal * 0.0008, 0.00001);
    const yMin = minVal - span * 0.08;
    const yMax = maxVal + span * 0.08;
    const ySpan = yMax - yMin;

    const toX = (idx: number) =>
      padX + (idx / Math.max(1, ticks.length - 1)) * (width - padX * 2);
    const toY = (v: number) =>
      height - padY - ((v - yMin) / ySpan) * (height - padY * 2);

    const pricePath = ticks
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(pt.p).toFixed(1)}`)
      .join(' ');
    const basePath = ticks
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(pt.base).toFixed(1)}`)
      .join(' ');
    const upperPath = ticks
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(pt.base * 1.0015).toFixed(1)}`
      )
      .join(' ');
    const lowerPath = ticks
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(pt.base * 0.9985).toFixed(1)}`
      )
      .join(' ');

    const lastPt = ticks[ticks.length - 1];
    return {
      pricePath,
      basePath,
      upperPath,
      lowerPath,
      lastX: toX(ticks.length - 1),
      lastY: toY(lastPt.p),
      entryY: entryPrice ? toY(entryPrice) : null,
      yMin,
      yMax,
    };
  }, [ticks, entryPrice]);

  if (!geometry) {
    return (
      <div className="flex h-[220px] items-center justify-center rounded-lg border border-slate-800/80 bg-[#090B0E] text-xs text-slate-500">
        Klik <strong className="mx-1 text-slate-300">Mulai Sniper</strong> untuk mengalirkan tick harga dan menghitung baseline 120-tick.
      </div>
    );
  }

  return (
    <div className="relative rounded-lg border border-slate-800/80 bg-[#090B0E] p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3 bg-[#A3E635]" aria-hidden="true" />
            <span>Harga Tick</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3 bg-sky-400" aria-hidden="true" />
            <span>Baseline 120-Tick</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3 border-t border-dashed border-slate-500" aria-hidden="true" />
            <span>Trigger ±0.15%</span>
          </span>
        </div>
        <span className="font-mono tabular-nums text-slate-500">
          Range {geometry.yMin.toFixed(4)} – {geometry.yMax.toFixed(4)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[182px] w-full overflow-visible"
        role="img"
        aria-label="Grafik harga tick Catapult dan baseline 120-tick"
      >
        {[0.25, 0.5, 0.75].map((frac) => {
          const y = padY + frac * (height - padY * 2);
          return (
            <line
              key={frac}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="rgba(148,163,184,0.08)"
              strokeWidth="1"
            />
          );
        })}

        <path
          d={geometry.upperPath}
          fill="none"
          stroke="rgba(245,158,11,0.4)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <path
          d={geometry.lowerPath}
          fill="none"
          stroke="rgba(16,185,129,0.4)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <path d={geometry.basePath} fill="none" stroke="#38BDF8" strokeWidth="1.5" />

        {geometry.entryY !== null && (
          <line
            x1={padX}
            x2={width - padX}
            y1={geometry.entryY}
            y2={geometry.entryY}
            stroke={positionSide === 'LONG' ? '#10B981' : '#F59E0B'}
            strokeWidth="1.25"
            strokeDasharray="3 3"
          />
        )}

        <path
          d={geometry.pricePath}
          fill="none"
          stroke="#A3E635"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx={geometry.lastX} cy={geometry.lastY} r="3.5" fill="#A3E635" />
      </svg>
    </div>
  );
};

export const CatapultSniperPanel: React.FC<CatapultSniperPanelProps> = ({
  state,
  loading,
  onStart,
  onStop,
  onClosePosition,
  onReset,
  onIntrospect,
  onSelectToken,
  onOpenTokenCatalog,
}) => {
  const [collateralUsdt, setCollateralUsdt] = useState(25);
  const [leverage, setLeverage] = useState(40);
  const [tpPct, setTpPct] = useState(4);
  const [slPct, setSlPct] = useState(70);
  const [recoveryFactor, setRecoveryFactor] = useState(1.8);
  const [maxNotionalUsdt, setMaxNotionalUsdt] = useState(20000);
  const [mode, setMode] = useState<CatapultMode>('paper');
  const [syncedTokenId, setSyncedTokenId] = useState<string | null>(null);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'trades' | 'logs'>('trades');

  // Sync form defaults on initial load and whenever active token changes
  useEffect(() => {
    if (state && state.config.tokenId !== syncedTokenId) {
      setCollateralUsdt(state.config.collateralUsdt);
      setLeverage(state.config.leverage);
      setTpPct(state.config.tpPct);
      setSlPct(state.config.slPct);
      setRecoveryFactor(state.config.recoveryFactor);
      setMaxNotionalUsdt(state.config.maxNotionalUsdt);
      setMode(state.config.mode);
      setSyncedTokenId(state.config.tokenId);
    }
  }, [state, syncedTokenId]);

  const isRunning = Boolean(state?.running);
  const hasPosition = Boolean(state?.position);
  const wsConnected =
    state?.wsStatus === 'connected' || state?.wsStatus === 'paper_stream';

  const speedMode: CatapultSpeedMode = state?.config.speedMode || 'FAST';
  const maxCap = SPEED_MODE_LEVERAGE_CAPS[speedMode] || 5;

  const validPresets = useMemo(
    () => ALL_PRESETS.filter((p) => p <= maxCap),
    [maxCap]
  );

  const effectiveLev = Math.min(maxCap, Math.max(1, leverage));
  const rawOrderCollat = collateralUsdt * (state?.recoveryMultiplier ?? 1);
  const cappedOrderCollat = Math.min(
    rawOrderCollat,
    maxNotionalUsdt / Math.max(1, effectiveLev)
  );
  const cappedNotional = cappedOrderCollat * effectiveLev;
  const isNotionalCapped = rawOrderCollat * effectiveLev > maxNotionalUsdt;

  const deviationPct =
    state && state.basePrice > 0 && state.lastPrice > 0
      ? ((state.lastPrice - state.basePrice) / state.basePrice) * 100
      : 0;

  const winRate =
    state && state.stats.totalTrades > 0
      ? Math.round((state.stats.wins / state.stats.totalTrades) * 100)
      : 0;

  const runAction = async (key: string, fn: () => Promise<void>) => {
    setError(null);
    setBusyAction(key);
    try {
      await fn();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menjalankan aksi Catapult.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <section className="py-8 border-b border-slate-800/80">
      {/* Top Hero Header + Summary KPIs */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>Catapult Synthetic Markets</span>
            <span aria-hidden="true">·</span>
            <span>SpeedMode {speedMode} (Maks {maxCap}x)</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                state?.hasServerApiKey ? 'text-emerald-400' : 'text-amber-300'
              }
            >
              {state?.hasServerApiKey
                ? 'API Key Server Aktif'
                : 'Mode Paper Aktif (Set CATAPULT_API_KEY di Secrets untuk Live)'}
            </span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
            {state?.config.tokenSymbol || 'SOL'} ·{' '}
            <span className="text-slate-400 font-semibold">
              {state?.config.tokenName || 'Solana Fast Synthetic'}
            </span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-400">
            Tunggu spike ±0.25% &amp; deviasi ±0.15% dari baseline 120-tick lalu entry berlawanan arah. Leverage dikunci sesuai speedMode token ({speedMode}: maks {maxCap}x), TP {tpPct}% (di atas fee 2%), SL {slPct}%, recovery {recoveryFactor}x (maks 8x).
          </p>
        </div>

        <div className="grid grid-cols-2 gap-6 border-t border-slate-800/80 pt-4 sm:grid-cols-4 lg:border-t-0 lg:pt-0">
          <div>
            <div className="text-xs text-slate-400">Status Stream</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-slate-100">
              {wsConnected && (
                <span
                  className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"
                  aria-hidden="true"
                />
              )}
              <span>
                {state?.wsStatus === 'connected'
                  ? 'WS Live'
                  : state?.wsStatus === 'paper_stream'
                  ? 'Paper Feed'
                  : state?.wsStatus === 'connecting'
                  ? 'Menghubungkan'
                  : 'Siaga'}
              </span>
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-400">
              {mode === 'live' ? 'Saldo Catapult' : 'Saldo Paper'}
            </div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-100">
              $
              {mode === 'live'
                ? (state?.balanceUsdt ?? 0).toFixed(2)
                : (state?.paperBalanceUsdt ?? 1000).toFixed(2)}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-400">Recovery &amp; Win Rate</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-100">
              {(state?.recoveryMultiplier ?? 1).toFixed(2)}x · {winRate}%
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-400">Net PnL Bersih</div>
            <div
              className={`mt-0.5 font-mono text-lg font-semibold tabular-nums ${
                (state?.stats.netPnlUsdt ?? 0) >= 0
                  ? 'text-emerald-400'
                  : 'text-red-400'
              }`}
            >
              {(state?.stats.netPnlUsdt ?? 0) >= 0 ? '+' : '-'}$
              {Math.abs(state?.stats.netPnlUsdt ?? 0).toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      {/* Control Form: Token Selector + SpeedMode Leverage Cap + Risk Guards */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isRunning) {
            void runAction('stop', onStop);
          } else {
            void runAction('start', () =>
              onStart({
                tokenId: state?.config.tokenId,
                collateralUsdt,
                leverage: effectiveLev,
                tpPct,
                slPct,
                recoveryFactor,
                maxNotionalUsdt,
                mode,
              })
            );
          }
        }}
        className="mt-6 space-y-4 rounded-xl border border-slate-800 bg-[#11141B] p-4"
      >
        {/* Row 1: Token Picker, Mode, Collateral, Start CTA */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-5">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-slate-400">
              <label htmlFor="catapult-token-select">Token Market Catapult</label>
              <button
                type="button"
                onClick={onOpenTokenCatalog}
                className="inline-flex items-center gap-0.5 text-[#A3E635] hover:underline"
              >
                <span>Jelajahi Semua Token</span>
                <ChevronRight className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
            <select
              id="catapult-token-select"
              value={state?.config.tokenId || ''}
              disabled={isRunning}
              onChange={(e) => {
                const chosen = state?.tokens.find((t) => t.id === e.target.value);
                if (chosen) {
                  void runAction('select-token', () =>
                    onSelectToken({
                      tokenId: chosen.id,
                      tokenSymbol: chosen.symbol,
                      tokenName: chosen.name,
                      speedMode: chosen.speedMode,
                      price: chosen.price,
                    })
                  );
                }
              }}
              className="w-full rounded-lg border border-slate-800 bg-[#090B0E] px-3 py-2 text-xs text-slate-200 focus:border-[#A3E635] focus:outline-none disabled:opacity-60"
            >
              {(state?.tokens ?? []).map((tok) => (
                <option key={tok.id} value={tok.id}>
                  {tok.symbol} — {tok.name} ({tok.speedMode} · Maks{' '}
                  {SPEED_MODE_LEVERAGE_CAPS[tok.speedMode]}x)
                </option>
              ))}
              {state &&
                !state.tokens.some((t) => t.id === state.config.tokenId) && (
                  <option value={state.config.tokenId}>
                    {state.config.tokenSymbol} — {state.config.tokenId} ({speedMode} · Maks {maxCap}x)
                  </option>
                )}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="catapult-mode"
              className="mb-1.5 block text-[11px] font-medium text-slate-400"
            >
              Mode Eksekusi
            </label>
            <select
              id="catapult-mode"
              value={mode}
              disabled={isRunning}
              onChange={(e) => setMode(e.target.value as CatapultMode)}
              className="w-full rounded-lg border border-slate-800 bg-[#090B0E] px-3 py-2 text-xs text-slate-200 focus:border-[#A3E635] focus:outline-none disabled:opacity-60"
            >
              <option value="paper">Paper / Dry-Run</option>
              <option value="live" disabled={!state?.hasServerApiKey}>
                Live API {!state?.hasServerApiKey ? '(Butuh Env Key)' : ''}
              </option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="catapult-collateral"
              className="mb-1.5 block text-[11px] font-medium text-slate-400"
            >
              Collateral Dasar (USDT)
            </label>
            <input
              id="catapult-collateral"
              type="number"
              min={1}
              max={5000}
              step={1}
              value={collateralUsdt}
              disabled={isRunning}
              onChange={(e) => setCollateralUsdt(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-800 bg-[#090B0E] px-3 py-2 font-mono text-xs tabular-nums text-slate-200 focus:border-[#A3E635] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="lg:col-span-3 flex items-end gap-2">
            <button
              type="submit"
              disabled={loading || busyAction === 'start' || busyAction === 'stop'}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                isRunning
                  ? 'border border-red-500/50 bg-red-500/15 text-red-200 hover:bg-red-500/25'
                  : 'bg-[#A3E635] text-[#090B0E] hover:bg-[#BEF264]'
              }`}
            >
              {busyAction === 'start' || busyAction === 'stop' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : isRunning ? (
                <Square className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>{isRunning ? 'Hentikan Sniper' : 'Mulai Sniper'}</span>
            </button>
          </div>
        </div>

        {/* Row 2: SpeedMode-Locked Leverage Picker */}
        <div className="border-t border-slate-800/80 pt-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-slate-300">
                Leverage ({speedMode}):
              </span>
              <span className="font-mono font-semibold text-[#A3E635] tabular-nums">
                {effectiveLev}x
              </span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                (leverageX10: {Math.round(effectiveLev * 10)})
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-[11px] text-slate-400">
                Batas SpeedMode {speedMode}: maks {maxCap}x
              </span>
            </div>

            <div className="font-mono text-[11px] tabular-nums text-slate-400">
              Order Aktual:{' '}
              <strong className="text-slate-200">
                ${cappedOrderCollat.toFixed(2)}
              </strong>{' '}
              × {effectiveLev}x ={' '}
              <strong className="text-slate-200">
                ${cappedNotional.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </strong>
              {isNotionalCapped && (
                <span className="ml-1.5 text-amber-300">
                  (dibatasi Max Notional ${maxNotionalUsdt.toLocaleString('en-US')})
                </span>
              )}
            </div>
          </div>

          <div className="mt-2.5 flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex flex-wrap items-center gap-1.5">
              {validPresets.map((levOpt) => {
                const active = effectiveLev === levOpt;
                return (
                  <button
                    key={levOpt}
                    type="button"
                    disabled={isRunning}
                    onClick={() => setLeverage(levOpt)}
                    className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                      active
                        ? 'bg-[#A3E635] text-[#090B0E] font-semibold'
                        : 'border border-slate-800 bg-[#090B0E] text-slate-300 hover:border-slate-700 hover:text-slate-100'
                    }`}
                  >
                    {levOpt}x
                  </button>
                );
              })}
            </div>

            <div className="flex flex-1 items-center gap-3">
              <input
                type="range"
                min={1}
                max={maxCap}
                step={1}
                disabled={isRunning}
                value={effectiveLev}
                onChange={(e) => setLeverage(Number(e.target.value))}
                aria-label="Slider leverage Catapult sesuai speed mode"
                className="h-1.5 flex-1 cursor-pointer accent-[#A3E635] disabled:opacity-50"
              />
              <label className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#090B0E] px-2.5 py-1 text-[11px] text-slate-400">
                <span>Custom x</span>
                <input
                  type="number"
                  min={1}
                  max={maxCap}
                  step={1}
                  disabled={isRunning}
                  value={effectiveLev}
                  onChange={(e) => {
                    const v = Math.max(
                      1,
                      Math.min(maxCap, Math.round(Number(e.target.value) || 1))
                    );
                    setLeverage(v);
                  }}
                  className="w-14 bg-transparent text-right font-mono tabular-nums text-slate-200 focus:outline-none disabled:opacity-60"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Row 3: TP / SL / Recovery / Notional Guard + Utility Actions */}
        <div className="flex flex-col gap-3 border-t border-slate-800/80 pt-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#090B0E] px-2.5 py-1.5 text-[11px] text-slate-400">
              <span>TP %</span>
              <input
                type="number"
                min={2.1}
                max={500}
                step={0.5}
                value={tpPct}
                disabled={isRunning}
                onChange={(e) => setTpPct(Number(e.target.value))}
                className="w-14 bg-transparent text-right font-mono tabular-nums text-slate-200 focus:outline-none disabled:opacity-60"
              />
            </label>

            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#090B0E] px-2.5 py-1.5 text-[11px] text-slate-400">
              <span>SL %</span>
              <input
                type="number"
                min={5}
                max={95}
                step={5}
                value={slPct}
                disabled={isRunning}
                onChange={(e) => setSlPct(Number(e.target.value))}
                className="w-14 bg-transparent text-right font-mono tabular-nums text-slate-200 focus:outline-none disabled:opacity-60"
              />
            </label>

            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#090B0E] px-2.5 py-1.5 text-[11px] text-slate-400">
              <span>Recovery</span>
              <input
                type="number"
                min={1}
                max={3}
                step={0.1}
                value={recoveryFactor}
                disabled={isRunning}
                onChange={(e) => setRecoveryFactor(Number(e.target.value))}
                className="w-14 bg-transparent text-right font-mono tabular-nums text-slate-200 focus:outline-none disabled:opacity-60"
              />
            </label>

            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#090B0E] px-2.5 py-1.5 text-[11px] text-slate-400">
              <span>Max Notional</span>
              <input
                type="number"
                min={100}
                max={20000}
                step={500}
                value={maxNotionalUsdt}
                disabled={isRunning}
                onChange={(e) => setMaxNotionalUsdt(Number(e.target.value))}
                className="w-16 bg-transparent text-right font-mono tabular-nums text-slate-200 focus:outline-none disabled:opacity-60"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!hasPosition || busyAction === 'close'}
              onClick={() => void runAction('close', onClosePosition)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <XCircle className="h-3.5 w-3.5" />
              <span>Tutup Posisi</span>
            </button>

            <button
              type="button"
              disabled={busyAction === 'introspect'}
              onClick={() => void runAction('introspect', onIntrospect)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0C0F14] px-3 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {busyAction === 'introspect' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <SearchCode className="h-3.5 w-3.5" />
              )}
              <span>Cek Schema Catapult</span>
            </button>

            <button
              type="button"
              disabled={busyAction === 'reset'}
              onClick={() => void runAction('reset', onReset)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0C0F14] px-3 py-1.5 text-[11px] font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Live Telemetry Grid: Chart + Active Position */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-[#11141B] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Activity className="h-4 w-4 text-[#A3E635]" aria-hidden="true" />
              <span className="font-medium">
                {state?.config.tokenSymbol || 'SOL'} ({speedMode}) · Feed Tick &amp; Baseline 120-Tick
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="font-mono tabular-nums text-slate-400">
                Buffer {state?.ticks.length ?? 0}/120
              </span>
            </div>

            <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
              <span className="text-slate-400">
                Harga:{' '}
                <strong className="text-slate-100">
                  {(state?.lastPrice ?? 0) > 0 ? state?.lastPrice : '—'}
                </strong>
              </span>
              <span className="text-slate-400">
                Base:{' '}
                <strong className="text-sky-400">
                  {(state?.basePrice ?? 0) > 0 ? state?.basePrice : '—'}
                </strong>
              </span>
              <span
                className={
                  deviationPct <= -0.15
                    ? 'text-emerald-400'
                    : deviationPct >= 0.15
                    ? 'text-amber-300'
                    : 'text-slate-400'
                }
              >
                {deviationPct >= 0 ? '+' : ''}
                {deviationPct.toFixed(3)}%
              </span>
            </div>
          </div>

          <TickBaselineChart
            ticks={state?.ticks ?? []}
            entryPrice={state?.position?.entryPrice}
            positionSide={state?.position?.side}
          />
        </div>

        {/* Active Position & Guardrail Panel */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#11141B] p-4">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">Posisi Terbuka</span>
              <span className="font-mono tabular-nums text-[11px] text-slate-400">
                Mutasi {state?.mutationsLastMinute ?? 0}/60 per menit
              </span>
            </div>

            {state?.position ? (
              <div className="mt-4 space-y-3">
                <div className="flex items-baseline justify-between border-b border-slate-800/80 pb-3">
                  <div>
                    <div
                      className={`font-mono text-lg font-bold ${
                        state.position.side === 'LONG'
                          ? 'text-emerald-400'
                          : 'text-amber-300'
                      }`}
                    >
                      {state.position.side} {state.config.tokenSymbol}
                    </div>
                    <div className="font-mono text-xs tabular-nums text-slate-400">
                      Entry @ {state.position.entryPrice}
                    </div>
                  </div>

                  <div className="text-right">
                    <div
                      className={`font-mono text-xl font-bold tabular-nums ${
                        state.position.currentPnlPct >= 0
                          ? 'text-emerald-400'
                          : 'text-red-400'
                      }`}
                    >
                      {state.position.currentPnlPct >= 0 ? '+' : ''}
                      {state.position.currentPnlPct.toFixed(2)}%
                    </div>
                    <div className="font-mono text-xs tabular-nums text-slate-400">
                      {state.position.currentPnlUsdt >= 0 ? '+' : '-'}$
                      {Math.abs(state.position.currentPnlUsdt).toFixed(2)} kotor
                    </div>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-y-2.5 text-xs">
                  <dt className="text-slate-400">Collateral</dt>
                  <dd className="text-right font-mono tabular-nums text-slate-200">
                    ${state.position.collateralUsdt.toFixed(2)}
                  </dd>
                  <dt className="text-slate-400">Leverage</dt>
                  <dd className="text-right font-mono tabular-nums text-slate-200">
                    {state.position.leverage}x ({speedMode})
                  </dd>
                  <dt className="text-slate-400">Notional</dt>
                  <dd className="text-right font-mono tabular-nums text-slate-200">
                    ${state.position.notionalUsdt.toLocaleString('en-US')}
                  </dd>
                  <dt className="text-slate-400">Target TP / SL</dt>
                  <dd className="text-right font-mono tabular-nums text-slate-200">
                    +{tpPct}% / -{slPct}%
                  </dd>
                </dl>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 border-b border-slate-800/80 pb-4 text-xs text-slate-400">
                <p>
                  {isRunning
                    ? (state?.ticks.length ?? 0) < 30
                      ? `Mengumpulkan warm-up ticks (${state?.ticks.length ?? 0}/30)...`
                      : 'Memantau spike > ±0.25% dan deviasi ±0.15% dari baseline.'
                    : 'Tidak ada posisi aktif.'}
                </p>
                <div className="font-mono text-[11px] tabular-nums text-slate-300">
                  Order Berikutnya: ${cappedOrderCollat.toFixed(2)} ({effectiveLev}x · maks {maxCap}x)
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-3 text-[11px]">
            <div>
              <div className="text-slate-500">Arah Spike Terakhir</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-200">
                {state?.lastDir === -1
                  ? 'TURUN (-1 -> Long)'
                  : state?.lastDir === 1
                  ? 'NAIK (+1 -> Short)'
                  : 'NETRAL (0)'}
              </div>
            </div>
            <div className="text-right">
              <div className="text-slate-500">Cooldown Trade</div>
              <div className="mt-0.5 font-mono tabular-nums font-semibold text-slate-200">
                {state && state.cooldownRemainingMs > 0
                  ? `${(state.cooldownRemainingMs / 1000).toFixed(1)}s`
                  : 'Siap (1.5s)'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Tabs: Trades & Logs */}
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-[#11141B]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-5 py-2.5">
          <div className="flex items-center gap-1 rounded-lg bg-[#090B0E] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('trades')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'trades'
                  ? 'bg-[#191E29] text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Riwayat Trade ({state?.trades.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('logs')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'logs'
                  ? 'bg-[#191E29] text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Log Sniper ({state?.logs.length ?? 0})
            </button>
          </div>

          <div className="text-[11px] font-mono tabular-nums text-slate-400">
            Total Volume $
            {state?.stats.totalVolumeUsdt.toLocaleString('en-US', {
              minimumFractionDigits: 2,
            }) ?? '0.00'}{' '}
            · W/L {state?.stats.wins ?? 0}/{state?.stats.losses ?? 0}
          </div>
        </div>

        {activeTab === 'trades' ? (
          !state || state.trades.length === 0 ? (
            <div className="px-6 py-8 text-center text-xs text-slate-400">
              Belum ada trade sniper yang ditutup. Klik <strong>Mulai Sniper</strong> untuk mulai memantau spike &amp; mengeksekusi trade otomatis.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800/80 text-slate-400">
                    <th className="py-2.5 pl-5 pr-3 font-medium">Waktu</th>
                    <th className="px-3 py-2.5 font-medium">Token</th>
                    <th className="px-3 py-2.5 font-medium">Side</th>
                    <th className="px-3 py-2.5 font-medium text-right">Lev</th>
                    <th className="px-3 py-2.5 font-medium text-right">Entry</th>
                    <th className="px-3 py-2.5 font-medium text-right">Exit</th>
                    <th className="px-3 py-2.5 font-medium text-right">Collat</th>
                    <th className="px-3 py-2.5 font-medium text-right">Alasan</th>
                    <th className="px-3 py-2.5 font-medium text-right">Net PnL</th>
                    <th className="py-2.5 pl-3 pr-5 text-right font-medium">Next Rec</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {state.trades.map((tr) => (
                    <tr key={tr.id} className="hover:bg-[#141821]">
                      <td className="py-2.5 pl-5 pr-3 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        {new Date(tr.timestamp).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-slate-200 whitespace-nowrap">
                        {tr.tokenSymbol}
                      </td>
                      <td
                        className={`px-3 py-2.5 font-mono font-semibold whitespace-nowrap ${
                          tr.side === 'LONG' ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {tr.side}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-300">
                        {tr.leverage}x
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-300">
                        {tr.entryPrice}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-300">
                        {tr.exitPrice}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200">
                        ${tr.collateralUsdt.toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-300 uppercase">
                        {tr.reason}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-mono tabular-nums font-semibold ${
                          tr.netPnlUsdt >= 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {tr.netPnlUsdt >= 0 ? '+' : '-'}$
                        {Math.abs(tr.netPnlUsdt).toFixed(2)}
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right font-mono tabular-nums text-slate-300">
                        {tr.recoveryAfter.toFixed(2)}x
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="max-h-72 divide-y divide-slate-800/70 overflow-y-auto text-xs">
            {(state?.logs ?? []).map((log) => (
              <div
                key={log.id}
                className="flex flex-col gap-1 px-5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono tabular-nums text-[11px] text-slate-500 whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                  <span
                    className={`font-mono text-[11px] font-semibold whitespace-nowrap ${
                      log.level === 'success'
                        ? 'text-emerald-400'
                        : log.level === 'warning'
                        ? 'text-amber-300'
                        : log.level === 'error'
                        ? 'text-red-400'
                        : 'text-sky-400'
                    }`}
                  >
                    {log.event}
                  </span>
                  <span className="text-slate-300">{log.detail}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
