import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw, X, ZoomIn } from 'lucide-react';
import type { GameState, TerrainType } from '../shared/gameTypes.ts';
import { hexKey } from '../shared/hexMath.ts';
import type { MapViewportRect } from './AdventureMap.tsx';

interface MinimapProps {
  state: GameState;
  viewingPlayerId: string;
  viewportRect?: MapViewportRect | null;
  frameColor?: string;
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

function drawMinimapCanvas(
  canvas: HTMLCanvasElement,
  state: GameState,
  viewingPlayerId: string,
  explored: Set<string>,
  playerColorById: Map<string, string>,
  viewportRect: MapViewportRect | null | undefined,
  canvasW: number,
  canvasH: number,
  markerScale = 1,
  isDocked = false
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const denseMatch = state.tiles.length === state.width * state.height;

  if (denseMatch) {
    const img = ctx.createImageData(canvasW, canvasH);
    const data = img.data;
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
          data[pIdx] = isDocked ? 0 : 12;
          data[pIdx + 1] = isDocked ? 0 : 9;
          data[pIdx + 2] = isDocked ? 0 : 7;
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
    ctx.putImageData(img, 0, 0);
  } else {
    ctx.fillStyle = isDocked ? '#000000' : '#0C0907';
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

  const sx = canvasW / Math.max(1, state.width);
  const sy = canvasH / Math.max(1, state.height);

  // Mines & Relics
  const objSz = Math.max(3, Math.round(3 * markerScale));
  const objHalf = objSz / 2;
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
    ctx.fillRect(x - objHalf, y - objHalf, objSz, objSz);
  }

  // Castles
  const cSz = Math.round(7 * markerScale);
  const cHalf = cSz / 2;
  for (const c of state.castles) {
    if (!explored.has(hexKey(c.q, c.r))) continue;
    const x = Math.round((c.q + 0.5) * sx);
    const y = Math.round((c.r + 0.5) * sy);
    ctx.fillStyle = c.ownerId ? playerColorById.get(c.ownerId) || '#94A3B8' : '#D6D3D1';
    ctx.strokeStyle = '#FFF8DC';
    ctx.lineWidth = Math.max(1, markerScale * 0.9);
    ctx.fillRect(x - cHalf, y - cHalf, cSz, cSz);
    ctx.strokeRect(x - cHalf, y - cHalf, cSz, cSz);
  }

  // Heroes
  for (const hero of state.heroes) {
    if (!explored.has(hexKey(hero.q, hero.r)) && hero.ownerId !== viewingPlayerId) continue;
    const x = (hero.q + 0.5) * sx;
    const y = (hero.r + 0.5) * sy;
    const isSel = hero.id === state.selectedHeroId;
    ctx.beginPath();
    ctx.arc(x, y, (isSel ? 3.8 : 2.8) * markerScale, 0, Math.PI * 2);
    ctx.fillStyle = isSel ? '#F8DC70' : playerColorById.get(hero.ownerId) || '#3B82F6';
    ctx.fill();
    ctx.lineWidth = Math.max(1, markerScale * 0.85);
    ctx.strokeStyle = '#0F0A06';
    ctx.stroke();
  }

  // Live Camera Viewport Rectangle
  if (viewportRect && (viewportRect.wPct < 0.99 || viewportRect.hPct < 0.99)) {
    const vx = Math.max(0, viewportRect.xPct * canvasW);
    const vy = Math.max(0, viewportRect.yPct * canvasH);
    const vw = Math.max(6, Math.min(canvasW - vx, viewportRect.wPct * canvasW));
    const vh = Math.max(6, Math.min(canvasH - vy, viewportRect.hPct * canvasH));
    ctx.save();
    if (isDocked) {
      ctx.strokeStyle = '#FF6E91';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 2]);
    } else {
      ctx.strokeStyle = '#FFFDF2';
      ctx.lineWidth = Math.max(1.4, markerScale * 1.15);
    }
    ctx.strokeRect(vx, vy, vw, vh);
    ctx.restore();
  }
}

