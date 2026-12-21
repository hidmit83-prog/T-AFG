import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Backpack,
  Bike,
  Car,
  ChevronDown,
  Crosshair,
  Gauge,
  HeartPulse,
  LogOut,
  Package,
  Pause,
  Plane,
  RotateCw,
  Shield,
  Smartphone,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { GRIP_SPECS, MAG_SPECS, MUZZLE_SPECS, SCOPE_SPECS } from '../game/attachments';
import { RARITY_META, WEAPON_SPECS, type HudSnapshot, type WeaponId } from '../game/types';
import { mapDeltaToLandscape } from '../utils/screen';
import { Minimap } from './Minimap';
import { TouchJoystick } from './TouchJoystick';

interface GameHUDProps {
  hud: HudSnapshot;
  onJoystickChange: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onFireChange: (active: boolean) => void;
  onJump: () => void;
  onDropPlane: () => void;
  onDeployParachute: () => void;
  onCrouch: () => void;
  onSprint: () => void;
  onAds: () => void;
  onReload: () => void;
  onHeal: () => void;
  onUseItem: (kind: 'medkit' | 'bandage' | 'armor') => void;
  onSwitchWeapon: (id: WeaponId) => void;
  onPickup: () => void;
  onVehicleToggle: () => void;
  onVehicleBoostChange: (active: boolean) => void;
  onToggleAutoFire: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  rotatedLandscape?: boolean;
  isPortrait?: boolean;
  onManualRotate?: () => void;
}

