import type { LoadoutAttachments, ScopeId } from './attachments';
import type { MapId } from './maps';
import type { SkinId } from './skins';

export type GamePhase =
  | 'title'
  | 'plane'
  | 'freefall'
  | 'parachute'
  | 'playing'
  | 'paused'
  | 'victory'
  | 'eliminated';

export type Difficulty = 'easy' | 'normal' | 'hard' | 'tactical';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type WeaponId = 'ar' | 'smg' | 'shotgun' | 'sniper' | 'lmg' | 'pistol';
export type LootRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type VehicleKind = 'car' | 'bike';

export const RARITY_DAMAGE_MULT: Record<LootRarity, number> = {
  common: 1.0,
  rare: 1.1,
  epic: 1.22,
  legendary: 1.35,
};

export const RARITY_RELOAD_MULT: Record<LootRarity, number> = {
  common: 1.0,
  rare: 0.94,
  epic: 0.88,
  legendary: 0.8,
};

export const RARITY_RANK: Record<LootRarity, number> = {
  common: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
};

export const RARITY_META: Record<
  LootRarity,
  { label: string; textClass: string; borderClass: string; badgeClass: string; hex: number }
> = {
  common: {
    label: 'Common',
    textClass: 'text-slate-300',
    borderClass: 'border-slate-400/50',
    badgeClass: 'bg-slate-600/40 text-slate-200',
    hex: 0xcbd5e1,
  },
  rare: {
    label: 'Rare',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/70',
    badgeClass: 'bg-sky-500/25 text-sky-200',
    hex: 0x38bdf8,
  },
  epic: {
    label: 'Epic',
    textClass: 'text-purple-300',
    borderClass: 'border-purple-400/75',
    badgeClass: 'bg-purple-500/25 text-purple-200',
    hex: 0xc084fc,
  },
  legendary: {
    label: 'Legendary',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-400/85',
    badgeClass: 'bg-amber-500/25 text-amber-200',
    hex: 0xfbbf24,
  },
};

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  category: string;
  rarity: LootRarity;
  damage: number;
  headshotMult: number;
  fireRate: number;
  magSize: number;
  reserveStart: number;
  reloadTime: number;
  spread: number;
  adsSpread: number;
  recoilPitch: number;
  pellets: number;
  range: number;
  tracerColor: number;
  adsFov: number;
  moveSpeedMult: number;
  auto: boolean;
  accentHex: string;
  ammoPool: 'light' | 'shell' | 'heavy';
}

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  ar: {
    id: 'ar',
    name: 'K41 Assault',
    shortName: 'K41',
    category: 'Assault Rifle',
    rarity: 'rare',
    damage: 25,
    headshotMult: 1.85,
    fireRate: 7.8,
    magSize: 30,
    reserveStart: 120,
    reloadTime: 1.65,
    spread: 0.021,
    adsSpread: 0.005,
    recoilPitch: 0.011,
    pellets: 1,
    range: 195,
    tracerColor: 0xffd166,
    adsFov: 44,
    moveSpeedMult: 0.96,
    auto: true,
    accentHex: '#f59e0b',
    ammoPool: 'light',
  },
  smg: {
    id: 'smg',
    name: 'Viper SMG',
    shortName: 'VIPER',
    category: 'Submachine Gun',
    rarity: 'common',
    damage: 16,
    headshotMult: 1.65,
    fireRate: 13.2,
    magSize: 36,
    reserveStart: 160,
    reloadTime: 1.25,
    spread: 0.034,
    adsSpread: 0.013,
    recoilPitch: 0.007,
    pellets: 1,
    range: 115,
    tracerColor: 0xffe08a,
    adsFov: 50,
    moveSpeedMult: 1.04,
    auto: true,
    accentHex: '#38bdf8',
    ammoPool: 'light',
  },
  shotgun: {
    id: 'shotgun',
    name: 'Breach M8',
    shortName: 'M8',
    category: 'Shotgun',
    rarity: 'rare',
    damage: 17,
    headshotMult: 1.5,
    fireRate: 1.5,
    magSize: 8,
    reserveStart: 36,
    reloadTime: 1.95,
    spread: 0.09,
    adsSpread: 0.056,
    recoilPitch: 0.042,
    pellets: 7,
    range: 54,
    tracerColor: 0xff9f43,
    adsFov: 52,
    moveSpeedMult: 0.98,
    auto: false,
    accentHex: '#fb7185',
    ammoPool: 'shell',
  },
  sniper: {
    id: 'sniper',
    name: 'Hawk .50',
    shortName: 'HAWK',
    category: 'Sniper Rifle',
    rarity: 'legendary',
    damage: 92,
    headshotMult: 2.15,
    fireRate: 0.86,
    magSize: 5,
    reserveStart: 25,
    reloadTime: 2.25,
    spread: 0.046,
    adsSpread: 0.0008,
    recoilPitch: 0.052,
    pellets: 1,
    range: 310,
    tracerColor: 0xfff3b0,
    adsFov: 20,
    moveSpeedMult: 0.9,
    auto: false,
    accentHex: '#a3e635',
    ammoPool: 'heavy',
  },
  lmg: {
    id: 'lmg',
    name: 'Striker LMG',
    shortName: 'LMG',
    category: 'Machine Gun',
    rarity: 'epic',
    damage: 28,
    headshotMult: 1.7,
    fireRate: 9.2,
    magSize: 60,
    reserveStart: 180,
    reloadTime: 2.65,
    spread: 0.032,
    adsSpread: 0.011,
    recoilPitch: 0.013,
    pellets: 1,
    range: 175,
    tracerColor: 0xfdba74,
    adsFov: 46,
    moveSpeedMult: 0.86,
    auto: true,
    accentHex: '#c084fc',
    ammoPool: 'heavy',
  },
  pistol: {
    id: 'pistol',
    name: 'M9 Tactical',
    shortName: 'M9',
    category: 'Sidearm',
    rarity: 'common',
    damage: 20,
    headshotMult: 1.9,
    fireRate: 5.5,
    magSize: 15,
    reserveStart: 90,
    reloadTime: 1.1,
    spread: 0.02,
    adsSpread: 0.008,
    recoilPitch: 0.009,
    pellets: 1,
    range: 95,
    tracerColor: 0xe2e8f0,
    adsFov: 54,
    moveSpeedMult: 1.07,
    auto: false,
    accentHex: '#94a3b8',
    ammoPool: 'light',
  },
};

