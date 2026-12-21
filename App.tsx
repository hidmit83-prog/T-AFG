import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { PauseOverlay, ResultOverlay, TitleOverlay, type LocalProfileEntry } from './components/OverlayScreens';
import { DEFAULT_ATTACHMENTS, type LoadoutAttachments } from './game/attachments';
import { BattleRoyaleEngine, type LobbyTab } from './game/engine';
import type { MapId } from './game/maps';
import type { SkinId } from './game/skins';
import {
  WEAPON_ORDER,
  type Difficulty,
  type GraphicsQuality,
  type HudSnapshot,
  type MatchStats,
  type SavedProfile,
  type WeaponId,
} from './game/types';
import {
  getViewportMetrics,
  isFullscreenActive,
  requestLandscapeFullscreen,
  toggleLandscapeFullscreen,
  type LandscapeRequestResult,
  type ViewportMetrics,
} from './utils/screen';

const PROFILE_STORE_KEY = 'tafg_profiles_store_v1';
const LEGACY_PROFILE_KEYS = ['tafg_profile_v4', 'tafg_profile_v3', 'tafg_profile_v2', 'tafg_profile_v1'];

interface StoredAccount {
  id: string;
  name: string;
  isGuest: boolean;
  data: SavedProfile;
}

interface ProfileStore {
  activeId: string;
  accounts: StoredAccount[];
}

const DEFAULT_PROFILE: SavedProfile = {
  wins: 0,
  totalKills: 0,
  matches: 0,
  bestKills: 0,
  bestPlacement: 50,
  totalHeadshots: 0,
  totalDamage: 0,
  totalDistanceDriven: 0,
  selectedMap: 'aurora',
  selectedSkin: 'ranger',
  selectedWeapon: 'ar',
  attachments: { ...DEFAULT_ATTACHMENTS },
  graphicsQuality: 'low',
  sensitivity: 1.0,
  autoFire: false,
  difficulty: 'normal',
  soundMuted: false,
};

function sanitizeProfile(parsed: Partial<SavedProfile> | null | undefined, allowNonLow = true): SavedProfile {
  if (!parsed) return { ...DEFAULT_PROFILE, attachments: { ...DEFAULT_ATTACHMENTS } };
  const validWeapon =
    parsed.selectedWeapon && WEAPON_ORDER.includes(parsed.selectedWeapon) ? parsed.selectedWeapon : 'ar';
  const validAtt: LoadoutAttachments = {
    scope: parsed.attachments?.scope ?? DEFAULT_ATTACHMENTS.scope,
    muzzle: parsed.attachments?.muzzle ?? DEFAULT_ATTACHMENTS.muzzle,
    grip: parsed.attachments?.grip ?? DEFAULT_ATTACHMENTS.grip,
    mag: parsed.attachments?.mag ?? DEFAULT_ATTACHMENTS.mag,
  };
  const validDiff: Difficulty =
    parsed.difficulty === 'easy' || parsed.difficulty === 'hard' || parsed.difficulty === 'tactical'
      ? parsed.difficulty
      : 'normal';
  const validBestPlacement =
    typeof parsed.bestPlacement === 'number' && parsed.bestPlacement >= 1 && parsed.bestPlacement <= 50
      ? Math.round(parsed.bestPlacement)
      : 50;

  const rawG = String(parsed.graphicsQuality ?? 'low');
  let validGraphics: GraphicsQuality = 'low';
  if (allowNonLow) {
    if (rawG === 'medium' || rawG === 'balanced') validGraphics = 'medium';
    else if (rawG === 'high') validGraphics = 'high';
    else if (rawG === 'ultra') validGraphics = 'ultra';
  }

  const validSensitivity =
    typeof parsed.sensitivity === 'number' && Number.isFinite(parsed.sensitivity)
      ? Math.max(0.4, Math.min(2.0, parsed.sensitivity))
      : 1.0;

  return {
    wins: Number(parsed.wins) || 0,
    totalKills: Number(parsed.totalKills) || 0,
    matches: Number(parsed.matches) || 0,
    bestKills: Number(parsed.bestKills) || 0,
    bestPlacement: validBestPlacement,
    totalHeadshots: Number(parsed.totalHeadshots) || 0,
    totalDamage: Number(parsed.totalDamage) || 0,
    totalDistanceDriven: Number(parsed.totalDistanceDriven) || 0,
    selectedMap: parsed.selectedMap === 'sandstorm' || parsed.selectedMap === 'glacier' ? parsed.selectedMap : 'aurora',
    selectedSkin:
      parsed.selectedSkin && ['ranger', 'shadow', 'arctic', 'viper', 'nomad'].includes(parsed.selectedSkin)
        ? parsed.selectedSkin
        : 'ranger',
    selectedWeapon: validWeapon,
    attachments: validAtt,
    graphicsQuality: validGraphics,
    sensitivity: validSensitivity,
    autoFire: Boolean(parsed.autoFire),
    difficulty: validDiff,
    soundMuted: Boolean(parsed.soundMuted),
  };
}

