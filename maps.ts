export type MapId = 'aurora' | 'sandstorm' | 'glacier';

export interface MapConfig {
  id: MapId;
  name: string;
  subtitle: string;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  waterColor: number;
  foamColor: number;
  roofTints: [number, number, number];
  containerColors: [number, number, number, number];
  foliageBase: [number, number, number];
  foliageTop: [number, number, number];
  rockShadeBase: number;
  rockTint: [number, number, number];
  heightScale: number;
  peakOffset: [number, number];
  beachColor: [number, number, number];
  wetSandColor: [number, number, number];
  grassA: [number, number, number];
  grassB: [number, number, number];
  highlandColor: [number, number, number];
  cliffColor: [number, number, number];
  roadColor: [number, number, number];
  zoneWallColor: number;
  treeStyle: 'pine' | 'palm' | 'snowpine';
  previewSwatch: string;
}

export const MAP_CONFIGS: Record<MapId, MapConfig> = {
  aurora: {
    id: 'aurora',
    name: 'Aurora Coast',
    subtitle: 'Coastal meadows & radar ridge',
    skyTop: 0x1e5c99,
    skyMid: 0x67add8,
    skyHorizon: 0xdbeaf2,
    fogColor: 0xc2dce9,
    fogDensity: 0.004,
    sunColor: 0xfff2d6,
    sunIntensity: 2.15,
    hemiSky: 0xaad4f5,
    hemiGround: 0x5d5742,
    hemiIntensity: 0.9,
    waterColor: 0x146d91,
    foamColor: 0x72cad8,
    roofTints: [0x525d56, 0x5b646d, 0x61594d],
    containerColors: [0x2c6e7f, 0x9b4b32, 0x4b5c43, 0xb07c36],
    foliageBase: [0.2, 0.38, 0.18],
    foliageTop: [0.26, 0.45, 0.21],
    rockShadeBase: 0.38,
    rockTint: [1.0, 0.97, 0.92],
    heightScale: 1.0,
    peakOffset: [6, -10],
    beachColor: [0.76, 0.69, 0.49],
    wetSandColor: [0.62, 0.56, 0.4],
    grassA: [0.26, 0.42, 0.2],
    grassB: [0.39, 0.49, 0.24],
    highlandColor: [0.46, 0.48, 0.3],
    cliffColor: [0.43, 0.41, 0.37],
    roadColor: [0.58, 0.5, 0.36],
    zoneWallColor: 0x38bdf8,
    treeStyle: 'pine',
    previewSwatch: 'linear-gradient(135deg, #2d6b4f 0%, #c8b279 55%, #166d91 100%)',
  },
  sandstorm: {
    id: 'sandstorm',
    name: 'Kharif Dunes',
    subtitle: 'Sunbaked canyons & desert outposts',
    skyTop: 0x3a6a9c,
    skyMid: 0xc29f74,
    skyHorizon: 0xf1d5ad,
    fogColor: 0xe6c89d,
    fogDensity: 0.0048,
    sunColor: 0xffe2b0,
    sunIntensity: 2.35,
    hemiSky: 0xf7dfc0,
    hemiGround: 0x8b643b,
    hemiIntensity: 0.92,
    waterColor: 0x227988,
    foamColor: 0x9cd1d6,
    roofTints: [0x8c7155, 0x6f5a46, 0x7c6954],
    containerColors: [0xb4532a, 0x8a6d3b, 0x3b6064, 0x9a4b3d],
    foliageBase: [0.26, 0.38, 0.16],
    foliageTop: [0.35, 0.46, 0.2],
    rockShadeBase: 0.48,
    rockTint: [1.14, 0.92, 0.72],
    heightScale: 1.15,
    peakOffset: [-10, -8],
    beachColor: [0.85, 0.72, 0.5],
    wetSandColor: [0.69, 0.57, 0.39],
    grassA: [0.76, 0.62, 0.4],
    grassB: [0.66, 0.52, 0.33],
    highlandColor: [0.71, 0.5, 0.33],
    cliffColor: [0.56, 0.39, 0.26],
    roadColor: [0.52, 0.41, 0.29],
    zoneWallColor: 0xf59e0b,
    treeStyle: 'palm',
    previewSwatch: 'linear-gradient(135deg, #c28e50 0%, #8c5a32 55%, #227988 100%)',
  },
  glacier: {
    id: 'glacier',
    name: 'Frostline Ridge',
    subtitle: 'Alpine snowfields & arctic bunkers',
    skyTop: 0x1c3556,
    skyMid: 0x6e98be,
    skyHorizon: 0xdbe9f6,
    fogColor: 0xcbdbe9,
    fogDensity: 0.0044,
    sunColor: 0xf2f7ff,
    sunIntensity: 2.05,
    hemiSky: 0xd4e8ff,
    hemiGround: 0x5c7185,
    hemiIntensity: 1.0,
    waterColor: 0x164a6c,
    foamColor: 0xb9e3f5,
    roofTints: [0x3d4d5c, 0x2f3c4a, 0x52606d],
    containerColors: [0xd97706, 0x2563eb, 0x475569, 0xbe123c],
    foliageBase: [0.16, 0.29, 0.27],
    foliageTop: [0.78, 0.86, 0.92],
    rockShadeBase: 0.4,
    rockTint: [0.92, 0.98, 1.08],
    heightScale: 1.25,
    peakOffset: [0, -14],
    beachColor: [0.74, 0.8, 0.85],
    wetSandColor: [0.46, 0.54, 0.62],
    grassA: [0.84, 0.88, 0.92],
    grassB: [0.72, 0.78, 0.84],
    highlandColor: [0.92, 0.95, 0.98],
    cliffColor: [0.34, 0.4, 0.48],
    roadColor: [0.48, 0.52, 0.57],
    zoneWallColor: 0x22d3ee,
    treeStyle: 'snowpine',
    previewSwatch: 'linear-gradient(135deg, #e2eef7 0%, #506b85 55%, #164a6c 100%)',
  },
};

export const MAP_ORDER: MapId[] = ['aurora', 'sandstorm', 'glacier'];
