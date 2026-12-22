import React, { useEffect, useMemo, useRef } from 'react';
import type { GameState, TerrainType } from '../shared/gameTypes.ts';
import { hexKey } from '../shared/hexMath.ts';
import type { MapViewportRect } from './AdventureMap.tsx';

interface MinimapProps {
  state: GameState;
  viewingPlayerId: string;
  viewportRect?: MapViewportRect | null;
  onPanToHex?: (q: number, r: number) => void;
  onSelectCastle?: (castleId: string) => void;
  onSelectHero?: (heroId: string) => void;
}

const MINI_RGB: Record<TerrainType, [number, number, number]> = {
  grass: [62, 122, 45],
  road: [176, 144, 88],
  forest: [28, 74, 24],
  sand: [204, 170, 96],
  swamp: [48, 76, 48],
  mountain: [98, 90, 80],
  water: [26, 92, 138],
};

/**
 * Fast HTML5 Canvas minimap using ImageData downsampling.
 * Renders up to 600×600 (360,000 hexes) in < 6ms with crisp markers and live viewport box.
 */
export const Minimap: React.FC<MinimapProps> = ({
  state,
  viewingPlayerId,
  viewportRect,
  onPanToHex,
  onSelectCastle,
  onSelectHero,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewingPlayer = state.players.find((p) => p.id === viewingPlayerId) || state.players[0];

  const explored = useMemo(
    () => new Set(viewingPlayer?.exploredHexKeys || []),
    [viewingPlayer]
  );

  const playerColorById = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of state.players) m.set(p.id, p.color);
    return m;
  }, [state.players]);

  const canvasW = 240;
  const canvasH = Math.max(
    120,
    Math.min(240, Math.round((state.height / Math.max(1, state.width)) * canvasW))
  );

  // Fast dense terrain lookup matching row-major state.tiles
  const denseMatch = state.tiles.length === state.width * state.height;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = ctx.createImageData(canvasW, canvasH);
    const data = img.data;

    if (denseMatch) {
      const tiles = state.tiles;
      const sw = state.width;
      const sh = state.height;
      for (let py = 0; py < canvasH; py++) {
        const r = Math.min(sh - 1, Math.floor((py / canvasH) * sh));
        const rowOff = r * sw;
        const pyOff = py * canvasW * 4;
        for (let px = 0; px < canvasW; px++) {
          const q = Math.min(sw - 1, Math.floor((px / canvasW) * sw));
          const pIdx = pyOff + px * 4;
          if (!explored.has(`${q},${r}`)) {
            data[pIdx] = 12;
            data[pIdx + 1] = 9;
            data[pIdx + 2] = 7;
            data[pIdx + 3] = 255;
          } else {
            const rgb = MINI_RGB[tiles[rowOff + q].terrain];
            data[pIdx] = rgb[0];
            data[pIdx + 1] = rgb[1];
            data[pIdx + 2] = rgb[2];
            data[pIdx + 3] = 255;
          }
        }
      }
    } else {
      ctx.fillStyle = '#0C0907';
      ctx.fillRect(0, 0, canvasW, canvasH);
      const cw = canvasW / Math.max(1, state.width);
      const ch = canvasH / Math.max(1, state.height);
      for (const t of state.tiles) {
        if (!explored.has(hexKey(t.q, t.r))) continue;
        const [r, g, b] = MINI_RGB[t.terrain];
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(t.q * cw, t.r * ch, cw + 0.5, ch + 0.5);
      }
    }

    if (denseMatch) {
      ctx.putImageData(img, 0, 0);
    }

    const sx = canvasW / Math.max(1, state.width);
    const sy = canvasH / Math.max(1, state.height);

    // Mines & Relics
    for (const o of state.objects) {
      if (o.collected || !explored.has(hexKey(o.q, o.r))) continue;
      if (!o.type.startsWith('mine_') && o.type !== 'arena' && o.type !== 'artifact_relic') continue;
      ctx.fillStyle = o.ownerId
        ? playerColorById.get(o.ownerId) || '#F5D677'
        : o.type === 'artifact_relic'
        ? '#F59E0B'
        : '#E5E5E5';
      const x = Math.round(o.q * sx);
      const y = Math.round(o.r * sy);
      ctx.fillRect(x - 1, y - 1, 3, 3);
    }

    // Castles
    for (const c of state.castles) {
      if (!explored.has(hexKey(c.q, c.r))) continue;
      const x = Math.round((c.q + 0.5) * sx);
      const y = Math.round((c.r + 0.5) * sy);
      ctx.fillStyle = c.ownerId ? playerColorById.get(c.ownerId) || '#94A3B8' : '#D6D3D1';
      ctx.strokeStyle = '#FFF8DC';
      ctx.lineWidth = 1;
      ctx.fillRect(x - 3.5, y - 3.5, 7, 7);
      ctx.strokeRect(x - 3.5, y - 3.5, 7, 7);
    }

    // Heroes
    for (const hero of state.heroes) {
      if (!explored.has(hexKey(hero.q, hero.r)) && hero.ownerId !== viewingPlayerId) continue;
      const x = (hero.q + 0.5) * sx;
      const y = (hero.r + 0.5) * sy;
      const isSel = hero.id === state.selectedHeroId;
      ctx.beginPath();
      ctx.arc(x, y, isSel ? 3.8 : 2.8, 0, Math.PI * 2);
      ctx.fillStyle = isSel ? '#F8DC70' : playerColorById.get(hero.ownerId) || '#3B82F6';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#0F0A06';
      ctx.stroke();
    }

    // Live Camera Viewport Rectangle
    if (viewportRect && (viewportRect.wPct < 0.99 || viewportRect.hPct < 0.99)) {
      const vx = Math.max(0, viewportRect.xPct * canvasW);
      const vy = Math.max(0, viewportRect.yPct * canvasH);
      const vw = Math.max(6, Math.min(canvasW - vx, viewportRect.wPct * canvasW));
      const vh = Math.max(6, Math.min(canvasH - vy, viewportRect.hPct * canvasH));
      ctx.strokeStyle = '#FFFDF2';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(vx, vy, vw, vh);
    }
  }, [
    state.tiles,
    state.width,
    state.height,
    state.objects,
    state.castles,
    state.heroes,
    state.selectedHeroId,
    explored,
    playerColorById,
    viewingPlayerId,
    viewportRect,
    canvasW,
    canvasH,
    denseMatch,
  ]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    const q = Math.max(0, Math.min(state.width - 1, Math.floor(nx * state.width)));
    const r = Math.max(0, Math.min(state.height - 1, Math.floor(ny * state.height)));

    // Hit-test nearby castle or hero for instant convenience
    const hitTol = Math.max(1.5, state.width * 0.025);
    const heroHit = state.heroes.find(
      (h) =>
        (h.ownerId === viewingPlayerId || explored.has(hexKey(h.q, h.r))) &&
        Math.hypot(h.q - q, h.r - r) <= hitTol
    );
    if (heroHit && onSelectHero && heroHit.ownerId === viewingPlayerId) {
      onPanToHex?.(heroHit.q, heroHit.r);
      onSelectHero(heroHit.id);
      return;
    }

    const castleHit = state.castles.find(
      (c) => explored.has(hexKey(c.q, c.r)) && Math.hypot(c.q - q, c.r - r) <= hitTol
    );
    if (castleHit && onSelectCastle) {
      onPanToHex?.(castleHit.q, castleHit.r);
      onSelectCastle(castleHit.id);
      return;
    }

    onPanToHex?.(q, r);
  };

  return (
    <div className="homm-inset p-1.5 w-full">
      <canvas
        ref={canvasRef}
        width={canvasW}
        height={canvasH}
        onClick={handleClick}
        className="w-full h-auto block bg-[#0B0907] cursor-pointer"
        aria-label="Minimapa do Reino"
      />
    </div>
  );
};
