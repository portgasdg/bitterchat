import React, { useEffect, useState } from 'react';
import { ExternalLink, ArrowLeft, Wallet, CheckCircle2 } from 'lucide-react';
import type {
  EWalletProvider,
  PlayerProfile,
  RedemptionRecord,
  RedeemTierId,
} from '../types/game';
import {
  fetchPlayerRedemptions,
  submitRedemptionInFirestore,
} from '../lib/firebaseClient';
import { KidSafeBannerAd } from './KidSafeBannerAd';

interface RedeemPortalViewProps {
  profile: PlayerProfile | null;
  isSignedIn: boolean;
  standaloneWebView: boolean;
  onToggleStandalone: (standalone: boolean) => void;
  onRequireSignIn: () => void;
  onOpenBonusAd: () => void;
}

const REDEEM_TIERS: {
  id: RedeemTierId;
  amountIdr: number;
  coinsRequired: number;
  label: string;
}[] = [
  { id: '30k', amountIdr: 30000, coinsRequired: 3000, label: 'Rp30.000' },
  { id: '50k', amountIdr: 50000, coinsRequired: 5000, label: 'Rp50.000' },
  { id: '100k', amountIdr: 100000, coinsRequired: 10000, label: 'Rp100.000' },
];

export const RedeemPortalView: React.FC<RedeemPortalViewProps> = ({
  profile,
  isSignedIn,
  standaloneWebView,
  onToggleStandalone,
  onRequireSignIn,
  onOpenBonusAd,
}) => {
  const [selectedTier, setSelectedTier] = useState<RedeemTierId>('30k');
  const [ewallet, setEwallet] = useState<EWalletProvider>('DANA');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [history, setHistory] = useState<RedemptionRecord[]>([]);

  const loadHistory = async () => {
    if (!profile) {
      setHistory([]);
      return;
    }
    try {
      const list = await fetchPlayerRedemptions(profile.uid);
      setHistory(list);
    } catch {
      // Handled gracefully
    }
  };

  useEffect(() => {
    void loadHistory();
  }, [profile?.uid]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onRequireSignIn();
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/game/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: profile.uid,
          ewallet,
          phoneNumber: phoneNumber.trim(),
          tierId: selectedTier,
          currentCoins: profile.coins,
        }),
      });
      const data = (await res.json()) as {
        valid?: boolean;
        amountIdr?: number;
        coinsSpent?: number;
        error?: string;
      };
      if (!res.ok || !data.valid) {
        throw new Error(data.error || 'Validasi penukaran ditolak server.');
      }

      await submitRedemptionInFirestore({
        uid: profile.uid,
        ewallet,
        phoneNumber: phoneNumber.trim(),
        tierId: selectedTier,
        amountIdr: data.amountIdr!,
        coinsSpent: data.coinsSpent!,
      });

      setPhoneNumber('');
      setFeedback({
        type: 'ok',
        text: `Pengajuan ${ewallet} Rp${data.amountIdr?.toLocaleString('id-ID')} berhasil dicatat.`,
      });
      await loadHistory();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengirim penukaran poin.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const activeTier = REDEEM_TIERS.find((t) => t.id === selectedTier)!;

  return (
    <section
      className={
        standaloneWebView
          ? 'min-h-screen bg-[#EFF6FF] px-4 py-6'
          : 'mx-auto max-w-[1400px] px-5 py-6 lg:px-8 space-y-6'
      }
    >
      <div className="mx-auto max-w-3xl space-y-5">
        <KidSafeBannerAd onTapBonus={onOpenBonusAd} />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-white px-4 py-3 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            {standaloneWebView && (
              <button
                type="button"
                onClick={() => onToggleStandalone(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Kembali Main</span>
              </button>
            )}
            <div className="truncate font-mono text-xs text-slate-500">
              Portal Hadiah (Didampingi Orang Tua)
            </div>
          </div>
          {!standaloneWebView && (
            <button
              type="button"
              onClick={() => onToggleStandalone(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Mode WebView</span>
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-sky-200 bg-white p-6 space-y-6 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-5">
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                Tukar Koin Hadiah
              </h1>
              <p className="mt-1 text-xs text-slate-600">
                Kumpulkan koin dari main bus &amp; iklan ramah anak (1.000 Koin = Rp10.000).
              </p>
            </div>
            <div className="text-left sm:text-right">
              <div className="text-xs text-slate-500">Koin Kamu</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-amber-600">
                {(profile?.coins ?? 0).toLocaleString('id-ID')} Koin
              </div>
            </div>
          </div>

          {!isSignedIn ? (
            <div className="py-6 text-center">
              <p className="text-sm text-slate-600">
                Masuk dengan akun Google untuk menukarkan koin ke DANA atau OVO.
              </p>
              <button
                type="button"
                onClick={onRequireSignIn}
                className="mt-4 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                Masuk Google
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  1. Pilih Nominal Hadiah
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {REDEEM_TIERS.map((tier) => {
                    const active = selectedTier === tier.id;
                    const enough = (profile?.coins ?? 0) >= tier.coinsRequired;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => setSelectedTier(tier.id)}
                        className={`rounded-xl border-2 p-3.5 text-left transition-colors ${
                          active
                            ? 'border-amber-400 bg-amber-50'
                            : 'border-slate-200 bg-slate-50 hover:border-sky-300'
                        }`}
                      >
                        <div className="font-display text-lg font-bold text-slate-900">
                          {tier.label}
                        </div>
                        <div className="mt-1 font-mono text-xs tabular-nums text-slate-600">
                          {tier.coinsRequired.toLocaleString('id-ID')} Koin ·{' '}
                          <span className={enough ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                            {enough ? 'Cukup' : 'Kurang'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    2. Pilih E-Wallet
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['DANA', 'OVO'] as const).map((wallet) => (
                      <button
                        key={wallet}
                        type="button"
                        onClick={() => setEwallet(wallet)}
                        className={`rounded-xl border-2 py-2.5 text-xs font-bold transition-colors ${
                          ewallet === wallet
                            ? 'border-sky-500 bg-sky-50 text-sky-700'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-sky-300'
                        }`}
                      >
                        {wallet}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    3. Nomor HP {ewallet}
                  </label>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="081234567890"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                    required
                  />
                </div>
              </div>

              {feedback && (
                <div
                  className={`rounded-xl border p-3 text-xs font-medium ${
                    feedback.type === 'ok'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-700'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-slate-100 pt-4">
                <div className="text-xs text-slate-600">
                  Total:{' '}
                  <span className="font-mono font-bold tabular-nums text-slate-900">
                    {activeTier.coinsRequired.toLocaleString('id-ID')} Koin
                  </span>{' '}
                  &rarr; {ewallet} {activeTier.label}
                </div>
                <button
                  type="submit"
                  disabled={submitting || (profile?.coins ?? 0) < activeTier.coinsRequired}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:bg-slate-200 disabled:text-slate-400 whitespace-nowrap shrink-0"
                >
                  <Wallet className="h-4 w-4" />
                  <span>{submitting ? 'Memproses...' : `Tukar ${activeTier.label}`}</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {isSignedIn && (
          <div className="rounded-2xl border border-sky-200 bg-white overflow-hidden shadow-xs">
            <div className="border-b border-slate-100 px-5 py-3 text-xs font-bold text-slate-800">
              Riwayat Penukaran ({history.length})
            </div>
            {history.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Belum ada riwayat penukaran.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {item.ewallet} Rp{item.amountIdr.toLocaleString('id-ID')} ·{' '}
                        <span className="font-mono text-slate-500">{item.phoneNumber}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {item.createdAtLabel} · -{item.coinsSpent.toLocaleString('id-ID')} Koin
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-amber-600">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{item.status === 'pending' ? 'Menunggu Proses' : item.status}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
