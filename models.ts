import * as THREE from 'three';
import type { LoadoutAttachments } from './attachments';
import type { CharacterSkin } from './skins';
import type { ProceduralTextureSet } from './textures';
import type { LootRarity, WeaponId } from './types';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightLeg: THREE.Group;
  rightKnee: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponMount: THREE.Group;
  attachmentRoot: THREE.Group;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Group;
  parachuteGroup: THREE.Group;
  chuteMatA: THREE.MeshStandardMaterial;
  chuteMatB: THREE.MeshStandardMaterial;
  weapons: Record<WeaponId, THREE.Group>;
  contactShadow: THREE.Mesh;
  hpBarGroup?: THREE.Group;
  hpFillMesh?: THREE.Mesh;
  hitFlashMats: THREE.MeshStandardMaterial[];
  uniformMat: THREE.MeshStandardMaterial;
  vestMat: THREE.MeshStandardMaterial;
  helmetMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  bootMat: THREE.MeshStandardMaterial;
  attMeshes: {
    scopeRedDot: THREE.Object3D;
    scopeHolo: THREE.Object3D;
    scopeAcog: THREE.Object3D;
    scopeSniper: THREE.Object3D;
    muzzleComp: THREE.Object3D;
    muzzleSupp: THREE.Object3D;
    gripVert: THREE.Object3D;
    gripAngled: THREE.Object3D;
    magExt: THREE.Object3D;
  };
  setWeapon: (id: WeaponId | null) => void;
  applySkin: (skin: CharacterSkin) => void;
  applyAttachments: (att: LoadoutAttachments) => void;
}

export interface VehicleRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Mesh[];
  frontWheelPivots: THREE.Group[];
  steeringGroup?: THREE.Group;
}

export interface OperatorPalette {
  uniform: number;
  vest: number;
  helmet: number;
  accent: number;
  visor: number;
  skin: number;
  boots: number;
  chutePrimary?: number;
  chuteSecondary?: number;
}

export const BOT_PALETTES: OperatorPalette[] = [
  { uniform: 0x5c3a37, vest: 0x272323, helmet: 0x6b2f2f, accent: 0xef4444, visor: 0x3b1212, skin: 0xb98c6f, boots: 0x1a1717, chutePrimary: 0x991b1b, chuteSecondary: 0x27272a },
  { uniform: 0x3b414c, vest: 0x1f242c, helmet: 0x333945, accent: 0xf97316, visor: 0x0f172a, skin: 0xd0a684, boots: 0x191b1f, chutePrimary: 0xc2410c, chuteSecondary: 0x334155 },
  { uniform: 0x5a4c36, vest: 0x2b251c, helmet: 0x4f3f2b, accent: 0xe11d48, visor: 0x2b1117, skin: 0x9e7154, boots: 0x1c1814, chutePrimary: 0x881337, chuteSecondary: 0x44403c },
  { uniform: 0x313e40, vest: 0x1d2326, helmet: 0x483230, accent: 0xf43f5e, visor: 0x181c20, skin: 0xc69878, boots: 0x17191a, chutePrimary: 0x3f3f46, chuteSecondary: 0xbe123c },
  { uniform: 0x4a3d52, vest: 0x211d24, helmet: 0x3c2e44, accent: 0xc084fc, visor: 0x1e1026, skin: 0xc49576, boots: 0x151417, chutePrimary: 0x6b21a8, chuteSecondary: 0x18181b },
];

let sharedWeaponMats: {
  darkMetal: THREE.MeshStandardMaterial;
  polymer: THREE.MeshStandardMaterial;
  scopeLens: THREE.MeshStandardMaterial;
  redLens: THREE.MeshStandardMaterial;
} | null = null;
function getWeaponMats() {
  if (!sharedWeaponMats) {
    sharedWeaponMats = {
      darkMetal: new THREE.MeshStandardMaterial({ color: 0x23272c, roughness: 0.32, metalness: 0.85 }),
      polymer: new THREE.MeshStandardMaterial({ color: 0x33383e, roughness: 0.78, metalness: 0.14 }),
      scopeLens: new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.92 }),
      redLens: new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.6, roughness: 0.2 }),
    };
  }
  return sharedWeaponMats;
}

