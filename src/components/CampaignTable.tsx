import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Pause,
  Play,
  RotateCw,
  Search,
  Trash2,
} from 'lucide-react';
import type { AirdropCampaign } from '../types/airdrop';

interface CampaignTableProps {
  campaigns: AirdropCampaign[];
  loading: boolean;
  onToggleStatus: (id: string) => Promise<void>;
  onRunNow: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onGoToCatalog: () => void;
}

function formatRelativeTime(timestamp: number | null): string {
  if (!timestamp) return 'Belum dijalankan';
  const diffSec = Math.round((timestamp - Date.now()) / 1000);
  if (Math.abs(diffSec) < 5) return 'Baru saja';
  if (diffSec > 0) {
    if (diffSec < 60) return `${diffSec} dtk lagi`;
    const mins = Math.round(diffSec / 60);
    return `${mins} mnt lagi`;
  }
  const absSec = Math.abs(diffSec);
  if (absSec < 60) return `${absSec} dtk lalu`;
  const mins = Math.round(absSec / 60);
  if (mins < 60) return `${mins} mnt lalu`;
  const hrs = Math.round(mins / 60);
  return `${hrs} jam lalu`;
}

function stepStatusLabel(status: string): { text: string; colorClass: string } {
  switch (status) {
    case 'completed':
      return { text: 'Selesai', colorClass: 'text-emerald-400' };
    case 'running':
      return { text: 'Diproses', colorClass: 'text-[#A3E635]' };
    case 'needs_faucet':
      return { text: 'Perlu Faucet', colorClass: 'text-amber-400' };
    case 'failed':
      return { text: 'Gagal', colorClass: 'text-red-400' };
    default:
      return { text: 'Antri', colorClass: 'text-slate-400' };
  }
}

