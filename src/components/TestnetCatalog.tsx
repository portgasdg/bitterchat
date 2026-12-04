import React, { useState } from 'react';
import { ExternalLink, Loader2, Plus } from 'lucide-react';
import type { CatalogAirdropItem } from '../types/airdrop';

interface TestnetCatalogProps {
  catalog: CatalogAirdropItem[];
  activeUrls: Set<string>;
  onAddFromCatalog: (catalogId: string) => Promise<void>;
}

export const TestnetCatalog: React.FC<TestnetCatalogProps> = ({
  catalog,
  activeUrls,
  onAddFromCatalog,
}) => {
  const [addingId, setAddingId] = useState<string | null>(null);

  return (
    <section className="py-8 border-b border-slate-800/80">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-100">
            Katalog Testnet &amp; Airdrop Tanpa Modal
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Daftar program airdrop &amp; testnet gratis yang siap dijalankan otomatis dengan satu klik.
          </p>
        </div>
        <span className="text-xs text-slate-400">
          {catalog.length} template tersedia · 100% tanpa modal
        </span>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {catalog.map((item) => {
          const isAlreadyAdded = activeUrls.has(item.url);
          const isBusy = addingId === item.id;

          return (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#11141B] p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span>{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{item.networkName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums shrink-0">
                    {item.defaultIntervalMinutes}m
                  </span>
                </div>

                <h3 className="mt-2.5 font-display text-base font-semibold text-slate-100">
                  {item.name}
                </h3>

                <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                  {item.description}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-800/80 pt-3.5">
                <a
                  href={item.faucetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-200 whitespace-nowrap shrink-0"
                >
                  <span>Faucet / Link</span>
                  <ExternalLink className="h-3 w-3" />
                </a>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={async () => {
                    setAddingId(item.id);
                    try {
                      await onAddFromCatalog(item.id);
                    } finally {
                      setAddingId(null);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isAlreadyAdded
                      ? 'border border-slate-700 bg-[#181D27] text-slate-200 hover:bg-slate-800'
                      : 'bg-[#A3E635] text-[#090B0E] hover:bg-[#BEF264]'
                  } disabled:opacity-50`}
                >
                  {isBusy ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Memasang...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      <span>
                        {isAlreadyAdded
                          ? 'Tambah Instance Lagi'
                          : 'Pasang & Jalankan'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