export function buildWeaponMesh(id: WeaponId): THREE.Group {
  const g = new THREE.Group();
  const { darkMetal, polymer } = getWeaponMats();
  const accentColor =
    id === 'ar' ? 0xb47b39 : id === 'smg' ? 0x38bdf8 : id === 'shotgun' ? 0x7c4f2d : id === 'lmg' ? 0x6d5f47 : id === 'pistol' ? 0x64748b : 0x556445;
  const gunAccent = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.52, metalness: 0.3 });

  if (id === 'ar') {
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.115, 0.48), darkMetal);
    rec.position.set(0, 0, -0.05);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.34, 7), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.44);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.088, 0.25), gunAccent);
    handguard.position.set(0, 0.005, -0.32);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.1, 0.24), polymer);
    stock.position.set(0, -0.015, 0.28);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.18, 0.08), polymer);
    mag.position.set(0, -0.12, -0.12);
    mag.rotation.x = 0.2;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, 0.32), darkMetal);
    rail.position.set(0, 0.066, -0.08);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.055), polymer);
    grip.position.set(0, -0.09, 0.08);
    grip.rotation.x = -0.25;
    g.add(rec, barrel, handguard, stock, mag, rail, grip);
  } else if (id === 'smg') {
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.11, 0.34), darkMetal);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.16, 7), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.25);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.05, 0.18), darkMetal);
    stock.position.set(0, 0.01, 0.24);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.21, 0.048), polymer);
    mag.position.set(0, -0.14, -0.09);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.026, 0.2), gunAccent);
    stripe.position.set(0, 0.035, -0.04);
    g.add(rec, barrel, stock, mag, stripe);
  } else if (id === 'shotgun') {
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.1, 0.38), darkMetal);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.5, 7), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, -0.34);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.42, 7), darkMetal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.02, -0.29);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.075, 0.18), gunAccent);
    pump.position.set(0, -0.02, -0.3);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.3), gunAccent);
    stock.position.set(0, -0.04, 0.3);
    stock.rotation.x = -0.12;
    g.add(rec, barrel, tube, pump, stock);
  } else if (id === 'lmg') {
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.56), darkMetal);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.52, 8), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.5);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.1, 0.34), gunAccent);
    shroud.position.set(0, 0.01, -0.34);
    const drum = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.19, 0.15), gunAccent);
    drum.position.set(0, -0.14, -0.08);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.28), polymer);
    stock.position.set(0, -0.02, 0.34);
    g.add(rec, barrel, shroud, drum, stock);
  } else if (id === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.068, 0.24), gunAccent);
    slide.position.set(0, 0.02, -0.08);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.13, 0.06), polymer);
    grip.position.set(0, -0.06, 0.02);
    grip.rotation.x = -0.22;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 6), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, -0.22);
    g.add(slide, grip, barrel);
  } else {
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.1, 0.52), gunAccent);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.68, 8), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, -0.58);
    const brake = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.046, 0.08), darkMetal);
    brake.position.set(0, 0.022, -0.94);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.11, 0.34), polymer);
    stock.position.set(0, -0.02, 0.36);
    g.add(rec, barrel, brake, stock);
  }

  return g;
}

export function buildParachuteCanopy(primary: number, secondary: number): {
  group: THREE.Group;
  matA: THREE.MeshStandardMaterial;
  matB: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const matA = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.78, metalness: 0.04, side: THREE.DoubleSide });
  const matB = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.78, metalness: 0.04, side: THREE.DoubleSide });
  const cordMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });

  const cells = 7;
  const cellW = 0.76;
  for (let i = 0; i < cells; i++) {
    const idx = i - (cells - 1) * 0.5;
    const archY = 4.5 - idx * idx * 0.075;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(cellW, 0.32, 2.0), i % 2 === 0 ? matA : matB);
    panel.position.set(idx * (cellW - 0.02), archY, 0);
    panel.rotation.z = -idx * 0.09;
    group.add(panel);
  }

  const lineGeo = new THREE.CylinderGeometry(0.014, 0.014, 3.3, 4);
  for (const sx of [-1.75, -0.95, 0.95, 1.75]) {
    for (const sz of [-0.65, 0.65]) {
      const cord = new THREE.Mesh(lineGeo, cordMat);
      cord.position.set(sx * 0.56, 2.95, sz * 0.5);
      cord.rotation.z = sx * 0.24;
      cord.rotation.x = -sz * 0.14;
      group.add(cord);
    }
  }

  group.visible = false;
  return { group, matA, matB };
}

export function buildDropPlane(): { group: THREE.Group; propL: THREE.Mesh; propR: THREE.Mesh } {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.45, metalness: 0.55 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42, metalness: 0.3 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5, metalness: 0.65 });
  const cockpitMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.9 });

  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.8, 17), hullMat);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 3.8), hullMat);
  nose.position.set(0, -0.35, -10.2);
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.2, 1.9), cockpitMat);
  cockpit.position.set(0, 1.15, -9.6);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.32, 0.45, 16.5), stripeMat);
  stripe.position.set(0, 0.4, 0);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(24, 0.55, 4.4), hullMat);
  wing.position.set(0, 1.8, -1.2);
  const wingTipL = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.6, 4.5), stripeMat);
  wingTipL.position.set(-11.4, 1.8, -1.2);
  const wingTipR = wingTipL.clone();
  wingTipR.position.x = 11.4;
  const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.8, 3.6), hullMat);
  vTail.position.set(0, 3.6, 7.6);
  const hTail = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.4, 2.5), hullMat);
  hTail.position.set(0, 1.7, 7.8);
  const nacL = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.58, 3.4, 8), darkMat);
  nacL.rotation.x = Math.PI / 2;
  nacL.position.set(-5.4, 1.2, -2.5);
  const nacR = nacL.clone();
  nacR.position.x = 5.4;

  const propGeo = new THREE.BoxGeometry(3.2, 0.22, 0.1);
  const propMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.72 });
  const propL = new THREE.Mesh(propGeo, propMat);
  propL.position.set(-5.4, 1.2, -4.3);
  const propR = new THREE.Mesh(propGeo, propMat);
  propR.position.set(5.4, 1.2, -4.3);

  group.add(fuselage, nose, cockpit, stripe, wing, wingTipL, wingTipR, vTail, hTail, nacL, nacR, propL, propR);
  return { group, propL, propR };
}