/**
 * Compact HTML5 Canvas minimap with an interactive zoomed modal view.
 * Clicking the docked minimap opens zoom mode where the user can zoom, drag/pan,
 * and click to jump the camera; exiting zoom is ONLY possible via the explicit button.
 */
export const Minimap: React.FC<MinimapProps> = ({
  state,
  viewingPlayerId,
  viewportRect,
  frameColor = '#8F1512',
  onPanToHex,
  onSelectCastle,
  onSelectHero,
}) => {
  const miniCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoomCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoomStageRef = useRef<HTMLDivElement | null>(null);

  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(2);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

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

  const aspect = state.height / Math.max(1, state.width);
  const miniW = 196;
  const miniH = Math.max(118, Math.min(168, Math.round(aspect * miniW)));

  const zoomBaseW = 540;
  const zoomBaseH = Math.max(260, Math.min(540, Math.round(aspect * zoomBaseW)));

  // Draw compact docked minimap
  useEffect(() => {
    if (!miniCanvasRef.current) return;
    drawMinimapCanvas(
      miniCanvasRef.current,
      state,
      viewingPlayerId,
      explored,
      playerColorById,
      viewportRect,
      miniW,
      miniH,
      1,
      true
    );
  }, [state, viewingPlayerId, explored, playerColorById, viewportRect, miniW, miniH]);

  // Draw zoomed minimap
  useEffect(() => {
    if (!isZoomed || !zoomCanvasRef.current) return;
    drawMinimapCanvas(
      zoomCanvasRef.current,
      state,
      viewingPlayerId,
      explored,
      playerColorById,
      viewportRect,
      zoomBaseW,
      zoomBaseH,
      1.35
    );
  }, [isZoomed, state, viewingPlayerId, explored, playerColorById, viewportRect, zoomBaseW, zoomBaseH]);

  const clampPan = useCallback(
    (nx: number, ny: number, z: number) => {
      const stage = zoomStageRef.current;
      const stageW = stage?.clientWidth || 640;
      const stageH = stage?.clientHeight || 420;
      const scaledW = zoomBaseW * z;
      const scaledH = zoomBaseH * z;
      const maxX = Math.max(0, (scaledW - stageW) / 2 + 80);
      const maxY = Math.max(0, (scaledH - stageH) / 2 + 80);
      return {
        x: Math.max(-maxX, Math.min(maxX, nx)),
        y: Math.max(-maxY, Math.min(maxY, ny)),
      };
    },
    [zoomBaseW, zoomBaseH]
  );

  const openZoomedMinimap = () => {
    const startZoom = 2;
    setZoomLevel(startZoom);
    // Center initially near current camera viewport or selected hero
    let fx = 0.5;
    let fy = 0.5;
    if (viewportRect) {
      fx = viewportRect.xPct + viewportRect.wPct / 2;
      fy = viewportRect.yPct + viewportRect.hPct / 2;
    } else if (state.selectedHeroId) {
      const h = state.heroes.find((hr) => hr.id === state.selectedHeroId);
      if (h) {
        fx = (h.q + 0.5) / Math.max(1, state.width);
        fy = (h.r + 0.5) / Math.max(1, state.height);
      }
    }
    setPan({
      x: (0.5 - fx) * zoomBaseW * startZoom,
      y: (0.5 - fy) * zoomBaseH * startZoom,
    });
    setIsZoomed(true);
  };

  const adjustZoom = (delta: number) => {
    setZoomLevel((prev) => {
      const next = Math.max(1, Math.min(4, Number((prev + delta).toFixed(2))));
      setPan((p) => clampPan(p.x * (next / prev), p.y * (next / prev), next));
      return next;
    });
  };

  const resetZoomView = () => {
    setZoomLevel(1.5);
    setPan({ x: 0, y: 0 });
  };

  const handleZoomWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    adjustZoom(e.deltaY < 0 ? 0.35 : -0.35);
  };

  const handleZoomMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handleZoomMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    setPan(clampPan(dragRef.current.origX + dx, dragRef.current.origY + dy, zoomLevel));
  };

  const handleZoomMouseUp = () => {
    dragRef.current.active = false;
  };

  const handleZoomCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current.moved) {
      dragRef.current.moved = false;
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    const q = Math.max(0, Math.min(state.width - 1, Math.floor(nx * state.width)));
    const r = Math.max(0, Math.min(state.height - 1, Math.floor(ny * state.height)));

    const hitTol = Math.max(1.5, state.width * 0.02);
    const heroHit = state.heroes.find(
      (h) =>
        h.ownerId === viewingPlayerId &&
        !h.garrisonedInCastleId &&
        Math.hypot(h.q - q, h.r - r) <= hitTol
    );
    if (heroHit && onSelectHero) {
      onPanToHex?.(heroHit.q, heroHit.r);
      onSelectHero(heroHit.id);
      return;
    }

    const castleHit = state.castles.find(
      (c) => explored.has(hexKey(c.q, c.r)) && Math.hypot(c.q - q, c.r - r) <= hitTol
    );
    if (castleHit && onSelectCastle && castleHit.ownerId === viewingPlayerId) {
      onPanToHex?.(castleHit.q, castleHit.r);
      return;
    }

    onPanToHex?.(q, r);
  };

  return (
    <>
      <div
        className="relative w-full select-none cursor-pointer group p-[20px] border-2 border-[#C9A045] shadow-[inset_0_0_0_1px_#4B2E0D,inset_0_2px_10px_rgba(0,0,0,0.75)]"
        style={{
          background: `radial-gradient(circle at 50% 50%, color-mix(in srgb, ${frameColor} 58%, #1C0806) 0%, color-mix(in srgb, ${frameColor} 72%, #1A0605) 70%, #240907 100%)`,
        }}
        onClick={openZoomedMinimap}
        title="Clique para abrir o minimapa com zoom"
      >
        {/* Ornate gilded gold corner flourishes */}
        <svg viewBox="0 0 36 36" className="w-9 h-9 absolute top-0 left-0 pointer-events-none" aria-hidden="true">
          <path d="M2 2 L32 2 C22 5 14 7 9 12 C6 15 4 23 2 32 Z" fill="#3B1A08" fillOpacity="0.45" />
          <path d="M2 2 L28 2 C20 5 16 9 19 12 C13 10 9 14 12 19 C8 16 5 21 2 28 Z" fill="none" stroke="#DFB857" strokeWidth="1.6" />
          <path d="M4 12 C10 11 11 10 12 4" fill="none" stroke="#F6DC87" strokeWidth="1.2" />
          <circle cx="8" cy="8" r="2" fill="#F2CD6B" stroke="#5A3911" strokeWidth="0.7" />
        </svg>
        <svg viewBox="0 0 36 36" className="w-9 h-9 absolute top-0 right-0 -scale-x-100 pointer-events-none" aria-hidden="true">
          <path d="M2 2 L32 2 C22 5 14 7 9 12 C6 15 4 23 2 32 Z" fill="#3B1A08" fillOpacity="0.45" />
          <path d="M2 2 L28 2 C20 5 16 9 19 12 C13 10 9 14 12 19 C8 16 5 21 2 28 Z" fill="none" stroke="#DFB857" strokeWidth="1.6" />
          <path d="M4 12 C10 11 11 10 12 4" fill="none" stroke="#F6DC87" strokeWidth="1.2" />
          <circle cx="8" cy="8" r="2" fill="#F2CD6B" stroke="#5A3911" strokeWidth="0.7" />
        </svg>
        <svg viewBox="0 0 36 36" className="w-9 h-9 absolute bottom-0 left-0 -scale-y-100 pointer-events-none" aria-hidden="true">
          <path d="M2 2 L32 2 C22 5 14 7 9 12 C6 15 4 23 2 32 Z" fill="#3B1A08" fillOpacity="0.45" />
          <path d="M2 2 L28 2 C20 5 16 9 19 12 C13 10 9 14 12 19 C8 16 5 21 2 28 Z" fill="none" stroke="#DFB857" strokeWidth="1.6" />
          <path d="M4 12 C10 11 11 10 12 4" fill="none" stroke="#F6DC87" strokeWidth="1.2" />
          <circle cx="8" cy="8" r="2" fill="#F2CD6B" stroke="#5A3911" strokeWidth="0.7" />
        </svg>
        <svg viewBox="0 0 36 36" className="w-9 h-9 absolute bottom-0 right-0 -scale-x-100 -scale-y-100 pointer-events-none" aria-hidden="true">
          <path d="M2 2 L32 2 C22 5 14 7 9 12 C6 15 4 23 2 32 Z" fill="#3B1A08" fillOpacity="0.45" />
          <path d="M2 2 L28 2 C20 5 16 9 19 12 C13 10 9 14 12 19 C8 16 5 21 2 28 Z" fill="none" stroke="#DFB857" strokeWidth="1.6" />
          <path d="M4 12 C10 11 11 10 12 4" fill="none" stroke="#F6DC87" strokeWidth="1.2" />
          <circle cx="8" cy="8" r="2" fill="#F2CD6B" stroke="#5A3911" strokeWidth="0.7" />
        </svg>

        {/* Gold filigree compass bands & N / E / S / W cardinal letters */}
        <div className="pointer-events-none absolute top-[1px] left-1/2 -translate-x-1/2 flex items-center gap-1.5">
          <span className="w-8 h-[2px] bg-gradient-to-l from-[#E8C563] to-transparent" />
          <span className="font-display font-bold text-[15px] leading-none text-[#E9C462] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] tracking-wide">
            N
          </span>
          <span className="w-8 h-[2px] bg-gradient-to-r from-[#E8C563] to-transparent" />
        </div>
        <div className="pointer-events-none absolute bottom-[1px] left-1/2 -translate-x-1/2 flex items-center gap-1.5">
          <span className="w-8 h-[2px] bg-gradient-to-l from-[#E8C563] to-transparent" />
          <span className="font-display font-bold text-[15px] leading-none text-[#E9C462] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] tracking-wide">
            S
          </span>
          <span className="w-8 h-[2px] bg-gradient-to-r from-[#E8C563] to-transparent" />
        </div>
        <div className="pointer-events-none absolute left-[2px] top-1/2 -translate-y-1/2 flex flex-col items-center gap-1">
          <span className="h-6 w-[2px] bg-gradient-to-t from-[#E8C563] to-transparent" />
          <span className="font-display font-bold text-[13px] leading-none text-[#E9C462] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            W
          </span>
          <span className="h-6 w-[2px] bg-gradient-to-b from-[#E8C563] to-transparent" />
        </div>
        <div className="pointer-events-none absolute right-[3px] top-1/2 -translate-y-1/2 flex flex-col items-center gap-1">
          <span className="h-6 w-[2px] bg-gradient-to-t from-[#E8C563] to-transparent" />
          <span className="font-display font-bold text-[14px] leading-none text-[#E9C462] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            E
          </span>
          <span className="h-6 w-[2px] bg-gradient-to-b from-[#E8C563] to-transparent" />
        </div>

        {/* Pure black square map inset */}
        <div className="relative border border-[#DFBE66] shadow-[0_0_0_1px_#261408,0_0_8px_rgba(0,0,0,0.85)] bg-black flex items-center justify-center overflow-hidden">
          <canvas
            ref={miniCanvasRef}
            width={miniW}
            height={miniH}
            className="w-full h-auto max-h-[156px] block bg-black mx-auto"
            aria-label="Minimapa do Reino (clique para ampliar)"
          />
          <span className="absolute bottom-1 right-1 p-0.5 rounded bg-[#181009]/85 border border-[#8E6F42] text-[#F2CE66] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
            <ZoomIn className="w-3 h-3" />
          </span>
        </div>
      </div>

      {/* Expanded Interactive Zoomed Minimap — closes ONLY via the explicit Exit button */}
      {isZoomed && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl homm-frame-border homm-panel flex flex-col overflow-hidden shadow-2xl">
            {/* Toolbar */}
            <div className="px-3 py-2 bg-[#1B120B] border-b border-[#6E5225] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ZoomIn className="w-4 h-4 text-[#F2CE66] shrink-0" />
                <span className="font-display font-bold text-sm text-[#F6E2A2] truncate">
                  Mapa Ampliado — {state.mapName}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => adjustZoom(-0.5)}
                  disabled={zoomLevel <= 1}
                  className="homm-btn w-7 h-7 flex items-center justify-center cursor-pointer disabled:opacity-40"
                  title="Diminuir zoom"
                  aria-label="Diminuir zoom"
                >
                  <Minus className="w-3.5 h-3.5 text-[#F2CE66]" />
                </button>
                <span className="font-mono-nums text-xs text-[#E5D3AD] w-11 text-center">
                  {Math.round(zoomLevel * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => adjustZoom(0.5)}
                  disabled={zoomLevel >= 4}
                  className="homm-btn w-7 h-7 flex items-center justify-center cursor-pointer disabled:opacity-40"
                  title="Aumentar zoom"
                  aria-label="Aumentar zoom"
                >
                  <Plus className="w-3.5 h-3.5 text-[#F2CE66]" />
                </button>
                <button
                  type="button"
                  onClick={resetZoomView}
                  className="homm-btn w-7 h-7 flex items-center justify-center cursor-pointer"
                  title="Centralizar mapa"
                  aria-label="Centralizar mapa"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#E5D3AD]" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsZoomed(false)}
                  className="homm-btn-gold h-7 px-3 flex items-center gap-1 text-xs font-display cursor-pointer ml-1"
                  title="Sair do zoom do minimapa"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Sair do Zoom</span>
                </button>
              </div>
            </div>

            {/* Pannable Zoomed Canvas Stage */}
            <div
              ref={zoomStageRef}
              onWheel={handleZoomWheel}
              onMouseDown={handleZoomMouseDown}
              onMouseMove={handleZoomMouseMove}
              onMouseUp={handleZoomMouseUp}
              onMouseLeave={handleZoomMouseUp}
              className="relative h-[62vh] max-h-[540px] w-full bg-[#0C0806] overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing select-none"
            >
              <canvas
                ref={zoomCanvasRef}
                width={zoomBaseW}
                height={zoomBaseH}
                onClick={handleZoomCanvasClick}
                className="block bg-[#0B0907] shadow-[0_0_24px_rgba(0,0,0,0.85)] border border-[#6E5225]"
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoomLevel})`,
                  transformOrigin: 'center center',
                  imageRendering: zoomLevel >= 2 ? 'pixelated' : 'auto',
                }}
              />
            </div>

            {/* Legend */}
            <div className="px-3 py-1.5 bg-[#1B120B] border-t border-[#6E5225] flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#CBB58A]">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 bg-[#F8DC70] rounded-full inline-block border border-black" />
                  Herói selecionado
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 bg-[#D6D3D1] inline-block border border-[#FFF8DC]" />
                  Cidades
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 bg-[#E5E5E5] inline-block" />
                  Minas
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 bg-[#F59E0B] inline-block" />
                  Artefatos
                </span>
              </div>
              <span className="text-[#A8926E]">
                Arraste para mover · Roda do mouse para zoom · Clique para posicionar a câmera
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
