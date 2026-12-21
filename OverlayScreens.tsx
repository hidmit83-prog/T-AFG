import React, { useState } from 'react';
import {
  Crosshair,
  Maximize2,
  Minimize2,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Shield,
  Skull,
  Smartphone,
  Trash2,
  Trophy,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  GRIP_ORDER,
  GRIP_SPECS,
  MAG_ORDER,
  MAG_SPECS,
  MUZZLE_ORDER,
  MUZZLE_SPECS,
  SCOPE_ORDER,
  SCOPE_SPECS,
  type LoadoutAttachments,
} from '../game/attachments';
import type { LobbyTab } from '../game/engine';
import { MAP_CONFIGS, MAP_ORDER, type MapId } from '../game/maps';
import { CHARACTER_SKINS, SKIN_ORDER, type SkinId } from '../game/skins';
import {
  WEAPON_ORDER,
  WEAPON_SPECS,
  type Difficulty,
  type GraphicsQuality,
  type MatchStats,
  type SavedProfile,
  type WeaponId,
} from '../game/types';

export interface LocalProfileEntry {
  id: string;
  name: string;
  isGuest: boolean;
  wins: number;
  totalKills: number;
  matches: number;
}

interface TitleOverlayProps {
  profile: SavedProfile;
  activeProfileId: string;
  activeProfileName: string;
  profiles: LocalProfileEntry[];
  onSwitchProfile: (id: string) => void;
  onCreateProfile: (name: string) => void;
  onDeleteProfile: (id: string) => void;
  lobbyTab: LobbyTab;
  difficulty: Difficulty;
  mapId: MapId;
  skinId: SkinId;
  selectedWeapon: WeaponId;
  attachments: LoadoutAttachments;
  graphicsQuality: GraphicsQuality;
  sensitivity: number;
  autoFire: boolean;
  roomCode: string;
  muted: boolean;
  isFullscreen: boolean;
  isPortrait: boolean;
  isRotatedLandscape: boolean;
  orientationNotice: string | null;
  onSelectTab: (t: LobbyTab) => void;
  onSelectDifficulty: (d: Difficulty) => void;
  onSelectMap: (m: MapId) => void;
  onSelectSkin: (s: SkinId) => void;
  onSelectWeapon: (w: WeaponId) => void;
  onChangeAttachments: (a: LoadoutAttachments) => void;
  onSelectGraphics: (g: GraphicsQuality) => void;
  onChangeSensitivity: (s: number) => void;
  onToggleAutoFire: () => void;
  onRegenerateRoom: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onManualRotate: () => void;
  onDismissOrientationNotice: () => void;
  onStart: () => void;
}

