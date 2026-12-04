import React, { useMemo, useState } from 'react';
import { Check, Loader2, RefreshCw, Search } from 'lucide-react';
import {
  SPEED_MODE_LEVERAGE_CAPS,
  type CatapultMarketToken,
  type CatapultSpeedMode,
} from '../types/catapult';

interface CatapultTokenSelectorProps {
  tokens: CatapultMarketToken[];
  tokensSource: 'catapult_live' | 'catapult_catalog';
  selectedTokenId: string;
  hasServerApiKey: boolean;
  disabled: boolean;
  onSelectToken: (token: {
    tokenId: string;
    tokenSymbol?: string;
    tokenName?: string;
    speedMode?: CatapultSpeedMode;
    price?: number;
  }) => Promise<void>;
  onRefreshTokens: () => Promise<void>;
}

const SPEED_MODES: Array<'ALL' | CatapultSpeedMode> = [
  'ALL',
  'NORMAL',
  'FAST',
  'FLASH',
  'CRACK',
  'MAYHEM',
];

function formatTokenPrice(price: number): string {
  if (price >= 1000) {
    return price.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (price >= 1) return price.toFixed(4);
  return price.toFixed(6);
}

export const CatapultTokenSelector: React.FC<CatapultTokenSelectorProps> = ({
  tokens,
  tokensSource,
  selectedTokenId,
  hasServerApiKey,
  disabled,
  onSelectToken,
  onRefreshTokens,
}) => {
  const [search, setSearch] = useState('');
  const [speedFilter, setSpeedFilter] = useState<'ALL' | CatapultSpeedMode>('ALL');
  const [customTokenId, setCustomTokenId] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [selectingId, setSelectingId] = useState<string | null>(null);

  const filteredTokens = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tokens.filter((t) => {
      if (speedFilter !== 'ALL' && t.speedMode !== speedFilter) return false;
      if (!q) return true;
      return (
        t.symbol.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q)
      );
    });
  }, [tokens, search, speedFilter]);

  const handleRefresh = async () => {
    setSyncing(true);
    try {
      await onRefreshTokens();
    } finally {
      setSyncing(false);
    }
  };

  const handleSelect = async (tok: CatapultMarketToken) => {
    setSelectingId(tok.id);
    try {
      await onSelectToken({
        tokenId: tok.id,
        tokenSymbol: tok.symbol,
        tokenName: tok.name,
        speedMode: tok.speedMode,
        price: tok.price,
      });
    } finally {
      setSelectingId(null);
    }
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = customTokenId.trim();
    if (!id) return;
    setSelectingId(id);
    try {
      await onSelectToken({ tokenId: id });
      setCustomTokenId('');
    } finally {
      setSelectingId(null);
    }
  };

  return (
    <section className="py-8 border-b border-slate-800/80">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>Daftar Token Catapult</span>
            <span aria-hidden="true">·</span>
            <span>
              {tokensSource === 'catapult_live'
                ? 'Live API Catapult'
                : 'Katalog SpeedMode Catapult'}
            </span>
          </div>
          <h2 className="mt-1 font-display text-xl font-semibold text-slate-100">
            Pilih Token &amp; Batas Leverage SpeedMode
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Batas leverage otomatis dikunci sesuai speedMode Catapult: NORMAL maks 125x · FAST maks 40x · FLASH maks 15x · CRACK maks 5x · MAYHEM maks 5x.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={syncing}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-700 bg-[#11141B] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {syncing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          <span>
            {hasServerApiKey ? 'Sinkron Token Live Catapult' : 'Segarkan Katalog'}
          </span>
        </button>
      </div>

      {/* Filters & Custom Token ID Row */}
      <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="relative lg:col-span-4">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari symbol, nama market, atau Token ID..."
            className="w-full rounded-lg border border-slate-800 bg-[#11141B] py-2 pl-9 pr-3 text-xs text-slate-200 placeholder:text-slate-500 focus:border-[#A3E635] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-slate-800 bg-[#11141B] p-1 lg:col-span-5">
          {SPEED_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setSpeedFilter(mode)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                speedFilter === mode
                  ? 'bg-[#1F2533] text-[#A3E635]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {mode === 'ALL'
                ? 'Semua'
                : `${mode} (${SPEED_MODE_LEVERAGE_CAPS[mode]}x)`}
            </button>
          ))}
        </div>

        <form onSubmit={handleCustomSubmit} className="flex gap-2 lg:col-span-3">
          <input
            type="text"
            value={customTokenId}
            disabled={disabled}
            onChange={(e) => setCustomTokenId(e.target.value)}
            placeholder="Tempel Token ID dari Catapult..."
            className="min-w-0 flex-1 rounded-lg border border-slate-800 bg-[#11141B] px-3 py-2 font-mono text-xs text-slate-200 placeholder:text-slate-500 focus:border-[#A3E635] focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={disabled || !customTokenId.trim()}
            className="rounded-lg border border-slate-700 bg-[#151A24] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Pakai ID
          </button>
        </form>
      </div>

      {/* Token Table */}
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-[#11141B]">
        {filteredTokens.length === 0 ? (
          <div className="px-6 py-8 text-center text-xs text-slate-400">
            Tidak ada token Catapult yang cocok dengan filter pencarian.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800/80 text-slate-400">
                  <th className="py-3 pl-5 pr-3 font-medium">Token &amp; Market</th>
                  <th className="px-3 py-3 font-medium">Speed Mode</th>
                  <th className="px-3 py-3 font-medium text-right">Harga</th>
                  <th className="px-3 py-3 font-medium text-right">Perubahan</th>
                  <th className="px-3 py-3 font-medium text-right">Volume</th>
                  <th className="px-3 py-3 font-medium text-right">Trader / Tx</th>
                  <th className="px-3 py-3 font-medium text-right">Batas Lev</th>
                  <th className="py-3 pl-3 pr-5 text-right font-medium">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredTokens.map((tok) => {
                  const isSelected = tok.id === selectedTokenId;
                  const chgPct =
                    tok.initialPrice > 0
                      ? ((tok.price - tok.initialPrice) / tok.initialPrice) * 100
                      : 0;
                  const cap = SPEED_MODE_LEVERAGE_CAPS[tok.speedMode] || tok.maxLeverage;

                  return (
                    <tr
                      key={tok.id}
                      className={isSelected ? 'bg-[#171C26]' : 'hover:bg-[#141821]'}
                    >
                      <td className="py-3 pl-5 pr-3">
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono font-semibold text-slate-100">
                            {tok.symbol}
                          </span>
                          <span className="text-slate-400">{tok.name}</span>
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {tok.id}
                        </div>
                      </td>

                      <td className="px-3 py-3 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                        {tok.speedMode} · {tok.rank}
                      </td>

                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-100 whitespace-nowrap">
                        ${formatTokenPrice(tok.price)}
                      </td>

                      <td
                        className={`px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap ${
                          chgPct >= 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {chgPct >= 0 ? '+' : ''}
                        {chgPct.toFixed(2)}%
                      </td>

                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                        ${tok.volumeUsdt.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                      </td>

                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        {tok.uniqueTradersCount} · {tok.buysCount + tok.sellsCount} tx
                      </td>

                      <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold text-[#A3E635] whitespace-nowrap">
                        Maks {cap}x
                      </td>

                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={disabled || tok.isExpired || selectingId === tok.id}
                          onClick={() => void handleSelect(tok)}
                          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                            isSelected
                              ? 'border border-[#A3E635]/50 bg-[#A3E635]/15 text-[#A3E635]'
                              : 'border border-slate-700 bg-[#0C0F14] text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3" aria-hidden="true" />}
                          <span>
                            {tok.isExpired
                              ? 'Expired'
                              : isSelected
                              ? 'Terpilih'
                              : 'Pilih'}
                          </span>
                        </button>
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