export const WEAPON_ORDER: WeaponId[] = ['ar', 'smg', 'shotgun', 'sniper', 'lmg', 'pistol'];

export interface WeaponSlotState {
  id: WeaponId;
  unlocked: boolean;
  ammo: number;
  reserve: number;
  rarity: LootRarity;
}

export interface InventoryItemSummary {
  medkits: number;
  bandages: number;
  armorPlates: number;
  usedSlots: number;
  maxSlots: number;
}

export interface KillFeedEntry {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  headshot: boolean;
  vehicleKill: boolean;
  isPlayerInvolved: boolean;
  time: number;
}

export interface NearbyLoot {
  id: number;
  kind: 'weapon' | 'medkit' | 'bandage' | 'ammo' | 'shield' | 'airdrop' | 'attachment' | 'lootbox';
  label: string;
  rarity: LootRarity;
  weaponId?: WeaponId;
}

export interface NearbyVehiclePrompt {
  id: number;
  kind: VehicleKind;
  name: string;
  hpPct: number;
}

export interface ActiveVehicleState {
  id: number;
  kind: VehicleKind;
  name: string;
  speedKmh: number;
  hp: number;
  maxHp: number;
  boosting: boolean;
}

export interface FloatingDamageNumber {
  id: number;
  x: number;
  y: number;
  amount: number;
  headshot: boolean;
  kill: boolean;
  alpha: number;
}

export interface MinimapBlip {
  x: number;
  z: number;
  type: 'bot-firing' | 'loot' | 'drop' | 'vehicle';
}

export interface MinimapState {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  zoneX: number;
  zoneZ: number;
  zoneRadius: number;
  nextZoneX: number;
  nextZoneZ: number;
  nextZoneRadius: number;
  planeActive: boolean;
  planeX: number;
  planeZ: number;
  planeYaw: number;
  blips: MinimapBlip[];
  structures: Array<{ x: number; z: number; w: number; d: number; rot: number }>;
}

export interface HitMarkerState {
  active: boolean;
  headshot: boolean;
  kill: boolean;
  timestamp: number;
}

export interface MatchStats {
  placement: number;
  totalPlayers: number;
  kills: number;
  damageDealt: number;
  survivalSeconds: number;
  accuracy: number;
  shotsFired: number;
  shotsHit: number;
  headshots: number;
  bestWeapon: string;
  distanceDriven: number;
  mapId: MapId;
}

export interface SavedProfile {
  wins: number;
  totalKills: number;
  matches: number;
  bestKills: number;
  bestPlacement: number;
  totalHeadshots: number;
  totalDamage: number;
  totalDistanceDriven: number;
  selectedMap: MapId;
  selectedSkin: SkinId;
  selectedWeapon: WeaponId;
  attachments: LoadoutAttachments;
  graphicsQuality: GraphicsQuality;
  difficulty: Difficulty;
  sensitivity: number; // 0.4 to 2.0
  autoFire: boolean;
  soundMuted: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  alive: number;
  totalPlayers: number;
  kills: number;
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  altitude: number;
  verticalSpeed: number;
  canDropNow: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  isAds: boolean;
  activeScope: ScopeId;
  isReloading: boolean;
  reloadProgress: number;
  isHealing: boolean;
  healingKind: 'medkit' | 'bandage' | 'armor' | null;
  healProgress: number;
  medkits: number;
  inventory: InventoryItemSummary;
  attachments: LoadoutAttachments;
  hasWeapon: boolean;
  activeWeaponId: WeaponId;
  weapons: WeaponSlotState[];
  currentSpreadPx: number;
  zoneStage: number;
  zoneShrinking: boolean;
  zoneTimer: number;
  inStorm: boolean;
  stormDamageDps: number;
  distanceToSafe: number;
  airdropActive: boolean;
  killFeed: KillFeedEntry[];
  nearbyLoot: NearbyLoot | null;
  nearbyVehicle: NearbyVehiclePrompt | null;
  activeVehicle: ActiveVehicleState | null;
  hitMarker: HitMarkerState;
  damageNumbers: FloatingDamageNumber[];
  damageFlash: number;
  damageAngle: number | null;
  compassHeading: number;
  targetName: string | null;
  targetHpPct: number | null;
  minimap: MinimapState;
  matchStats: MatchStats;
  soundMuted: boolean;
  autoFire: boolean;
  sensitivity: number;
  roomCode: string;
  mapId: MapId;
  skinId: SkinId;
  graphicsQuality: GraphicsQuality;
}
