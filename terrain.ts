import { MAP_CONFIGS, type MapConfig, type MapId } from './maps';

export const ISLAND_RADIUS = 126;
export const PLAYABLE_RADIUS = 112;
export const WATER_LEVEL = 0;

let activeMap: MapConfig = MAP_CONFIGS.aurora;

export function setActiveTerrainMap(mapId: MapId) {
  activeMap = MAP_CONFIGS[mapId];
}

export function getActiveTerrainMap(): MapConfig {
  return activeMap;
}

export interface BoxCollider {
  type: 'box';
  cx: number;
  cz: number;
  hx: number;
  hz: number;
  minY: number;
  maxY: number;
  cos: number;
  sin: number;
  rot: number;
  blocksBullets: boolean;
}

export interface CylinderCollider {
  type: 'cylinder';
  cx: number;
  cz: number;
  radius: number;
  minY: number;
  maxY: number;
  blocksBullets: boolean;
}

export type Collider = BoxCollider | CylinderCollider;

export function getTerrainHeight(x: number, z: number): number {
  const m = activeMap;
  const dist = Math.hypot(x, z);
  const angle = Math.atan2(z, x);

  const coastWarp =
    1 +
    0.095 * Math.sin(angle * 3 + 0.4) +
    0.055 * Math.cos(angle * 5 - 1.1) +
    0.03 * Math.sin(angle * 7 + 2.2);

  const effectiveRadius = ISLAND_RADIUS * coastWarp;
  const rNorm = dist / effectiveRadius;

  if (rNorm > 1.25) {
    return -5.5;
  }

  const falloff = 1 - smoothstep(0.62, 1.04, rNorm);
  const shelf = 1 - smoothstep(0.95, 1.22, rNorm);

  const h1 = Math.sin(x * 0.026 + 0.4) * Math.cos(z * 0.024 - 0.3) * 5.2;
  const h2 = Math.sin(x * 0.058 - z * 0.044 + 1.2) * 1.9;
  const h3 = Math.cos(x * 0.09 + z * 0.075) * 0.7;

  const peakDist = Math.hypot(x - m.peakOffset[0], z - m.peakOffset[1]);
  const centralPeak = Math.exp(-(peakDist * peakDist) / (36 * 36)) * 6.8 * m.heightScale;

  const westDist = Math.hypot(x + 48, z - 18);
  const westHill = Math.exp(-(westDist * westDist) / (26 * 26)) * 5.0 * m.heightScale;

  const eastDist = Math.hypot(x - 44, z - 24);
  const eastFlat = 1 - 0.65 * Math.exp(-(eastDist * eastDist) / (24 * 24));

  const landHeight = (3.4 + (h1 + h2 + h3) * eastFlat * m.heightScale + centralPeak + westHill) * falloff;
  const beachBase = (shelf - 1) * 5.5 + (1 - falloff) * shelf * 0.55;

  return Math.max(-5.5, landHeight + beachBase - (rNorm > 0.88 ? (rNorm - 0.88) * 10 : 0));
}

export function isPointOnRoad(x: number, z: number): number {
  const d1 = Math.abs(x - Math.sin(z * 0.032) * 12);
  const d2 = Math.abs(z - Math.cos(x * 0.028) * 14);
  const r = Math.hypot(x, z);
  if (r > 98) return 0;
  const w1 = 1 - smoothstep(2.6, 5.4, d1);
  const w2 = 1 - smoothstep(2.6, 5.4, d2);
  const ringDist = Math.abs(r - 44);
  const w3 = 1 - smoothstep(2.4, 5.0, ringDist);
  return Math.max(w1, w2, w3 * 0.85);
}

