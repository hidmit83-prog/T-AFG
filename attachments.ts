export type ScopeId = 'iron' | 'reddot' | 'holo2x' | 'acog4x' | 'sniper8x';
export type MuzzleId = 'standard' | 'compensator' | 'suppressor';
export type GripId = 'standard' | 'vertical' | 'angled';
export type MagId = 'standard' | 'extended' | 'quick';

export interface LoadoutAttachments {
  scope: ScopeId;
  muzzle: MuzzleId;
  grip: GripId;
  mag: MagId;
}

export const DEFAULT_ATTACHMENTS: LoadoutAttachments = {
  scope: 'reddot',
  muzzle: 'standard',
  grip: 'standard',
  mag: 'standard',
};

export interface ScopeSpec {
  id: ScopeId;
  name: string;
  zoomLabel: string;
  adsFovOverride: number | null;
  adsSpreadMult: number;
}

export const SCOPE_SPECS: Record<ScopeId, ScopeSpec> = {
  iron: { id: 'iron', name: 'Iron Sight', zoomLabel: '1.1x', adsFovOverride: 52, adsSpreadMult: 1.0 },
  reddot: { id: 'reddot', name: 'Red Dot', zoomLabel: '1.4x', adsFovOverride: 44, adsSpreadMult: 0.85 },
  holo2x: { id: 'holo2x', name: '2x Holo', zoomLabel: '2x', adsFovOverride: 34, adsSpreadMult: 0.68 },
  acog4x: { id: 'acog4x', name: '4x ACOG', zoomLabel: '4x', adsFovOverride: 24, adsSpreadMult: 0.45 },
  sniper8x: { id: 'sniper8x', name: '8x Ballistic', zoomLabel: '8x', adsFovOverride: 16, adsSpreadMult: 0.2 },
};

export interface MuzzleSpec {
  id: MuzzleId;
  name: string;
  recoilMult: number;
  flashScale: number;
  suppressed: boolean;
  desc: string;
}

export const MUZZLE_SPECS: Record<MuzzleId, MuzzleSpec> = {
  standard: { id: 'standard', name: 'Standard', recoilMult: 1.0, flashScale: 1.0, suppressed: false, desc: 'Factory barrel' },
  compensator: { id: 'compensator', name: 'Compensator', recoilMult: 0.7, flashScale: 0.85, suppressed: false, desc: '-30% recoil' },
  suppressor: { id: 'suppressor', name: 'Suppressor', recoilMult: 0.84, flashScale: 0.28, suppressed: true, desc: 'Quiet + stealth' },
};

export interface GripSpec {
  id: GripId;
  name: string;
  spreadMult: number;
  adsSpeedMult: number;
  desc: string;
}

export const GRIP_SPECS: Record<GripId, GripSpec> = {
  standard: { id: 'standard', name: 'No Grip', spreadMult: 1.0, adsSpeedMult: 1.0, desc: 'Base handling' },
  vertical: { id: 'vertical', name: 'Vertical Grip', spreadMult: 0.74, adsSpeedMult: 1.0, desc: '-26% spread' },
  angled: { id: 'angled', name: 'Angled Grip', spreadMult: 0.88, adsSpeedMult: 1.35, desc: '+35% ADS speed' },
};

export interface MagSpec {
  id: MagId;
  name: string;
  magMult: number;
  reloadMult: number;
  desc: string;
}

export const MAG_SPECS: Record<MagId, MagSpec> = {
  standard: { id: 'standard', name: 'Standard Mag', magMult: 1.0, reloadMult: 1.0, desc: 'Standard capacity' },
  extended: { id: 'extended', name: 'Extended Mag', magMult: 1.35, reloadMult: 1.08, desc: '+35% ammo' },
  quick: { id: 'quick', name: 'Quickdraw Mag', magMult: 1.0, reloadMult: 0.72, desc: '-28% reload time' },
};

export const SCOPE_ORDER: ScopeId[] = ['iron', 'reddot', 'holo2x', 'acog4x', 'sniper8x'];
export const MUZZLE_ORDER: MuzzleId[] = ['standard', 'compensator', 'suppressor'];
export const GRIP_ORDER: GripId[] = ['standard', 'vertical', 'angled'];
export const MAG_ORDER: MagId[] = ['standard', 'extended', 'quick'];
