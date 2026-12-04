import React from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import type { NetworkBalance } from '../types/airdrop';

interface NetworkBalancesStripProps {
  balances: NetworkBalance[];
  loading: boolean;
  walletAddress: string | null;
  onRefresh: () => void;
}

export const NetworkBalancesStrip: React.FC<NetworkBalancesStripProps> = ({
  balances,
  loading,
  walletAddress,
  onRefresh,
}) => {
  return (
    <section className="py-6 border-b border-slate-800/80">
      <div className="mb-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <h2 className="font-semibold text-slate-200">
            Saldo Jaringan Testnet Live
          </h2>
          <span aria-hidden="true">·</span>
          <span>
            {walletAddress
              ? 'Pemantauan RPC langsung untuk wallet terhubung'
              : 'Hubungkan wallet untuk melihat saldo testnet Anda'}
          </span>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-[#A3E635] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Segarkan RPC</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {balances.length === 0 && loading
          ? [0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-[88px] animate-pulse rounded-lg border border-slate-800 bg-[#11141B] p-4"
              />
            ))
          : balances.map((net) => (
              <div
                key={net.chainId}
                className="flex flex-col justify-between rounded-lg border border-slate-800 bg-[#11141B] px-4 py-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200 truncate">
                    {net.name}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400 shrink-0">
                    Blok {net.blockNumber}
                  </span>
                </div>

                <div className="mt-2.5 flex items-baseline justify-between gap-3">
                  <span className="font-mono text-lg font-semibold tabular-nums text-slate-100">
                    {net.balanceEth} {net.symbol}
                  </span>

                  <a
                    href={net.faucetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#A3E635] hover:underline whitespace-nowrap shrink-0"
                  >
                    <span>Faucet Gratis</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            ))}
      </div>
    </section>
  );
};