export function buildVehicleRig(kind: 'car' | 'bike', bodyColor: number): VehicleRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const paintMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.36, metalness: 0.52 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.55, metalness: 0.48 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.9, metalness: 0.06 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.12, metalness: 0.9, transparent: true, opacity: 0.58 });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const wheels: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  if (kind === 'car') {
    // Tactical 4x4 Jeep / Buggy
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.72, 4.1), paintMat);
    chassis.position.set(0, 0.86, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;

    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.36, 1.45), paintMat);
    hood.position.set(0, 1.24, -1.18);
    hood.castShadow = true;

    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.28, 0.26), darkMat);
    bumperF.position.set(0, 0.72, -2.08);
    const bumperR = bumperF.clone();
    bumperR.position.z = 2.08;

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.78, 0.12), glassMat);
    windshield.position.set(0, 1.66, -0.52);
    windshield.rotation.x = -0.3;

    // Roll cage bars
    for (const sx of [-0.92, 0.92]) {
      const postF = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.95, 6), darkMat);
      postF.position.set(sx, 1.64, -0.45);
      postF.rotation.x = -0.25;
      const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.95, 6), darkMat);
      postR.position.set(sx, 1.64, 1.35);
      const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.9, 6), darkMat);
      topBar.rotation.x = Math.PI / 2;
      topBar.position.set(sx, 2.08, 0.45);
      bodyGroup.add(postF, postR, topBar);
    }
    const roofPanel = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.1, 1.65), darkMat);
    roofPanel.position.set(0, 2.1, 0.48);

    const seatL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.62), darkMat);
    seatL.position.set(-0.48, 1.15, 0.18);
    const seatR = seatL.clone();
    seatR.position.x = 0.48;

    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.28, 12), tireMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0, 1.18, 2.14);

    // Headlights & taillights
    for (const sx of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.12), lightMat);
      hl.position.set(sx, 0.98, -2.06);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.12), tailMat);
      tl.position.set(sx, 0.98, 2.06);
      bodyGroup.add(hl, tl);
    }

    bodyGroup.add(chassis, hood, bumperF, bumperR, windshield, roofPanel, seatL, seatR, spare);

    // 4 spinning wheels (front 2 inside steer pivots)
    const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.38, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.4, 8);
    rimGeo.rotateZ(Math.PI / 2);

    const wheelCoords: Array<[number, number, boolean]> = [
      [-1.12, -1.32, true],
      [1.12, -1.32, true],
      [-1.12, 1.32, false],
      [1.12, 1.32, false],
    ];
    wheelCoords.forEach(([wx, wz, isFront]) => {
      const wMesh = new THREE.Mesh(wheelGeo, tireMat);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      wMesh.add(rim);
      wMesh.castShadow = true;
      wheels.push(wMesh);

      if (isFront) {
        const pivot = new THREE.Group();
        pivot.position.set(wx, 0.48, wz);
        pivot.add(wMesh);
        root.add(pivot);
        frontWheelPivots.push(pivot);
      } else {
        wMesh.position.set(wx, 0.48, wz);
        root.add(wMesh);
      }
    });

    return { root, bodyGroup, wheels, frontWheelPivots };
  }

  // Scout Dirt Bike
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.56, 1.75), darkMat);
  frame.position.set(0, 0.72, 0);
  frame.castShadow = true;
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.85), paintMat);
  tank.position.set(0, 1.06, -0.25);
  tank.rotation.x = 0.22;
  tank.castShadow = true;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.9), darkMat);
  seat.position.set(0, 0.96, 0.42);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.05, 6), rimMat);
  exhaust.rotation.x = Math.PI / 2 - 0.15;
  exhaust.position.set(0.28, 0.66, 0.62);
  const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.14), lightMat);
  headlight.position.set(0, 1.16, -0.82);

  const steeringGroup = new THREE.Group();
  steeringGroup.position.set(0, 1.18, -0.68);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.95, 6), rimMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.18, 0.05);
  const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.035, 0.92, 6), rimMat);
  forkL.position.set(-0.14, -0.35, -0.2);
  forkL.rotation.x = -0.34;
  const forkR = forkL.clone();
  forkR.position.x = 0.14;
  steeringGroup.add(bar, forkL, forkR);

  bodyGroup.add(frame, tank, seat, exhaust, headlight, steeringGroup);

  const bWheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.24, 12);
  bWheelGeo.rotateZ(Math.PI / 2);
  const bRimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.26, 8);
  bRimGeo.rotateZ(Math.PI / 2);

  const fWheel = new THREE.Mesh(bWheelGeo, tireMat);
  fWheel.add(new THREE.Mesh(bRimGeo, rimMat));
  fWheel.position.set(0, 0.42, -0.95);
  fWheel.castShadow = true;
  const rWheel = fWheel.clone();
  rWheel.position.z = 0.92;
  wheels.push(fWheel, rWheel);

  const frontPivot = new THREE.Group();
  frontPivot.position.set(0, 0.42, -0.95);
  fWheel.position.set(0, 0, 0);
  frontPivot.add(fWheel);
  root.add(frontPivot, rWheel);
  frontWheelPivots.push(frontPivot);

  return { root, bodyGroup, wheels, frontWheelPivots, steeringGroup };
}

