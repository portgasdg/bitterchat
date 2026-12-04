import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Heart,
  Lightbulb,
  PlayCircle,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AppBottomNav } from './components/AppBottomNav';
import { CitySelectView } from './components/CitySelectView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { KidSafeBannerAd } from './components/KidSafeBannerAd';
import { KidsAdModal } from './components/KidsAdModal';
import { LeaderboardView } from './components/LeaderboardView';
import { ProfileSecurityView } from './components/ProfileSecurityView';
import { OfflineIndicator } from './components/PWAInstallPrompt';
import { RedeemPortalView } from './components/RedeemPortalView';
import { TopBar, type AppNavSection } from './components/TopBar';
import {
  findExitHint,
  generateLevelVehicles,
  getCityConfig,
  isVehicleExitClear,
} from './game/levels';
import {
  ParkingCanvas,
  type BumpEventPayload,
  type CameraPreset,
} from './game/ParkingCanvas';
import { soundFx } from './game/soundEffects';
import { computeDeviceFingerprint, verifyDeviceWithServer } from './lib/deviceSecurity';
import {
  auth,
  ensureDeviceLockAndProfile,
  recordLevelClearInFirestore,
  recordMilestoneCoinsInFirestore,
  signInWithGoogle,
  signOutPlayer,
  subscribePlayerProfile,
} from './lib/firebaseClient';
import type {
  DeviceSecurityState,
  KidsAdType,
  PlayerProfile,
  VehicleSpec,
} from './types/game';

