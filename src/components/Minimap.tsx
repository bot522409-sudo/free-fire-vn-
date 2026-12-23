import { useEffect, useRef } from 'react';
import { GameMode, MinimapBlip } from '../game/types';
import {
  CS_ARENA_HALF_L,
  CS_ARENA_HALF_W,
  ISLAND_PLAY_RADIUS,
  LANDMARKS,
  LW_ARENA_HALF_L,
  LW_ARENA_HALF_W,
} from '../game/world';

interface MinimapProps {
  mode: GameMode;
  playerPos: { x: number; z: number; yaw: number };
  zoneCenter: { x: number; z: number };
  zoneRadius: number;
  nextZoneCenter: { x: number; z: number };
  nextZoneRadius: number;
  blips: MinimapBlip[];
  isOutsideZone: boolean;
}

export function Minimap({
  mode,
  playerPos,
  zoneCenter,
  zoneRadius,
  nextZoneCenter,
  nextZoneRadius,
  blips,
  isOutsideZone,
}: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 148;
    const half = size / 2;

    ctx.clearRect(0, 0, size, size);

    if (mode === 'cs') {
      // Tactical Clash Squad 4v4 rectangular arena minimap
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, size, size);

      const scaleX = (size - 24) / (CS_ARENA_HALF_W * 2);
      const scaleZ = (size - 16) / (CS_ARENA_HALF_L * 2);
      const scale = Math.min(scaleX, scaleZ);
      const toMapX = (wx: number) => half + wx * scale;
      const toMapY = (wz: number) => half + wz * scale;

      // Arena floor
      ctx.fillStyle = '#27303d';
      ctx.fillRect(
        toMapX(-CS_ARENA_HALF_W),
        toMapY(-CS_ARENA_HALF_L),
        CS_ARENA_HALF_W * 2 * scale,
        CS_ARENA_HALF_L * 2 * scale
      );

      // Team zones
      ctx.fillStyle = 'rgba(14, 165, 233, 0.25)';
      ctx.fillRect(toMapX(-CS_ARENA_HALF_W), toMapY(30), CS_ARENA_HALF_W * 2 * scale, 18 * scale);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.fillRect(toMapX(-CS_ARENA_HALF_W), toMapY(-48), CS_ARENA_HALF_W * 2 * scale, 18 * scale);

      // Central sniper balcony & flank covers
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(toMapX(-6.5), toMapY(-4.5), 13 * scale, 9 * scale);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(toMapX(-24), toMapY(-5), 4 * scale, 10 * scale);
      ctx.fillRect(toMapX(20), toMapY(-5), 4 * scale, 10 * scale);

      // Tiebreaker Zone ring
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(toMapX(zoneCenter.x), toMapY(zoneCenter.z), Math.max(2, zoneRadius * scale), 0, Math.PI * 2);
      ctx.stroke();

      for (const b of blips) {
        const bx = toMapX(b.x);
        const by = toMapY(b.z);
        if (b.type === 'ally') {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(bx, by, 3, 0, Math.PI * 2);
          ctx.fill();
        } else if (b.type === 'enemy_human' || b.type === 'gunfire') {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(bx, by, b.type === 'enemy_human' ? 3.8 : 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const px = toMapX(playerPos.x);
      const py = toMapY(playerPos.z);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-playerPos.yaw + Math.PI);
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(4.8, 5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-4.8, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (mode === 'lw') {
      // Lone Wolf 1v1 compact iron-cage duel arena minimap
      ctx.fillStyle = '#18110c';
      ctx.fillRect(0, 0, size, size);

      const scaleX = (size - 28) / (LW_ARENA_HALF_W * 2);
      const scaleZ = (size - 20) / (LW_ARENA_HALF_L * 2);
      const scale = Math.min(scaleX, scaleZ);
      const toMapX = (wx: number) => half + wx * scale;
      const toMapY = (wz: number) => half + wz * scale;

      ctx.fillStyle = '#2d2420';
      ctx.fillRect(
        toMapX(-LW_ARENA_HALF_W),
        toMapY(-LW_ARENA_HALF_L),
        LW_ARENA_HALF_W * 2 * scale,
        LW_ARENA_HALF_L * 2 * scale
      );

      // Cage border
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(
        toMapX(-LW_ARENA_HALF_W),
        toMapY(-LW_ARENA_HALF_L),
        LW_ARENA_HALF_W * 2 * scale,
        LW_ARENA_HALF_L * 2 * scale
      );

      // Team sides
      ctx.fillStyle = 'rgba(14, 165, 233, 0.22)';
      ctx.fillRect(toMapX(-LW_ARENA_HALF_W), toMapY(15), LW_ARENA_HALF_W * 2 * scale, 13 * scale);
      ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
      ctx.fillRect(toMapX(-LW_ARENA_HALF_W), toMapY(-28), LW_ARENA_HALF_W * 2 * scale, 13 * scale);

      // Central containers
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(toMapX(-5.5), toMapY(-3), 4 * scale, 6 * scale);
      ctx.fillRect(toMapX(1.5), toMapY(-3), 4 * scale, 6 * scale);

      // Zone ring
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(toMapX(zoneCenter.x), toMapY(zoneCenter.z), Math.max(2, zoneRadius * scale), 0, Math.PI * 2);
      ctx.stroke();

      for (const b of blips) {
        const bx = toMapX(b.x);
        const by = toMapY(b.z);
        if (b.type === 'enemy_human' || b.type === 'gunfire') {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const px = toMapX(playerPos.x);
      const py = toMapY(playerPos.z);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-playerPos.yaw + Math.PI);
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(4.8, 5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-4.8, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Expanded 280m Battle Royale Island Minimap
    const mapRange = ISLAND_PLAY_RADIUS + 20;
    const scale = (size * 0.46) / mapRange;

    const toMapX = (wx: number) => half + wx * scale;
    const toMapY = (wz: number) => half + wz * scale;

    // Ocean background
    ctx.fillStyle = '#0c2333';
    ctx.fillRect(0, 0, size, size);

    // Island landmass circle
    ctx.fillStyle = '#2d3b29';
    ctx.beginPath();
    ctx.arc(half, half, ISLAND_PLAY_RADIUS * scale, 0, Math.PI * 2);
    ctx.fill();

    // Main cross roads scaled to 420m island
    ctx.strokeStyle = 'rgba(214, 195, 160, 0.30)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(toMapX(-340), toMapY(0));
    ctx.lineTo(toMapX(340), toMapY(0));
    ctx.moveTo(toMapX(0), toMapY(-340));
    ctx.lineTo(toMapX(0), toMapY(340));
    ctx.stroke();

    // All 20 Landmarks markers
    ctx.fillStyle = 'rgba(244, 244, 245, 0.42)';
    for (const lm of LANDMARKS) {
      ctx.fillRect(toMapX(lm.x) - 2.0, toMapY(lm.z) - 2.0, 4.0, 4.0);
    }

    // Next Safe Zone (cyan dashed)
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(
      toMapX(nextZoneCenter.x),
      toMapY(nextZoneCenter.z),
      Math.max(2, nextZoneRadius * scale),
      0,
      Math.PI * 2
    );
    ctx.stroke();
    ctx.restore();

    // Current Safe Zone (white crisp ring)
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(
      toMapX(zoneCenter.x),
      toMapY(zoneCenter.z),
      Math.max(2, zoneRadius * scale),
      0,
      Math.PI * 2
    );
    ctx.stroke();

    // Blips
    for (const b of blips) {
      const bx = toMapX(b.x);
      const by = toMapY(b.z);
      if (b.type === 'enemy_human') {
        ctx.fillStyle = '#ff2a5f';
        ctx.beginPath();
        ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.type === 'gunfire') {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
        ctx.beginPath();
        ctx.arc(bx, by, 3.0, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.type === 'drop') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(bx - 1.8, by - 1.8, 3.6, 3.6);
      }
    }

    // Player directional triangle
    const px = toMapX(playerPos.x);
    const py = toMapY(playerPos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-playerPos.yaw + Math.PI);
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.8, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [mode, playerPos, zoneCenter, zoneRadius, nextZoneCenter, nextZoneRadius, blips]);

  return (
    <div
      className={`relative w-[148px] h-[148px] overflow-hidden rounded-lg border ${
        isOutsideZone ? 'border-sky-400' : 'border-white/15'
      } bg-zinc-950 shadow-lg`}
    >
      <canvas ref={canvasRef} width={148} height={148} className="block w-full h-full" />
      <span className="pointer-events-none absolute top-1 left-1.5 text-[10px] font-bold tracking-wider text-zinc-300">
        {mode === 'cs' ? 'TC 4v4' : mode === 'lw' ? 'LC 1v1' : 'N'}
      </span>
    </div>
  );
}