export function buildAirdropCrate(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 1.8, 2.1),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.48, metalness: 0.35 })
  );
  body.position.y = 0.9;
  body.castShadow = true;
  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(2.22, 0.28, 2.22),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.65 })
  );
  lid.position.y = 1.82;
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(2.16, 0.28, 2.16),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.32 })
  );
  band.position.y = 0.95;

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.55, 24, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  beacon.position.y = 13;
  beacon.name = 'smokeBeacon';

  g.add(body, lid, band, beacon);
  return g;
}

export interface EnterableBuildingWall {
  lx: number;
  lz: number;
  w: number;
  d: number;
  minY: number;
  maxY: number;
}

export interface EnterableBuildingResult {
  group: THREE.Group;
  walls: EnterableBuildingWall[];
  lootOffsets: Array<[number, number]>;
}

/**
 * Real hollow enterable room with open front & side doorways, interior cover crate, and overhead light strip.
 */
export function buildEnterableHouse(
  width: number,
  depth: number,
  height: number,
  textures: ProceduralTextureSet,
  roofTint = 0x525d56
): EnterableBuildingResult {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ map: textures.concrete, roughness: 0.86, metalness: 0.05 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x56544e, roughness: 0.92, metalness: 0.04 });
  const roofMat = new THREE.MeshStandardMaterial({ map: textures.metalRoof, color: roofTint, roughness: 0.48, metalness: 0.56 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.45, metalness: 0.65 });
  const lightStripMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

  const wallT = 0.46;
  const doorW = 2.6;
  const floorY = 0.28;

  // Foundation slab sunk into terrain
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 3.6, depth + 0.6), baseMat);
  foundation.position.y = -1.52;
  foundation.receiveShadow = true;
  foundation.castShadow = true;
  g.add(foundation);

  const walls: EnterableBuildingWall[] = [];

  const addWall = (lx: number, lz: number, w: number, d: number, h = height) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    mesh.position.set(lx, floorY + h * 0.5, lz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    walls.push({ lx, lz, w, d, minY: floorY - 0.5, maxY: floorY + h });
  };

  // Back wall (solid -Z)
  addWall(0, -depth * 0.5 + wallT * 0.5, width, wallT);

  // Front wall (+Z) with wide center doorway
  const frontSegW = (width - doorW) * 0.5;
  addWall(-width * 0.5 + frontSegW * 0.5, depth * 0.5 - wallT * 0.5, frontSegW, wallT);
  addWall(width * 0.5 - frontSegW * 0.5, depth * 0.5 - wallT * 0.5, frontSegW, wallT);
  // Header above front doorway
  const fHeader = new THREE.Mesh(new THREE.BoxGeometry(doorW, height - 2.6, wallT), wallMat);
  fHeader.position.set(0, floorY + 2.6 + (height - 2.6) * 0.5, depth * 0.5 - wallT * 0.5);
  g.add(fHeader);

  // Left wall (-X) solid
  addWall(-width * 0.5 + wallT * 0.5, 0, wallT, depth - wallT * 2);

  // Right wall (+X) with side doorway
  const sideSegD = (depth - doorW) * 0.5 - wallT;
  if (sideSegD > 0.6) {
    addWall(width * 0.5 - wallT * 0.5, -depth * 0.5 + wallT + sideSegD * 0.5, wallT, sideSegD);
    addWall(width * 0.5 - wallT * 0.5, depth * 0.5 - wallT - sideSegD * 0.5, wallT, sideSegD);
    const sHeader = new THREE.Mesh(new THREE.BoxGeometry(wallT, height - 2.6, doorW), wallMat);
    sHeader.position.set(width * 0.5 - wallT * 0.5, floorY + 2.6 + (height - 2.6) * 0.5, 0);
    g.add(sHeader);
  } else {
    addWall(width * 0.5 - wallT * 0.5, 0, wallT, depth - wallT * 2);
  }

  // Interior tactical cover crate/counter
  const coverMat = new THREE.MeshStandardMaterial({ map: textures.woodCrate, roughness: 0.85 });
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 0.9), coverMat);
  desk.position.set(-width * 0.22, floorY + 0.5, -depth * 0.16);
  desk.castShadow = true;
  desk.receiveShadow = true;
  g.add(desk);
  walls.push({ lx: -width * 0.22, lz: -depth * 0.16, w: 2.4, d: 0.9, minY: floorY, maxY: floorY + 1.0 });

  // Doorframe visual trim
  const dPostL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.65, wallT + 0.08), trimMat);
  dPostL.position.set(-doorW * 0.5, floorY + 1.32, depth * 0.5 - wallT * 0.5);
  const dPostR = dPostL.clone();
  dPostR.position.x = doorW * 0.5;
  g.add(dPostL, dPostR);

  // Warm interior ceiling light strip
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.28), lightStripMat);
  lightBar.position.set(0, floorY + height - 0.12, 0);
  g.add(lightBar);

  // Roof slab with overhang
  const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 0.8, 0.34, depth + 0.8), roofMat);
  roof.position.y = floorY + height + 0.16;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // Rooftop AC & antenna
  const ac = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.78, 0.95), trimMat);
  ac.position.set(width * 0.24, floorY + height + 0.7, -depth * 0.18);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 2.4, 6), trimMat);
  ant.position.set(-width * 0.3, floorY + height + 1.5, -depth * 0.22);
  g.add(ac, ant);

  const lootOffsets: Array<[number, number]> = [
    [width * 0.18, -depth * 0.18],
    [-width * 0.22, depth * 0.14],
  ];

  return { group: g, walls, lootOffsets };
}

