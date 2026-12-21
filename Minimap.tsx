import React, { useEffect, useRef } from 'react';
import { MAP_CONFIGS, type MapId } from '../game/maps';
import { ISLAND_RADIUS } from '../game/terrain';
import type { MinimapState } from '../game/types';

interface MinimapProps {
  data: MinimapState;
  mapId: MapId;
  size?: number;
}

export function Minimap({ data, mapId, size = 108 }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }

    const m = MAP_CONFIGS[mapId];
    const landFill =
      mapId === 'sandstorm' ? '#8f6b41' : mapId === 'glacier' ? '#a6b8ca' : '#3b4e33';
    const shoreStroke =
      mapId === 'sandstorm' ? '#dfc190' : mapId === 'glacier' ? '#dceaf6' : '#c5b482';
    const waterFill =
      mapId === 'sandstorm' ? '#165864' : mapId === 'glacier' ? '#10344e' : '#0f2f40';

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const cx = size * 0.5;
    const cy = size * 0.5;
    const radius = size * 0.5 - 2;
    const scale = radius / (ISLAND_RADIUS * 1.08);
    const toX = (wx: number) => cx + wx * scale;
    const toY = (wz: number) => cy + wz * scale;

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = waterFill;
    ctx.fillRect(0, 0, size, size);

    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const warp =
        1 +
        0.095 * Math.sin(a * 3 + 0.4) +
        0.055 * Math.cos(a * 5 - 1.1) +
        0.03 * Math.sin(a * 7 + 2.2);
      const ix = Math.cos(a) * ISLAND_RADIUS * 0.98 * warp;
      const iz = Math.sin(a) * ISLAND_RADIUS * 0.98 * warp;
      if (i === 0) ctx.moveTo(toX(ix), toY(iz));
      else ctx.lineTo(toX(ix), toY(iz));
    }
    ctx.closePath();
    ctx.fillStyle = landFill;
    ctx.fill();
    ctx.strokeStyle = shoreStroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Structures
    ctx.fillStyle = mapId === 'glacier' ? 'rgba(30, 41, 59, 0.72)' : 'rgba(226, 232, 240, 0.58)';
    for (let i = 0; i < data.structures.length; i++) {
      const s = data.structures[i];
      ctx.save();
      ctx.translate(toX(s.x), toY(s.z));
      ctx.rotate(-s.rot);
      const rw = Math.max(2, s.w * scale);
      const rd = Math.max(2, s.d * scale);
      ctx.fillRect(-rw * 0.5, -rd * 0.5, rw, rd);
      ctx.restore();
    }

    // Safe zone circle
    ctx.beginPath();
    ctx.arc(toX(data.zoneX), toY(data.zoneZ), Math.max(1, data.zoneRadius * scale), 0, Math.PI * 2);
    ctx.strokeStyle = `#${m.zoneWallColor.toString(16).padStart(6, '0')}`;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Next safe zone ring
    if (data.nextZoneRadius > 1) {
      ctx.beginPath();
      ctx.setLineDash([3, 3]);
      ctx.arc(toX(data.nextZoneX), toY(data.nextZoneZ), Math.max(1, data.nextZoneRadius * scale), 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Blips (firing enemies, loot, airdrop)
    for (let i = 0; i < data.blips.length; i++) {
      const b = data.blips[i];
      if (b.type === 'bot-firing') {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(toX(b.x), toY(b.z), 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.type === 'drop') {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 1;
        ctx.fillRect(toX(b.x) - 3.5, toY(b.z) - 3.5, 7, 7);
        ctx.strokeRect(toX(b.x) - 3.5, toY(b.z) - 3.5, 7, 7);
      } else if (b.type === 'vehicle') {
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.8;
        ctx.fillRect(toX(b.x) - 2.4, toY(b.z) - 2.4, 4.8, 4.8);
        ctx.strokeRect(toX(b.x) - 2.4, toY(b.z) - 2.4, 4.8, 4.8);
      } else {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(toX(b.x) - 1.5, toY(b.z) - 1.5, 3, 3);
      }
    }

    // Cargo drop plane marker
    if (data.planeActive) {
      ctx.save();
      ctx.translate(toX(data.planeX), toY(data.planeZ));
      ctx.rotate(-data.planeYaw);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(5.5, 2);
      ctx.lineTo(1.5, 2);
      ctx.lineTo(1.5, 5);
      ctx.lineTo(-1.5, 5);
      ctx.lineTo(-1.5, 2);
      ctx.lineTo(-5.5, 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Player facing cone
    const px = toX(data.playerX);
    const py = toY(data.playerZ);
    const dirAngle = -data.playerYaw - Math.PI * 0.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, 16, dirAngle - 0.45, dirAngle + 0.45);
    ctx.closePath();
    ctx.fillStyle = 'rgba(245, 158, 11, 0.34)';
    ctx.fill();

    // Player marker
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-data.playerYaw);
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#0b1117';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.8, 3.8);
    ctx.lineTo(0, 1.8);
    ctx.lineTo(-3.8, 3.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }, [data, mapId, size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className="rounded-full shrink-0"
      aria-label="Island tactical minimap"
    />
  );
}
