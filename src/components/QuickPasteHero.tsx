import React, { useState } from 'react';
import { ArrowRight, Link2, Loader2 } from 'lucide-react';

interface QuickPasteHeroProps {
  onStartAutoFarm: (url: string, intervalMinutes: number) => Promise<void>;
  isSubmitting: boolean;
  error: string | null;
  activeCount: number;
  totalRuns: number;
  totalPoints: number;
  walletConnected: boolean;
  onOpenWalletModal: () => void;
}

const EXAMPLE_LINKS = [
  { label: 'testnet.monad.xyz', url: 'https://testnet.monad.xyz' },
  { label: 'sepolia.base.org', url: 'https://sepolia.base.org' },
  { label: 'app.galxe.com/quest', url: 'https://app.galxe.com/quest' },
  { label: 'app.layer3.xyz/quests', url: 'https://app.layer3.xyz/quests' },
];

export const QuickPasteHero: React.FC<QuickPasteHeroProps> = ({
  onStartAutoFarm,
  isSubmitting,
  error,
  activeCount,
  totalRuns,
  totalPoints,
  walletConnected,
  onOpenWalletModal,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [intervalMinutes, setIntervalMinutes] = useState(15);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim() || isSubmitting) return;
    await onStartAutoFarm(urlInput.trim(), intervalMinutes);
    setUrlInput('');
  };

  return (
    <section className="border-b border-slate-800/80 pb-10 pt-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>Tanpa Modal (Gratis)</span>
            <span aria-hidden="true">·</span>
            <span>EVM Testnet &amp; Quest</span>
            <span aria-hidden="true">·</span>
            <span>Penjadwalan Otomatis</span>
          </div>

          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-100 sm:text-4xl lg:text-[42px] lg:leading-[1.15] text-balance max-w-2xl">
            Tempel Link Airdrop, Biarkan Farming Berjalan Otomatis
          </h1>

          <p className="max-w-2xl text-sm sm:text-base text-slate-400 leading-relaxed">
            Hubungkan MetaMask, Rabby, OKX, atau gunakan Burner Wallet Testnet. Tempel URL campaign testnet, faucet, atau quest harian untuk menjalankan verifikasi RPC dan check-in otomatis tanpa perlu kerja manual.
          </p>
        </div>

        {/* Summary metrics aligned cleanly without nested cards */}
        <div className="lg:col-span-4 grid grid-cols-3 gap-4 border-t border-slate-800/80 pt-5 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
          <div>
            <div className="text-xs text-slate-400">Aktif Berjalan</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-100">
              {activeCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Siklus Selesai</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-100">
              {totalRuns}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Estimasi XP</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#A3E635]">
              {totalPoints}
            </div>
          </div>
        </div>
      </div>

      {/* Focal Anchor: Paste Airdrop Link Form */}
      <form onSubmit={handleSubmit} className="mt-8">
        <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#11141B] p-3 sm:flex-row sm:items-center">
          <div className="relative flex flex-1 items-center">
            <Link2
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Tempel link airdrop, testnet, faucet, atau quest (mis. https://testnet.monad.xyz)"
              aria-label="Link airdrop atau testnet"
              className="w-full rounded-lg bg-[#090B0E] py-3 pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-500 border border-slate-800/80 focus:border-[#A3E635] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <label htmlFor="interval-select" className="sr-only">
              Interval Auto-Farm
            </label>
            <select
              id="interval-select"
              value={intervalMinutes}
              onChange={(e) => setIntervalMinutes(Number(e.target.value))}
              className="rounded-lg border border-slate-800 bg-[#090B0E] px-3 py-3 text-xs font-medium text-slate-200 focus:border-[#A3E635] focus:outline-none"
            >
              <option value={1}>Setiap 1 Menit (Cepat)</option>
              <option value={5}>Setiap 5 Menit</option>
              <option value={15}>Setiap 15 Menit</option>
              <option value={60}>Setiap 1 Jam</option>
              <option value={360}>Setiap 6 Jam</option>
            </select>

            <button
              type="submit"
              disabled={isSubmitting || !urlInput.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#A3E635] px-5 py-3 text-sm font-semibold text-[#090B0E] transition-colors hover:bg-[#BEF264] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menganalisa...</span>
                </>
              ) : (
                <>
                  <span>Mulai Auto-Farm</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {error && (
          <p className="mt-2.5 text-xs text-red-400" role="alert">
            {error}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-500">Contoh cepat:</span>
            {EXAMPLE_LINKS.map((ex, idx) => (
              <React.Fragment key={ex.url}>
                <button
                  type="button"
                  onClick={() => setUrlInput(ex.url)}
                  className="font-mono text-slate-300 underline decoration-slate-700 underline-offset-4 hover:text-[#A3E635] hover:decoration-[#A3E635]"
                >
                  {ex.label}
                </button>
                {idx < EXAMPLE_LINKS.length - 1 && (
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                )}
              </React.Fragment>
            ))}
          </div>

          {!walletConnected && (
            <button
              type="button"
              onClick={onOpenWalletModal}
              className="text-xs font-medium text-[#A3E635] hover:underline whitespace-nowrap shrink-0"
            >
              Hubungkan MetaMask / Buat Wallet Testnet Gratis →
            </button>
          )}
        </div>
      </form>
    </section>
  );
};
