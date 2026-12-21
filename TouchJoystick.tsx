import React, { useRef, useState } from 'react';
import { mapDeltaToLandscape } from '../utils/screen';

interface TouchJoystickProps {
  onChange: (x: number, y: number) => void;
  size?: number;
  rotatedLandscape?: boolean;
}

export function TouchJoystick({ onChange, size = 114, rotatedLandscape = false }: TouchJoystickProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const maxRadius = size * 0.36;

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const mapped = mapDeltaToLandscape(clientX - cx, clientY - cy, rotatedLandscape);
    let dx = mapped.x;
    let dy = mapped.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy, active: true });
    // Invert local Y so pushing UP sends +1 (forward / throttle) matching WASD
    onChange(dx / maxRadius, -dy / maxRadius);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onChange(0, 0);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerId.current !== null) return;
    activePointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Some older Android WebViews throw on synthetic events
    }
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore already released
    }
    resetStick();
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onLostPointerCapture={resetStick}
      style={{ width: size, height: size }}
      className="touch-game relative rounded-full border border-white/25 bg-[#0c1219]/58 flex items-center justify-center cursor-pointer shrink-0"
      aria-label="Movement joystick"
    >
      {/* Subtle directional ticks */}
      <div className="pointer-events-none absolute inset-3 rounded-full border border-white/10" />
      <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rotate-45 border-t border-l border-white/45" />
      <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rotate-45 border-b border-r border-white/45" />
      <div className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rotate-45 border-b border-l border-white/45" />
      <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rotate-45 border-t border-r border-white/45" />

      {/* Thumb knob */}
      <div
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        className={`pointer-events-none w-11 h-11 rounded-full border-2 transition-colors ${
          knob.active
            ? 'bg-amber-400/85 border-amber-200 shadow-lg shadow-amber-500/20'
            : 'bg-white/25 border-white/55'
        }`}
      />
    </div>
  );
}
