import type { MapId } from './maps';
import type { SkinId } from './skins';
import type { WeaponId } from './types';

export type NetworkMode = 'local' | 'multiplayer-ready';

export interface NetEntityState {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  hp: number;
  shield: number;
  weapon: WeaponId;
  skin: SkinId;
  state: 'plane' | 'freefall' | 'parachute' | 'ground' | 'dead';
}

export type NetPacket =
  | { type: 'join'; roomId: string; playerId: string; name: string; skin: SkinId; mapId: MapId }
  | { type: 'state_sync'; tick: number; entities: NetEntityState[]; zoneX: number; zoneZ: number; zoneRadius: number }
  | { type: 'fire'; actorId: string; weapon: WeaponId; origin: [number, number, number]; dir: [number, number, number] }
  | { type: 'hit'; targetId: string; attackerId: string; amount: number; headshot: boolean }
  | { type: 'loot_claim'; actorId: string; lootId: number }
  | { type: 'elim'; killerId: string | null; victimId: string; weapon: string };

export interface NetworkAdapter {
  readonly mode: NetworkMode;
  readonly roomCode: string;
  readonly localPlayerId: string;
  readonly connectedPeers: number;
  connect: (roomCode: string, mapId: MapId, skin: SkinId) => void;
  sendPacket: (packet: NetPacket) => void;
  onPacket: (handler: (packet: NetPacket) => void) => () => void;
  disconnect: () => void;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'AFG-';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

/**
 * Interpolation helper for remote entity position smoothing when wired to a live WebSocket server.
 */
export function lerpEntityPose(
  prev: { x: number; y: number; z: number; yaw: number },
  next: { x: number; y: number; z: number; yaw: number },
  alpha: number
) {
  const t = Math.max(0, Math.min(1, alpha));
  let diff = ((next.yaw - prev.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return {
    x: prev.x + (next.x - prev.x) * t,
    y: prev.y + (next.y - prev.y) * t,
    z: prev.z + (next.z - prev.z) * t,
    yaw: prev.yaw + diff * t,
  };
}

/**
 * Local authoritative simulation adapter. Uses the exact same packet contract as a future
 * WebSocket / authoritative game server so multiplayer sync plugs in without rewriting the engine.
 */
export class LocalAuthoritativeAdapter implements NetworkAdapter {
  public readonly mode: NetworkMode = 'local';
  public roomCode = generateRoomCode();
  public localPlayerId = 'local-player-0';
  public connectedPeers = 1;
  private listeners = new Set<(packet: NetPacket) => void>();

  connect(roomCode: string, _mapId: MapId, _skin: SkinId) {
    this.roomCode = roomCode || generateRoomCode();
    this.connectedPeers = 1;
  }

  sendPacket(packet: NetPacket) {
    // Echo locally for uniform event processing; swap this method with ws.send(JSON.stringify(packet))
    // when connecting to a live multiplayer server.
    if (this.listeners.size === 0) return;
    this.listeners.forEach((fn) => fn(packet));
  }

  onPacket(handler: (packet: NetPacket) => void) {
    this.listeners.add(handler);
    return () => {
      this.listeners.delete(handler);
    };
  }

  disconnect() {
    this.listeners.clear();
  }
}

/**
 * Future WebSocket multiplayer adapter scaffold ready to bind to any WSS endpoint.
 */
export function createGameSession(roomCode?: string): NetworkAdapter {
  const adapter = new LocalAuthoritativeAdapter();
  adapter.roomCode = roomCode || generateRoomCode();
  return adapter;
}