function loadStore(): ProfileStore {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProfileStore>;
      if (Array.isArray(parsed.accounts) && parsed.accounts.length > 0) {
        const accounts: StoredAccount[] = parsed.accounts.map((a) => ({
          id: String(a.id || 'guest'),
          name: String(a.name || 'Guest').slice(0, 18),
          isGuest: Boolean(a.isGuest) || a.id === 'guest',
          data: sanitizeProfile(a.data, true),
        }));
        if (!accounts.some((a) => a.id === 'guest')) {
          accounts.unshift({
            id: 'guest',
            name: 'Guest',
            isGuest: true,
            data: sanitizeProfile(undefined, false),
          });
        }
        const activeId = accounts.some((a) => a.id === parsed.activeId) ? String(parsed.activeId) : 'guest';
        return { activeId, accounts };
      }
    }

    // Migrate legacy single-profile storage seamlessly
    for (const key of LEGACY_PROFILE_KEYS) {
      const legacyRaw = window.localStorage.getItem(key);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw) as Partial<SavedProfile>;
        return {
          activeId: 'guest',
          accounts: [
            {
              id: 'guest',
              name: 'Guest',
              isGuest: true,
              data: sanitizeProfile(parsed, key === 'tafg_profile_v4'),
            },
          ],
        };
      }
    }
  } catch {
    // Ignore parse/storage errors
  }

  return {
    activeId: 'guest',
    accounts: [
      {
        id: 'guest',
        name: 'Guest',
        isGuest: true,
        data: sanitizeProfile(undefined, false),
      },
    ],
  };
}

