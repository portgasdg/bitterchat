import React, { useEffect, useState } from 'react';
import { Copy, Check, Trophy, Users, Calendar } from 'lucide-react';
import type { LeaderboardEntry, PlayerProfile } from '../types/game';
import {
  bindCoordinatorReferralInFirestore,
  fetchSeasonalLeaderboard,
  getCurrentLeaderboardCycle,
} from '../lib/firebaseClient';
import { KidSafeBannerAd } from './KidSafeBannerAd';

interface LeaderboardViewProps {
  profile: PlayerProfile | null;
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onOpenBonusAd: () => void;
}

const SAMPLE_COORDINATOR_CODES = [
  { code: 'KOOR-JKT01', region: 'Jabodetabek' },
  { code: 'KOOR-BDG02', region: 'Jawa Barat' },
  { code: 'KOOR-SBY03', region: 'Jawa Timur' },
];

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  profile,
  isSignedIn,
  onRequireSignIn,
  onOpenBonusAd,
}) => {
  const cycle = getCurrentLeaderboardCycle();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [coordInput, setCoordInput] = useState('');
  const [binding, setBinding] = useState(false);
  const [bindFeedback, setBindFeedback] = useState('');
  const [copied, setCopied] = useState(false);

  const loadLeaderboard = async () => {
    if (!isSignedIn) {
      setEntries([]);
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await fetchSeasonalLeaderboard(cycle.cycleId);
      setEntries(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat papan juara.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLeaderboard();
  }, [isSignedIn, cycle.cycleId]);

  const handleCopyOwnCode = async () => {
    if (!profile?.referralCode) return;
    try {
      await navigator.clipboard.writeText(profile.referralCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleBindCoordinator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const clean = coordInput.trim().toUpperCase();
    if (!/^[A-Z0-9-]{4,24}$/.test(clean)) {
      setBindFeedback('Format kode tidak valid (4-24 karakter huruf/angka/strip).');
      return;
    }
    if (clean === profile.referralCode) {
      setBindFeedback('Tidak bisa memakai kode milik sendiri.');
      return;
    }
    setBinding(true);
    setBindFeedback('');
    try {
      await bindCoordinatorReferralInFirestore(profile.uid, clean);
      setBindFeedback(`Kode ${clean} berhasil disimpan!`);
      setCoordInput('');
    } catch (err) {
      setBindFeedback(err instanceof Error ? err.message : 'Gagal menyimpan kode.');
    } finally {
      setBinding(false);
    }
  };

  return (
    <section className="mx-auto max-w-[1400px] px-5 py-6 lg:px-8 space-y-6">
      <KidSafeBannerAd onTapBonus={onOpenBonusAd} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Papan Juara Bus Nusantara
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Peringkat direset setiap tanggal 10 tiap bulan. Yuk selesaikan kota sebanyak mungkin!
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Calendar className="h-3.5 w-3.5 text-sky-600" />
            <span>{cycle.label}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono font-bold tabular-nums text-amber-600">
            Reset {cycle.nextResetDateLabel} ({cycle.daysRemaining} hari)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-2xl border border-sky-200 bg-white overflow-hidden shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Trophy className="h-4 w-4 text-amber-500" />
              <span>Klasemen Bulan Ini</span>
            </div>
            {isSignedIn && (
              <button
                type="button"
                onClick={() => void loadLeaderboard()}
                className="text-xs font-semibold text-sky-600 hover:text-sky-800"
              >
                Muat Ulang
              </button>
            )}
          </div>

          {!isSignedIn ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-600">
                Masuk dengan akun Google untuk melihat daftar juara dan menyimpan skor.
              </p>
              <button
                type="button"
                onClick={onRequireSignIn}
                className="mt-4 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                Masuk Google
              </button>
            </div>
          ) : loading ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Memuat papan juara...
            </div>
          ) : errorMsg ? (
            <div className="p-6 text-xs text-red-600">{errorMsg}</div>
          ) : entries.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Belum ada juara di periode ini. Selesaikan Level 1 untuk jadi yang pertama!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-sky-50/70 text-slate-600">
                    <th className="py-3 pl-5 pr-3 font-semibold">No</th>
                    <th className="px-3 py-3 font-semibold">Pemain</th>
                    <th className="px-3 py-3 font-semibold">Kode Tim</th>
                    <th className="px-3 py-3 text-right font-semibold">Level</th>
                    <th className="px-3 py-3 text-right font-semibold">Bus Keluar</th>
                    <th className="py-3 pl-3 pr-5 text-right font-semibold">Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entries.map((row, idx) => {
                    const isMe = row.uid === profile?.uid;
                    return (
                      <tr
                        key={row.id}
                        className={isMe ? 'bg-amber-50' : 'hover:bg-sky-50/40'}
                      >
                        <td className="py-3 pl-5 pr-3 font-mono tabular-nums font-bold text-slate-700">
                          #{idx + 1}
                        </td>
                        <td className="px-3 py-3 font-semibold text-slate-900">
                          {row.displayName} {isMe ? '(Kamu)' : ''}
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-500">
                          {row.coordinatorCode || '-'}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums font-bold text-sky-700">
                          Level {row.highestLevel}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                          {row.totalCleared.toLocaleString('id-ID')}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right font-mono tabular-nums text-slate-600">
                          {(row.bestTimeMs / 1000).toFixed(1)} dtk
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-sky-200 bg-white p-5 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Users className="h-4 w-4 text-sky-600" />
            <span>Kode Referral Tim</span>
          </div>

          {profile ? (
            <>
              <div>
                <p className="text-xs text-slate-600">Kode Referral Kamu</p>
                <div className="mt-1.5 flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5">
                  <span className="font-mono text-sm font-bold tracking-wider text-sky-800">
                    {profile.referralCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyOwnCode()}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-sky-700"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Salin</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {profile.referredBy ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                  Terhubung dengan kode:{' '}
                  <span className="font-mono font-bold">{profile.referredBy}</span>
                </div>
              ) : (
                <form onSubmit={(e) => void handleBindCoordinator(e)} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Masukkan Kode Koordinator
                    </label>
                    <input
                      type="text"
                      value={coordInput}
                      onChange={(e) => setCoordInput(e.target.value.toUpperCase())}
                      placeholder="Contoh: KOOR-JKT01"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={binding}
                    className="w-full rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60"
                  >
                    {binding ? 'Menyimpan...' : 'Simpan Kode'}
                  </button>
                  {bindFeedback && (
                    <p className="text-xs font-medium text-sky-700">{bindFeedback}</p>
                  )}

                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-[11px] text-slate-500">Contoh kode wilayah:</p>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {SAMPLE_COORDINATOR_CODES.map((c) => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => setCoordInput(c.code)}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-700 hover:border-sky-400"
                        >
                          {c.code} · {c.region}
                        </button>
                      ))}
                    </div>
                  </div>
                </form>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-600">
              Masuk dengan Google untuk melihat kode referral tim kamu.
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
