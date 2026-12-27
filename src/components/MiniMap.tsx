import { useEffect, useRef } from 'react';
import { ROAD_WIDTH, SEA_EDGE_Z } from '../game/constants';
import { BIOME_DEFS, ROAD_STEP } from '../game/worldStreamer';
import type { BiomeId, MinimapBlip } from '../game/types';

interface MiniMapProps {
  playerX: number;
  playerZ: number;
  playerHeading: number;
  blips: MinimapBlip[];
  biome?: BiomeId;
  size?: number;
}

export function MiniMap({
  playerX,
  playerZ,
  playerHeading,
  blips,
  biome = 'mumbai',
  size = 116,
}: MiniMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const missionBlip = blips.find((b) => b.type === 'mission');
  const gpsDist = missionBlip
    ? Math.round(Math.hypot(missionBlip.x - playerX, missionBlip.z - playerZ))
    : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = size / 2;
    const cy = size / 2;
    const scale = 0.52;
    const def = BIOME_DEFS[biome];

    // Dark obsidian-plum terrain base blended with subtle biome tint
    ctx.fillStyle = '#0e071a';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = def.mapColor;
    ctx.globalAlpha = 0.24;
    ctx.fillRect(0, 0, size, size);
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(cx, cy);

    // Arabian Sea south of SEA_EDGE_Z
    const seaY = (SEA_EDGE_Z - playerZ) * scale;
    if (seaY < size) {
      ctx.fillStyle = '#141e46';
      ctx.fillRect(-size, seaY, size * 2, size * 2);
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-size, seaY);
      ctx.lineTo(size, seaY);
      ctx.stroke();
    }

    // Infinite stitched 80m road grid (crisp silver/white GTA 6 style)
    const rw = Math.max(4, ROAD_WIDTH * scale);
    const halfSpanWorld = (size / scale) * 0.75;
    const minIx = Math.floor((playerX - halfSpanWorld + 40) / ROAD_STEP);
    const maxIx = Math.ceil((playerX + halfSpanWorld + 40) / ROAD_STEP);
    const minIz = Math.floor((playerZ - halfSpanWorld + 40) / ROAD_STEP);
    const maxIz = Math.ceil((playerZ + halfSpanWorld + 40) / ROAD_STEP);

    ctx.fillStyle = 'rgba(244, 240, 255, 0.22)';
    for (let ix = minIx; ix <= maxIx; ix++) {
      const rx = ix * ROAD_STEP - 40;
      const sx = (rx - playerX) * scale;
      ctx.fillRect(sx - rw / 2, -size, rw, size * 2);
    }
    for (let iz = minIz; iz <= maxIz; iz++) {
      const rz = iz * ROAD_STEP - 40;
      const sy = (rz - playerZ) * scale;
      ctx.fillRect(-size, sy - rw / 2, size * 2, rw);
    }

    // Crisp hairline highway dividers
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 0.8;
    for (let ix = minIx; ix <= maxIx; ix++) {
      const rx = ix * ROAD_STEP - 40;
      const sx = (rx - playerX) * scale;
      ctx.beginPath();
      ctx.moveTo(sx, -size);
      ctx.lineTo(sx, size);
      ctx.stroke();
    }
    for (let iz = minIz; iz <= maxIz; iz++) {
      const rz = iz * ROAD_STEP - 40;
      const sy = (rz - playerZ) * scale;
      ctx.beginPath();
      ctx.moveTo(-size, sy);
      ctx.lineTo(size, sy);
      ctx.stroke();
    }

    // Hot-pink GPS Route Line to active mission blip
    const maxR = size / 2 - 8;
    if (missionBlip) {
      const bx = (missionBlip.x - playerX) * scale;
      const bz = (missionBlip.z - playerZ) * scale;
      const dist = Math.hypot(bx, bz);
      if (dist > 4) {
        const tx = dist > maxR ? (bx / dist) * maxR : bx;
        const tz = dist > maxR ? (bz / dist) * maxR : bz;
        // L-shaped highway-style elbow when far away for authentic GPS look
        const elbowX = Math.abs(tx) > Math.abs(tz) ? tx : 0;
        const elbowZ = Math.abs(tx) > Math.abs(tz) ? 0 : tz;

        ctx.save();
        ctx.strokeStyle = 'rgba(255, 42, 133, 0.35)';
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(elbowX, elbowZ);
        ctx.lineTo(tx, tz);
        ctx.stroke();

        ctx.strokeStyle = '#ff2a85';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(elbowX, elbowZ);
        ctx.lineTo(tx, tz);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Dynamic blips
    for (const b of blips) {
      const bx = (b.x - playerX) * scale;
      const bz = (b.z - playerZ) * scale;
      const dist = Math.hypot(bx, bz);

      if (b.type === 'mission' || b.type === 'event') {
        const rx = dist > maxR ? (bx / dist) * maxR : bx;
        const rz = dist > maxR ? (bz / dist) * maxR : bz;
        ctx.fillStyle = b.type === 'mission' ? '#ff2a85' : '#00f0ff';
        ctx.strokeStyle = '#0b0516';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rx, rz, b.type === 'mission' ? 5 : 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (b.type === 'mission') {
          ctx.fillStyle = '#fff5fa';
          ctx.beginPath();
          ctx.arc(rx, rz, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (b.type === 'repair') {
        if (dist <= maxR + 4) {
          ctx.fillStyle = '#22c55e';
          ctx.strokeStyle = '#0b0516';
          ctx.lineWidth = 1;
          ctx.fillRect(bx - 3.5, bz - 3.5, 7, 7);
          ctx.strokeRect(bx - 3.5, bz - 3.5, 7, 7);
        }
      } else if (dist <= maxR) {
        ctx.fillStyle = b.type === 'police' ? '#38bdf8' : 'rgba(255,255,255,0.68)';
        ctx.beginPath();
        ctx.arc(bx, bz, b.type === 'police' ? 3 : 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crisp white player arrowhead (always centered)
    ctx.save();
    ctx.rotate(-playerHeading + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ff2a85';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.6, 5);
    ctx.lineTo(0, 2.4);
    ctx.lineTo(-4.6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [playerX, playerZ, playerHeading, blips, biome, size, missionBlip]);

  return (
    <div
      className="relative overflow-hidden rounded-2xl border-2 border-[#ff2a85]/60 bg-[#0b0516]"
      style={{
        width: size,
        height: size,
        boxShadow: '0 8px 22px rgba(0,0,0,0.55), 0 0 18px rgba(255,42,133,0.22)',
      }}
    >
      <canvas ref={canvasRef} style={{ width: size, height: size }} className="block" />
      <span className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 rounded-full bg-[#0b0516]/85 px-1.5 py-[1px] font-mono-num text-[8px] font-bold tracking-wider text-white">
        N
      </span>
      {gpsDist !== null && (
        <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full border border-[#ff2a85]/55 bg-[#0b0516]/90 px-2 py-[1px] font-mono-num text-[9px] font-bold text-[#ff85bb]">
          {gpsDist}m
        </span>
      )}
    </div>
  );
}