export const CampaignTable: React.FC<CampaignTableProps> = ({
  campaigns,
  loading,
  onToggleStatus,
  onRunNow,
  onDelete,
  onGoToCatalog,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'running' | 'paused'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.domain.toLowerCase().includes(q) ||
        c.networkName.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [campaigns, searchQuery, statusFilter]);

  const activeExpanded = useMemo(() => {
    if (!expandedId) return filtered[0]?.id || null;
    return filtered.some((c) => c.id === expandedId)
      ? expandedId
      : filtered[0]?.id || null;
  }, [expandedId, filtered]);

  return (
    <section className="py-8 border-b border-slate-800/80">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-100">
            Daftar Auto-Farmer Aktif
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Setiap link yang Anda tempel berjalan sesuai jadwal otomatis di latar belakang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau domain..."
              aria-label="Cari campaign airdrop"
              className="w-52 rounded-lg border border-slate-800 bg-[#11141B] py-2 pl-8 pr-3 text-xs text-slate-200 placeholder:text-slate-500 focus:border-[#A3E635] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#11141B] p-1">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'running', label: 'Berjalan' },
                { id: 'paused', label: 'Dijeda' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-[#1D2330] text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table / Empty / Loading */}
      <div className="mt-5 overflow-hidden rounded-xl border border-slate-800 bg-[#11141B]">
        {loading && campaigns.length === 0 ? (
          <div className="divide-y divide-slate-800/80">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 animate-pulse bg-[#11141B] px-5 py-4" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <h3 className="font-display text-base font-semibold text-slate-200">
              {campaigns.length === 0
                ? 'Belum ada campaign auto-farm yang berjalan'
                : 'Tidak ada campaign yang cocok dengan filter'}
            </h3>
            <p className="mt-1.5 max-w-md text-xs text-slate-400 leading-relaxed">
              {campaigns.length === 0
                ? 'Tempel link airdrop di kolom atas atau pilih langsung dari katalog testnet tanpa modal untuk memulai farming otomatis.'
                : 'Coba ubah kata kunci pencarian atau pilih tab Semua.'}
            </p>
            {campaigns.length === 0 && (
              <button
                type="button"
                onClick={onGoToCatalog}
                className="mt-4 rounded-lg bg-[#A3E635] px-4 py-2 text-xs font-semibold text-[#090B0E] hover:bg-[#BEF264]"
              >
                Pilih dari Katalog Testnet
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800/90 text-slate-400">
                  <th className="py-3 pl-5 pr-3 font-medium">Campaign &amp; Link</th>
                  <th className="px-3 py-3 font-medium">Jaringan</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium text-right">Siklus</th>
                  <th className="px-3 py-3 font-medium text-right">XP</th>
                  <th className="px-3 py-3 font-medium">Jadwal Berikutnya</th>
                  <th className="py-3 pl-3 pr-5 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((camp) => {
                  const isExpanded = activeExpanded === camp.id;
                  const isBusy = busyId === camp.id;
                  const isRunning = camp.status === 'running';

                  return (
                    <React.Fragment key={camp.id}>
                      <tr
                        onClick={() =>
                          setExpandedId(isExpanded ? null : camp.id)
                        }
                        className={`cursor-pointer transition-colors ${
                          isExpanded
                            ? 'bg-[#161B24]'
                            : 'hover:bg-[#141821]'
                        }`}
                      >
                        <td className="py-3 pl-5 pr-3">
                          <div className="flex items-center gap-2.5">
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="font-medium text-slate-100 truncate max-w-[260px]">
                                {camp.name}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                                <span className="font-mono truncate max-w-[180px]">
                                  {camp.domain}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{camp.category}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3 text-slate-300 whitespace-nowrap">
                          {camp.networkName}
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
                          {camp.runsCount}
                        </td>

                        <td className="px-3 py-3 text-right font-mono tabular-nums text-[#A3E635]">
                          +{camp.pointsEarned}
                        </td>

                        <td className="px-3 py-3 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                          {isRunning
                            ? formatRelativeTime(camp.nextRunAt)
                            : 'Dijeda'}
                        </td>

                        <td
                          className="py-3 pl-3 pr-5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyId(camp.id);
                                try {
                                  await onRunNow(camp.id);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              title="Jalankan 1 siklus sekarang"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#0C0F14] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50"
                            >
                              <RotateCw
                                className={`h-3 w-3 ${isBusy ? 'animate-spin' : ''}`}
                              />
                              <span>Jalankan</span>
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyId(camp.id);
                                try {
                                  await onToggleStatus(camp.id);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              title={isRunning ? 'Jeda otomatis' : 'Lanjutkan otomatis'}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#0C0F14] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50"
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
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyId(camp.id);
                                try {
                                  await onDelete(camp.id);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              aria-label={`Hapus ${camp.name}`}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-red-500/10 hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded inline step inspector (no nested card) */}
                      {isExpanded && (
                        <tr className="bg-[#0D1017]">
                          <td colSpan={7} className="px-6 py-4">
                            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/70 pb-3">
                              <div className="text-xs text-slate-300">
                                <span className="font-medium text-slate-100">
                                  Ringkasan Terakhir:
                                </span>{' '}
                                {camp.lastSummary}
                              </div>
                              <div className="flex items-center gap-4 text-xs">
                                <a
                                  href={camp.faucetUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-[#A3E635] hover:underline"
                                >
                                  <span>Buka Faucet Gratis</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                                <a
                                  href={camp.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-slate-300 hover:text-slate-100 hover:underline"
                                >
                                  <span>Kunjungi Link Airdrop</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            </div>

                            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                              {camp.steps.map((step, idx) => {
                                const st = stepStatusLabel(step.status);
                                return (
                                  <div
                                    key={step.id}
                                    className="border-t border-slate-800/70 pt-2.5 md:border-t-0 md:border-r md:pr-4 last:md:border-r-0"
                                  >
                                    <div className="flex items-center justify-between gap-2 text-[11px]">
                                      <span className="font-mono text-slate-500">
                                        0{idx + 1}.
                                      </span>
                                      <span className={`font-medium ${st.colorClass}`}>
                                        {st.text}
                                      </span>
                                    </div>
                                    <div className="mt-1 text-xs font-semibold text-slate-200">
                                      {step.label}
                                    </div>
                                    <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
                                      {step.detail}
                                    </p>
                                    {step.txOrRef && (
                                      <div className="mt-1.5 font-mono text-[11px] tabular-nums text-slate-300">
                                        Ref: {step.txOrRef}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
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