export function createCharacterRig(
  palette: OperatorPalette,
  textures: ProceduralTextureSet,
  withHealthBar = false,
  castShadow = true
): CharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const uniformMat = new THREE.MeshStandardMaterial({ color: palette.uniform, roughness: 0.86, metalness: 0.05 });
  const vestMat = new THREE.MeshStandardMaterial({ color: palette.vest, roughness: 0.58, metalness: 0.25 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: palette.helmet, roughness: 0.38, metalness: 0.42 });
  const accentMat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.38, metalness: 0.38 });
  const visorMat = new THREE.MeshStandardMaterial({ color: palette.visor, roughness: 0.12, metalness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.7, metalness: 0.02 });
  const bootMat = new THREE.MeshStandardMaterial({ color: palette.boots, roughness: 0.8, metalness: 0.18 });
  const hitFlashMats = [uniformMat, vestMat, helmetMat];

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.04;
  root.add(contactShadow);

  // Articulated legs with real knee hinges
  const buildLeg = (xSign: number) => {
    const hip = new THREE.Group();
    hip.position.set(xSign * 0.145, 0.9, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.26, 4, 8), uniformMat);
    thigh.position.y = -0.2;
    const holster = xSign > 0 ? new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.13), vestMat) : null;
    if (holster) holster.position.set(0.095, -0.18, 0);

    const knee = new THREE.Group();
    knee.position.set(0, -0.41, 0);
    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.17), vestMat);
    kneePad.position.set(0, 0, -0.04);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.076, 0.24, 4, 8), uniformMat);
    shin.position.y = -0.2;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.14, 0.28), bootMat);
    boot.position.set(0, -0.42, -0.04);
    knee.add(kneePad, shin, boot);

    hip.add(thigh, knee);
    if (holster) hip.add(holster);
    if (castShadow) {
      hip.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = true;
      });
    }
    return { hip, knee };
  };

  const lLeg = buildLeg(-1);
  const rLeg = buildLeg(1);
  bodyGroup.add(lLeg.hip, rLeg.hip);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.92;
  bodyGroup.add(torsoGroup);

  // Pelvis + Utility Belt
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.26), vestMat);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.28), accentMat);
  buckle.position.set(0, 0.04, -0.01);
  torsoGroup.add(pelvis, buckle);

  // Sculpted Torso + Armored Plate Carrier + MOLLE Pouches
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.26, 4, 10), uniformMat);
  torso.scale.set(1.12, 1.0, 0.68);
  torso.position.y = 0.28;
  const plateCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.41, 0.29), vestMat);
  plateCarrier.position.y = 0.29;
  const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.31), accentMat);
  chestTrim.position.set(0, 0.4, -0.005);
  const pouchL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 0.08), uniformMat);
  pouchL.position.set(-0.14, 0.18, -0.17);
  const pouchR = pouchL.clone();
  pouchR.position.x = 0.14;
  const pouchM = pouchL.clone();
  pouchM.position.x = 0;

  // Backpack + Radio antenna
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.18), vestMat);
  pack.position.set(0, 0.29, 0.21);
  const packAccent = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.19), accentMat);
  packAccent.position.set(0, 0.38, 0.21);
  const radioAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.46, 5), vestMat);
  radioAnt.position.set(-0.13, 0.62, 0.2);

  if (castShadow) {
    torso.castShadow = plateCarrier.castShadow = pack.castShadow = true;
  }
  torsoGroup.add(torso, plateCarrier, chestTrim, pouchL, pouchR, pouchM, pack, packAccent, radioAnt);

  // Realistic Head + Tactical Helmet + NVG Bracket + Comms Headset + Curved Visor
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.56;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.092, 0.1, 8), skinMat);
  neck.position.y = 0.02;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 10), skinMat);
  head.scale.set(0.95, 1.08, 1.0);
  head.position.y = 0.17;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.172, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), helmetMat);
  helmet.position.set(0, 0.21, 0.01);
  const helmetRim = new THREE.Mesh(new THREE.CylinderGeometry(0.174, 0.18, 0.036, 12), accentMat);
  helmetRim.position.set(0, 0.21, 0.01);
  const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.065, 0.06), vestMat);
  nvgMount.position.set(0, 0.26, -0.16);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.08), visorMat);
  visor.position.set(0, 0.175, -0.12);
  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.09), vestMat);
  earL.position.set(-0.155, 0.17, 0.02);
  const earR = earL.clone();
  earR.position.x = 0.155;
  if (castShadow) head.castShadow = helmet.castShadow = true;
  headGroup.add(neck, head, helmet, helmetRim, nvgMount, visor, earL, earR);
  torsoGroup.add(headGroup);

  // Left arm (supporting grip)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 0.45, -0.02);
  const lPauldron = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), accentMat);
  lPauldron.scale.set(1.0, 0.85, 1.15);
  const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.22, 4, 8), uniformMat);
  lUpper.position.set(0, -0.15, 0);
  const lFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.2, 4, 8), uniformMat);
  lFore.position.set(0.04, -0.32, -0.12);
  lFore.rotation.x = Math.PI * 0.38;
  const lGlove = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.1), bootMat);
  lGlove.position.set(0.06, -0.38, -0.25);
  leftArm.add(lPauldron, lUpper, lFore, lGlove);
  leftArm.rotation.x = 0.72;
  leftArm.rotation.z = -0.22;
  torsoGroup.add(leftArm);

  // Right arm + articulated weapon & attachment mount
  const rightArm = new THREE.Group();
  rightArm.position.set(0.3, 0.45, -0.02);
  const rPauldron = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), vestMat);
  rPauldron.scale.set(1.0, 0.85, 1.15);
  const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.22, 4, 8), uniformMat);
  rUpper.position.set(0, -0.14, -0.02);
  const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.1), bootMat);
  rGlove.position.set(-0.04, -0.26, -0.18);
  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.04, -0.22, -0.26);
  weaponMount.rotation.x = -1.48;
  rightArm.add(rPauldron, rUpper, rGlove, weaponMount);
  rightArm.rotation.x = 1.48;
  torsoGroup.add(rightArm);

  const weapons: Record<WeaponId, THREE.Group> = {
    ar: buildWeaponMesh('ar'),
    smg: buildWeaponMesh('smg'),
    shotgun: buildWeaponMesh('shotgun'),
    sniper: buildWeaponMesh('sniper'),
    lmg: buildWeaponMesh('lmg'),
    pistol: buildWeaponMesh('pistol'),
  };
  (Object.keys(weapons) as WeaponId[]).forEach((id) => {
    weapons[id].visible = id === 'ar';
    weaponMount.add(weapons[id]);
  });

  // Visible 3D Weapon Attachments group
  const attachmentRoot = new THREE.Group();
  weaponMount.add(attachmentRoot);
  const { darkMetal, polymer, scopeLens, redLens } = getWeaponMats();

  const scopeRedDot = new THREE.Group();
  const rdBody = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.05, 0.078), darkMetal);
  rdBody.position.set(0, 0.088, -0.05);
  const rdLens = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.026, 0.082), redLens);
  rdLens.position.set(0, 0.09, -0.05);
  scopeRedDot.add(rdBody, rdLens);

  const scopeHolo = new THREE.Group();
  const holoBody = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.062, 0.115), polymer);
  holoBody.position.set(0, 0.092, -0.06);
  const holoLens = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.036, 0.12), redLens);
  holoLens.position.set(0, 0.096, -0.06);
  scopeHolo.add(holoBody, holoLens);

  const scopeAcog = new THREE.Group();
  const acogTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.18, 8), darkMetal);
  acogTube.rotation.x = Math.PI / 2;
  acogTube.position.set(0, 0.095, -0.07);
  const acogLens = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.02, 8), scopeLens);
  acogLens.rotation.x = Math.PI / 2;
  acogLens.position.set(0, 0.095, -0.16);
  scopeAcog.add(acogTube, acogLens);

  const scopeSniper = new THREE.Group();
  const snpTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.3, 10), darkMetal);
  snpTube.rotation.x = Math.PI / 2;
  snpTube.position.set(0, 0.1, -0.08);
  const snpLens = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.02, 10), scopeLens);
  snpLens.rotation.x = Math.PI / 2;
  snpLens.position.set(0, 0.1, -0.23);
  scopeSniper.add(snpTube, snpLens);

  const muzzleComp = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.048, 0.09), darkMetal);
  muzzleComp.position.set(0, 0.02, -0.62);

  const muzzleSupp = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.24, 10), polymer);
  muzzleSupp.rotation.x = Math.PI / 2;
  muzzleSupp.position.set(0, 0.02, -0.69);

  const gripVert = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.13, 0.048), polymer);
  gripVert.position.set(0, -0.09, -0.32);

  const gripAngled = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.075, 0.12), polymer);
  gripAngled.position.set(0, -0.065, -0.32);
  gripAngled.rotation.x = 0.55;

  const magExt = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.26, 0.086), polymer);
  magExt.position.set(0, -0.15, -0.12);
  magExt.rotation.x = 0.2;

  attachmentRoot.add(scopeRedDot, scopeHolo, scopeAcog, scopeSniper, muzzleComp, muzzleSupp, gripVert, gripAngled, magExt);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.02, -0.64);
  weaponMount.add(muzzlePoint);

  // Starburst multi-plane additive muzzle flash
  const muzzleFlash = new THREE.Group();
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const f1 = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), flashMat);
  const f2 = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), flashMat);
  f2.rotation.y = Math.PI / 2;
  const f3 = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), new THREE.MeshBasicMaterial({ color: 0xfff8dc, blending: THREE.AdditiveBlending, depthWrite: false }));
  f3.scale.set(0.8, 0.8, 1.9);
  muzzleFlash.add(f1, f2, f3);
  muzzleFlash.visible = false;
  muzzlePoint.add(muzzleFlash);

  const chute = buildParachuteCanopy(palette.chutePrimary ?? palette.accent, palette.chuteSecondary ?? palette.vest);
  root.add(chute.group);

  let hpBarGroup: THREE.Group | undefined;
  let hpFillMesh: THREE.Mesh | undefined;
  if (withHealthBar) {
    hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, 2.25, 0);
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x0b0f14, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    hpFillMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.89, 0.075),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
    );
    hpFillMesh.position.z = 0.006;
    hpBarGroup.add(bg, hpFillMesh);
    hpBarGroup.visible = false;
    root.add(hpBarGroup);
  }

  const attMeshes = { scopeRedDot, scopeHolo, scopeAcog, scopeSniper, muzzleComp, muzzleSupp, gripVert, gripAngled, magExt };

  const applyAttachments = (att: LoadoutAttachments) => {
    scopeRedDot.visible = att.scope === 'reddot';
    scopeHolo.visible = att.scope === 'holo2x';
    scopeAcog.visible = att.scope === 'acog4x';
    scopeSniper.visible = att.scope === 'sniper8x';
    muzzleComp.visible = att.muzzle === 'compensator';
    muzzleSupp.visible = att.muzzle === 'suppressor';
    gripVert.visible = att.grip === 'vertical';
    gripAngled.visible = att.grip === 'angled';
    magExt.visible = att.mag === 'extended';
  };

  applyAttachments({ scope: 'reddot', muzzle: 'standard', grip: 'standard', mag: 'standard' });

  return {
    root,
    bodyGroup,
    torsoGroup,
    headGroup,
    leftLeg: lLeg.hip,
    leftKnee: lLeg.knee,
    rightLeg: rLeg.hip,
    rightKnee: rLeg.knee,
    leftArm,
    rightArm,
    weaponMount,
    attachmentRoot,
    muzzlePoint,
    muzzleFlash,
    parachuteGroup: chute.group,
    chuteMatA: chute.matA,
    chuteMatB: chute.matB,
    weapons,
    contactShadow,
    hpBarGroup,
    hpFillMesh,
    hitFlashMats,
    uniformMat,
    vestMat,
    helmetMat,
    accentMat,
    visorMat,
    skinMat,
    bootMat,
    attMeshes,
    setWeapon: (id: WeaponId | null) => {
      (Object.keys(weapons) as WeaponId[]).forEach((k) => {
        weapons[k].visible = id !== null && k === id;
      });
      if (id === null) {
        attachmentRoot.visible = false;
        muzzleFlash.visible = false;
        return;
      }
      attachmentRoot.visible = true;
      const zOff =
        id === 'sniper' ? -0.98 : id === 'lmg' ? -0.78 : id === 'shotgun' ? -0.62 : id === 'pistol' ? -0.3 : id === 'smg' ? -0.38 : -0.64;
      muzzlePoint.position.set(0, 0.02, zOff);
      muzzleComp.position.z = zOff + 0.02;
      muzzleSupp.position.z = zOff - 0.05;
    },
    applySkin: (skin: CharacterSkin) => {
      uniformMat.color.setHex(skin.uniform);
      vestMat.color.setHex(skin.vest);
      helmetMat.color.setHex(skin.helmet);
      accentMat.color.setHex(skin.accent);
      visorMat.color.setHex(skin.visor);
      skinMat.color.setHex(skin.skin);
      bootMat.color.setHex(skin.boots);
      chute.matA.color.setHex(skin.chutePrimary);
      chute.matB.color.setHex(skin.chuteSecondary);
    },
    applyAttachments,
  };
}

