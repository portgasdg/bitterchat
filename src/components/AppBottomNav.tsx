import React from 'react';
import { Bus, MapPin, Trophy, Gift, Smartphone } from 'lucide-react';
import type { AppNavSection } from './TopBar';

interface AppBottomNavProps {
  activeSection: AppNavSection;
  onSelectSection: (section: AppNavSection) => void;
}

const ITEMS: { id: AppNavSection; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'play', label: 'Main', Icon: Bus },
  { id: 'cities', label: 'Kota', Icon: MapPin },
  { id: 'leaderboard', label: 'Juara', Icon: Trophy },
  { id: 'redeem', label: 'Hadiah', Icon: Gift },
  { id: 'account', label: 'APK', Icon: Smartphone },
];

export const AppBottomNav: React.FC<AppBottomNavProps> = ({
  activeSection,
  onSelectSection,
}) => {
  return (
    <nav
      aria-label="Navigasi Aplikasi"
      className="fixed bottom-0 left-0 right-0 z-30 flex md:hidden items-center justify-around border-t border-sky-200 bg-white px-2 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5 shadow-sm"
    >
      {ITEMS.map(({ id, label, Icon }) => {
        const active = activeSection === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectSection(id)}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl px-3 py-1.5 min-w-[54px] min-h-[44px] transition-transform active:scale-90 ${
              active ? 'text-sky-600 font-bold' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Icon className="h-5 w-5" />
            <span className="text-[11px] whitespace-nowrap">{label}</span>
          </button>
        );
      })}
    </nav>
  );
};
