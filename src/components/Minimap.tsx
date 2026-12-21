import React, { useMemo } from 'react';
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

const MINI_COLORS: Record<TerrainType, string> = {
  grass: '#3E7A2D',
  road: '#A68857',
  forest: '#1E4C1B',
  sand: '#C9A85F',
  swamp: '#324B30',
  mountain: '#5A534A',
  water: '#1C5B87',
};

export const Minimap: React.FC<MinimapProps> = ({
  state,
  viewingPlayerId,
  viewportRect,
  onPanToHex,
  onSelectCastle,
  onSelectHero,
}) => {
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

  const cellW = 10;
  const cellH = 10;
  const w = state.width * cellW;
  const h = state.height * cellH;

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onPanToHex) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    const q = Math.max(0, Math.min(state.width - 1, Math.floor(nx * state.width)));
    const r = Math.max(0, Math.min(state.height - 1, Math.floor(ny * state.height)));
    onPanToHex(q, r);
  };

  return (
    <div className="homm-inset p-1.5 w-full">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        onClick={handleSvgClick}
        className="w-full h-auto block bg-[#0B0907] cursor-pointer"
        aria-label="Minimapa do Reino"
      >
        {state.tiles.map((t) => {
          const seen = explored.has(hexKey(t.q, t.r));
          return (
            <rect
              key={hexKey(t.q, t.r)}
              x={t.q * cellW}
              y={t.r * cellH}
              width={cellW + 0.4}
              height={cellH + 0.4}
              fill={seen ? MINI_COLORS[t.terrain] : '#0D0A07'}
            />
          );
        })}

        {/* Mines & Points of Interest */}
        {state.objects.map((o) => {
          if (o.collected || !explored.has(hexKey(o.q, o.r))) return null;
          if (!o.type.startsWith('mine_') && o.type !== 'arena' && o.type !== 'artifact_relic') return null;
          const col = o.ownerId
            ? playerColorById.get(o.ownerId) || '#F5D677'
            : o.type === 'artifact_relic'
            ? '#F59E0B'
            : '#D6D3D1';
          return (
            <rect
              key={o.id}
              x={o.q * cellW + 3}
              y={o.r * cellH + 3}
              width={4}
              height={4}
              fill={col}
              opacity="0.9"
            />
          );
        })}

        {/* Castles */}
        {state.castles.map((c) => {
          if (!explored.has(hexKey(c.q, c.r))) return null;
          const col = c.ownerId ? playerColorById.get(c.ownerId) || '#94A3B8' : '#D6D3D1';
          return (
            <rect
              key={c.id}
              x={c.q * cellW + 1}
              y={c.r * cellH + 1}
              width={cellW - 2}
              height={cellH - 2}
              fill={col}
              stroke="#FFF8DC"
              strokeWidth="1"
              className="cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onPanToHex?.(c.q, c.r);
                onSelectCastle?.(c.id);
              }}
            />
          );
        })}

        {/* Heroes */}
        {state.heroes.map((hero) => {
          if (!explored.has(hexKey(hero.q, hero.r)) && hero.ownerId !== viewingPlayerId) return null;
          const col = playerColorById.get(hero.ownerId) || '#3B82F6';
          const isSel = hero.id === state.selectedHeroId;
          return (
            <circle
              key={hero.id}
              cx={hero.q * cellW + cellW / 2}
              cy={hero.r * cellH + cellH / 2}
              r={isSel ? 4.4 : 3.2}
              fill={isSel ? '#F8DC70' : col}
              stroke="#0F0A06"
              strokeWidth="1"
              className="cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onPanToHex?.(hero.q, hero.r);
                onSelectHero?.(hero.id);
              }}
            />
          );
        })}

        {/* Live Camera Viewport Rectangle */}
        {viewportRect && (viewportRect.wPct < 0.99 || viewportRect.hPct < 0.99) && (
          <rect
            x={viewportRect.xPct * w}
            y={viewportRect.yPct * h}
            width={viewportRect.wPct * w}
            height={viewportRect.hPct * h}
            fill="none"
            stroke="#FFFDF2"
            strokeWidth="2"
            pointerEvents="none"
          />
        )}
      </svg>
    </div>
  );
};