export function getIslandColor(x: number, z: number, y: number): [number, number, number] {
  const m = activeMap;
  const road = isPointOnRoad(x, z);

  if (y < -0.6) return [m.wetSandColor[0] * 0.6, m.wetSandColor[1] * 0.6, m.wetSandColor[2] * 0.62];
  if (y < 0.75) return m.wetSandColor;
  if (y < 2.2) {
    const t = smoothstep(0.75, 2.2, y);
    return lerpRgb(m.beachColor, m.grassA, t);
  }

  const e = 1.6;
  const dx = Math.abs(getTerrainHeight(x + e, z) - getTerrainHeight(x - e, z)) / (2 * e);
  const dz = Math.abs(getTerrainHeight(x, z + e) - getTerrainHeight(x, z - e)) / (2 * e);
  const slope = Math.hypot(dx, dz);

  const patch = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.5 + 0.5;
  let col = lerpRgb(m.grassA, m.grassB, patch);

  if (y > 7.5) {
    const ht = smoothstep(7.5, 13.5, y);
    col = lerpRgb(col, m.highlandColor, ht);
  }

  if (slope > 0.28) {
    const rt = smoothstep(0.28, 0.62, slope);
    col = lerpRgb(col, m.cliffColor, rt);
  }

  if (road > 0.01 && y > 1.4) {
    col = lerpRgb(col, m.roadColor, road * 0.82);
  }

  return col;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerpRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function makeBoxCollider(
  cx: number,
  cz: number,
  width: number,
  depth: number,
  minY: number,
  maxY: number,
  rot = 0,
  blocksBullets = true
): BoxCollider {
  return {
    type: 'box',
    cx,
    cz,
    hx: width * 0.5,
    hz: depth * 0.5,
    minY,
    maxY,
    cos: Math.cos(-rot),
    sin: Math.sin(-rot),
    rot,
    blocksBullets,
  };
}

export function resolveCircleCollisions(
  x: number,
  z: number,
  y: number,
  radius: number,
  colliders: Collider[]
): { x: number; z: number } {
  let px = x;
  let pz = z;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (y + 1.65 < c.minY || y + 0.25 > c.maxY) continue;

    if (c.type === 'cylinder') {
      const dx = px - c.cx;
      const dz = pz - c.cz;
      const minD = radius + c.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = minD - dist;
        px += (dx / dist) * push;
        pz += (dz / dist) * push;
      }
    } else {
      const dx = px - c.cx;
      const dz = pz - c.cz;
      const lx = dx * c.cos - dz * c.sin;
      const lz = dx * c.sin + dz * c.cos;

      const clx = Math.max(-c.hx, Math.min(c.hx, lx));
      const clz = Math.max(-c.hz, Math.min(c.hz, lz));

      const dlx = lx - clx;
      const dlz = lz - clz;
      const distSq = dlx * dlx + dlz * dlz;

      if (distSq < radius * radius) {
        let nlx = 0;
        let nlz = 0;
        let push = 0;
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          nlx = dlx / dist;
          nlz = dlz / dist;
          push = radius - dist;
        } else {
          const overlapX = c.hx - Math.abs(lx);
          const overlapZ = c.hz - Math.abs(lz);
          if (overlapX < overlapZ) {
            nlx = lx >= 0 ? 1 : -1;
            push = overlapX + radius;
          } else {
            nlz = lz >= 0 ? 1 : -1;
            push = overlapZ + radius;
          }
        }
        const wx = nlx * c.cos + nlz * c.sin;
        const wz = -nlx * c.sin + nlz * c.cos;
        px += wx * push;
        pz += wz * push;
      }
    }
  }

  const dist = Math.hypot(px, pz);
  if (dist > PLAYABLE_RADIUS) {
    px = (px / dist) * PLAYABLE_RADIUS;
    pz = (pz / dist) * PLAYABLE_RADIUS;
  }

  return { x: px, z: pz };
}

export function raycastColliders(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  colliders: Collider[]
): number | null {
  let closest = maxDist;
  let hit = false;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (!c.blocksBullets) continue;

    if (c.type === 'cylinder') {
      const rx = ox - c.cx;
      const rz = oz - c.cz;
      const a = dx * dx + dz * dz;
      if (a < 0.00001) continue;
      const b = 2 * (rx * dx + rz * dz);
      const cc = rx * rx + rz * rz - c.radius * c.radius;
      const disc = b * b - 4 * a * cc;
      if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) / (2 * a);
      if (t >= 0 && t < closest) {
        const hy = oy + dy * t;
        if (hy >= c.minY && hy <= c.maxY) {
          closest = t;
          hit = true;
        }
      }
    } else {
      const rOx = (ox - c.cx) * c.cos - (oz - c.cz) * c.sin;
      const rOz = (ox - c.cx) * c.sin + (oz - c.cz) * c.cos;
      const rDx = dx * c.cos - dz * c.sin;
      const rDz = dx * c.sin + dz * c.cos;

      let tmin = 0;
      let tmax = closest;

      if (Math.abs(rDx) < 1e-6) {
        if (rOx < -c.hx || rOx > c.hx) continue;
      } else {
        const inv = 1 / rDx;
        let t1 = (-c.hx - rOx) * inv;
        let t2 = (c.hx - rOx) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (Math.abs(dy) < 1e-6) {
        if (oy < c.minY || oy > c.maxY) continue;
      } else {
        const inv = 1 / dy;
        let t1 = (c.minY - oy) * inv;
        let t2 = (c.maxY - oy) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (Math.abs(rDz) < 1e-6) {
        if (rOz < -c.hz || rOz > c.hz) continue;
      } else {
        const inv = 1 / rDz;
        let t1 = (-c.hz - rOz) * inv;
        let t2 = (c.hz - rOz) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (tmin >= 0 && tmin < closest) {
        closest = tmin;
        hit = true;
      }
    }
  }

  return hit ? closest : null;
}

export function getFloorHeightWithStructures(
  x: number,
  z: number,
  currentY: number,
  colliders: Collider[]
): number {
  let floor = getTerrainHeight(x, z);
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.type !== 'box') continue;
    if (c.maxY > currentY + 0.65 || c.maxY < floor) continue;
    const dx = x - c.cx;
    const dz = z - c.cz;
    const lx = dx * c.cos - dz * c.sin;
    const lz = dx * c.sin + dz * c.cos;
    if (Math.abs(lx) <= c.hx + 0.2 && Math.abs(lz) <= c.hz + 0.2) {
      floor = Math.max(floor, c.maxY);
    }
  }
  return floor;
}