export function buildWatchtower(textures: ProceduralTextureSet, roofTint = 0x4b5548): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodCrate, roughness: 0.86, metalness: 0.05 });
  const roofMat = new THREE.MeshStandardMaterial({ map: textures.metalRoof, color: roofTint, roughness: 0.5, metalness: 0.5 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x2f3337, roughness: 0.48, metalness: 0.6 });

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.6, 0.28), woodMat);
      post.position.set(sx * 1.45, 2.6, sz * 1.45);
      post.castShadow = true;
      post.receiveShadow = true;
      g.add(post);
    }
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.28, 3.7), woodMat);
  deck.position.y = 4.0;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);
  for (const side of [
    { x: 0, z: 1.72, w: 3.6, d: 0.18 },
    { x: 0, z: -1.72, w: 3.6, d: 0.18 },
    { x: 1.72, z: 0, w: 0.18, d: 3.6 },
    { x: -1.72, z: 0, w: 0.18, d: 3.6 },
  ]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(side.w, 1.05, side.d), woodMat);
    rail.position.set(side.x, 4.65, side.z);
    rail.castShadow = true;
    g.add(rail);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 4.4), roofMat);
  roof.position.y = 6.5;
  roof.rotation.x = 0.08;
  roof.castShadow = true;
  g.add(roof);
  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.6, 0.14), metalMat);
  brace.position.set(0, 2.1, 1.45);
  brace.rotation.z = 0.72;
  const brace2 = brace.clone();
  brace2.rotation.z = -0.72;
  g.add(brace, brace2);
  return g;
}

