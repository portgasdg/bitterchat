import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { FarmExecutionLog } from '../types/airdrop';

interface ActivityLogPanelProps {
  logs: FarmExecutionLog[];
}

function formatLogTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function logStatusMeta(status: FarmExecutionLog['status']): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'success':
      return { label: 'Berhasil', className: 'text-emerald-400' };
    case 'warning':
      return { label: 'Perlu Faucet', className: 'text-amber-400' };
    case 'error':
      return { label: 'Gagal', className: 'text-red-400' };
    default:
      return { label: 'Info', className: 'text-slate-300' };
  }
}

export const ActivityLogPanel: React.FC<ActivityLogPanelProps> = ({ logs }) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'warning' | 'info'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      if (statusFilter !== 'all' && log.status !== statusFilter) return false;
      if (!q) return true;
      return (
        log.campaignName.toLowerCase().includes(q) ||
        log.stepLabel.toLowerCase().includes(q) ||
        log.message.toLowerCase().includes(q)
      );
    });
  }, [logs, query, statusFilter]);

  return (
    <section className="py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-100">
            Log Eksekusi Otomatis
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Riwayat pengecekan RPC, saldo faucet, dan check-in yang dijalankan oleh penjadwal.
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
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter log aktivitas..."
              aria-label="Filter log aktivitas"
              className="w-48 rounded-lg border border-slate-800 bg-[#11141B] py-2 pl-8 pr-3 text-xs text-slate-200 placeholder:text-slate-500 focus:border-[#A3E635] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#11141B] p-1">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'success', label: 'Berhasil' },
                { id: 'warning', label: 'Perlu Faucet' },
                { id: 'info', label: 'Info' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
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

      <div className="mt-5 overflow-hidden rounded-xl border border-slate-800 bg-[#11141B]">
        {filtered.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-400">
            Belum ada catatan eksekusi. Tempel link airdrop atau tambahkan template testnet untuk melihat log real-time.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800/90 text-slate-400">
                  <th className="py-3 pl-5 pr-3 font-medium">Waktu</th>
                  <th className="px-3 py-3 font-medium">Campaign</th>
                  <th className="px-3 py-3 font-medium">Langkah</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Keterangan</th>
                  <th className="py-3 pl-3 pr-5 text-right font-medium">Ref / Blok</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.slice(0, 40).map((log) => {
                  const st = logStatusMeta(log.status);
                  return (
                    <tr key={log.id} className="hover:bg-[#141821]">
                      <td className="py-2.5 pl-5 pr-3 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        {formatLogTime(log.timestamp)}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-200 whitespace-nowrap max-w-[180px] truncate">
                        {log.campaignName}
                      </td>
                      <td className="px-3 py-2.5 text-slate-300 whitespace-nowrap">
                        {log.stepLabel}
                      </td>
                      <td className={`px-3 py-2.5 font-medium whitespace-nowrap ${st.className}`}>
                        {st.label}
                      </td>
                      <td className="px-3 py-2.5 text-slate-400 max-w-md truncate">
                        {log.message}
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                        {log.txOrRef || log.rpcBlock || '—'}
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
