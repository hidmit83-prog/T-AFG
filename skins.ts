export type SkinId = 'ranger' | 'shadow' | 'arctic' | 'viper' | 'nomad';

export interface CharacterSkin {
  id: SkinId;
  name: string;
  tag: string;
  uniform: number;
  vest: number;
  helmet: number;
  accent: number;
  visor: number;
  skin: number;
  boots: number;
  chutePrimary: number;
  chuteSecondary: number;
  swatchHex: string;
  accentHex: string;
}

export const CHARACTER_SKINS: Record<SkinId, CharacterSkin> = {
  ranger: {
    id: 'ranger',
    name: 'Ranger',
    tag: 'Tactical',
    uniform: 0x3b4d3e,
    vest: 0x2a2e2c,
    helmet: 0x444b3c,
    accent: 0xf59e0b,
    visor: 0x1e293b,
    skin: 0xc99c7c,
    boots: 0x1f1d1b,
    chutePrimary: 0xf59e0b,
    chuteSecondary: 0x1e293b,
    swatchHex: '#3b4d3e',
    accentHex: '#f59e0b',
  },
  shadow: {
    id: 'shadow',
    name: 'Night Ops',
    tag: 'Stealth',
    uniform: 0x20242c,
    vest: 0x12151a,
    helmet: 0x1c2026,
    accent: 0xef4444,
    visor: 0x3f0d12,
    skin: 0xb98c6f,
    boots: 0x101214,
    chutePrimary: 0x181c24,
    chuteSecondary: 0xef4444,
    swatchHex: '#20242c',
    accentHex: '#ef4444',
  },
  arctic: {
    id: 'arctic',
    name: 'Frost',
    tag: 'Alpine',
    uniform: 0xdbe5ef,
    vest: 0x475569,
    helmet: 0xcbd5e1,
    accent: 0x38bdf8,
    visor: 0x0c4a6e,
    skin: 0xd6ad90,
    boots: 0x334155,
    chutePrimary: 0xe2e8f0,
    chuteSecondary: 0x0284c7,
    swatchHex: '#cbd5e1',
    accentHex: '#38bdf8',
  },
  viper: {
    id: 'viper',
    name: 'Viper',
    tag: 'Recon',
    uniform: 0x2b3e30,
    vest: 0x1e241f,
    helmet: 0x334637,
    accent: 0xa3e635,
    visor: 0x1a2e05,
    skin: 0x9e7154,
    boots: 0x181a18,
    chutePrimary: 0x3f6212,
    chuteSecondary: 0xa3e635,
    swatchHex: '#2b3e30',
    accentHex: '#a3e635',
  },
  nomad: {
    id: 'nomad',
    name: 'Nomad',
    tag: 'Desert',
    uniform: 0xa88b62,
    vest: 0x5c4732,
    helmet: 0x8f724d,
    accent: 0xf97316,
    visor: 0x431407,
    skin: 0xb88662,
    boots: 0x3d2e1e,
    chutePrimary: 0xea580c,
    chuteSecondary: 0xfde68a,
    swatchHex: '#a88b62',
    accentHex: '#f97316',
  },
};

export const SKIN_ORDER: SkinId[] = ['ranger', 'shadow', 'arctic', 'viper', 'nomad'];
