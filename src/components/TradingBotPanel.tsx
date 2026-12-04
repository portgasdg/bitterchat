import React, { useState } from 'react';
import {
  ArrowUpRight,
  ExternalLink,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { TESTNET_NETWORKS } from '../lib/wallets';
import type {
  TradeExecution,
  TradingBot,
  TradingStrategy,
  WalletState,
} from '../types/airdrop';

interface TradingBotPanelProps {
  bots: TradingBot[];
  trades: TradeExecution[];
  liveEthPriceUsd: number;
  totalPnlUsd: number;
  totalVolumeUsd: number;
  wallet: WalletState | null;
  onCreateBot: (params: {
    chainId: number;
    pair: string;
    strategy: TradingStrategy;
    tradeSizeEth: number;
    intervalMinutes: number;
  }) => Promise<void>;
  onToggleBot: (id: string) => Promise<void>;
  onRunBotCycle: (id: string) => Promise<void>;
  onExecuteOnchainSwap: (bot: TradingBot) => Promise<void>;
  onDeleteBot: (id: string) => Promise<void>;
  onOpenWalletModal: () => void;
}

const STRATEGY_LABELS: Record<TradingStrategy, string> = {
  grid: 'Grid Micro-Swap',
  momentum: 'Momentum Scalper',
  dca: 'DCA Volume',
};

export const TradingBotPanel: React.FC<TradingBotPanelProps> = ({
  bots,
  trades,
  liveEthPriceUsd,
  totalPnlUsd,
  totalVolumeUsd,
  wallet,
  onCreateBot,
  onToggleBot,
  onRunBotCycle,
  onExecuteOnchainSwap,
  onDeleteBot,
  onOpenWalletModal,
}) => {
  const [chainId, setChainId] = useState(11155111);
  const [pair, setPair] = useState('ETH / USDC');
  const [strategy, setStrategy] = useState<TradingStrategy>('grid');
  const [tradeSizeEth, setTradeSizeEth] = useState(0.005);
  const [intervalMinutes, setIntervalMinutes] = useState(1);
  const [creating, setCreating] = useState(false);
  const [busyBotId, setBusyBotId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setCreating(true);
    try {
      await onCreateBot({
        chainId,
        pair,
        strategy,
        tradeSizeEth,
        intervalMinutes,
      });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal membuat bot trading.'
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <section className="py-8 border-b border-slate-800/80">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Auto-Trading DEX Testnet</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-200">
              ETH ${liveEthPriceUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <h2 className="mt-1 font-display text-xl font-semibold text-slate-100">
            Bot Trading Otomatis Testnet
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Jalankan strategi Grid, Momentum, atau DCA untuk menghasilkan profit simulasi &amp; volume swap on-chain guna memenuhi syarat airdrop.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-6 border-t border-slate-800/80 pt-4 lg:border-t-0 lg:pt-0">
          <div>
            <div className="text-xs text-slate-400">Bot Aktif</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-100">
              {bots.filter((b) => b.status === 'running').length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Volume Swap</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-100">
              ${totalVolumeUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Profit Bersih</div>
            <div
              className={`mt-0.5 font-mono text-lg font-semibold tabular-nums ${
                totalPnlUsd >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {totalPnlUsd >= 0 ? '+' : '-'}$
              {Math.abs(totalPnlUsd).toLocaleString('en-US', {
                minimumFractionDigits: 2,
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Create Bot Form */}
      <form
        onSubmit={handleCreate}
        className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-[#11141B] p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end"
      >
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
            Jaringan Testnet
          </label>
          <select
            value={chainId}
            onChange={(e) => setChainId(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-800 bg-[#090B0E] px-3 py-2 text-xs text-slate-200 focus:border-[#A3E635] focus:outline-none"
          >
            {TESTNET_NETWORKS.map((net) => (
              <option key={net.chainId} value={net.chainId}>
                {net.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
            Pair DEX
          </label>
          <select
            value={pair}
            onChange={(e) => setPair(e.target.value)}
            className="w-full rounded-lg border border-slate-800 bg-[#090B0E] px-3 py-2 text-xs text-slate-200 focus:border-[#A3E635] focus:outline-none"
          >
            <option value="ETH / USDC">ETH / USDC</option>
            <option value="ETH / WETH">ETH / WETH</option>
            <option value="ARB / USDC">ARB / USDC</option>
            <option value="OP / USDC">OP / USDC</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
            Strategi Bot
          </label>
          <select
            value={strategy}
            onChange={(e) => setStrategy(e.target.value as TradingStrategy)}
            className="w-full rounded-lg border border-slate-800 bg-[#090B0E] px-3 py-2 text-xs text-slate-200 focus:border-[#A3E635] focus:outline-none"
          >
            <option value="grid">Grid Micro-Swap</option>
            <option value="momentum">Momentum Scalper</option>
            <option value="dca">DCA Volume</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
            Ukuran Per Order
          </label>
          <select
            value={tradeSizeEth}
            onChange={(e) => setTradeSizeEth(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-800 bg-[#090B0E] px-3 py-2 font-mono text-xs text-slate-200 focus:border-[#A3E635] focus:outline-none"
          >
            <option value={0.001}>0.001 ETH</option>
            <option value={0.002}>0.002 ETH</option>
            <option value={0.005}>0.005 ETH</option>
            <option value={0.01}>0.010 ETH</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
            Frekuensi Auto
          </label>
          <select
            value={intervalMinutes}
            onChange={(e) => setIntervalMinutes(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-800 bg-[#090B0E] px-3 py-2 text-xs text-slate-200 focus:border-[#A3E635] focus:outline-none"
          >
            <option value={1}>Setiap 1 Menit</option>
            <option value={5}>Setiap 5 Menit</option>
            <option value={15}>Setiap 15 Menit</option>
            <option value={60}>Setiap 1 Jam</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#A3E635] px-4 py-2 text-xs font-semibold text-[#090B0E] hover:bg-[#BEF264] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {creating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Memulai...</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              <span>Aktifkan Bot</span>
            </>
          )}
        </button>
      </form>

      {actionError && (
        <div className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          {actionError}
        </div>
      )}

      {/* Active Trading Bots Table */}
      <div className="mt-5 overflow-hidden rounded-xl border border-slate-800 bg-[#11141B]">
        {bots.length === 0 ? (
          <div className="px-6 py-9 text-center text-xs text-slate-400">
            Belum ada bot trading aktif. Pilih strategi di atas lalu klik <strong className="text-slate-200">Aktifkan Bot</strong> untuk mulai trading otomatis di testnet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800/90 text-slate-400">
                  <th className="py-3 pl-5 pr-3 font-medium">Bot &amp; Pair</th>
                  <th className="px-3 py-3 font-medium">Jaringan</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium text-right">Order</th>
                  <th className="px-3 py-3 font-medium text-right">Win Rate</th>
                  <th className="px-3 py-3 font-medium text-right">Volume</th>
                  <th className="px-3 py-3 font-medium text-right">Profit PnL</th>
                  <th className="py-3 pl-3 pr-5 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {bots.map((bot) => {
                  const winRate =
                    bot.tradesCount > 0
                      ? Math.round((bot.winCount / bot.tradesCount) * 100)
                      : 0;
                  const isRunning = bot.status === 'running';
                  const isBusy = busyBotId === bot.id;

                  return (
                    <tr key={bot.id} className="hover:bg-[#141821]">
                      <td className="py-3 pl-5 pr-3">
                        <div className="font-medium text-slate-100">
                          {bot.pair}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {STRATEGY_LABELS[bot.strategy]} · {bot.tradeSizeEth} ETH / order
                        </div>
                      </td>

                      <td className="px-3 py-3 text-slate-300 whitespace-nowrap">
                        {bot.networkName}
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${
                            isRunning ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {isRunning && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"
                              aria-hidden="true"
                            />
                          )}
                          <span>{isRunning ? 'Berjalan' : 'Dijeda'}</span>
                        </span>
                      </td>

                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-200">
                        {bot.tradesCount}
                      </td>

                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-200">
                        {winRate}%
                      </td>

                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-200">
                        ${bot.totalVolumeUsd.toFixed(2)}
                      </td>

                      <td
                        className={`px-3 py-3 text-right font-mono tabular-nums font-medium ${
                          bot.realizedPnlUsd >= 0
                            ? 'text-emerald-400'
                            : 'text-red-400'
                        }`}
                      >
                        {bot.realizedPnlUsd >= 0 ? '+' : '-'}$
                        {Math.abs(bot.realizedPnlUsd).toFixed(2)}
                      </td>

                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setActionError(null);
                              if (!wallet?.isConnected) {
                                onOpenWalletModal();
                                return;
                              }
                              setBusyBotId(bot.id);
                              try {
                                await onExecuteOnchainSwap(bot);
                              } catch (err) {
                                setActionError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Gagal mengirim transaksi swap on-chain.'
                                );
                              } finally {
                                setBusyBotId(null);
                              }
                            }}
                            title="Kirim transaksi swap nyata ke jaringan testnet lewat wallet"
                            className="inline-flex items-center gap-1 rounded-md border border-[#A3E635]/40 bg-[#A3E635]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#A3E635] hover:bg-[#A3E635]/20 disabled:opacity-50"
                          >
                            <ArrowUpRight className="h-3 w-3" />
                            <span>Swap On-Chain</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyBotId(bot.id);
                              try {
                                await onRunBotCycle(bot.id);
                              } finally {
                                setBusyBotId(null);
                              }
                            }}
                            title="Eksekusi 1 siklus strategi"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#0C0F14] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                          >
                            <RotateCw
                              className={`h-3 w-3 ${isBusy ? 'animate-spin' : ''}`}
                            />
                            <span>Trade 1x</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onToggleBot(bot.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#0C0F14] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-800"
                          >
                            {isRunning ? (
                              <>
                                <Pause className="h-3 w-3" />
                                <span>Jeda</span>
                              </>
                            ) : (
                              <>
                                <Play className="h-3 w-3 text-[#A3E635]" />
                                <span>Lanjut</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeleteBot(bot.id)}
                            aria-label={`Hapus ${bot.name}`}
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

      {/* Recent Trade Executions */}
      {trades.length > 0 && (
        <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-[#11141B]">
          <div className="border-b border-slate-800/80 px-5 py-3 text-xs font-semibold text-slate-300">
            Riwayat Eksekusi Order Terbaru
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800/80 text-slate-400">
                  <th className="py-2.5 pl-5 pr-3 font-medium">Waktu</th>
                  <th className="px-3 py-2.5 font-medium">Pair</th>
                  <th className="px-3 py-2.5 font-medium">Aksi</th>
                  <th className="px-3 py-2.5 font-medium text-right">Harga ETH</th>
                  <th className="px-3 py-2.5 font-medium text-right">Nilai</th>
                  <th className="px-3 py-2.5 font-medium text-right">PnL</th>
                  <th className="py-2.5 pl-3 pr-5 text-right font-medium">Mode / Tx</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {trades.slice(0, 10).map((t) => (
                  <tr key={t.id} className="hover:bg-[#141821]">
                    <td className="py-2.5 pl-5 pr-3 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                      {new Date(t.timestamp).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-200 whitespace-nowrap">
                      {t.pair}
                    </td>
                    <td
                      className={`px-3 py-2.5 font-mono font-semibold whitespace-nowrap ${
                        t.side === 'SELL'
                          ? 'text-amber-300'
                          : t.side === 'SWAP'
                          ? 'text-[#A3E635]'
                          : 'text-emerald-400'
                      }`}
                    >
                      {t.side}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-300">
                      ${t.priceUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200">
                      ${t.valueUsd.toFixed(2)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-mono tabular-nums ${
                        t.pnlUsd >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {t.pnlUsd >= 0 ? '+' : '-'}${Math.abs(t.pnlUsd).toFixed(2)}
                    </td>
                    <td className="py-2.5 pl-3 pr-5 text-right font-mono text-[11px] whitespace-nowrap">
                      {t.mode === 'onchain' && t.explorerUrl ? (
                        <a
                          href={t.explorerUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#A3E635] hover:underline"
                        >
                          <span>On-Chain · {t.txHash.slice(0, 8)}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400">
                          Simulasi · {t.txHash.slice(0, 10)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
