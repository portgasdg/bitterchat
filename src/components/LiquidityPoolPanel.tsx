import React, { useState } from 'react';
import {
  Droplets,
  ExternalLink,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { LiquidityPosition, WalletState } from '../types/airdrop';

interface LiquidityPoolPanelProps {
  positions: LiquidityPosition[];
  totalLiquidityUsd: number;
  totalLpFeesUsd: number;
  wallet: WalletState | null;
  onAddLiquidity: (params: {
    chainId: number;
    poolName: string;
    dexName: string;
    amountEth: number;
    autoCompound: boolean;
    onchain: boolean;
  }) => Promise<void>;
  onCompoundNow: (id: string) => Promise<void>;
  onTogglePosition: (id: string) => Promise<void>;
  onRemovePosition: (id: string) => Promise<void>;
  onOpenWalletModal: () => void;
}

const POOL_PRESETS = [
  {
    id: 'sepolia_uni',
    chainId: 11155111,
    poolName: 'ETH / USDC',
    dexName: 'Uniswap V2 Sepolia',
    networkName: 'Ethereum Sepolia',
    apr: '26.8%',
  },
  {
    id: 'base_sepolia_lp',
    chainId: 84532,
    poolName: 'WETH / USDC',
    dexName: 'BaseSwap Sepolia',
    networkName: 'Base Sepolia',
    apr: '34.5%',
  },
  {
    id: 'arb_sepolia_lp',
    chainId: 421614,
    poolName: 'ETH / ARB',
    dexName: 'Camelot Testnet',
    networkName: 'Arbitrum Sepolia',
    apr: '29.2%',
  },
  {
    id: 'op_sepolia_lp',
    chainId: 11155420,
    poolName: 'ETH / OP',
    dexName: 'Velodrome Sepolia',
    networkName: 'Optimism Sepolia',
    apr: '26.8%',
  },
];

export const LiquidityPoolPanel: React.FC<LiquidityPoolPanelProps> = ({
  positions,
  totalLiquidityUsd,
  totalLpFeesUsd,
  wallet,
  onAddLiquidity,
  onCompoundNow,
  onTogglePosition,
  onRemovePosition,
  onOpenWalletModal,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState(POOL_PRESETS[0].id);
  const [amountEth, setAmountEth] = useState(0.01);
  const [autoCompound, setAutoCompound] = useState(true);
  const [submittingMode, setSubmittingMode] = useState<'auto' | 'onchain' | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedPreset =
    POOL_PRESETS.find((p) => p.id === selectedPresetId) || POOL_PRESETS[0];

  const handleSubmit = async (onchain: boolean) => {
    setErrorMsg(null);
    if (onchain && !wallet?.isConnected) {
      onOpenWalletModal();
      return;
    }
    setSubmittingMode(onchain ? 'onchain' : 'auto');
    try {
      await onAddLiquidity({
        chainId: selectedPreset.chainId,
        poolName: selectedPreset.poolName,
        dexName: selectedPreset.dexName,
        amountEth,
        autoCompound,
        onchain,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menambahkan likuiditas.'
      );
    } finally {
      setSubmittingMode(null);
    }
  };

  return (
    <section className="py-8 border-b border-slate-800/80">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Liquidity Provider (LP) Farming</span>
            <span aria-hidden="true">·</span>
            <span>Auto-Compound Fee &amp; Poin Airdrop LP</span>
          </div>
          <h2 className="mt-1 font-display text-xl font-semibold text-slate-100">
            Add Liquidity &amp; Pool Farming Testnet
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Tambah likuiditas ke pool DEX testnet (Uniswap, BaseSwap, Camelot, Velodrome) untuk panen fee pool otomatis dan memenuhi kriteria airdrop LP.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-6 border-t border-slate-800/80 pt-4 lg:border-t-0 lg:pt-0">
          <div>
            <div className="text-xs text-slate-400">Pool Aktif</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-100">
              {positions.filter((p) => p.status === 'active').length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Likuiditas (TVL)</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-100">
              ${totalLiquidityUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Fee Terkumpul</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#A3E635]">
              +${totalLpFeesUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>
      </div>

      {/* Add Liquidity Controls */}
      <div className="mt-5 rounded-xl border border-slate-800 bg-[#11141B] p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-4">
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Pilih Pool &amp; DEX Testnet
            </label>
            <select
              value={selectedPresetId}
              onChange={(e) => setSelectedPresetId(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-[#090B0E] px-3 py-2 text-xs text-slate-200 focus:border-[#A3E635] focus:outline-none"
            >
              {POOL_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.poolName} · {p.dexName} (Est. APR {p.apr})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Nominal Sisi ETH
            </label>
            <select
              value={amountEth}
              onChange={(e) => setAmountEth(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-800 bg-[#090B0E] px-3 py-2 font-mono text-xs text-slate-200 focus:border-[#A3E635] focus:outline-none"
            >
              <option value={0.002}>0.002 ETH</option>
              <option value={0.005}>0.005 ETH</option>
              <option value={0.01}>0.010 ETH</option>
              <option value={0.05}>0.050 ETH</option>
            </select>
          </div>

          <div className="lg:col-span-2 flex items-center pb-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={autoCompound}
                onChange={(e) => setAutoCompound(e.target.checked)}
                className="h-4 w-4 rounded border-slate-700 bg-[#090B0E] accent-[#A3E635]"
              />
              <span>Auto-Compound LP</span>
            </label>
          </div>

          <div className="lg:col-span-4 flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={Boolean(submittingMode)}
              onClick={() => handleSubmit(false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#A3E635] px-4 py-2 text-xs font-semibold text-[#090B0E] hover:bg-[#BEF264] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {submittingMode === 'auto' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Memasang LP...</span>
                </>
              ) : (
                <>
                  <Droplets className="h-3.5 w-3.5" />
                  <span>Add Liquidity Otomatis</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={Boolean(submittingMode)}
              onClick={() => handleSubmit(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#171C26] px-4 py-2 text-xs font-semibold text-slate-100 hover:border-[#A3E635]/60 hover:bg-[#1E2430] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {submittingMode === 'onchain' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Mengirim Tx...</span>
                </>
              ) : (
                <span>Add LP On-Chain (Wallet)</span>
              )}
            </button>
          </div>
        </div>

        {errorMsg && (
          <p className="mt-3 text-xs text-amber-300" role="alert">
            {errorMsg}
          </p>
        )}
      </div>

      {/* Active LP Positions Table */}
      <div className="mt-5 overflow-hidden rounded-xl border border-slate-800 bg-[#11141B]">
        {positions.length === 0 ? (
          <div className="px-6 py-9 text-center text-xs text-slate-400">
            Belum ada posisi liquidity pool. Pilih pasangan pool di atas dan klik <strong className="text-slate-200">Add Liquidity Otomatis</strong> untuk mulai mengumpulkan fee LP &amp; poin airdrop.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800/90 text-slate-400">
                  <th className="py-3 pl-5 pr-3 font-medium">Pool &amp; DEX</th>
                  <th className="px-3 py-3 font-medium">Jaringan</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium text-right">TVL Posisi</th>
                  <th className="px-3 py-3 font-medium text-right">APR</th>
                  <th className="px-3 py-3 font-medium text-right">Fee LP</th>
                  <th className="px-3 py-3 font-medium text-right">Poin LP</th>
                  <th className="px-3 py-3 font-medium">Tx / Mode</th>
                  <th className="py-3 pl-3 pr-5 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {positions.map((pos) => {
                  const isActive = pos.status === 'active';
                  const isBusy = busyId === pos.id;
                  return (
                    <tr key={pos.id} className="hover:bg-[#141821]">
                      <td className="py-3 pl-5 pr-3">
                        <div className="font-medium text-slate-100">
                          {pos.poolName}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {pos.dexName} · {pos.amountEth} ETH
                        </div>
                      </td>

                      <td className="px-3 py-3 text-slate-300 whitespace-nowrap">
                        {pos.networkName}
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${
                            isActive ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {isActive && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            {isActive
                              ? pos.autoCompound
                                ? 'Auto-Compound'
                                : 'Aktif'
                              : 'Dijeda'}
                          </span>
                        </span>
                      </td>

                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-100">
                        ${pos.amountUsd.toFixed(2)}
                      </td>

                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-300">
                        {pos.aprPercent.toFixed(1)}%
                      </td>

                      <td className="px-3 py-3 text-right font-mono tabular-nums text-emerald-400">
                        +${pos.feesEarnedUsd.toFixed(2)}
                      </td>

                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#A3E635]">
                        +{pos.lpPoints}
                      </td>

                      <td className="px-3 py-3 font-mono text-[11px] whitespace-nowrap">
                        {pos.mode === 'onchain' && pos.explorerUrl ? (
                          <a
                            href={pos.explorerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#A3E635] hover:underline"
                          >
                            <span>On-Chain</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-slate-400">Testnet Pool</span>
                        )}
                      </td>

                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyId(pos.id);
                              try {
                                await onCompoundNow(pos.id);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#0C0F14] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`h-3 w-3 ${isBusy ? 'animate-spin' : ''}`}
                            />
                            <span>Compound</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onTogglePosition(pos.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#0C0F14] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-800"
                          >
                            {isActive ? (
                              <>
                                <Pause className="h-3 w-3" />
                                <span>Jeda</span>
                              </>
                            ) : (
                              <>
                                <Play className="h-3 w-3 text-[#A3E635]" />
                                <span>Aktifkan</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onRemovePosition(pos.id)}
                            aria-label={`Tarik LP ${pos.poolName}`}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-red-500/10 hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