export function buildShippingContainer(colorHex: number, textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ map: textures.metalRoof, color: colorHex, roughness: 0.56, metalness: 0.45 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x262a2e, roughness: 0.45, metalness: 0.65 });
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.6, 2.7), frameMat);
  skirt.position.y = -0.8;
  g.add(skirt);
  const box = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.7, 2.55), bodyMat);
  box.position.y = 1.35;
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(6.35, 0.18, 2.68), frameMat);
  trim.position.y = 2.66;
  const trimB = trim.clone();
  trimB.position.y = 0.08;
  g.add(trim, trimB);
  return g;
}

export function buildCrateCluster(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: textures.woodCrate, roughness: 0.85, metalness: 0.05 });
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 1.5), mat);
  c1.position.set(0, 0.75, 0);
  c1.castShadow = true;
  c1.receiveShadow = true;
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), mat);
  c2.position.set(1.28, 0.6, 0.25);
  c2.rotation.y = 0.2;
  c2.castShadow = true;
  c2.receiveShadow = true;
  const c3 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1.0), mat);
  c3.position.set(0.1, 2.0, -0.05);
  c3.rotation.y = -0.35;
  c3.castShadow = true;
  c3.receiveShadow = true;
  g.add(c1, c2, c3);
  return g;
}

export function buildSandbagWall(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: textures.sandbag, roughness: 0.94, metalness: 0.02 });
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 4; i++) {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 0.56), mat);
      bag.position.set((i - 1.5) * 0.92 + (row % 2 === 1 ? 0.14 : -0.1), 0.18 + row * 0.34, 0);
      bag.rotation.y = (i - 1.5) * 0.04;
      bag.castShadow = true;
      bag.receiveShadow = true;
      g.add(bag);
    }
  }
  return g;
}