function saveStore(store: ProfileStore) {
  try {
    window.localStorage.setItem(PROFILE_STORE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors
  }
}

function buildLockNotice(res: LandscapeRequestResult): string | null {
  if (res.reason === 'ok') return null;
  if (res.reason === 'iframe') {
    return 'Browser preview blocked auto-rotation. Turn your phone sideways (enable Auto-rotate) — game view is locked to landscape.';
  }
  if (res.reason === 'unsupported') {
    return 'Auto-rotation is unavailable on this browser. Turn your phone sideways manually — game view is locked to landscape.';
  }
  return 'Orientation lock was blocked (check Android Auto-rotate). Turn your phone sideways — game view is locked to landscape.';
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BattleRoyaleEngine | null>(null);

  const [store, setStore] = useState<ProfileStore>(() => loadStore());
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [lobbyTab, setLobbyTab] = useState<LobbyTab>('lobby');
  const [result, setResult] = useState<{ won: boolean; stats: MatchStats } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isFullscreenActive());
  const [viewport, setViewport] = useState<ViewportMetrics>(() => getViewportMetrics());
  const [manualRotate, setManualRotate] = useState(false);
  const [orientationNotice, setOrientationNotice] = useState<string | null>(null);

  const activeAccount =
    store.accounts.find((a) => a.id === store.activeId) ?? store.accounts[0];
  const profile = activeAccount.data;

  const profileList: LocalProfileEntry[] = store.accounts.map((a) => ({
    id: a.id,
    name: a.name,
    isGuest: a.isGuest,
    wins: a.data.wins,
    totalKills: a.data.totalKills,
    matches: a.data.matches,
  }));

  const phase = hud?.phase ?? 'title';
  const showHud = phase === 'playing' || phase === 'plane' || phase === 'freefall' || phase === 'parachute';
  const isGameplayPhase =
    phase === 'playing' ||
    phase === 'plane' ||
    phase === 'freefall' ||
    phase === 'parachute' ||
    phase === 'paused' ||
    phase === 'victory' ||
    phase === 'eliminated';

  // Prevent portrait layout during gameplay or whenever user engages manual Rotate.
  const useVirtualLandscape = viewport.isPortrait && (manualRotate || isGameplayPhase);
  const shellW = useVirtualLandscape ? viewport.height : viewport.width;
  const shellH = useVirtualLandscape ? viewport.width : viewport.height;

  const updateProfile = useCallback((patch: Partial<SavedProfile>) => {
    setStore((prev) => {
      const accounts = prev.accounts.map((a) =>
        a.id === prev.activeId ? { ...a, data: { ...a.data, ...patch } } : a
      );
      const next = { ...prev, accounts };
      saveStore(next);
      return next;
    });
  }, []);

  const syncEngineToProfile = useCallback((p: SavedProfile) => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.setMap(p.selectedMap);
    eng.setSkin(p.selectedSkin);
    eng.setDefaultWeapon(p.selectedWeapon);
    eng.setAttachments(p.attachments);
    eng.setGraphicsQuality(p.graphicsQuality);
    eng.setDifficulty(p.difficulty);
    eng.setSensitivity(p.sensitivity);
    eng.setAutoFire(p.autoFire);
  }, []);

  const handleSwitchProfile = useCallback(
    (id: string) => {
      setStore((prev) => {
        const target = prev.accounts.find((a) => a.id === id);
        if (!target) return prev;
        const next = { ...prev, activeId: id };
        saveStore(next);
        syncEngineToProfile(target.data);
        return next;
      });
    },
    [syncEngineToProfile]
  );

  const handleCreateProfile = useCallback(
    (name: string) => {
      const cleanName = name.trim().slice(0, 18);
      if (!cleanName) return;
      const id = `local_${Date.now()}`;
      const fresh = sanitizeProfile(undefined, false);
      setStore((prev) => {
        const next: ProfileStore = {
          activeId: id,
          accounts: [...prev.accounts, { id, name: cleanName, isGuest: false, data: fresh }],
        };
        saveStore(next);
        syncEngineToProfile(fresh);
        return next;
      });
    },
    [syncEngineToProfile]
  );

  const handleDeleteProfile = useCallback(
    (id: string) => {
      if (id === 'guest') return;
      setStore((prev) => {
        const remaining = prev.accounts.filter((a) => a.id !== id);
        const nextActive = prev.activeId === id ? 'guest' : prev.activeId;
        const next: ProfileStore = { activeId: nextActive, accounts: remaining };
        saveStore(next);
        const active = remaining.find((a) => a.id === nextActive) ?? remaining[0];
        if (active) syncEngineToProfile(active.data);
        return next;
      });
    },
    [syncEngineToProfile]
  );

  const handleMatchEnd = useCallback((stats: MatchStats, won: boolean) => {
    setResult({ won, stats });
    setStore((prev) => {
      const accounts = prev.accounts.map((a) => {
        if (a.id !== prev.activeId) return a;
        const cur = a.data;
        const bestPlacement =
          cur.matches === 0
            ? stats.placement
            : Math.min(cur.bestPlacement, stats.placement > 0 ? stats.placement : cur.bestPlacement);
        return {
          ...a,
          data: {
            ...cur,
            wins: cur.wins + (won ? 1 : 0),
            totalKills: cur.totalKills + stats.kills,
            matches: cur.matches + 1,
            bestKills: Math.max(cur.bestKills, stats.kills),
            bestPlacement,
            totalHeadshots: cur.totalHeadshots + stats.headshots,
            totalDamage: cur.totalDamage + stats.damageDealt,
            totalDistanceDriven: cur.totalDistanceDriven + stats.distanceDriven,
          },
        };
      });
      const next = { ...prev, accounts };
      saveStore(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const syncViewport = () => {
      const metrics = getViewportMetrics();
      setIsFullscreen(isFullscreenActive());
      setViewport(metrics);
      if (!metrics.isPortrait) {
        setOrientationNotice(null);
      }
    };
    syncViewport();
    const vv = window.visualViewport;
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    document.addEventListener('fullscreenchange', syncViewport);
    document.addEventListener('webkitfullscreenchange', syncViewport);
    document.addEventListener('mozfullscreenchange', syncViewport);
    vv?.addEventListener('resize', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      document.removeEventListener('fullscreenchange', syncViewport);
      document.removeEventListener('webkitfullscreenchange', syncViewport);
      document.removeEventListener('mozfullscreenchange', syncViewport);
      vv?.removeEventListener('resize', syncViewport);
    };
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initialStore = loadStore();
    const initial =
      (initialStore.accounts.find((a) => a.id === initialStore.activeId) ?? initialStore.accounts[0]).data;

    const engine = new BattleRoyaleEngine(
      mount,
      (snapshot) => setHud(snapshot),
      handleMatchEnd,
      {
        mapId: initial.selectedMap,
        skinId: initial.selectedSkin,
        selectedWeapon: initial.selectedWeapon,
        attachments: initial.attachments,
        graphicsQuality: initial.graphicsQuality,
        sensitivity: initial.sensitivity,
        autoFire: initial.autoFire,
        difficulty: initial.difficulty,
        soundMuted: initial.soundMuted,
      }
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleMatchEnd]);

  // Keep Three.js canvas dimensions and camera aspect ratio locked to the active landscape shell.
  useLayoutEffect(() => {
    const resizeNow = () => {
      engineRef.current?.resizeViewport(shellW, shellH);
    };
    resizeNow();
    const raf = window.requestAnimationFrame(resizeNow);
    const t1 = window.setTimeout(resizeNow, 120);
    const t2 = window.setTimeout(resizeNow, 340);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [shellW, shellH, useVirtualLandscape]);

  const applyLandscapeAttempt = useCallback((promise: Promise<LandscapeRequestResult>, forceRotateIfPortrait: boolean) => {
    promise.then((res) => {
      const next = getViewportMetrics();
      setIsFullscreen(res.fullscreen || isFullscreenActive());
      setViewport(next);
      if (next.isPortrait) {
        if (forceRotateIfPortrait) {
          setManualRotate(true);
        }
        setOrientationNotice(buildLockNotice(res));
      } else {
        setOrientationNotice(null);
      }
    });
  }, []);

  const handleSelectTab = useCallback((tab: LobbyTab) => {
    setLobbyTab(tab);
    engineRef.current?.setLobbyTab(tab);
  }, []);

  const handleSelectDifficulty = useCallback(
    (d: Difficulty) => {
      updateProfile({ difficulty: d });
      engineRef.current?.setDifficulty(d);
    },
    [updateProfile]
  );

  const handleSelectMap = useCallback(
    (m: MapId) => {
      updateProfile({ selectedMap: m });
      engineRef.current?.setMap(m);
    },
    [updateProfile]
  );

  const handleSelectSkin = useCallback(
    (s: SkinId) => {
      updateProfile({ selectedSkin: s });
      engineRef.current?.setSkin(s);
    },
    [updateProfile]
  );

  const handleSelectWeapon = useCallback(
    (w: WeaponId) => {
      updateProfile({ selectedWeapon: w });
      engineRef.current?.setDefaultWeapon(w);
    },
    [updateProfile]
  );

  const handleChangeAttachments = useCallback(
    (att: LoadoutAttachments) => {
      updateProfile({ attachments: att });
      engineRef.current?.setAttachments(att);
    },
    [updateProfile]
  );

  const handleSelectGraphics = useCallback(
    (g: GraphicsQuality) => {
      updateProfile({ graphicsQuality: g });
      engineRef.current?.setGraphicsQuality(g);
    },
    [updateProfile]
  );

  const handleChangeSensitivity = useCallback(
    (s: number) => {
      const clamped = Math.max(0.4, Math.min(2.0, s));
      updateProfile({ sensitivity: clamped });
      engineRef.current?.setSensitivity(clamped);
    },
    [updateProfile]
  );

  const handleToggleAutoFire = useCallback(() => {
    setStore((prev) => {
      const accounts = prev.accounts.map((a) => {
        if (a.id !== prev.activeId) return a;
        const autoFire = !a.data.autoFire;
        engineRef.current?.setAutoFire(autoFire);
        return { ...a, data: { ...a.data, autoFire } };
      });
      const next = { ...prev, accounts };
      saveStore(next);
      return next;
    });
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    const req = toggleLandscapeFullscreen();
    req.then((res) => {
      const next = getViewportMetrics();
      setIsFullscreen(res.fullscreen || isFullscreenActive());
      setViewport(next);
      if (res.fullscreen && next.isPortrait && res.reason !== 'ok') {
        setOrientationNotice(buildLockNotice(res));
      } else if (!next.isPortrait) {
        setOrientationNotice(null);
      }
    });
  }, []);

  const handleManualRotate = useCallback(() => {
    const metrics = getViewportMetrics();
    if (!metrics.isPortrait) {
      setManualRotate(false);
      setOrientationNotice(null);
      return;
    }

    if (manualRotate && !isGameplayPhase) {
      setManualRotate(false);
      setOrientationNotice(null);
      return;
    }

    const req = requestLandscapeFullscreen();
    setManualRotate(true);
    applyLandscapeAttempt(req, true);
  }, [applyLandscapeAttempt, isGameplayPhase, manualRotate]);

  const handleStart = useCallback(() => {
    const req = requestLandscapeFullscreen();
    setResult(null);
    engineRef.current?.startGame(profile.difficulty);
    applyLandscapeAttempt(req, true);
  }, [applyLandscapeAttempt, profile.difficulty]);

  const handleResume = useCallback(() => {
    if (getViewportMetrics().isPortrait) {
      const req = requestLandscapeFullscreen();
      applyLandscapeAttempt(req, true);
    }
    engineRef.current?.resumeGame();
  }, [applyLandscapeAttempt]);

  const handlePause = useCallback(() => engineRef.current?.pauseGame(), []);
  const handleReturnMenu = useCallback(() => {
    setResult(null);
    setLobbyTab('lobby');
    engineRef.current?.setLobbyTab('lobby');
    engineRef.current?.returnToTitle();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
    setStore((prev) => {
      const accounts = prev.accounts.map((a) =>
        a.id === prev.activeId ? { ...a, data: { ...a.data, soundMuted: !a.data.soundMuted } } : a
      );
      const next = { ...prev, accounts };
      saveStore(next);
      return next;
    });
  }, []);

  const handleRegenerateRoom = useCallback(() => engineRef.current?.regenerateRoomCode(), []);
  const handleDismissOrientationNotice = useCallback(() => setOrientationNotice(null), []);

  const handleJoystickChange = useCallback((x: number, y: number) => engineRef.current?.setJoystick(x, y), []);
  const handleLookDelta = useCallback((dx: number, dy: number) => engineRef.current?.addLookDelta(dx, dy), []);
  const handleFireChange = useCallback((active: boolean) => engineRef.current?.setFiring(active), []);
  const handleJump = useCallback(() => engineRef.current?.triggerJump(), []);
  const handleDropPlane = useCallback(() => engineRef.current?.dropFromPlane(), []);
  const handleDeployParachute = useCallback(() => engineRef.current?.deployParachute(), []);
  const handleCrouch = useCallback(() => engineRef.current?.toggleCrouch(), []);
  const handleSprint = useCallback(() => engineRef.current?.toggleSprint(), []);
  const handleAds = useCallback(() => engineRef.current?.toggleAds(), []);
  const handleReload = useCallback(() => engineRef.current?.triggerReload(), []);
  const handleHeal = useCallback(() => engineRef.current?.triggerHeal(), []);
  const handleUseItem = useCallback((kind: 'medkit' | 'bandage' | 'armor') => engineRef.current?.useInventoryItem(kind), []);
  const handleSwitchWeapon = useCallback((id: WeaponId) => engineRef.current?.switchWeapon(id), []);
  const handlePickup = useCallback(() => engineRef.current?.pickupNearbyLoot(), []);
  const handleVehicleToggle = useCallback(() => engineRef.current?.enterOrExitVehicle(), []);
  const handleVehicleBoostChange = useCallback((active: boolean) => engineRef.current?.setVehicleBoost(active), []);

  const effectiveMuted = hud?.soundMuted ?? profile.soundMuted;

  const shellStyle: React.CSSProperties = useVirtualLandscape
    ? {
        position: 'fixed',
        top: 0,
        left: 0,
        width: `${shellW}px`,
        height: `${shellH}px`,
        transform: `translate(${viewport.width}px, 0px) rotate(90deg)`,
        transformOrigin: '0 0',
      }
    : {
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
      };

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0b1117]">
      <div
        style={shellStyle}
        className={`overflow-hidden bg-[#0b1117] ${useVirtualLandscape ? 'virtual-landscape' : ''}`}
      >
        <div ref={canvasMountRef} className="absolute inset-0 w-full h-full touch-game" />

        {phase === 'title' && (
          <TitleOverlay
            profile={profile}
            activeProfileId={activeAccount.id}
            activeProfileName={activeAccount.name}
            profiles={profileList}
            onSwitchProfile={handleSwitchProfile}
            onCreateProfile={handleCreateProfile}
            onDeleteProfile={handleDeleteProfile}
            lobbyTab={lobbyTab}
            difficulty={profile.difficulty}
            mapId={profile.selectedMap}
            skinId={profile.selectedSkin}
            selectedWeapon={profile.selectedWeapon}
            attachments={profile.attachments}
            graphicsQuality={profile.graphicsQuality}
            sensitivity={profile.sensitivity}
            autoFire={profile.autoFire}
            roomCode={hud?.roomCode ?? 'AFG-0000'}
            muted={effectiveMuted}
            isFullscreen={isFullscreen}
            isPortrait={viewport.isPortrait}
            isRotatedLandscape={useVirtualLandscape}
            orientationNotice={orientationNotice}
            onSelectTab={handleSelectTab}
            onSelectDifficulty={handleSelectDifficulty}
            onSelectMap={handleSelectMap}
            onSelectSkin={handleSelectSkin}
            onSelectWeapon={handleSelectWeapon}
            onChangeAttachments={handleChangeAttachments}
            onSelectGraphics={handleSelectGraphics}
            onChangeSensitivity={handleChangeSensitivity}
            onToggleAutoFire={handleToggleAutoFire}
            onRegenerateRoom={handleRegenerateRoom}
            onToggleMute={handleToggleMute}
            onToggleFullscreen={handleToggleFullscreen}
            onManualRotate={handleManualRotate}
            onDismissOrientationNotice={handleDismissOrientationNotice}
            onStart={handleStart}
          />
        )}

        {hud && showHud && (
          <GameHUD
            hud={hud}
            rotatedLandscape={useVirtualLandscape}
            isPortrait={viewport.isPortrait}
            onManualRotate={handleManualRotate}
            onJoystickChange={handleJoystickChange}
            onLookDelta={handleLookDelta}
            onFireChange={handleFireChange}
            onJump={handleJump}
            onDropPlane={handleDropPlane}
            onDeployParachute={handleDeployParachute}
            onCrouch={handleCrouch}
            onSprint={handleSprint}
            onAds={handleAds}
            onReload={handleReload}
            onHeal={handleHeal}
            onUseItem={handleUseItem}
            onSwitchWeapon={handleSwitchWeapon}
            onPickup={handlePickup}
            onVehicleToggle={handleVehicleToggle}
            onVehicleBoostChange={handleVehicleBoostChange}
            onToggleAutoFire={handleToggleAutoFire}
            onPause={handlePause}
            onToggleMute={handleToggleMute}
          />
        )}

        {phase === 'paused' && (
          <PauseOverlay
            muted={effectiveMuted}
            roomCode={hud?.roomCode ?? 'AFG-0000'}
            sensitivity={profile.sensitivity}
            isFullscreen={isFullscreen}
            isRotatedLandscape={useVirtualLandscape}
            orientationNotice={orientationNotice}
            onChangeSensitivity={handleChangeSensitivity}
            onToggleFullscreen={handleToggleFullscreen}
            onManualRotate={handleManualRotate}
            onResume={handleResume}
            onRestart={handleStart}
            onExit={handleReturnMenu}
            onToggleMute={handleToggleMute}
          />
        )}

        {result && (phase === 'victory' || phase === 'eliminated') && (
          <ResultOverlay
            won={result.won}
            stats={result.stats}
            onReplay={handleStart}
            onMenu={handleReturnMenu}
          />
        )}
      </div>
    </div>
  );
}