export function App() {
  const initialStandalone =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('mode') === 'webview';

  const [activeSection, setActiveSection] = useState<AppNavSection>(
    initialStandalone ? 'redeem' : 'play'
  );
  const [standaloneWebView, setStandaloneWebView] = useState(initialStandalone);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [guestCoins, setGuestCoins] = useState(0);
  const [guestHighestLevel, setGuestHighestLevel] = useState(1);
  const [authBusy, setAuthBusy] = useState(false);
  const [deviceSecurity, setDeviceSecurity] = useState<DeviceSecurityState | null>(null);

  const [currentLevel, setCurrentLevel] = useState(1);
  const [vehicles, setVehicles] = useState<VehicleSpec[]>(() => generateLevelVehicles(1));
  const [lives, setLives] = useState(3);
  const [extraLivesUsed, setExtraLivesUsed] = useState(0);
  const [heartShakeKey, setHeartShakeKey] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [levelStartMs, setLevelStartMs] = useState(() => Date.now());
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [hintVehicleId, setHintVehicleId] = useState<string | null>(null);
  const [bumpEvent, setBumpEvent] = useState<BumpEventPayload | null>(null);
  const [exitEvent, setExitEvent] = useState<{ vehicleId: string; nonce: number } | null>(null);
  const [floatingCoinPop, setFloatingCoinPop] = useState<{ amount: number; key: number } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [activeAd, setActiveAd] = useState<{ open: boolean; type: KidsAdType }>({
    open: false,
    type: 'interstitial',
  });
  const [levelClearResult, setLevelClearResult] = useState<{
    level: number;
    elapsedSec: number;
    note: string;
  } | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  useEffect(() => {
    let profileUnsub: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (profileUnsub) {
        profileUnsub();
        profileUnsub = null;
      }
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        const { deviceHash, dualAppReasons } = await computeDeviceFingerprint();
        setDeviceSecurity({
          deviceHash,
          isLockedToOtherAccount: false,
          dualAppSuspected: dualAppReasons.length > 0,
          securityReasons: dualAppReasons,
          verifiedAt: Date.now(),
        });
        return;
      }

      try {
        const sec = await verifyDeviceWithServer(user.uid);
        const lockRes = await ensureDeviceLockAndProfile(user, sec.deviceHash);
        const mergedSec: DeviceSecurityState = {
          ...sec,
          isLockedToOtherAccount:
            sec.isLockedToOtherAccount || lockRes.deviceLockedToOther,
          securityReasons: lockRes.deviceLockedToOther
            ? [
                ...sec.securityReasons,
                'Perangkat ini sudah terikat ke akun Google lain (1 HP maks. 1 akun).',
              ]
            : sec.securityReasons,
        };
        setDeviceSecurity(mergedSec);

        if (!mergedSec.isLockedToOtherAccount && !mergedSec.dualAppSuspected) {
          profileUnsub = subscribePlayerProfile(user.uid, (p) => {
            setProfile(p);
          });
        } else {
          setProfile(null);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal memuat profil pemain.');
      }
    });

    return () => {
      unsubAuth();
      if (profileUnsub) profileUnsub();
    };
  }, [showToast]);

  const effectiveUid = profile?.uid || firebaseUser?.uid || 'guest_player';
  const effectiveCoins = profile ? profile.coins : guestCoins;
  const effectiveHighestLevel = profile ? profile.highestLevel : guestHighestLevel;

  const cityConfig = useMemo(() => getCityConfig(currentLevel), [currentLevel]);
  const totalInLevel = cityConfig.vehicleCount;
  const exitedCount = useMemo(
    () => vehicles.filter((v) => v.exited).length,
    [vehicles]
  );

  const congestionProgress = totalInLevel > 0 ? exitedCount / totalInLevel : 0;
  const roadStatusLabel =
    congestionProgress < 0.35
      ? 'Jalan Macet Padat'
      : congestionProgress < 0.75
      ? 'Jalan Mulai Lancar'
      : 'Jalanan Lancar!';

  const startLevel = useCallback((lvl: number) => {
    const safeLvl = Math.max(1, Math.min(30, lvl));
    setCurrentLevel(safeLvl);
    setVehicles(generateLevelVehicles(safeLvl));
    setLives(3);
    setExtraLivesUsed(0);
    setMistakes(0);
    setLevelStartMs(Date.now());
    setHintVehicleId(null);
    setLevelClearResult(null);
    setBumpEvent(null);
    setExitEvent(null);
    setToastMsg(null);
  }, []);

  const handleAdComplete = useCallback(
    async (res: { coinsAwarded: number; extraLife: boolean }) => {
      setActiveAd((prev) => ({ ...prev, open: false }));

      if (res.extraLife) {
        setLives(1);
        setExtraLivesUsed((u) => u + 1);
        soundFx.playCoinChime();
        showToast('+1 Nyawa ditambahkan, silakan lanjutkan!');
        return;
      }

      if (res.coinsAwarded > 0) {
        if (profile) {
          try {
            await recordMilestoneCoinsInFirestore(profile.uid, res.coinsAwarded);
          } catch {
            // Ignored
          }
        } else {
          setGuestCoins((c) => c + res.coinsAwarded);
        }
        soundFx.playCoinChime();
        setFloatingCoinPop({ amount: res.coinsAwarded, key: Date.now() });
        window.setTimeout(() => setFloatingCoinPop(null), 1600);
      }
    },
    [profile, showToast]
  );

  const handleLevelVictory = useCallback(
    async (finalMistakes: number) => {
      soundFx.playLevelClear();
      const elapsedMs = Date.now() - levelStartMs;
      try {
        const res = await fetch('/api/game/validate-level-clear', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uid: effectiveUid,
            level: currentLevel,
            vehiclesCleared: totalInLevel,
            elapsedMs,
            mistakes: finalMistakes,
          }),
        });
        const validation = (await res.json()) as {
          valid: boolean;
          reason?: string;
        };

        if (profile && validation.valid) {
          await recordLevelClearInFirestore({
            uid: profile.uid,
            displayName: profile.displayName,
            clearedLevel: currentLevel,
            vehiclesCleared: totalInLevel,
            elapsedMs,
            coordinatorCode: profile.referredBy,
          });
        } else if (!profile) {
          setGuestHighestLevel((h) => Math.min(30, Math.max(h, currentLevel + 1)));
        }

        setLevelClearResult({
          level: currentLevel,
          elapsedSec: Math.round(elapsedMs / 1000),
          note: validation.reason || 'Semua bus keluar dan jalanan kota kembali lancar!',
        });
      } catch {
        setLevelClearResult({
          level: currentLevel,
          elapsedSec: Math.round(elapsedMs / 1000),
          note: 'Semua bus keluar dan jalanan kota kembali lancar!',
        });
      }
    },
    [currentLevel, effectiveUid, levelStartMs, profile, totalInLevel]
  );

  const handleVehicleClick = useCallback(
    (vehicleId: string) => {
      if (lives <= 0 || levelClearResult || activeAd.open) return;
      if (deviceSecurity?.isLockedToOtherAccount || deviceSecurity?.dualAppSuspected) return;

      const target = vehicles.find((v) => v.id === vehicleId && !v.exited);
      if (!target) return;

      const check = isVehicleExitClear(target, vehicles, cityConfig.gridSize);

      if (check.clear) {
        soundFx.playExitSuccess(target.type);
        setHintVehicleId(null);
        setExitEvent({ vehicleId: target.id, nonce: Date.now() });

        const nextVehicles = vehicles.map((v) =>
          v.id === target.id ? { ...v, exited: true } : v
        );
        setVehicles(nextVehicles);

        const nextExitedCount = exitedCount + 1;
        // Ad cadence: every 5 vehicles on early levels, every 8 vehicles on mid/pro levels
        const adCadence = totalInLevel <= 18 ? 5 : 8;
        if (nextExitedCount % adCadence === 0 && nextExitedCount < totalInLevel) {
          window.setTimeout(() => {
            setActiveAd({ open: true, type: 'interstitial' });
          }, 650);
        }
        if (nextExitedCount >= totalInLevel) {
          window.setTimeout(() => {
            void handleLevelVictory(mistakes);
          }, 550);
        }
      } else {
        soundFx.playCrashBump();
        setBumpEvent({
          vehicleId: target.id,
          blockerId: check.blocker?.id,
          gapCells: Math.max(0, check.stepsToEdge - 1),
          nonce: Date.now(),
        });
        const nextLives = Math.max(0, lives - 1);
        setLives(nextLives);
        setHeartShakeKey((k) => k + 1);
        setMistakes((m) => m + 1);
        if (nextLives > 0) {
          showToast(
            `Terhalang ${check.blocker?.liveryName || 'kendaraan lain'}! Sisa nyawa: ${nextLives}`
          );
        }
      }
    },
    [
      lives,
      levelClearResult,
      activeAd.open,
      deviceSecurity,
      vehicles,
      cityConfig.gridSize,
      exitedCount,
      totalInLevel,
      mistakes,
      handleLevelVictory,
      showToast,
    ]
  );

  const handleAuthAction = async () => {
    setAuthBusy(true);
    try {
      if (firebaseUser) {
        await signOutPlayer();
        showToast('Berhasil keluar akun.');
      } else {
        await signInWithGoogle();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleShowHint = () => {
    const candidate = findExitHint(vehicles, cityConfig.gridSize);
    if (candidate) {
      setHintVehicleId(candidate.id);
      showToast(`Sorotan kuning: ${candidate.liveryName} jalur keluarnya bebas!`);
    }
  };

  const handleCycleCamera = () => {
    const order: CameraPreset[] = ['iso', 'top', 'street'];
    const idx = order.indexOf(cameraPreset);
    setCameraPreset(order[(idx + 1) % order.length]);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundFx.setMuted(next);
  };

  if (standaloneWebView) {
    return (
      <ErrorBoundary>
        <RedeemPortalView
          profile={profile}
          isSignedIn={Boolean(firebaseUser)}
          standaloneWebView={true}
          onToggleStandalone={(v) => setStandaloneWebView(v)}
          onRequireSignIn={() => void handleAuthAction()}
          onOpenBonusAd={() => setActiveAd({ open: true, type: 'rewarded_coins' })}
        />
        <KidsAdModal
          open={activeAd.open}
          adType={activeAd.type}
          uid={effectiveUid}
          onComplete={(r) => void handleAdComplete(r)}
          onClose={() => setActiveAd((p) => ({ ...p, open: false }))}
        />
      </ErrorBoundary>
    );
  }

  const securityBlocked = Boolean(
    deviceSecurity?.isLockedToOtherAccount || deviceSecurity?.dualAppSuspected
  );

  const progressPct = Math.round(congestionProgress * 100);
  const cameraLabel =
    cameraPreset === 'iso' ? 'Sudut 3D' : cameraPreset === 'top' ? 'Dari Atas' : 'Jalan';

  return (
    <ErrorBoundary>
      <div className="flex min-h-[100dvh] flex-col bg-[#EFF6FF] text-slate-900">
        <TopBar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          isSignedIn={Boolean(firebaseUser)}
          authBusy={authBusy}
          playerName={profile?.displayName || firebaseUser?.displayName || undefined}
          coins={effectiveCoins}
          onAuthAction={() => void handleAuthAction()}
        />

        {securityBlocked && (
          <div className="border-b border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
            <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 text-red-600" />
                <span>
                  <strong>Akun Dibatasi:</strong>{' '}
                  {deviceSecurity?.securityReasons[0] || '1 HP maksimal 1 akun.'}
                </span>
              </div>
              {firebaseUser && (
                <button
                  type="button"
                  onClick={() => void signOutPlayer()}
                  className="rounded-lg bg-red-600 px-3 py-1 font-bold text-white hover:bg-red-500 shrink-0"
                >
                  Keluar
                </button>
              )}
            </div>
          </div>
        )}

        <main className="flex-1 flex flex-col">
          {activeSection === 'play' && (
            <div className="relative flex-1 min-h-[calc(100dvh-112px)] md:min-h-[calc(100dvh-58px)] w-full overflow-hidden">
              <div className="absolute inset-0">
                <ParkingCanvas
                  cityConfig={cityConfig}
                  vehicles={vehicles}
                  congestionProgress={congestionProgress}
                  cameraPreset={cameraPreset}
                  hintVehicleId={hintVehicleId}
                  locked={lives <= 0 || Boolean(levelClearResult) || activeAd.open || securityBlocked}
                  onVehicleClick={handleVehicleClick}
                  bumpEvent={bumpEvent}
                  exitEvent={exitEvent}
                />
              </div>

              {/* Friendly Top HUD with City Theme, Difficulty & Live Road Traffic Status */}
              <div className="pointer-events-none absolute left-3 right-3 top-3 z-10 flex items-start justify-between gap-3">
                <div className="pointer-events-auto rounded-2xl border-2 border-white bg-white/95 px-3.5 py-2.5 shadow-md max-w-[260px] sm:max-w-sm">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
                        Lv.{cityConfig.level} · {cityConfig.city}
                      </div>
                      <div className="text-[11px] font-medium text-slate-600 truncate">
                        {cityConfig.timeLabel} · {cityConfig.difficultyLabel}
                      </div>
                    </div>
                    <div
                      key={heartShakeKey}
                      className={`flex items-center gap-0.5 shrink-0 ${
                        heartShakeKey > 0 ? 'animate-heart-shake' : ''
                      }`}
                    >
                      {[0, 1, 2].map((idx) => (
                        <Heart
                          key={idx}
                          className={`h-5 w-5 transition-colors ${
                            idx < lives
                              ? 'fill-rose-500 text-rose-500'
                              : 'fill-slate-200 text-slate-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-sky-100">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs font-bold tabular-nums text-slate-700">
                      {exitedCount}/{totalInLevel}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">{cityConfig.district}</span>
                    <span
                      className={`font-bold ${
                        congestionProgress < 0.35
                          ? 'text-rose-600'
                          : congestionProgress < 0.75
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                      }`}
                    >
                      {roadStatusLabel}
                    </span>
                  </div>
                </div>

                <div className="pointer-events-auto relative flex flex-col items-end gap-2">
                  <div className="flex items-center gap-1.5 rounded-2xl border-2 border-white bg-white/95 px-3.5 py-2 shadow-md">
                    <Coins className="h-5 w-5 text-amber-500" />
                    <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                      {effectiveCoins.toLocaleString('id-ID')}
                    </span>
                  </div>

                  {floatingCoinPop && (
                    <div
                      key={floatingCoinPop.key}
                      className="animate-float-coin rounded-xl bg-emerald-500 px-3 py-1 font-mono text-xs font-bold text-white shadow-md"
                    >
                      +{floatingCoinPop.amount} Koin!
                    </div>
                  )}
                </div>
              </div>

              {toastMsg && (
                <div className="pointer-events-none absolute left-1/2 top-28 -translate-x-1/2 z-20 animate-pop-in rounded-xl border border-amber-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-lg whitespace-nowrap max-w-[90vw] truncate">
                  {toastMsg}
                </div>
              )}

              {/* Bottom Dock with Controls + Banner Ad */}
              <div
                className={`absolute left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-transform duration-200 bottom-16 md:bottom-4 ${
                  dockCollapsed ? 'translate-y-[calc(100%-30px)]' : 'translate-y-0'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setDockCollapsed((c) => !c)}
                  className="mb-1 inline-flex items-center gap-1 rounded-t-xl border border-b-0 border-sky-200 bg-white px-3 py-1 text-[11px] font-bold text-sky-700 shadow-xs"
                >
                  {dockCollapsed ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" />
                      <span>Kontrol</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" />
                      <span>Sembunyikan</span>
                    </>
                  )}
                </button>

                <div className="flex flex-col gap-2 rounded-2xl border-2 border-white bg-white/95 p-2.5 shadow-xl max-w-[94vw]">
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleCycleCamera}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-100 px-3.5 py-2.5 text-xs font-bold text-sky-800 hover:bg-sky-200 active:scale-95 transition-transform whitespace-nowrap min-h-[44px]"
                    >
                      <Compass className="h-4 w-4" />
                      <span>{cameraLabel}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleShowHint}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 active:scale-95 transition-transform whitespace-nowrap min-h-[44px]"
                    >
                      <Lightbulb className="h-4 w-4" />
                      <span>Petunjuk</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => startLevel(currentLevel)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-200 active:scale-95 transition-transform whitespace-nowrap min-h-[44px]"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Ulang</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleMute}
                      className="rounded-xl bg-slate-100 p-2.5 text-slate-700 hover:bg-slate-200 active:scale-95 transition-transform min-h-[44px] min-w-[44px] flex items-center justify-center"
                      aria-label={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
                    >
                      {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    </button>
                  </div>

                  <KidSafeBannerAd
                    uid={effectiveUid}
                    onTapBonus={() => setActiveAd({ open: true, type: 'rewarded_coins' })}
                  />
                </div>
              </div>

              {lives <= 0 && (
                <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/60 p-4">
                  <div className="animate-pop-in w-full max-w-sm rounded-2xl border-2 border-rose-200 bg-white p-6 space-y-4 shadow-2xl text-center">
                    <div>
                      <h2 className="font-display text-xl font-bold text-rose-600">
                        3 Kali Salah Jalan!
                      </h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        Kesalahan di Level {cityConfig.level} ({cityConfig.city}). Tonton iklan singkat untuk tambah nyawa atau ulang level dari awal.
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      {extraLivesUsed < 2 && (
                        <button
                          type="button"
                          onClick={() => setActiveAd({ open: true, type: 'rewarded_life' })}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-xs font-bold text-white hover:bg-emerald-400 active:scale-95 transition-transform"
                        >
                          <PlayCircle className="h-4 w-4" />
                          <span>Nonton Iklan (+1 Nyawa) · {2 - extraLivesUsed}x</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => startLevel(currentLevel)}
                        className="w-full rounded-xl bg-amber-400 px-4 py-3 text-xs font-bold text-slate-950 hover:bg-amber-300 active:scale-95 transition-transform"
                      >
                        Ulang Level dari Awal
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {levelClearResult && (
                <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/60 p-4">
                  <div className="animate-pop-in w-full max-w-md rounded-2xl border-2 border-emerald-300 bg-white p-6 space-y-4 shadow-2xl text-center">
                    <div>
                      <p className="text-xs font-bold text-emerald-600">
                        {totalInLevel} Kendaraan Tuntas · Jalanan Kota Lancar!
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
                        {cityConfig.city} Selesai!
                      </h2>
                      <p className="mt-1 text-xs font-mono tabular-nums text-slate-600">
                        Waktu: {levelClearResult.elapsedSec} detik · Salah: {mistakes}
                      </p>
                      <p className="mt-2.5 rounded-xl bg-sky-50 p-3 text-xs font-medium text-sky-900">
                        {levelClearResult.note}
                      </p>
                    </div>

                    <div className="flex flex-col gap-2.5 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => startLevel(Math.min(30, currentLevel + 1))}
                        className="flex-1 rounded-xl bg-amber-400 px-4 py-3 text-xs font-bold text-slate-950 hover:bg-amber-300 active:scale-95 transition-transform"
                      >
                        {currentLevel < 30
                          ? `Lanjut Level ${currentLevel + 1}`
                          : 'Main Lagi Level 30'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveAd({ open: true, type: 'rewarded_coins' })}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 py-3 text-xs font-bold text-white hover:bg-sky-500 active:scale-95 transition-transform"
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>Bonus Koin (Iklan)</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeSection === 'cities' && (
            <div className="pb-16 md:pb-0">
              <CitySelectView
                currentLevel={currentLevel}
                highestUnlockedLevel={effectiveHighestLevel}
                onSelectLevel={(lvl) => {
                  startLevel(lvl);
                  setActiveSection('play');
                }}
                onOpenBonusAd={() => setActiveAd({ open: true, type: 'rewarded_coins' })}
              />
            </div>
          )}

          {activeSection === 'leaderboard' && (
            <div className="pb-16 md:pb-0">
              <LeaderboardView
                profile={profile}
                isSignedIn={Boolean(firebaseUser)}
                onRequireSignIn={() => void handleAuthAction()}
                onOpenBonusAd={() => setActiveAd({ open: true, type: 'rewarded_coins' })}
              />
            </div>
          )}

          {activeSection === 'redeem' && (
            <div className="pb-16 md:pb-0">
              <RedeemPortalView
                profile={profile}
                isSignedIn={Boolean(firebaseUser)}
                standaloneWebView={false}
                onToggleStandalone={(v) => setStandaloneWebView(v)}
                onRequireSignIn={() => void handleAuthAction()}
                onOpenBonusAd={() => setActiveAd({ open: true, type: 'rewarded_coins' })}
              />
            </div>
          )}

          {activeSection === 'account' && (
            <ProfileSecurityView
              profile={profile}
              isSignedIn={Boolean(firebaseUser)}
              deviceSecurity={deviceSecurity}
              onAuthAction={() => void handleAuthAction()}
              onOpenBonusAd={() => setActiveAd({ open: true, type: 'rewarded_coins' })}
            />
          )}
        </main>

        <AppBottomNav
          activeSection={activeSection}
          onSelectSection={setActiveSection}
        />

        <KidsAdModal
          open={activeAd.open}
          adType={activeAd.type}
          uid={effectiveUid}
          onComplete={(r) => void handleAdComplete(r)}
          onClose={() => setActiveAd((p) => ({ ...p, open: false }))}
        />

        <OfflineIndicator />
      </div>
    </ErrorBoundary>
  );
}

export default App;