export function getRarityColor(rarity: LootRarity): number {
  if (rarity === 'legendary') return 0xa3e635;
  if (rarity === 'epic') return 0xc084fc;
  if (rarity === 'rare') return 0x38bdf8;
  return 0xe2e8f0;
}

export function buildLootMesh(
  kind: 'weapon' | 'medkit' | 'bandage' | 'ammo' | 'shield' | 'airdrop' | 'attachment' | 'lootbox',
  rarity: LootRarity,
  weaponId?: WeaponId
): THREE.Group {
  const g = new THREE.Group();
  const ringColor =
    kind === 'medkit'
      ? 0x22c55e
      : kind === 'bandage'
      ? 0x86efac
      : kind === 'shield'
      ? 0x38bdf8
      : kind === 'ammo'
      ? 0xeab308
      : kind === 'airdrop'
      ? 0xf59e0b
      : getRarityColor(rarity);

  const ringOuter = kind === 'lootbox' ? 0.88 : kind === 'weapon' ? 0.72 : 0.62;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(ringOuter * 0.68, ringOuter, 16),
    new THREE.MeshBasicMaterial({
      color: ringColor,
      transparent: true,
      opacity: kind === 'lootbox' || kind === 'weapon' ? 0.88 : 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);

  if (kind === 'lootbox') {
    const crate = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.56, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.55, metalness: 0.45 })
    );
    base.position.y = 0.28;
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.14, 0.66),
      new THREE.MeshStandardMaterial({ color: 0x384352, roughness: 0.48, metalness: 0.5 })
    );
    lid.position.y = 0.6;
    const glowStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.07, 0.68),
      new THREE.MeshBasicMaterial({ color: ringColor })
    );
    glowStrip.position.y = 0.52;
    const latch = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.14, 0.08),
      new THREE.MeshStandardMaterial({ color: ringColor, emissive: ringColor, emissiveIntensity: 0.45, metalness: 0.6, roughness: 0.3 })
    );
    latch.position.set(0, 0.46, 0.33);
    crate.add(base, lid, glowStrip, latch);
    g.add(crate);

    // Subtle vertical beacon for easy spotting inside houses & from landing
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.22, 2.2, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: ringColor,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beacon.position.y = 1.1;
    g.add(beacon);
    return g;
  }

  const itemGroup = new THREE.Group();
  itemGroup.position.y = 0.65;
  itemGroup.name = 'floatingItem';

  if (kind === 'airdrop') {
    const crate = buildAirdropCrate();
    crate.position.y = -0.65;
    g.add(crate);
    return g;
  } else if (kind === 'medkit') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.42), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.1 }));
    const crossA = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.45), new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x16a34a, emissiveIntensity: 0.35 }));
    const crossB = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.45), new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x16a34a, emissiveIntensity: 0.35 }));
    itemGroup.add(box, crossA, crossB);
  } else if (kind === 'bandage') {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 10), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 }));
    roll.rotation.z = Math.PI / 2;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.1, 10), new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.25 }));
    stripe.rotation.z = Math.PI / 2;
    itemGroup.add(roll, stripe);
  } else if (kind === 'shield') {
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.28), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.55, emissive: 0x0284c7, emissiveIntensity: 0.22 }));
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.32), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 }));
    strap.position.y = 0.14;
    itemGroup.add(vest, strap);
  } else if (kind === 'ammo') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.34, 0.42), new THREE.MeshStandardMaterial({ color: 0x55623d, roughness: 0.68, metalness: 0.25 }));
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.44), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.28 }));
    itemGroup.add(box, band);
  } else if (kind === 'attachment') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.46), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.72 }));
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 10), new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0xc084fc, emissiveIntensity: 0.35 }));
    lens.rotation.x = Math.PI / 2;
    itemGroup.add(box, lens);
  } else {
    const wMesh = buildWeaponMesh(weaponId || 'ar');
    wMesh.scale.setScalar(1.48);
    wMesh.rotation.y = Math.PI * 0.4;
    itemGroup.add(wMesh);
  }

  g.add(itemGroup);
  return g;
}