export function TitleOverlay({
  profile,
  activeProfileId,
  activeProfileName,
  profiles,
  onSwitchProfile,
  onCreateProfile,
  onDeleteProfile,
  lobbyTab,
  difficulty,
  mapId,
  skinId,
  selectedWeapon,
  attachments,
  graphicsQuality,
  sensitivity,
  autoFire,
  roomCode,
  muted,
  isFullscreen,
  isPortrait,
  isRotatedLandscape,
  orientationNotice,
  onSelectTab,
  onSelectDifficulty,
  onSelectMap,
  onSelectSkin,
  onSelectWeapon,
  onChangeAttachments,
  onSelectGraphics,
  onChangeSensitivity,
  onToggleAutoFire,
  onRegenerateRoom,
  onToggleMute,
  onToggleFullscreen,
  onManualRotate,
  onDismissOrientationNotice,
  onStart,
}: TitleOverlayProps) {
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');

  const modes: Array<{ id: Difficulty; label: string }> = [
    { id: 'easy', label: 'Easy' },
    { id: 'normal', label: 'Normal' },
    { id: 'hard', label: 'Hard' },
    { id: 'tactical', label: 'Elite' },
  ];
  const qualities: Array<{ id: GraphicsQuality; label: string }> = [
    { id: 'low', label: 'Low' },
    { id: 'medium', label: 'Medium' },
    { id: 'high', label: 'High' },
    { id: 'ultra', label: 'Ultra' },
  ];
  const tabs: Array<{ id: LobbyTab; label: string; icon: React.ReactNode }> = [
    { id: 'lobby', label: 'Lobby', icon: <Shield className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'loadout', label: 'Loadout', icon: <Crosshair className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'skins', label: 'Skins', icon: <User className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-3.5 h-3.5 shrink-0" /> },
  ];

  // Computed Loadout stats for active weapon + attachments
  const wSpec = WEAPON_SPECS[selectedWeapon];
  const sc = SCOPE_SPECS[attachments.scope];
  const mz = MUZZLE_SPECS[attachments.muzzle];
  const gr = GRIP_SPECS[attachments.grip];
  const mg = MAG_SPECS[attachments.mag];
  const dmgPct = Math.min(100, Math.round(((wSpec.damage * wSpec.pellets) / 119) * 100));
  const accPct = Math.min(100, Math.round((1 - (wSpec.adsSpread * sc.adsSpreadMult * gr.spreadMult) / 0.06) * 100));
  const recoilPct = Math.min(100, Math.round((1 - (wSpec.recoilPitch * mz.recoilMult) / 0.06) * 100));
  const magCount = Math.round(wSpec.magSize * mg.magMult);
  const reloadSec = (wSpec.reloadTime * mg.reloadMult).toFixed(2);

  return (
    <div className="fixed inset-0 z-30 flex flex-col pt-safe pb-safe pl-safe pr-safe pointer-events-none overflow-hidden">
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(180deg, rgba(8,14,20,0.58) 0%, rgba(8,14,20,0.08) 42%, rgba(8,14,20,0.84) 100%)',
        }}
      />

      {/* Clear manual instruction banner when orientation lock is blocked or phone is still upright */}
      {(orientationNotice || (isPortrait && !isRotatedLandscape && !portraitDismissed)) && (
        <div className="pointer-events-auto mb-2 px-3 py-2 rounded-lg bg-[#0e1722] border border-amber-400/60 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Smartphone className="w-4 h-4 text-amber-400 -rotate-90 shrink-0" />
            <span className="text-[11px] font-semibold text-slate-100 leading-tight">
              {orientationNotice ??
                'Portrait detected. Tap Rotate to lock Landscape & Fullscreen, or turn your phone sideways.'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={onManualRotate}
              className="min-h-[32px] px-3 rounded bg-amber-500 text-slate-950 text-[11px] font-bold whitespace-nowrap"
            >
              {isRotatedLandscape ? 'Reset' : 'Rotate'}
            </button>
            <button
              onClick={() => {
                setPortraitDismissed(true);
                onDismissOrientationNotice();
              }}
              className="min-h-[32px] min-w-[32px] rounded border border-white/15 text-slate-300 flex items-center justify-center"
              aria-label="Dismiss rotate notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* TOP BAR: Compact single-row layout for landscape Android phones */}
      <div className="flex items-center justify-between gap-2 shrink-0 min-w-0">
        <div className="shrink-0">
          <h1 className="font-display font-extrabold text-2xl sm:text-4xl lg:text-5xl tracking-tight text-white leading-none drop-shadow-md">
            T.AFG
          </h1>
          <p className="text-[10px] sm:text-xs text-slate-200 font-medium tracking-wide whitespace-nowrap">
            Solo · 50 Players · {MAP_CONFIGS[mapId].name}
          </p>
        </div>

        {/* Navigation Tabs (Horizontally scrollable on narrow screens) */}
        <div className="pointer-events-auto flex items-center gap-1 bg-[#0c1219]/90 border border-white/15 p-1 rounded-xl scroll-x min-w-0">
          {tabs.map((t) => {
            const active = lobbyTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => onSelectTab(t.id)}
                className={`shrink-0 min-h-[34px] sm:min-h-[38px] px-2.5 sm:px-3.5 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  active ? 'bg-amber-500 text-slate-950' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setProfileModalOpen(true)}
            className="min-h-[36px] px-2.5 rounded-lg bg-[#0c1219]/88 border border-white/18 text-slate-100 hover:bg-[#17222f] text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap"
            title="Switch local player profile"
          >
            <User className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="max-w-[78px] truncate hidden sm:inline">{activeProfileName}</span>
          </button>

          <button
            onClick={onRegenerateRoom}
            className="hidden md:flex min-h-[36px] px-2.5 rounded-lg bg-[#0c1219]/88 border border-white/18 text-slate-200 hover:bg-[#17222f] text-xs font-medium items-center gap-1.5 whitespace-nowrap"
            title="Generate multiplayer-ready room code"
          >
            <span className="font-mono-num font-bold text-amber-400">{roomCode}</span>
            <RefreshCw className="w-3 h-3 text-slate-400" />
          </button>

          <button
            onClick={onManualRotate}
            className={`min-h-[36px] min-w-[36px] px-2 flex items-center justify-center gap-1 rounded-lg border transition-colors text-[11px] font-bold whitespace-nowrap ${
              isRotatedLandscape
                ? 'bg-amber-500 border-amber-300 text-slate-950'
                : 'bg-[#0c1219]/88 border-white/18 text-slate-100 hover:bg-[#17222f]'
            }`}
            aria-label={isRotatedLandscape ? 'Exit rotated landscape view' : 'Rotate to landscape mode'}
            title={isRotatedLandscape ? 'Reset rotation' : 'Rotate to Landscape'}
          >
            <Smartphone className="w-4 h-4 -rotate-90 shrink-0" />
            <span className="hidden md:inline">{isRotatedLandscape ? 'Reset' : 'Rotate'}</span>
          </button>

          <button
            onClick={onToggleFullscreen}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-[#0c1219]/88 border border-white/18 text-slate-100 hover:bg-[#17222f] transition-colors"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen landscape'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen Landscape'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            onClick={onToggleMute}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-[#0c1219]/88 border border-white/18 text-slate-100 hover:bg-[#17222f] transition-colors"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* TAB CONTENT PANELS: Vertical touch scrolling enabled on every panel */}
      <div className="flex-1 flex flex-col justify-end pt-2 min-h-0">
        {lobbyTab === 'lobby' && (
          <div className="pointer-events-auto flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 max-h-full scroll-y pb-0.5">
            {/* Career Stats (Horizontally scrollable on narrow screens) */}
            <div className="flex items-center gap-3.5 sm:gap-4 bg-[#0c1219]/86 border border-white/15 px-3.5 py-2 rounded-xl max-w-full scroll-x shrink-0">
              <div className="shrink-0">
                <div className="text-[10px] text-slate-400">Wins</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-amber-400 leading-tight">{profile.wins}</div>
              </div>
              <div className="h-6 w-px bg-white/15 shrink-0" />
              <div className="shrink-0">
                <div className="text-[10px] text-slate-400">Kills</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-white leading-tight">{profile.totalKills}</div>
              </div>
              <div className="h-6 w-px bg-white/15 shrink-0" />
              <div className="shrink-0">
                <div className="text-[10px] text-slate-400">Best Kills</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-white leading-tight">{profile.bestKills}</div>
              </div>
              <div className="h-6 w-px bg-white/15 shrink-0" />
              <div className="shrink-0">
                <div className="text-[10px] text-slate-400">Best Rank</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-emerald-300 leading-tight">
                  {profile.matches > 0 ? `#${profile.bestPlacement}` : '—'}
                </div>
              </div>
              <div className="h-6 w-px bg-white/15 shrink-0" />
              <div className="shrink-0">
                <div className="text-[10px] text-slate-400">Headshots</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-white leading-tight">{profile.totalHeadshots}</div>
              </div>
              <div className="h-6 w-px bg-white/15 shrink-0" />
              <div className="shrink-0">
                <div className="text-[10px] text-slate-400">Driven</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-sky-300 leading-tight">{profile.totalDistanceDriven}m</div>
              </div>
              <div className="h-6 w-px bg-white/15 shrink-0 hidden md:block" />
              <div className="shrink-0 hidden md:block">
                <div className="text-[10px] text-slate-400">Mode · Loadout</div>
                <div className="text-xs font-bold text-amber-300 whitespace-nowrap">
                  49 Bots · {wSpec.shortName} {sc.zoomLabel}
                </div>
              </div>
            </div>

            {/* Map Selector + Difficulty + PLAY */}
            <div className="flex flex-col lg:items-end gap-2 min-w-0 max-w-full">
              <div className="flex items-center gap-1.5 scroll-x w-full lg:justify-end pb-0.5">
                {MAP_ORDER.map((id) => {
                  const map = MAP_CONFIGS[id];
                  const active = id === mapId;
                  return (
                    <button
                      key={id}
                      onClick={() => onSelectMap(id)}
                      className={`shrink-0 min-h-[38px] px-3 py-1.5 rounded-lg border text-left flex items-center gap-2 transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#172330] border-amber-400 text-white'
                          : 'bg-[#0c1219]/86 border-white/15 text-slate-300 hover:border-white/40'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-white/30 shrink-0"
                        style={{ background: map.previewSwatch }}
                      />
                      <span className="text-xs font-semibold">{map.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                <button
                  onClick={onRegenerateRoom}
                  className="sm:hidden min-h-[36px] px-2.5 rounded-lg bg-[#0c1219]/86 border border-white/18 text-slate-200 text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span className="font-mono-num font-bold text-amber-400">{roomCode}</span>
                  <RefreshCw className="w-3 h-3 text-slate-400" />
                </button>

                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0c1219]/88 border border-white/15">
                  {modes.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => onSelectDifficulty(m.id)}
                      className={`min-h-[34px] px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                        difficulty === m.id ? 'bg-white text-slate-950' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <button
                  onClick={onStart}
                  className="min-h-[46px] sm:min-h-[50px] px-7 sm:px-9 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display font-extrabold text-xl sm:text-2xl tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all whitespace-nowrap"
                >
                  <Play className="w-5 h-5 fill-slate-950" />
                  <span>PLAY MATCH</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {lobbyTab === 'loadout' && (
          <div className="pointer-events-auto w-full max-w-2xl bg-[#0c1219]/92 border border-white/15 rounded-xl p-3.5 sm:p-4 flex flex-col gap-2.5 max-h-full scroll-y">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white leading-none truncate">
                  {wSpec.name}
                </h2>
                <p className="text-[11px] text-slate-400 truncate">
                  {wSpec.category} · Starting weapon &amp; live 3D attachments
                </p>
              </div>
              <button
                onClick={onStart}
                className="shrink-0 min-h-[38px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-base sm:text-lg tracking-wider"
              >
                DEPLOY
              </button>
            </div>

            {/* Horizontally Scrollable Weapon Selector */}
            <div className="flex items-center gap-1.5 scroll-x pb-0.5 shrink-0">
              {WEAPON_ORDER.map((wid) => {
                const ws = WEAPON_SPECS[wid];
                const active = wid === selectedWeapon;
                return (
                  <button
                    key={wid}
                    onClick={() => onSelectWeapon(wid)}
                    className={`shrink-0 min-w-[76px] min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap ${
                      active ? 'bg-amber-500 border-amber-300 text-slate-950' : 'bg-[#111923] border-white/15 text-slate-200 hover:border-white/35'
                    }`}
                  >
                    {ws.shortName}
                  </button>
                );
              })}
            </div>

            {/* Live Stat Bars */}
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 bg-[#090e14] border border-white/10 rounded-lg p-2.5 text-[11px] shrink-0">
              <div>
                <div className="text-slate-400 mb-1">Damage</div>
                <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
                  <div className="h-full bg-amber-400" style={{ width: `${dmgPct}%` }} />
                </div>
              </div>
              <div>
                <div className="text-slate-400 mb-1">Accuracy</div>
                <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
                  <div className="h-full bg-sky-400" style={{ width: `${Math.max(12, accPct)}%` }} />
                </div>
              </div>
              <div>
                <div className="text-slate-400 mb-1">Control</div>
                <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
                  <div className="h-full bg-emerald-400" style={{ width: `${Math.max(15, recoilPct)}%` }} />
                </div>
              </div>
              <div>
                <div className="text-slate-400">Magazine</div>
                <div className="font-mono-num text-sm font-bold text-white">{magCount}</div>
              </div>
              <div>
                <div className="text-slate-400">Reload</div>
                <div className="font-mono-num text-sm font-bold text-white">{reloadSec}s</div>
              </div>
            </div>

            {/* Attachment Slots (Horizontal scroll per slot row) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-[11px] font-semibold text-slate-300">Scope</span>
                <div className="flex items-center gap-1 scroll-x pb-0.5">
                  {SCOPE_ORDER.map((id) => (
                    <button
                      key={id}
                      onClick={() => onChangeAttachments({ ...attachments, scope: id })}
                      className={`shrink-0 px-2.5 py-1.5 rounded border text-[11px] font-semibold whitespace-nowrap ${
                        attachments.scope === id
                          ? 'bg-sky-400 border-sky-200 text-slate-950'
                          : 'bg-[#111923] border-white/15 text-slate-300 hover:border-white/35'
                      }`}
                    >
                      {SCOPE_SPECS[id].name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-[11px] font-semibold text-slate-300">Muzzle</span>
                <div className="flex items-center gap-1 scroll-x pb-0.5">
                  {MUZZLE_ORDER.map((id) => (
                    <button
                      key={id}
                      onClick={() => onChangeAttachments({ ...attachments, muzzle: id })}
                      className={`shrink-0 px-2.5 py-1.5 rounded border text-[11px] font-semibold whitespace-nowrap ${
                        attachments.muzzle === id
                          ? 'bg-amber-400 border-amber-200 text-slate-950'
                          : 'bg-[#111923] border-white/15 text-slate-300 hover:border-white/35'
                      }`}
                    >
                      {MUZZLE_SPECS[id].name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-[11px] font-semibold text-slate-300">Foregrip</span>
                <div className="flex items-center gap-1 scroll-x pb-0.5">
                  {GRIP_ORDER.map((id) => (
                    <button
                      key={id}
                      onClick={() => onChangeAttachments({ ...attachments, grip: id })}
                      className={`shrink-0 px-2.5 py-1.5 rounded border text-[11px] font-semibold whitespace-nowrap ${
                        attachments.grip === id
                          ? 'bg-emerald-400 border-emerald-200 text-slate-950'
                          : 'bg-[#111923] border-white/15 text-slate-300 hover:border-white/35'
                      }`}
                    >
                      {GRIP_SPECS[id].name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-[11px] font-semibold text-slate-300">Magazine</span>
                <div className="flex items-center gap-1 scroll-x pb-0.5">
                  {MAG_ORDER.map((id) => (
                    <button
                      key={id}
                      onClick={() => onChangeAttachments({ ...attachments, mag: id })}
                      className={`shrink-0 px-2.5 py-1.5 rounded border text-[11px] font-semibold whitespace-nowrap ${
                        attachments.mag === id
                          ? 'bg-purple-400 border-purple-200 text-slate-950'
                          : 'bg-[#111923] border-white/15 text-slate-300 hover:border-white/35'
                      }`}
                    >
                      {MAG_SPECS[id].name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {lobbyTab === 'skins' && (
          <div className="pointer-events-auto flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 max-h-full">
            <div className="bg-[#0c1219]/90 border border-white/15 rounded-xl p-2.5 flex items-center gap-2 scroll-x min-w-0">
              {SKIN_ORDER.map((id) => {
                const skin = CHARACTER_SKINS[id];
                const active = id === skinId;
                return (
                  <button
                    key={id}
                    onClick={() => onSelectSkin(id)}
                    className={`shrink-0 min-w-[90px] p-2 rounded-lg border text-left transition-all ${
                      active ? 'bg-[#172330] border-amber-400' : 'bg-[#111923] border-white/15 hover:border-white/35'
                    }`}
                  >
                    <div
                      className="w-full h-7 rounded-md border border-white/25 mb-1.5"
                      style={{ background: `linear-gradient(135deg, ${skin.swatchHex} 55%, ${skin.accentHex} 100%)` }}
                    />
                    <div className="text-xs font-bold text-white leading-tight whitespace-nowrap">{skin.name}</div>
                    <div className="text-[10px] text-slate-400 whitespace-nowrap">{skin.tag}</div>
                  </button>
                );
              })}
            </div>

            <button
              onClick={onStart}
              className="shrink-0 min-h-[46px] sm:min-h-[50px] px-7 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-xl sm:text-2xl tracking-wider flex items-center justify-center gap-2 shadow-lg whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              <span>PLAY MATCH</span>
            </button>
          </div>
        )}

        {lobbyTab === 'settings' && (
          <div className="pointer-events-auto w-full max-w-xl bg-[#0c1219]/92 border border-white/15 rounded-xl p-4 flex flex-col gap-3 max-h-full scroll-y">
            <div className="flex items-center justify-between shrink-0">
              <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white leading-none">SETTINGS</h2>
              <button
                onClick={onStart}
                className="min-h-[36px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-base tracking-wider"
              >
                PLAY
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-white">Graphics Quality</div>
                <div className="text-[11px] text-slate-400">Low recommended for Oppo A1k &amp; Android 9</div>
              </div>
              <div className="flex items-center gap-1 bg-[#090e14] border border-white/15 p-1 rounded-lg">
                {qualities.map((q) => (
                  <button
                    key={q.id}
                    onClick={() => onSelectGraphics(q.id)}
                    className={`min-h-[32px] px-3 rounded text-[11px] font-semibold ${
                      graphicsQuality === q.id ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-white">Look Sensitivity</div>
                <div className="font-mono-num text-[11px] text-amber-300">{sensitivity.toFixed(2)}x</div>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.0}
                step={0.05}
                value={sensitivity}
                onChange={(e) => onChangeSensitivity(Number(e.target.value))}
                className="w-40 sm:w-48 accent-amber-400"
                aria-label="Touch look sensitivity"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-white">Auto-Fire</div>
                <div className="text-[11px] text-slate-400">Shoot automatically when aiming at an enemy</div>
              </div>
              <button
                onClick={onToggleAutoFire}
                className={`min-h-[34px] px-4 rounded-lg border text-xs font-bold ${
                  autoFire ? 'bg-amber-500 border-amber-300 text-slate-950' : 'bg-[#111923] border-white/20 text-slate-300'
                }`}
              >
                {autoFire ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-white">Display Mode</div>
                <div className="text-[11px] text-slate-400">Lock landscape &amp; fullscreen for play</div>
              </div>
              <button
                onClick={onToggleFullscreen}
                className="min-h-[34px] px-3.5 rounded-lg border border-white/20 bg-[#111923] text-slate-100 text-xs font-semibold flex items-center gap-1.5"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span>{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-white">Audio</div>
                <div className="text-[11px] text-slate-400">Saved across restarts</div>
              </div>
              <button
                onClick={onToggleMute}
                className={`min-h-[34px] px-3.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 ${
                  muted ? 'bg-[#111923] border-white/20 text-slate-400' : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                }`}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{muted ? 'Muted' : 'Sound On'}</span>
              </button>
            </div>

            <div className="text-[11px] text-slate-300 leading-relaxed border-t border-white/10 pt-2.5">
              Unarmed Drop: All 50 players land unarmed — search houses and glowing Loot Boxes to collect guns, rarity upgrades, ammo &amp; armor.
              <br />
              Mobile: Left joystick moves &amp; drives · Right side drags camera · Fire shoots or melee punches when unarmed.
            </div>
          </div>
        )}
      </div>

      {/* Offline Local Player Profiles Modal (No fake cloud login) */}
      {profileModalOpen && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#070b10]/82 p-3">
          <div className="w-full max-w-sm rounded-xl bg-[#101822] border border-white/15 p-4 flex flex-col gap-3 max-h-[calc(100dvh-24px)] scroll-y">
            <div className="flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-display font-extrabold text-2xl text-white leading-none">
                  LOCAL PROFILES
                </h3>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Each profile keeps its own wins, kills &amp; settings on this device
                </p>
              </div>
              <button
                onClick={() => setProfileModalOpen(false)}
                className="min-h-[36px] min-w-[36px] rounded-lg border border-white/15 text-slate-300 flex items-center justify-center"
                aria-label="Close profiles"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              {profiles.map((p) => {
                const active = p.id === activeProfileId;
                return (
                  <div
                    key={p.id}
                    className={`px-3 py-2 rounded-lg border flex items-center justify-between gap-2 ${
                      active ? 'bg-[#172330] border-amber-400' : 'bg-[#0b121a] border-white/12'
                    }`}
                  >
                    <button
                      onClick={() => {
                        onSwitchProfile(p.id);
                        setProfileModalOpen(false);
                      }}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="text-xs font-bold text-white truncate">
                        {p.name} {p.isGuest ? '(Guest)' : ''}
                      </div>
                      <div className="font-mono-num text-[10px] text-slate-400">
                        {p.wins}W · {p.totalKills}K · {p.matches} matches
                      </div>
                    </button>
                    {!p.isGuest && (
                      <button
                        onClick={() => onDeleteProfile(p.id)}
                        className="min-h-[32px] min-w-[32px] rounded border border-red-400/30 text-red-300 hover:bg-red-500/15 flex items-center justify-center shrink-0"
                        aria-label={`Delete ${p.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = newProfileName.trim().slice(0, 18);
                if (!trimmed) return;
                onCreateProfile(trimmed);
                setNewProfileName('');
              }}
              className="flex items-center gap-2 pt-2 border-t border-white/10"
            >
              <input
                type="text"
                maxLength={18}
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                placeholder="New player name..."
                className="flex-1 min-w-0 min-h-[38px] px-3 rounded-lg bg-[#090e14] border border-white/15 text-xs text-white placeholder:text-slate-500 outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="min-h-[38px] px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </form>

            <p className="text-[10px] text-slate-400 leading-snug">
              Note: Profiles are stored locally offline. Cloud Google and Email sign-in require Firebase setup (which was skipped).
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

interface PauseOverlayProps {
  muted: boolean;
  roomCode: string;
  sensitivity: number;
  isFullscreen: boolean;
  isRotatedLandscape: boolean;
  orientationNotice: string | null;
  onChangeSensitivity: (s: number) => void;
  onToggleFullscreen: () => void;
  onManualRotate: () => void;
  onResume: () => void;
  onRestart: () => void;
  onExit: () => void;
  onToggleMute: () => void;
}

export function PauseOverlay({
  muted,
  roomCode,
  sensitivity,
  isFullscreen,
  isRotatedLandscape,
  orientationNotice,
  onChangeSensitivity,
  onToggleFullscreen,
  onManualRotate,
  onResume,
  onRestart,
  onExit,
  onToggleMute,
}: PauseOverlayProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#070b10]/80 p-3">
      <div className="w-full max-w-sm rounded-xl bg-[#101822] border border-white/15 p-4 sm:p-5 flex flex-col gap-3 max-h-[calc(100dvh-24px)] scroll-y">
        <div className="flex items-center justify-between shrink-0">
          <div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl tracking-wide text-white leading-none">
              PAUSED
            </h2>
            <div className="font-mono-num text-[11px] text-slate-400 mt-0.5">Room {roomCode} · Solo</div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={onManualRotate}
              className={`min-h-[38px] min-w-[38px] rounded-lg border flex items-center justify-center ${
                isRotatedLandscape
                  ? 'bg-amber-500 border-amber-300 text-slate-950'
                  : 'border-white/15 text-slate-200 hover:bg-white/5'
              }`}
              aria-label="Rotate screen to landscape"
              title="Rotate to Landscape"
            >
              <Smartphone className="w-4 h-4 -rotate-90" />
            </button>
            <button
              onClick={onToggleFullscreen}
              className="min-h-[38px] min-w-[38px] rounded-lg border border-white/15 flex items-center justify-center text-slate-200 hover:bg-white/5"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onToggleMute}
              className="min-h-[38px] min-w-[38px] rounded-lg border border-white/15 flex items-center justify-center text-slate-200 hover:bg-white/5"
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {orientationNotice && (
          <div className="px-2.5 py-2 rounded-lg bg-[#0b131d] border border-amber-400/50 text-[11px] text-amber-200 leading-snug">
            {orientationNotice}
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-2.5">
          <div>
            <div className="text-xs font-semibold text-white">Sensitivity</div>
            <div className="font-mono-num text-[11px] text-amber-300">{sensitivity.toFixed(2)}x</div>
          </div>
          <input
            type="range"
            min={0.4}
            max={2.0}
            step={0.05}
            value={sensitivity}
            onChange={(e) => onChangeSensitivity(Number(e.target.value))}
            className="w-40 accent-amber-400"
            aria-label="Touch look sensitivity"
          />
        </div>

        <div className="text-[11px] text-slate-300 leading-relaxed border-t border-b border-white/10 py-2">
          Mobile: Left joystick moves &amp; drives · Drag right screen to look · Fire aims while shooting.
          <br />
          Desktop: WASD · Mouse · G vehicle · Space jump · R reload · Q scope · E loot.
        </div>

        <div className="flex flex-col gap-2 shrink-0">
          <button
            onClick={onResume}
            className="min-h-[44px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>Resume Match</span>
          </button>
          <button
            onClick={onRestart}
            className="min-h-[40px] rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Match</span>
          </button>
          <button
            onClick={onExit}
            className="min-h-[40px] rounded-lg border border-white/15 hover:bg-white/5 text-slate-300 font-medium text-sm"
          >
            Return to Lobby
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResultOverlayProps {
  won: boolean;
  stats: MatchStats;
  onReplay: () => void;
  onMenu: () => void;
}

export function ResultOverlay({ won, stats, onReplay, onMenu }: ResultOverlayProps) {
  const mins = Math.floor(stats.survivalSeconds / 60);
  const secs = stats.survivalSeconds % 60;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#070b10]/82 p-3">
      <div className="w-full max-w-md rounded-xl bg-[#101822] border border-white/15 p-4 sm:p-5 flex flex-col gap-3.5 max-h-[calc(100dvh-24px)] scroll-y">
        <div className="flex items-center gap-3 shrink-0">
          <div
            className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
              won ? 'bg-amber-500 text-slate-950' : 'bg-red-500/20 text-red-400 border border-red-500/40'
            }`}
          >
            {won ? <Trophy className="w-5 h-5" /> : <Skull className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <div className="font-mono-num text-[11px] text-slate-400 truncate">
              Rank #{stats.placement} of {stats.totalPlayers} · {MAP_CONFIGS[stats.mapId].name}
            </div>
            <h2
              className={`font-display font-extrabold text-3xl sm:text-4xl leading-none tracking-wide ${
                won ? 'text-amber-400' : 'text-white'
              }`}
            >
              {won ? 'VICTORY ROYALE' : 'ELIMINATED'}
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 border-t border-b border-white/10 py-3 text-center">
          <div>
            <div className="text-[10px] text-slate-400">Kills</div>
            <div className="font-mono-num text-xl sm:text-2xl font-bold text-white">{stats.kills}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Damage</div>
            <div className="font-mono-num text-xl sm:text-2xl font-bold text-white">{stats.damageDealt}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Survived</div>
            <div className="font-mono-num text-xl sm:text-2xl font-bold text-white">
              {mins}:{String(secs).padStart(2, '0')}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Accuracy</div>
            <div className="font-mono-num text-base sm:text-lg font-semibold text-amber-300">{stats.accuracy}%</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Headshots</div>
            <div className="font-mono-num text-base sm:text-lg font-semibold text-white">{stats.headshots}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Driven</div>
            <div className="font-mono-num text-base sm:text-lg font-semibold text-sky-300">{stats.distanceDriven}m</div>
          </div>
          <div className="col-span-3 pt-1.5 border-t border-white/5 flex items-center justify-center gap-2 text-xs text-slate-300">
            <span className="text-slate-400">Top Weapon:</span>
            <span className="font-display font-bold text-base text-white">{stats.bestWeapon}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={onReplay}
            className="flex-1 min-h-[44px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-lg sm:text-xl tracking-wide flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>PLAY AGAIN</span>
          </button>
          <button
            onClick={onMenu}
            className="min-h-[44px] px-5 rounded-lg border border-white/15 hover:bg-white/5 text-slate-200 font-semibold text-sm"
          >
            Lobby
          </button>
        </div>
      </div>
    </div>
  );
}