export function GameHUD({
  hud,
  onJoystickChange,
  onLookDelta,
  onFireChange,
  onJump,
  onDropPlane,
  onDeployParachute,
  onCrouch,
  onSprint,
  onAds,
  onReload,
  onHeal,
  onUseItem,
  onSwitchWeapon,
  onPickup,
  onVehicleToggle,
  onVehicleBoostChange,
  onToggleAutoFire,
  onPause,
  onToggleMute,
  rotatedLandscape = false,
  isPortrait = false,
  onManualRotate,
}: GameHUDProps) {
  const lookPointerRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const firePointerRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const boostPointerRef = useRef<number | null>(null);
  const [bagOpen, setBagOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Tab' || e.code === 'KeyI') {
        e.preventDefault();
        setBagOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isAirborne = hud.phase === 'plane' || hud.phase === 'freefall' || hud.phase === 'parachute';
  const isDriving = hud.activeVehicle !== null && hud.phase === 'playing';
  const activeSpec = WEAPON_SPECS[hud.activeWeaponId];
  const activeSlot = hud.weapons.find((w) => w.id === hud.activeWeaponId);
  const hpPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const shieldPct = Math.max(0, Math.min(100, (hud.shield / hud.maxShield) * 100));
  const showScopeOverlay = hud.isAds && !isAirborne && !isDriving && hud.phase === 'playing' && hud.activeScope !== 'iron';
  const isMagnifiedScope = showScopeOverlay && (hud.activeScope === 'sniper8x' || hud.activeScope === 'acog4x');

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerRef.current !== null || bagOpen) return;
    lookPointerRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Older Android WebView guard
    }
    if (!isAirborne && !isDriving && e.pointerType === 'mouse' && e.button === 0) {
      onFireChange(true);
    } else if (!isAirborne && !isDriving && e.pointerType === 'mouse' && e.button === 2) {
      onAds();
    }
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const cur = lookPointerRef.current;
    if (!cur || cur.id !== e.pointerId) return;
    const mapped = mapDeltaToLandscape(e.clientX - cur.x, e.clientY - cur.y, rotatedLandscape);
    onLookDelta(mapped.x, mapped.y);
    cur.x = e.clientX;
    cur.y = e.clientY;
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerRef.current?.id !== e.pointerId) return;
    if (e.pointerType === 'mouse' && e.button === 0) onFireChange(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    lookPointerRef.current = null;
  };

  const handleFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (firePointerRef.current !== null) return;
    firePointerRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    onFireChange(true);
  };

  const handleFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const cur = firePointerRef.current;
    if (!cur || cur.id !== e.pointerId) return;
    e.stopPropagation();
    // Simultaneous aim-while-firing on Android touchscreens (orientation-aware)
    const mapped = mapDeltaToLandscape(e.clientX - cur.x, e.clientY - cur.y, rotatedLandscape);
    onLookDelta(mapped.x, mapped.y);
    cur.x = e.clientX;
    cur.y = e.clientY;
  };

  const handleFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (firePointerRef.current?.id !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    firePointerRef.current = null;
    onFireChange(false);
  };

  const handleBoostDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (boostPointerRef.current !== null) return;
    boostPointerRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Older Android WebView guard
    }
    onVehicleBoostChange(true);
  };

  const handleBoostUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (boostPointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    boostPointerRef.current = null;
    onVehicleBoostChange(false);
  };

  const formatCompassDir = (deg: number) => {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return dirs[Math.round(deg / 45) % 8];
  };

  const unlockedWeapons = hud.weapons.filter((w) => w.unlocked);
  const vehHpPct = hud.activeVehicle ? Math.max(0, Math.min(100, (hud.activeVehicle.hp / hud.activeVehicle.maxHp) * 100)) : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {/* Right-side drag look pad (strictly beneath interactive buttons) */}
      <div
        className="pointer-events-auto touch-game absolute inset-y-0 right-0 w-[56%] z-10"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        onLostPointerCapture={() => {
          lookPointerRef.current = null;
        }}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Multi-Scope Reticle Overlays */}
      {showScopeOverlay && hud.activeScope === 'sniper8x' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <div
            className="absolute inset-0"
            style={{ background: 'radial-gradient(circle at center, transparent 27%, rgba(5,8,12,0.96) 35%, #05080c 100%)' }}
          />
          <div className="relative w-[62vmin] h-[62vmin] rounded-full border-2 border-lime-400/60">
            <div className="absolute left-0 right-0 top-1/2 h-px bg-lime-300/75" />
            <div className="absolute top-0 bottom-0 left-1/2 w-px bg-lime-300/75" />
            {[-20, -10, 10, 20].map((off) => (
              <div
                key={off}
                className="absolute left-1/2 -translate-x-1/2 w-3 h-px bg-lime-300/80"
                style={{ top: `calc(50% + ${off}px)` }}
              />
            ))}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-red-500" />
            <span className="absolute bottom-4 left-1/2 -translate-x-1/2 font-mono-num text-[11px] font-bold text-lime-300/80">
              8x
            </span>
          </div>
        </div>
      )}

      {showScopeOverlay && hud.activeScope === 'acog4x' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <div
            className="absolute inset-0"
            style={{ background: 'radial-gradient(circle at center, transparent 34%, rgba(5,8,12,0.88) 44%, #05080c 100%)' }}
          />
          <div className="relative w-[54vmin] h-[54vmin] rounded-full border-2 border-amber-400/55">
            <div className="absolute left-1/2 top-1/2 bottom-0 w-px -translate-x-1/2 bg-amber-300/80" />
            <div className="absolute left-6 right-6 top-1/2 h-px bg-amber-300/50" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-[9px] border-b-red-500" />
            <span className="absolute bottom-3 left-1/2 -translate-x-1/2 font-mono-num text-[11px] font-bold text-amber-300/85">
              4x
            </span>
          </div>
        </div>
      )}

      {showScopeOverlay && hud.activeScope === 'holo2x' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <div className="relative w-16 h-16 border-2 border-amber-400/80 rounded-lg">
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full border border-amber-300" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-amber-400" />
          </div>
        </div>
      )}

      {showScopeOverlay && hud.activeScope === 'reddot' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <div className="relative w-11 h-11 rounded-full border border-red-400/45 flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
          </div>
        </div>
      )}

      {/* Damage screen flash */}
      {hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-75"
          style={{ opacity: hud.damageFlash, boxShadow: 'inset 0 0 110px 34px rgba(220, 38, 38, 0.72)' }}
        />
      )}

      {/* Storm edge tint */}
      {hud.inStorm && (
        <div
          className="pointer-events-none fixed inset-0 z-10"
          style={{ boxShadow: 'inset 0 0 90px 18px rgba(56, 189, 248, 0.45)' }}
        />
      )}

      {/* Directional damage arc */}
      {hud.damageAngle !== null && (
        <div
          className="pointer-events-none fixed left-1/2 top-1/2 w-40 h-40 z-20"
          style={{ transform: `translate(-50%, -50%) rotate(${-hud.damageAngle}rad)` }}
        >
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-14 h-2.5 rounded-full bg-red-500/85" />
        </div>
      )}

      {/* Floating Projected Damage Numbers */}
      {hud.damageNumbers.map((d) => (
        <div
          key={d.id}
          className={`pointer-events-none fixed z-25 font-mono-num font-extrabold leading-none drop-shadow-md ${
            d.kill ? 'text-red-400 text-lg' : d.headshot ? 'text-amber-300 text-base' : 'text-white text-sm'
          }`}
          style={{ left: `${d.x}%`, top: `${d.y}%`, opacity: d.alpha, transform: 'translate(-50%, -50%)' }}
        >
          {d.amount}
        </div>
      ))}

      {/* Dynamic Center Crosshair + Target HP Bar + Hitmarker */}
      {!isMagnifiedScope && !showScopeOverlay && !isAirborne && !isDriving && (
        <div className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20">
          <div className="relative w-1 h-1 rounded-full bg-white/90">
            <div className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2.5 bg-white/90" style={{ bottom: hud.currentSpreadPx }} />
            <div className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2.5 bg-white/90" style={{ top: hud.currentSpreadPx }} />
            <div className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5 bg-white/90" style={{ right: hud.currentSpreadPx }} />
            <div className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5 bg-white/90" style={{ left: hud.currentSpreadPx }} />
          </div>

          {hud.hitMarker.active && (
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7">
              <div
                className={`absolute left-1/2 top-1/2 w-3.5 h-[2.5px] -translate-x-1/2 -translate-y-1/2 rotate-45 ${
                  hud.hitMarker.kill ? 'bg-red-500' : hud.hitMarker.headshot ? 'bg-amber-400' : 'bg-white'
                }`}
              />
              <div
                className={`absolute left-1/2 top-1/2 w-3.5 h-[2.5px] -translate-x-1/2 -translate-y-1/2 -rotate-45 ${
                  hud.hitMarker.kill ? 'bg-red-500' : hud.hitMarker.headshot ? 'bg-amber-400' : 'bg-white'
                }`}
              />
            </div>
          )}

          {hud.targetName && (
            <div className="absolute top-7 left-1/2 -translate-x-1/2 flex flex-col items-center gap-0.5 whitespace-nowrap">
              <span className="text-[11px] font-semibold tracking-wider text-red-400">{hud.targetName}</span>
              {hud.targetHpPct !== null && (
                <div className="w-16 h-1 bg-black/75 rounded-full overflow-hidden">
                  <div className="h-full bg-red-500" style={{ width: `${hud.targetHpPct}%` }} />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Hitmarker overlay while scoped */}
      {showScopeOverlay && hud.hitMarker.active && (
        <div className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 z-20">
          <div
            className={`absolute left-1/2 top-1/2 w-3.5 h-[2.5px] -translate-x-1/2 -translate-y-1/2 rotate-45 ${
              hud.hitMarker.kill ? 'bg-red-500' : hud.hitMarker.headshot ? 'bg-amber-400' : 'bg-white'
            }`}
          />
          <div
            className={`absolute left-1/2 top-1/2 w-3.5 h-[2.5px] -translate-x-1/2 -translate-y-1/2 -rotate-45 ${
              hud.hitMarker.kill ? 'bg-red-500' : hud.hitMarker.headshot ? 'bg-amber-400' : 'bg-white'
            }`}
          />
        </div>
      )}

      {/* TOP BAR */}
      <div className="absolute top-0 left-0 right-0 pt-safe pl-safe pr-safe flex items-start justify-between gap-2 z-30">
        <div className="flex items-start gap-2.5">
          <div className="hidden sm:block">
            <Minimap data={hud.minimap} mapId={hud.mapId} size={104} />
          </div>
          <div className="sm:hidden">
            <Minimap data={hud.minimap} mapId={hud.mapId} size={82} />
          </div>

          <div className="flex flex-col gap-1 pt-0.5">
            <div className="bg-[#0c1219]/85 border border-white/15 px-3 py-1.5 rounded-lg flex items-center gap-3 text-xs">
              <div className="flex items-baseline gap-1.5">
                <span className="text-slate-400 text-[10px]">Alive</span>
                <span className="font-mono-num text-sm font-bold text-amber-400">
                  {hud.alive}/{hud.totalPlayers}
                </span>
              </div>
              <span className="text-white/20">·</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-slate-400 text-[10px]">Kills</span>
                <span className="font-mono-num text-sm font-bold text-white">{hud.kills}</span>
              </div>
            </div>

            <div
              className={`bg-[#0c1219]/85 border px-3 py-1 rounded-lg flex items-center gap-2 text-[11px] ${
                hud.inStorm ? 'border-sky-400/70 text-sky-300' : 'border-white/12 text-slate-200'
              }`}
            >
              <span className="font-medium">
                {isAirborne
                  ? `Altitude ${hud.altitude}m`
                  : hud.inStorm
                  ? 'Outside Zone'
                  : hud.zoneShrinking
                  ? `Zone ${hud.zoneStage} Closing`
                  : `Zone ${hud.zoneStage}`}
              </span>
              {!isAirborne && <span className="font-mono-num font-bold text-white">{hud.zoneTimer}s</span>}
              {!isAirborne && hud.distanceToSafe > 0 && (
                <>
                  <span className="text-white/25">·</span>
                  <span className="font-mono-num text-slate-300">{hud.distanceToSafe}m</span>
                </>
              )}
            </div>

            {hud.airdropActive && !isAirborne && (
              <div className="text-[11px] font-semibold text-amber-300 pl-1">
                Supply crate active — check gold square
              </div>
            )}
          </div>
        </div>

        {/* Top-Center: Compass */}
        <div className="hidden md:flex items-center gap-2 bg-[#0c1219]/82 border border-white/15 px-3.5 py-1.5 rounded-lg text-xs">
          <span className="font-mono-num font-bold text-amber-400">{hud.compassHeading}°</span>
          <span className="text-white/25">·</span>
          <span className="font-display font-bold tracking-wider text-white text-sm">
            {formatCompassDir(hud.compassHeading)}
          </span>
        </div>

        {/* Top-Right: Audio, Auto-Fire, Pause & Kill Feed */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            {!isAirborne && !isDriving && (
              <button
                onClick={onToggleAutoFire}
                className={`min-h-[40px] px-2.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${
                  hud.autoFire
                    ? 'bg-amber-500 border-amber-300 text-slate-950'
                    : 'bg-[#0c1219]/84 border-white/15 text-slate-300'
                }`}
              >
                Auto-Fire
              </button>
            )}
            {onManualRotate && (isPortrait || rotatedLandscape) && (
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onManualRotate}
                className="touch-game min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#0c1219]/84 border border-amber-400/50 text-amber-300 active:scale-95 transition-transform"
                aria-label="Rotate screen to landscape"
                title="Rotate to Landscape"
              >
                <Smartphone className="w-4 h-4 -rotate-90" />
              </button>
            )}
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onToggleMute}
              className="touch-game min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#0c1219]/84 border border-white/15 text-slate-200 hover:text-white active:scale-95 transition-transform"
              aria-label={hud.soundMuted ? 'Unmute audio' : 'Mute audio'}
            >
              {hud.soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onPause}
              className="touch-game min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#0c1219]/84 border border-white/15 text-slate-200 hover:text-white active:scale-95 transition-transform"
              aria-label="Pause game"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {hud.killFeed.length > 0 && (
            <div className="flex flex-col items-end gap-1 text-[11px] leading-tight pr-0.5">
              {hud.killFeed.slice(0, 4).map((entry) => (
                <div
                  key={entry.id}
                  className={`px-2 py-1 rounded bg-[#0c1219]/78 border flex items-center gap-1.5 whitespace-nowrap ${
                    entry.isPlayerInvolved ? 'border-amber-400/50 text-amber-300' : 'border-white/10 text-slate-300'
                  }`}
                >
                  <span className="font-semibold">{entry.killer}</span>
                  <span className="text-slate-400 text-[10px]">{entry.weapon}</span>
                  {entry.headshot && (
                    <span className="px-1 py-0.2 rounded bg-red-500/25 border border-red-400/50 text-[9px] font-bold text-red-300">
                      HS
                    </span>
                  )}
                  {entry.vehicleKill && <Car className="w-3 h-3 text-sky-400" />}
                  <span className="font-semibold text-white">{entry.victim}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* AIRBORNE DROP / PARACHUTE CONTROLS */}
      {isAirborne && (
        <div className="pointer-events-auto fixed bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3 z-30">
          <div className="bg-[#0c1219]/85 border border-white/15 px-4 py-1.5 rounded-lg text-xs text-slate-200 flex items-center gap-3">
            <Plane className="w-4 h-4 text-amber-400" />
            <span>
              {hud.phase === 'plane'
                ? 'Choose your drop zone over the island'
                : hud.phase === 'freefall'
                ? `Freefall · ${hud.verticalSpeed} m/s · Steer with joystick`
                : `Parachute open · ${hud.altitude}m to ground`}
            </span>
          </div>

          {hud.phase === 'plane' && (
            <button
              onClick={onDropPlane}
              className="min-h-[58px] px-10 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-display font-extrabold text-2xl tracking-wider border-2 border-amber-200 shadow-lg"
            >
              DROP NOW
            </button>
          )}

          {hud.phase === 'freefall' && (
            <button
              onClick={onDeployParachute}
              className="min-h-[56px] px-9 rounded-xl bg-sky-500 hover:bg-sky-400 active:scale-95 text-slate-950 font-display font-extrabold text-xl tracking-wider border-2 border-sky-200 shadow-lg"
            >
              OPEN PARACHUTE
            </button>
          )}
        </div>
      )}

      {/* Reload / Heal Progress Strip */}
      {!isAirborne && !isDriving && (hud.isReloading || hud.isHealing) && (
        <div className="pointer-events-none fixed left-1/2 bottom-[126px] sm:bottom-[110px] -translate-x-1/2 w-44 z-30">
          <div className="text-center text-[11px] font-semibold text-white mb-1">
            {hud.isReloading
              ? 'Reloading'
              : hud.healingKind === 'armor'
              ? 'Installing Armor Plate'
              : hud.healingKind === 'bandage'
              ? 'Applying Bandage'
              : 'Applying Medkit'}
          </div>
          <div className="h-1.5 w-full bg-[#0c1219]/85 rounded-full overflow-hidden border border-white/15">
            <div
              className={`h-full ${
                hud.isReloading ? 'bg-amber-400' : hud.healingKind === 'armor' ? 'bg-sky-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.round((hud.isReloading ? hud.reloadProgress : hud.healProgress) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Unarmed reminder banner (only when player lands without a gun) */}
      {!isAirborne && !isDriving && !hud.hasWeapon && !hud.nearbyLoot && !bagOpen && (
        <div className="pointer-events-none fixed left-1/2 top-[18%] -translate-x-1/2 z-20 px-3 py-1.5 rounded-lg bg-[#0c1219]/84 border border-amber-400/55 text-[11px] font-semibold text-amber-200 whitespace-nowrap">
          Unarmed · Search houses &amp; glowing crates for weapons
        </div>
      )}

      {/* Contextual Nearby Prompts (Loot / Loot Box / Vehicle) */}
      {!isAirborne && !isDriving && !bagOpen && (hud.nearbyLoot || hud.nearbyVehicle) && (
        <div className="pointer-events-auto fixed left-1/2 top-[58%] -translate-x-1/2 z-30 flex flex-col items-center gap-2">
          {hud.nearbyVehicle && (
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onVehicleToggle}
              className="touch-game min-h-[44px] px-4 py-2 rounded-lg bg-[#0c1219]/92 border border-sky-400/80 text-white text-xs font-semibold flex items-center gap-2 active:scale-95 transition-transform whitespace-nowrap"
            >
              {hud.nearbyVehicle.kind === 'bike' ? (
                <Bike className="w-4 h-4 text-sky-400" />
              ) : (
                <Car className="w-4 h-4 text-sky-400" />
              )}
              <span>
                {hud.nearbyVehicle.kind === 'bike' ? 'Mount' : 'Enter'} {hud.nearbyVehicle.name}
              </span>
              <span className="font-mono-num text-[10px] text-slate-400 ml-1">[G]</span>
            </button>
          )}
          {hud.nearbyLoot && (() => {
            const rm = RARITY_META[hud.nearbyLoot.rarity];
            const verb =
              hud.nearbyLoot.kind === 'lootbox' || hud.nearbyLoot.kind === 'airdrop'
                ? 'Open'
                : hud.nearbyLoot.kind === 'weapon'
                ? 'Equip'
                : 'Pick up';
            return (
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onPickup}
                className={`touch-game min-h-[46px] px-4 py-2 rounded-lg bg-[#0c1219]/94 border-2 ${rm.borderClass} text-white text-xs font-semibold flex items-center gap-2 active:scale-95 transition-transform whitespace-nowrap shadow-lg`}
              >
                <Package className={`w-4 h-4 ${rm.textClass}`} />
                <span>
                  {verb} {hud.nearbyLoot.label}
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${rm.badgeClass}`}>
                  {rm.label}
                </span>
                <span className="font-mono-num text-[10px] text-slate-400">[E]</span>
              </button>
            );
          })()}
        </div>
      )}

      {/* Backpack / Inventory Drawer (scrollable on short landscape Android screens) */}
      {bagOpen && !isAirborne && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#070b10]/80 p-3">
          <div className="w-full max-w-lg max-h-[calc(100dvh-20px)] scroll-y rounded-xl bg-[#101822] border border-white/15 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Backpack className="w-5 h-5 text-amber-400" />
                <h3 className="font-display font-extrabold text-2xl tracking-wide text-white">BACKPACK</h3>
                <span className="font-mono-num text-xs text-slate-400 ml-2">
                  {hud.inventory.usedSlots}/{hud.inventory.maxSlots} slots
                </span>
              </div>
              <button
                onClick={() => setBagOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-lg border border-white/15 flex items-center justify-center text-slate-200 hover:bg-white/5"
                aria-label="Close inventory"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Active Attachments Summary */}
            <div className="grid grid-cols-4 gap-1.5 bg-[#0c1219] border border-white/10 rounded-lg p-2.5 text-[10px]">
              <div>
                <div className="text-slate-400">Scope</div>
                <div className="font-semibold text-amber-300 truncate">{SCOPE_SPECS[hud.attachments.scope].name}</div>
              </div>
              <div>
                <div className="text-slate-400">Muzzle</div>
                <div className="font-semibold text-white truncate">{MUZZLE_SPECS[hud.attachments.muzzle].name}</div>
              </div>
              <div>
                <div className="text-slate-400">Grip</div>
                <div className="font-semibold text-white truncate">{GRIP_SPECS[hud.attachments.grip].name}</div>
              </div>
              <div>
                <div className="text-slate-400">Mag</div>
                <div className="font-semibold text-white truncate">{MAG_SPECS[hud.attachments.mag].name}</div>
              </div>
            </div>

            {/* Medical & Armor Supplies */}
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => {
                  onUseItem('medkit');
                  setBagOpen(false);
                }}
                disabled={hud.inventory.medkits <= 0 || hud.health >= hud.maxHealth}
                className="min-h-[60px] p-2.5 rounded-lg bg-[#0c1219] border border-emerald-500/35 text-left disabled:opacity-40 hover:border-emerald-400"
              >
                <div className="text-[11px] text-emerald-300 font-semibold">Medkit</div>
                <div className="font-mono-num text-sm font-bold text-white mt-0.5">x{hud.inventory.medkits} · +55 HP</div>
              </button>
              <button
                onClick={() => {
                  onUseItem('bandage');
                  setBagOpen(false);
                }}
                disabled={hud.inventory.bandages <= 0 || hud.health >= hud.maxHealth}
                className="min-h-[60px] p-2.5 rounded-lg bg-[#0c1219] border border-lime-500/35 text-left disabled:opacity-40 hover:border-lime-400"
              >
                <div className="text-[11px] text-lime-300 font-semibold">Bandage</div>
                <div className="font-mono-num text-sm font-bold text-white mt-0.5">x{hud.inventory.bandages} · +25 HP</div>
              </button>
              <button
                onClick={() => {
                  onUseItem('armor');
                  setBagOpen(false);
                }}
                disabled={hud.inventory.armorPlates <= 0 || hud.shield >= hud.maxShield}
                className="min-h-[60px] p-2.5 rounded-lg bg-[#0c1219] border border-sky-500/35 text-left disabled:opacity-40 hover:border-sky-400"
              >
                <div className="text-[11px] text-sky-300 font-semibold">Armor Plate</div>
                <div className="font-mono-num text-sm font-bold text-white mt-0.5">x{hud.inventory.armorPlates} · +50 AP</div>
              </button>
            </div>

            {/* Weapons Loadout */}
            <div className="flex flex-col gap-1.5 min-h-0">
              {hud.weapons.map((slot) => {
                const spec = WEAPON_SPECS[slot.id];
                const isActive = hud.hasWeapon && slot.id === hud.activeWeaponId;
                const rm = RARITY_META[slot.rarity];
                return (
                  <button
                    key={slot.id}
                    onClick={() => {
                      if (slot.unlocked) {
                        onSwitchWeapon(slot.id);
                        setBagOpen(false);
                      }
                    }}
                    disabled={!slot.unlocked}
                    className={`w-full px-3 py-2.5 rounded-lg border flex items-center justify-between text-left ${
                      isActive
                        ? 'bg-[#1a2430] border-amber-400 text-white'
                        : slot.unlocked
                        ? `bg-[#0c1219] ${rm.borderClass} text-slate-200 hover:border-white/50`
                        : 'bg-[#0c1219]/40 border-white/5 text-slate-600'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold flex items-center gap-2">
                        <span>{spec.name}</span>
                        {slot.unlocked && (
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${rm.badgeClass}`}>
                            {rm.label}
                          </span>
                        )}
                        <span className="text-[10px] font-normal text-slate-400">{spec.category}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        DMG {spec.damage * spec.pellets} · Rate {spec.fireRate}/s · Range {spec.range}m
                      </div>
                    </div>
                    <div className="font-mono-num text-xs font-bold">
                      {slot.unlocked ? `${slot.ammo}/${slot.reserve}` : 'Not Found'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM CONTROLS & STATUS */}
      <div className="absolute bottom-0 left-0 right-0 pb-safe pl-safe pr-safe flex items-end justify-between gap-2 z-30">
        {/* Bottom-Left: Touch Joystick + Sprint/Bag */}
        <div className="pointer-events-auto flex flex-col items-start gap-2">
          {!isAirborne && !isDriving && (
            <div className="flex items-center gap-1.5">
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onSprint}
                className={`touch-game min-h-[38px] px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-transform whitespace-nowrap ${
                  hud.isSprinting
                    ? 'bg-amber-500 border-amber-300 text-slate-950'
                    : 'bg-[#0c1219]/82 border-white/20 text-slate-200'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Sprint</span>
              </button>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setBagOpen((v) => !v)}
                className="touch-game min-h-[38px] px-2.5 rounded-lg border bg-[#0c1219]/82 border-white/20 text-slate-200 flex items-center gap-1.5 text-xs font-semibold active:scale-95 transition-transform whitespace-nowrap"
                aria-label="Open backpack inventory"
              >
                <Backpack className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-mono-num">{hud.inventory.usedSlots}</span>
              </button>
            </div>
          )}
          <TouchJoystick onChange={onJoystickChange} size={108} rotatedLandscape={rotatedLandscape} />
        </div>

        {/* Bottom-Center: Vehicle Speed/HP HUD or Player Health/Weapons */}
        {!isAirborne && isDriving && hud.activeVehicle && (
          <div className="pointer-events-auto flex flex-col items-center gap-2 pb-1 w-full max-w-[300px] sm:max-w-[340px]">
            <div className="w-full bg-[#0c1219]/88 border border-sky-400/50 rounded-lg p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {hud.activeVehicle.kind === 'bike' ? (
                  <Bike className="w-6 h-6 text-sky-400" />
                ) : (
                  <Car className="w-6 h-6 text-sky-400" />
                )}
                <div>
                  <div className="text-[11px] font-semibold text-slate-300 leading-tight">{hud.activeVehicle.name}</div>
                  <div className="w-28 h-2 bg-slate-800 rounded-sm overflow-hidden mt-1">
                    <div
                      className={`h-full transition-[width] duration-150 ${vehHpPct < 30 ? 'bg-red-500' : 'bg-sky-400'}`}
                      style={{ width: `${vehHpPct}%` }}
                    />
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono-num text-2xl font-extrabold text-white leading-none flex items-center justify-end gap-1">
                  <Gauge className="w-4 h-4 text-amber-400" />
                  <span>{hud.activeVehicle.speedKmh}</span>
                </div>
                <div className="text-[10px] text-slate-400 font-medium">KM/H</div>
              </div>
            </div>
          </div>
        )}

        {!isAirborne && !isDriving && (
          <div className="pointer-events-auto flex flex-col items-center gap-1.5 pb-1 w-full max-w-[300px] sm:max-w-[390px]">
            <div className="w-full bg-[#0c1219]/85 border border-white/15 rounded-lg p-2 flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <div className="flex-1 h-2 bg-slate-800 rounded-sm overflow-hidden">
                  <div className="h-full bg-sky-400 transition-[width] duration-150" style={{ width: `${shieldPct}%` }} />
                </div>
                <span className="font-mono-num text-[11px] font-bold text-sky-300 w-7 text-right">{hud.shield}</span>
              </div>
              <div className="flex items-center gap-2">
                <HeartPulse className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <div className="flex-1 h-2.5 bg-slate-800 rounded-sm overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      hpPct < 30 ? 'bg-red-500' : hpPct < 60 ? 'bg-amber-400' : 'bg-emerald-400'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <span className="font-mono-num text-xs font-bold text-white w-7 text-right">{hud.health}</span>
              </div>
            </div>

            <div className="w-full flex items-center justify-start sm:justify-center gap-1 scroll-x">
              {unlockedWeapons.length === 0 && (
                <div className="shrink-0 min-h-[40px] px-3 rounded-lg border border-dashed border-white/25 bg-[#0c1219]/75 text-[11px] font-semibold text-slate-300 flex items-center">
                  No weapon yet — loot a gun
                </div>
              )}
              {unlockedWeapons.slice(0, 6).map((slot) => {
                const spec = WEAPON_SPECS[slot.id];
                const isActive = hud.hasWeapon && slot.id === hud.activeWeaponId;
                const rm = RARITY_META[slot.rarity];
                return (
                  <button
                    key={slot.id}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => onSwitchWeapon(slot.id)}
                    className={`shrink-0 min-w-[52px] min-h-[42px] px-2 py-1 rounded-lg border flex flex-col items-center justify-center transition-colors ${
                      isActive
                        ? 'bg-[#1a2430]/95 border-amber-400 text-white'
                        : `bg-[#0c1219]/82 ${rm.borderClass} text-slate-300 hover:border-white/50`
                    }`}
                  >
                    <span className={`text-[10px] font-bold tracking-wide leading-none whitespace-nowrap ${rm.textClass}`}>
                      {spec.shortName}
                    </span>
                    <span className="font-mono-num text-[10px] mt-1 leading-none text-slate-300">
                      {slot.ammo}/{slot.reserve}
                    </span>
                  </button>
                );
              })}

              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onHeal}
                disabled={
                  (hud.inventory.medkits <= 0 && hud.inventory.bandages <= 0 && hud.inventory.armorPlates <= 0) ||
                  (hud.health >= hud.maxHealth && hud.shield >= hud.maxShield)
                }
                className="touch-game shrink-0 min-h-[42px] min-w-[44px] px-1.5 rounded-lg border bg-emerald-950/90 border-emerald-400/70 text-emerald-300 disabled:bg-[#0c1219]/65 disabled:border-white/10 disabled:text-slate-500 flex flex-col items-center justify-center active:scale-95 transition-transform"
                aria-label="Quick heal or armor"
              >
                <HeartPulse className="w-3.5 h-3.5" />
                <span className="font-mono-num text-[10px] font-bold mt-0.5">
                  {hud.inventory.medkits + hud.inventory.bandages}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Bottom-Right: Driving Controls OR Combat Actions */}
        {!isAirborne && isDriving && (
          <div className="pointer-events-auto flex items-end gap-2">
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onVehicleToggle}
              className="touch-game min-h-[52px] px-3.5 rounded-xl bg-[#0c1219]/88 border border-white/25 text-white text-xs font-bold flex items-center gap-2 active:scale-95 transition-transform"
            >
              <LogOut className="w-4 h-4 text-red-400" />
              <span>EXIT</span>
            </button>

            <button
              onPointerDown={handleBoostDown}
              onPointerUp={handleBoostUp}
              onPointerCancel={handleBoostUp}
              onLostPointerCapture={() => {
                boostPointerRef.current = null;
                onVehicleBoostChange(false);
              }}
              className="touch-game w-[70px] h-[70px] sm:w-[82px] sm:h-[82px] rounded-full bg-amber-500 hover:bg-amber-400 active:bg-amber-300 border-[3px] border-amber-200 text-slate-950 flex flex-col items-center justify-center shadow-lg active:scale-95 transition-transform"
              aria-label="Vehicle boost"
            >
              <Zap className="w-6 h-6 stroke-[2.5]" />
              <span className="font-display font-extrabold text-[11px] tracking-wider leading-none mt-0.5">
                BOOST
              </span>
            </button>
          </div>
        )}

        {!isAirborne && !isDriving && (
          <div className="pointer-events-auto flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-1.5">
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onReload}
                disabled={!hud.hasWeapon}
                className="touch-game min-h-[42px] min-w-[42px] rounded-full bg-[#0c1219]/84 border border-white/25 text-white flex items-center justify-center active:scale-95 transition-transform disabled:opacity-40"
                aria-label="Reload"
              >
                <RotateCw className="w-4 h-4" />
              </button>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onAds}
                disabled={!hud.hasWeapon}
                className={`touch-game min-h-[42px] min-w-[42px] rounded-full border flex items-center justify-center active:scale-95 transition-transform disabled:opacity-40 ${
                  hud.isAds
                    ? 'bg-amber-500 border-amber-200 text-slate-950'
                    : 'bg-[#0c1219]/84 border-white/25 text-white'
                }`}
                aria-label="Aim down sights"
              >
                <Crosshair className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-end gap-1.5">
              <div className="flex flex-col gap-1.5">
                <button
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onJump}
                  className="touch-game min-h-[42px] min-w-[42px] rounded-full bg-[#0c1219]/84 border border-white/25 text-white flex items-center justify-center active:scale-95 transition-transform"
                  aria-label="Jump"
                >
                  <ArrowUp className="w-5 h-5" />
                </button>
                <button
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onCrouch}
                  className={`touch-game min-h-[42px] min-w-[42px] rounded-full border flex items-center justify-center active:scale-95 transition-transform ${
                    hud.isCrouching
                      ? 'bg-sky-500 border-sky-200 text-slate-950'
                      : 'bg-[#0c1219]/84 border-white/25 text-white'
                  }`}
                  aria-label="Crouch"
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
              </div>

              <button
                onPointerDown={handleFireDown}
                onPointerMove={handleFireMove}
                onPointerUp={handleFireUp}
                onPointerCancel={handleFireUp}
                onLostPointerCapture={() => {
                  firePointerRef.current = null;
                  onFireChange(false);
                }}
                className={`touch-game w-[70px] h-[70px] sm:w-[82px] sm:h-[82px] rounded-full border-[3px] flex flex-col items-center justify-center shadow-lg active:scale-95 transition-transform ${
                  hud.hasWeapon
                    ? 'bg-amber-500 hover:bg-amber-400 active:bg-amber-300 border-amber-200 text-slate-950'
                    : 'bg-slate-600/90 hover:bg-slate-500 border-slate-300 text-white'
                }`}
                aria-label={hud.hasWeapon ? 'Fire weapon' : 'Melee punch'}
              >
                {hud.hasWeapon ? (
                  <>
                    <Crosshair className="w-6 h-6 stroke-[2.5]" />
                    <span className="font-display font-extrabold text-[11px] tracking-wider leading-none mt-0.5">
                      {activeSlot?.ammo ?? 0}
                    </span>
                  </>
                ) : (
                  <>
                    <Zap className="w-6 h-6 stroke-[2.5]" />
                    <span className="font-display font-extrabold text-[10px] tracking-wider leading-none mt-0.5">
                      MELEE
                    </span>
                  </>
                )}
              </button>
            </div>

            <div className="hidden sm:block text-[10px] text-slate-200/85 pr-1">
              {hud.hasWeapon
                ? `${activeSpec.name} · ${SCOPE_SPECS[hud.activeScope].zoomLabel} · G vehicle · Tab bag · R reload · Q scope`
                : 'Unarmed · Walk to weapon or glowing box & tap [E] · G vehicle · Tab bag'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
