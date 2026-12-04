import React from 'react';
import { Lock, Play } from 'lucide-react';
import { CITY_LEVELS, LANDMARK_LABELS } from '../game/levels';
import { KidSafeBannerAd } from './KidSafeBannerAd';

interface CitySelectViewProps {
  currentLevel: number;
  highestUnlockedLevel: number;
  onSelectLevel: (level: number) => void;
  onOpenBonusAd: () => void;
}

export const CitySelectView: React.FC<CitySelectViewProps> = ({
  currentLevel,
  highestUnlockedLevel,
  onSelectLevel,
  onOpenBonusAd,
}) => {
  return (
    <section className="mx-auto max-w-[1400px] px-5 py-6 lg:px-8 space-y-6">
      <KidSafeBannerAd onTapBonus={onOpenBonusAd} />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            30 Kota &amp; Tema Nusantara
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Setiap kota punya suasana siang/malam, landmark, dan tingkat kemacetan yang makin menantang dari 10 hingga 50 kendaraan.
          </p>
        </div>
        <div className="text-xs font-semibold text-sky-700 font-mono tabular-nums">
          Terbuka: {highestUnlockedLevel} / 30 Kota
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {CITY_LEVELS.map((city) => {
          const unlocked = city.level <= highestUnlockedLevel;
          const isCurrent = city.level === currentLevel;
          return (
            <button
              key={city.level}
              type="button"
              disabled={!unlocked}
              onClick={() => onSelectLevel(city.level)}
              className={`group flex flex-col justify-between rounded-2xl border-2 p-4 text-left transition-all ${
                isCurrent
                  ? 'border-amber-400 bg-amber-50 shadow-sm'
                  : unlocked
                  ? 'border-sky-200 bg-white hover:border-sky-400 shadow-xs'
                  : 'border-slate-200 bg-slate-100 opacity-65 cursor-not-allowed'
              }`}
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono font-bold tabular-nums text-sky-700">
                    Level {city.level}
                  </span>
                  <span className="font-medium">
                    {city.difficultyLabel} · {city.vehicleCount}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-base font-bold text-slate-900">
                  {city.city}
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  {city.district} · {city.timeLabel}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <span className="truncate text-slate-500">
                  {LANDMARK_LABELS[city.landmark]}
                </span>
                {unlocked ? (
                  <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                    <Play className="h-3.5 w-3.5 fill-amber-500" />
                    <span>Main</span>
                  </span>
                ) : (
                  <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
