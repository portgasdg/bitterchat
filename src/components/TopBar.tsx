import React from 'react';
import { PWAInstallButton } from './PWAInstallPrompt';

export type AppNavSection = 'play' | 'cities' | 'leaderboard' | 'redeem' | 'account';

interface TopBarProps {
  activeSection: AppNavSection;
  onSelectSection: (section: AppNavSection) => void;
  isSignedIn: boolean;
  authBusy: boolean;
  playerName?: string;
  coins: number;
  onAuthAction: () => void;
}

const NAV_ITEMS: { id: AppNavSection; label: string }[] = [
  { id: 'play', label: 'Main Bus' },
  { id: 'cities', label: 'Pilih Kota' },
  { id: 'leaderboard', label: 'Juara' },
  { id: 'redeem', label: 'Hadiah' },
  { id: 'account', label: 'APK & Akun' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  onSelectSection,
  isSignedIn,
  authBusy,
  playerName,
  coins,
  onAuthAction,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-sky-200 bg-white">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-6 px-4 py-2.5 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectSection('play')}
          className="font-display text-base sm:text-lg font-bold tracking-tight text-sky-700 whitespace-nowrap shrink-0 hover:text-amber-600 transition-colors"
        >
          Bus Nusantara 3D
        </button>

        {/* Zone 2: Simple single-line text nav links (Desktop) */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b-2 ${
                  active
                    ? 'border-amber-500 text-slate-950'
                    : 'border-transparent hover:text-sky-700'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Install App + Account CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            disabled={authBusy}
            onClick={onAuthAction}
            className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 active:scale-95 disabled:opacity-60 transition-all whitespace-nowrap shrink-0 tabular-nums shadow-sm"
          >
            {authBusy
              ? 'Tunggu...'
              : isSignedIn
              ? `${playerName?.split(' ')[0] || 'Pemain'} · ${coins.toLocaleString('id-ID')} Koin`
              : 'Masuk Google'}
          </button>
        </div>
      </div>
    </header>
  );
};
