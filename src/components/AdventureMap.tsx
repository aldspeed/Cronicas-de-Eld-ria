import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Unlock, Crosshair, X } from 'lucide-react';
import { ARTIFACTS, CREATURES, FACTIONS } from '../shared/gameData.ts';
import { getBlockedAdventureHexKeys, getQuantityLabel } from '../shared/gameEngine.ts';
import type { Castle, GameState, Hero, MapObject, ResourceType, TerrainType } from '../shared/gameTypes.ts';
import {
  findAdventurePath,
  getHexNeighbors,
  getTerrainMoveCost,
  hexKey,
  hexPolygonPoints,
  hexToPixel,
} from '../shared/hexMath.ts';
import { useSpriteUrl } from '../utils/spriteLoader.ts';
import { HeroPortrait, SvgSprite } from './CreatureArt.tsx';

export interface MapViewportRect {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

interface AdventureMapProps {
  state: GameState;
  viewingPlayerId: string;
  canControlActiveTurn: boolean;
  showGrid?: boolean;
  isMarching?: boolean;
  plannedRoute?: { q: number; r: number }[];
  focusHex?: { q: number; r: number; nonce: number } | null;
  onViewportChange?: (rect: MapViewportRect) => void;
  onMoveHero: (heroId: string, q: number, r: number) => void;
  onSelectHero: (heroId: string) => void;
  onOpenCastle: (castleId: string) => void;
  onOpenHero: (heroId: string) => void;
}

const HEX_SIZE = 39;

const TERRAIN_FILLS: Record<TerrainType, string> = {
  grass: 'url(#texGrass)',
  road: 'url(#texGrass)',
  forest: 'url(#texGrass)',
  sand: 'url(#texSand)',
  swamp: 'url(#texSwamp)',
  mountain: 'url(#texGrass)',
  water: 'url(#texWater)',
};

const TERRAIN_LABELS: Record<TerrainType, string> = {
  grass: 'Pradaria Verde',
  road: 'Estrada de Pedra',
  forest: 'Floresta Densa',
  sand: 'Deserto Dourado',
  swamp: 'Pântano Antigo',
  mountain: 'Montanhas (Intransponível)',
  water: 'Oceano (Intransponível)',
};

interface MapPopup {
  id: string;
  q: number;
  r: number;
  text: string;
  color: string;
}

interface DustParticle {
  id: string;
  x: number;
  y: number;
  dx: number;
}

interface InspectStat {
  label: string;
  value: string;
  accent?: string;
}

interface InspectData {
  badge: string;
  badgeTone: 'gold' | 'danger' | 'ally' | 'neutral';
  title: string;
  subtitle?: string;
  detail: string;
  spriteKey?: string;
  portrait?: Hero['portrait'];
  heroName?: string;
  stats?: InspectStat[];
  extraLines?: { left: string; right: string }[];
  footnote?: string;
}

const RESOURCE_INFO: Record<
  ResourceType,
  { name: string; sprite: string; mineName: string; daily: string; desc: string }
> = {
  gold: {
    name: 'Ouro',
    sprite: 'prop_gold_pile',
    mineName: 'Mina de Ouro',
    daily: '+1000 Ouro/dia',
    desc: 'Moeda principal para construir edifícios, contratar heróis e recrutar tropas.',
  },
  wood: {
    name: 'Madeira',
    sprite: 'prop_wood_pile',
    mineName: 'Serraria (Madeira)',
    daily: '+2 Madeira/dia',
    desc: 'Recurso básico usado em construções iniciais e fortificações do castelo.',
  },
  ore: {
    name: 'Minério',
    sprite: 'prop_ore_pile',
    mineName: 'Pedreira (Minério)',
    daily: '+2 Minério/dia',
    desc: 'Pedra e ferro essenciais para muralhas, quartéis e melhorias de cidade.',
  },
  mercury: {
    name: 'Mercúrio',
    sprite: 'prop_mercury_pile',
    mineName: 'Laboratório de Mercúrio',
    daily: '+1 Mercúrio/dia',
    desc: 'Recurso raro necessário para estruturas mágicas e criaturas superiores.',
  },
  sulfur: {
    name: 'Enxofre',
    sprite: 'prop_sulfur_pile',
    mineName: 'Mina de Enxofre',
    daily: '+1 Enxofre/dia',
    desc: 'Mineral raro empregado em torres de magia e tropas de alto nível.',
  },
  crystal: {
    name: 'Cristais',
    sprite: 'prop_crystal_pile',
    mineName: 'Caverna de Cristais',
    daily: '+1 Cristal/dia',
    desc: 'Gema vermelha rara vital para rituais arcanos e criaturas lendárias.',
  },
  gems: {
    name: 'Gemas',
    sprite: 'prop_gems_pile',
    mineName: 'Mina de Gemas',
    daily: '+1 Gema/dia',
    desc: 'Pedras preciosas raras exigidas por guildas mágicas e campeões.',
  },
};

function getQuantityWords(count: number): string {
  if (count <= 4) return 'Poucos';
  if (count <= 9) return 'Alguns';
  if (count <= 19) return 'Bando';
  if (count <= 49) return 'Muitos';
  if (count <= 99) return 'Horda';
  if (count <= 249) return 'Enxame';
  return 'Legião';
}

const ABILITY_PT: Record<string, string> = {
  flying: 'Voador',
  ranged: 'Atirador',
  double_strike: 'Ataque Duplo',
  no_retaliation: 'Sem Retaliação',
  unlimited_retaliation: 'Retaliação Infinita',
  life_drain: 'Drena Vida',
  magic_resist: 'Resist. Mágica',
  fear_decay: 'Pavor',
  jousting: 'Investida',
  death_stare: 'Olhar Mortal',
};

const InspectSpriteThumb: React.FC<{ spriteKey: string; alt: string }> = ({ spriteKey, alt }) => {
  const url = useSpriteUrl(spriteKey);
  if (!url) {
    return (
      <div className="w-14 h-14 shrink-0 rounded-sm border border-[#7C5B23] bg-[#2D1D0F]/20 flex items-center justify-center text-[10px] font-display font-bold text-[#5C3A16]">
        {alt.slice(0, 2).toUpperCase()}
      </div>
    );
  }
  return (
    <div className="w-14 h-14 shrink-0 rounded-sm border-2 border-[#7C5B23] bg-[#23170D]/90 flex items-center justify-center p-0.5 shadow-inner">
      <img
        src={url}
        alt={alt}
        draggable={false}
        className="w-full h-full object-contain object-bottom"
      />
    </div>
  );
};

export const AdventureMap: React.FC<AdventureMapProps> = ({
  state,
  viewingPlayerId,
  canControlActiveTurn,
  showGrid = true,
  isMarching = false,
  plannedRoute,
  focusHex,
  onViewportChange,
  onMoveHero,
  onSelectHero,
  onOpenCastle,
  onOpenHero,
}) => {
  const [hoveredHex, setHoveredHex] = useState<{ q: number; r: number } | null>(null);
  const [zoom, setZoom] = useState(2);
  const [followHero, setFollowHero] = useState(true);
  const hasAutoCenteredRef = useRef<string>('');
  const [movingHeroIds, setMovingHeroIds] = useState<Set<string>>(() => new Set());
  const [dustParticles, setDustParticles] = useState<DustParticle[]>([]);
  const [inspectPopup, setInspectPopup] = useState<{
    q: number;
    r: number;
    x: number;
    y: number;
  } | null>(null);
  const [mapPopup, setMapPopup] = useState<MapPopup | null>(null);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const camRafRef = useRef<number | null>(null);
  const camTargetRef = useRef<{ left: number; top: number } | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; scrollL: number; scrollT: number; moved: boolean }>({
    active: false,
    startX: 0,
    startY: 0,
    scrollL: 0,
    scrollT: 0,
    moved: false,
  });
  const heroFacingRef = useRef<Map<string, { q: number; r: number; facing: 1 | -1 }>>(new Map());
  const heroMoveTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const prevSelectedHeroRef = useRef<{ id: string | null; q: number; r: number }>({ id: null, q: -1, r: -1 });
  const lastLogIdRef = useRef<string | null>(state.eventLog[0]?.id || null);

  const viewingPlayer = state.players.find((p) => p.id === viewingPlayerId) || state.players[0];
  const exploredSet = useMemo(
    () => new Set(viewingPlayer?.exploredHexKeys || []),
    [viewingPlayer]
  );

  const selectedHero = useMemo(
    () => state.heroes.find((h) => h.id === state.selectedHeroId) || null,
    [state.heroes, state.selectedHeroId]
  );

  const tileMap = useMemo(() => {
    const m = new Map<string, TerrainType>();
    for (const t of state.tiles) m.set(hexKey(t.q, t.r), t.terrain);
    return m;
  }, [state.tiles]);

  const castleByHex = useMemo(() => {
    const m = new Map<string, Castle>();
    for (const c of state.castles) m.set(hexKey(c.q, c.r), c);
    return m;
  }, [state.castles]);

  const heroByHex = useMemo(() => {
    const m = new Map<string, Hero>();
    for (const h of state.heroes) m.set(hexKey(h.q, h.r), h);
    return m;
  }, [state.heroes]);

  const objectByHex = useMemo(() => {
    const m = new Map<string, MapObject>();
    for (const o of state.objects) {
      if (!o.collected) m.set(hexKey(o.q, o.r), o);
    }
    return m;
  }, [state.objects]);

  const svgWidth = Math.ceil(HEX_SIZE * Math.sqrt(3) * (state.width + 0.7) + 96);
  const svgHeight = Math.ceil(HEX_SIZE * 1.5 * state.height + 124);
  const viewMinX = -54;
  const viewMinY = -74;

  // Track hero facing direction, stride animation state, and hoof dust trail whenever any hero walks
  useEffect(() => {
    const newDust: DustParticle[] = [];
    const steppedHeroIds: string[] = [];

    for (const h of state.heroes) {
      const prev = heroFacingRef.current.get(h.id);
      if (!prev) {
        heroFacingRef.current.set(h.id, { q: h.q, r: h.r, facing: h.faction === 'necropolis' ? -1 : 1 });
      } else if (h.q !== prev.q || h.r !== prev.r) {
        const nextFacing: 1 | -1 = h.q < prev.q ? -1 : h.q > prev.q ? 1 : prev.facing;
        const oldPos = hexToPixel(prev.q, prev.r, HEX_SIZE);
        heroFacingRef.current.set(h.id, { q: h.q, r: h.r, facing: nextFacing });
        steppedHeroIds.push(h.id);
        // Spawn a couple of subtle hoof dust puffs behind the horse
        const stamp = `${h.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        newDust.push(
          { id: `${stamp}_a`, x: oldPos.x + (nextFacing === -1 ? 8 : -8), y: oldPos.y + 13, dx: nextFacing === -1 ? 14 : -14 },
          { id: `${stamp}_b`, x: oldPos.x + (nextFacing === -1 ? 2 : -2), y: oldPos.y + 16, dx: nextFacing === -1 ? 9 : -9 }
        );
      }
    }

    if (steppedHeroIds.length > 0) {
      setMovingHeroIds((curr) => {
        const next = new Set(curr);
        for (const id of steppedHeroIds) next.add(id);
        return next;
      });
      for (const id of steppedHeroIds) {
        const existingTimer = heroMoveTimersRef.current.get(id);
        if (existingTimer) clearTimeout(existingTimer);
        const timer = setTimeout(() => {
          setMovingHeroIds((curr) => {
            if (!curr.has(id)) return curr;
            const next = new Set(curr);
            next.delete(id);
            return next;
          });
          heroMoveTimersRef.current.delete(id);
        }, 310);
        heroMoveTimersRef.current.set(id, timer);
      }
    }

    if (newDust.length > 0) {
      setDustParticles((curr) => [...curr.slice(-14), ...newDust]);
      const dustIds = new Set(newDust.map((d) => d.id));
      setTimeout(() => {
        setDustParticles((curr) => curr.filter((p) => !dustIds.has(p.id)));
      }, 450);
    }
  }, [state.heroes]);

  useEffect(() => {
    return () => {
      heroMoveTimersRef.current.forEach((t) => clearTimeout(t));
      if (camRafRef.current !== null) cancelAnimationFrame(camRafRef.current);
    };
  }, []);

  // Trigger floating pickup/event popup over the active hero when new events happen
  useEffect(() => {
    const latest = state.eventLog[0];
    if (!latest || latest.id === lastLogIdRef.current) return;
    lastLogIdRef.current = latest.id;
    const anchorHero = selectedHero || state.heroes.find((h) => h.ownerId === viewingPlayerId);
    if (!anchorHero) return;
    const isImportant = /Ouro|XP|Mina|recurso|Fonte|Arena|artefato|conquistou|bandeira|Moinho|Roda/i.test(
      latest.text
    );
    if (!isImportant) return;
    const shortText =
      latest.text.length > 38 ? `${latest.text.slice(0, 36)}…` : latest.text;
    const color = /conquistou|bandeira/i.test(latest.text)
      ? '#7DD3FC'
      : /XP|Fonte|Arena/i.test(latest.text)
      ? '#86EFAC'
      : '#FDE047';
    setMapPopup({
      id: latest.id,
      q: anchorHero.q,
      r: anchorHero.r,
      text: shortText,
      color,
    });
    const t = setTimeout(() => setMapPopup((curr) => (curr?.id === latest.id ? null : curr)), 1700);
    return () => clearTimeout(t);
  }, [state.eventLog, selectedHero, state.heroes, viewingPlayerId]);

  const emitViewport = () => {
    const el = scrollRef.current;
    if (!el || !onViewportChange) return;
    const sw = Math.max(1, el.scrollWidth);
    const sh = Math.max(1, el.scrollHeight);
    onViewportChange({
      xPct: Math.max(0, Math.min(1, el.scrollLeft / sw)),
      yPct: Math.max(0, Math.min(1, el.scrollTop / sh)),
      wPct: Math.max(0.08, Math.min(1, el.clientWidth / sw)),
      hPct: Math.max(0.08, Math.min(1, el.clientHeight / sh)),
    });
  };

  const startSmoothCameraGlide = (targetLeft: number, targetTop: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const maxL = Math.max(0, el.scrollWidth - el.clientWidth);
    const maxT = Math.max(0, el.scrollHeight - el.clientHeight);
    camTargetRef.current = {
      left: Math.max(0, Math.min(maxL, targetLeft)),
      top: Math.max(0, Math.min(maxT, targetTop)),
    };
    if (camRafRef.current !== null) return;

    const tick = () => {
      const scroller = scrollRef.current;
      const target = camTargetRef.current;
      if (!scroller || !target) {
        camRafRef.current = null;
        return;
      }
      const dx = target.left - scroller.scrollLeft;
      const dy = target.top - scroller.scrollTop;
      if (Math.abs(dx) < 0.8 && Math.abs(dy) < 0.8) {
        scroller.scrollLeft = target.left;
        scroller.scrollTop = target.top;
        emitViewport();
        camRafRef.current = null;
        camTargetRef.current = null;
        return;
      }
      scroller.scrollLeft += dx * 0.22;
      scroller.scrollTop += dy * 0.22;
      emitViewport();
      camRafRef.current = requestAnimationFrame(tick);
    };
    camRafRef.current = requestAnimationFrame(tick);
  };

  const scrollToHexCoord = (q: number, r: number, behavior: ScrollBehavior = 'smooth') => {
    const el = scrollRef.current;
    if (!el) return;
    const { x, y } = hexToPixel(q, r, HEX_SIZE);
    const normX = (x - viewMinX) / svgWidth;
    const normY = (y - viewMinY) / svgHeight;
    const targetLeft = Math.max(0, normX * el.scrollWidth - el.clientWidth / 2);
    const targetTop = Math.max(0, normY * el.scrollHeight - el.clientHeight / 2);
    if (behavior === 'auto') {
      if (camRafRef.current !== null) {
        cancelAnimationFrame(camRafRef.current);
        camRafRef.current = null;
      }
      camTargetRef.current = null;
      el.scrollTo({ left: targetLeft, top: targetTop, behavior: 'auto' });
      emitViewport();
    } else {
      startSmoothCameraGlide(targetLeft, targetTop);
    }
  };

  // Auto-center camera on the active hero once when a map/match opens at 2x zoom
  useEffect(() => {
    const mapSignature = `${state.mapName}_${state.width}x${state.height}_${viewingPlayerId}`;
    if (hasAutoCenteredRef.current === mapSignature) return;
    const anchor =
      state.heroes.find((h) => h.id === state.selectedHeroId && h.ownerId === viewingPlayerId) ||
      state.heroes.find((h) => h.ownerId === viewingPlayerId) ||
      state.castles.find((c) => c.ownerId === viewingPlayerId);
    if (!anchor) return;
    hasAutoCenteredRef.current = mapSignature;
    prevSelectedHeroRef.current = {
      id: 'id' in anchor ? anchor.id : null,
      q: anchor.q,
      r: anchor.r,
    };
    const raf = requestAnimationFrame(() => {
      scrollToHexCoord(anchor.q, anchor.r, 'auto');
    });
    return () => cancelAnimationFrame(raf);
  }, [state.mapName, state.width, state.height, state.selectedHeroId, state.heroes, state.castles, viewingPlayerId]);

  // Continuously keep the active hero smoothly centered as they walk or when switched
  useEffect(() => {
    if (!followHero || !selectedHero) return;
    const prev = prevSelectedHeroRef.current;
    if (
      prev.id === selectedHero.id &&
      prev.q === selectedHero.q &&
      prev.r === selectedHero.r
    ) {
      return;
    }
    prevSelectedHeroRef.current = {
      id: selectedHero.id,
      q: selectedHero.q,
      r: selectedHero.r,
    };
    const raf = requestAnimationFrame(() => {
      scrollToHexCoord(selectedHero.q, selectedHero.r, 'smooth');
    });
    return () => cancelAnimationFrame(raf);
  }, [followHero, selectedHero, zoom, svgWidth, svgHeight]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      if (followHero && selectedHero) {
        scrollToHexCoord(selectedHero.q, selectedHero.r, 'auto');
      } else {
        emitViewport();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [zoom, state.width, state.height]);

  // Smoothly center camera when Minimap or Focus Hero triggers focusHex
  useEffect(() => {
    if (!focusHex) return;
    scrollToHexCoord(focusHex.q, focusHex.r, 'smooth');
  }, [focusHex, svgWidth, svgHeight]);

  // Close right-click inspect when clicking elsewhere or pressing Escape
  useEffect(() => {
    if (!inspectPopup) return;
    const dismiss = () => setInspectPopup(null);
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setInspectPopup(null);
    };
    window.addEventListener('click', dismiss);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', dismiss);
      window.removeEventListener('keydown', onKey);
    };
  }, [inspectPopup]);

  const previewPath = useMemo(() => {
    if (!hoveredHex || !selectedHero || !canControlActiveTurn || isMarching) return null;
    if (selectedHero.ownerId !== viewingPlayerId) return null;
    if (!exploredSet.has(hexKey(hoveredHex.q, hoveredHex.r))) return null;

    const blocked = getBlockedAdventureHexKeys(state, selectedHero.id);
    const res = findAdventurePath(
      selectedHero.q,
      selectedHero.r,
      hoveredHex.q,
      hoveredHex.r,
      state.width,
      state.height,
      state.tiles,
      blocked,
      true
    );
    if (!res || res.path.length === 0) return null;

    let accCost = 0;
    const maxMov = Math.max(1, selectedHero.maxMovement);
    return res.path.map((step) => {
      accCost += step.cost;
      const reachableNow = accCost <= selectedHero.movement + 0.01;
      const dayNumber = reachableNow
        ? 1
        : 1 + Math.ceil((accCost - selectedHero.movement - 0.01) / maxMov);
      return {
        ...step,
        reachableNow,
        dayNumber,
      };
    });
  }, [hoveredHex, selectedHero, canControlActiveTurn, isMarching, viewingPlayerId, exploredSet, state]);

  const playerColorById = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of state.players) m.set(p.id, p.color);
    return m;
  }, [state.players]);

  const handleHexClick = (q: number, r: number) => {
    if (dragRef.current.moved) {
      dragRef.current.moved = false;
      return;
    }
    setInspectPopup(null);
    const k = hexKey(q, r);
    const heroHere = heroByHex.get(k);
    const castleHere = castleByHex.get(k);

    if (heroHere && heroHere.ownerId === viewingPlayerId && canControlActiveTurn) {
      if (selectedHero?.id === heroHere.id) {
        if (castleHere && castleHere.ownerId === viewingPlayerId) {
          onOpenCastle(castleHere.id);
        } else {
          onOpenHero(heroHere.id);
        }
        return;
      }
      onSelectHero(heroHere.id);
      return;
    }

    if (castleHere && castleHere.ownerId === viewingPlayerId) {
      if (!selectedHero || (selectedHero.q === q && selectedHero.r === r) || !canControlActiveTurn) {
        onOpenCastle(castleHere.id);
        return;
      }
    }

    if (canControlActiveTurn && selectedHero && selectedHero.ownerId === viewingPlayerId) {
      onMoveHero(selectedHero.id, q, r);
    }
  };

  const handleHexContextMenu = (e: React.MouseEvent, q: number, r: number) => {
    e.preventDefault();
    e.stopPropagation();
    const container = wrapperRef.current?.getBoundingClientRect();
    const cardW = 264;
    const cardH = 220;
    const x = container
      ? Math.min(container.width - cardW - 10, Math.max(10, e.clientX - container.left + 12))
      : 40;
    const y = container
      ? Math.min(container.height - cardH - 10, Math.max(42, e.clientY - container.top + 8))
      : 60;
    setInspectPopup({ q, r, x, y });
  };

  const getInspectDetails = (q: number, r: number): InspectData => {
    const k = hexKey(q, r);
    if (!exploredSet.has(k)) {
      return {
        badge: 'Névoa de Guerra',
        badgeTone: 'neutral',
        title: 'Território Inexplorado',
        detail: 'Mova seu herói para revelar esta região do mapa.',
      };
    }

    const terrain = tileMap.get(k) || 'grass';
    const castle = castleByHex.get(k);
    const hero = heroByHex.get(k);
    const obj = objectByHex.get(k);

    if (hero) {
      const owner = state.players.find((p) => p.id === hero.ownerId);
      const isEnemy = hero.ownerId !== viewingPlayerId;
      const armyLines = hero.army
        .filter((s): s is NonNullable<typeof s> => s !== null && s.count > 0)
        .slice(0, 7)
        .map((s) => ({
          left: CREATURES[s.creatureId]?.name || s.creatureId,
          right: isEnemy ? getQuantityWords(s.count) : `${s.count}`,
        }));
      return {
        badge: isEnemy ? 'Herói Inimigo' : 'Herói Aliado',
        badgeTone: isEnemy ? 'danger' : 'ally',
        title: hero.name,
        subtitle: `${hero.heroClass} · Nível ${hero.level} (${owner?.name || 'Desconhecido'})`,
        detail: isEnemy
          ? 'Clique esquerdo para marchar e desafiar em batalha.'
          : 'Clique novamente para abrir a ficha completa do herói.',
        portrait: hero.portrait,
        heroName: hero.name,
        stats: [
          { label: 'ATQ', value: `${hero.attack}`, accent: 'text-[#8B1E1E]' },
          { label: 'DEF', value: `${hero.defense}`, accent: 'text-[#1E3A8A]' },
          { label: 'POD', value: `${hero.spellPower}`, accent: 'text-[#6B21A8]' },
          { label: 'CON', value: `${hero.knowledge}`, accent: 'text-[#166534]' },
        ],
        extraLines: armyLines.length > 0 ? armyLines : [{ left: 'Exército', right: 'Vazio' }],
        footnote: `Mana: ${hero.mana}/${hero.maxMana} · Movimento: ${Math.round(hero.movement)}/${hero.maxMovement}`,
      };
    }

    if (castle) {
      const owner = castle.ownerId ? state.players.find((p) => p.id === castle.ownerId) : null;
      const tierLabel = castle.buildings.includes('castle')
        ? 'Castelo'
        : castle.buildings.includes('citadel')
        ? 'Cidadela'
        : castle.buildings.includes('fort')
        ? 'Forte'
        : 'Vila';
      const isEnemy = Boolean(castle.ownerId && castle.ownerId !== viewingPlayerId);
      const garrisonLines = castle.garrison
        .filter((s): s is NonNullable<typeof s> => s !== null && s.count > 0)
        .slice(0, 7)
        .map((s) => ({
          left: CREATURES[s.creatureId]?.name || s.creatureId,
          right: !owner || isEnemy ? getQuantityWords(s.count) : `${s.count}`,
        }));
      return {
        badge: isEnemy ? 'Fortaleza Inimiga' : owner ? 'Sua Cidade' : 'Cidade Neutra',
        badgeTone: isEnemy ? 'danger' : owner ? 'ally' : 'gold',
        title: castle.name,
        subtitle: `${tierLabel} · ${FACTIONS[castle.faction].name}`,
        detail: owner ? `Reino de ${owner.name}.` : 'Sem senhor — conquiste para expandir seu império.',
        spriteKey: `castle_${castle.faction}`,
        extraLines:
          garrisonLines.length > 0 ? garrisonLines : [{ left: 'Guarnição', right: 'Sem defensores' }],
      };
    }

    if (obj) {
      const guard = obj.guardedBy && obj.guardedBy.length > 0 ? obj.guardedBy[0] : null;
      if (guard) {
        const def = CREATURES[guard.creatureId];
        const qtyWord = getQuantityWords(guard.count);
        const qtyRange = getQuantityLabel(guard.count);
        const isPureGuard = obj.type === 'resource_pile' && !obj.label;
        return {
          badge: obj.label ? 'Local Guardado' : 'Criaturas Neutras',
          badgeTone: 'danger',
          title: def?.name || guard.creatureId,
          subtitle: `${qtyWord} · ${qtyRange}`,
          detail: isPureGuard
            ? 'Grupo hostil bloqueando o caminho. Ataque para vencer e coletar XP.'
            : `Protegendo: ${obj.label || (obj.resourceType ? RESOURCE_INFO[obj.resourceType].name : 'Tesouro')}.`,
          spriteKey: guard.creatureId,
          stats: def
            ? [
                { label: 'Tier', value: `${def.tier}` },
                { label: 'ATQ/DEF', value: `${def.attack}/${def.defense}` },
                { label: 'Dano', value: `${def.minDamage}–${def.maxDamage}` },
                { label: 'PV/Vel', value: `${def.hp}/${def.speed}` },
              ]
            : undefined,
          footnote:
            def && def.abilities.length > 0
              ? `Habilidades: ${def.abilities.map((a) => ABILITY_PT[a] || a).join(', ')}`
              : 'Clique esquerdo para marchar e atacar.',
        };
      }

      if (obj.type === 'resource_pile') {
        const rType: ResourceType = obj.resourceType || 'gold';
        const info = RESOURCE_INFO[rType];
        const amountStr = obj.resourceAmount
          ? `+${obj.resourceAmount}`
          : obj.goldValue
          ? `+${obj.goldValue}`
          : rType === 'gold'
          ? '+500 a +1000'
          : '+5 a +10';
        return {
          badge: 'Monte de Recursos',
          badgeTone: 'gold',
          title: info.name,
          subtitle: `Quantidade: ${amountStr}`,
          detail: info.desc,
          spriteKey: info.sprite,
          footnote: 'Clique esquerdo com um herói para coletar.',
        };
      }

      if (obj.type.startsWith('mine_')) {
        const rType = obj.type.replace('mine_', '') as ResourceType;
        const info = RESOURCE_INFO[rType] || RESOURCE_INFO.gold;
        const owner = obj.ownerId ? state.players.find((p) => p.id === obj.ownerId) : null;
        return {
          badge: owner ? 'Mina Capturada' : 'Mina Neutra',
          badgeTone: owner?.id === viewingPlayerId ? 'ally' : owner ? 'danger' : 'gold',
          title: info.mineName,
          subtitle: `Produção: ${info.daily}`,
          detail: owner
            ? `Sob o domínio de ${owner.name}.`
            : 'Envie um herói para hastear sua bandeira nesta mina.',
          spriteKey: 'prop_mine',
          footnote: info.desc,
        };
      }

      if (obj.type === 'treasure_chest') {
        return {
          badge: 'Tesouro',
          badgeTone: 'gold',
          title: 'Baú do Tesouro',
          subtitle: obj.goldValue ? `Ouro ou XP (~${obj.goldValue})` : 'Ouro ou Experiência',
          detail: 'Escolha entre receber Ouro para seu reino ou Experiência para evoluir seu herói.',
          spriteKey: 'prop_chest',
        };
      }

      if (obj.type === 'windmill') {
        return {
          badge: 'Estrutura Semanal',
          badgeTone: obj.visitedThisWeek ? 'neutral' : 'gold',
          title: 'Moinho de Vento',
          subtitle: obj.visitedThisWeek ? 'Já visitado esta semana' : 'Disponível esta semana',
          detail: 'Concede recursos raros aleatórios uma vez por semana.',
          spriteKey: 'prop_windmill',
        };
      }

      if (obj.type === 'water_wheel') {
        return {
          badge: 'Estrutura Semanal',
          badgeTone: obj.visitedThisWeek ? 'neutral' : 'gold',
          title: "Roda d'Água",
          subtitle: obj.visitedThisWeek ? 'Já visitado esta semana' : 'Disponível (+1000 Ouro)',
          detail: 'Fornece Ouro aos cofres do seu reino uma vez por semana.',
          spriteKey: 'prop_waterwheel',
        };
      }

      if (obj.type === 'arena') {
        return {
          badge: 'Treinamento',
          badgeTone: 'gold',
          title: 'Arena de Batalha',
          subtitle: '+2 Ataque ou +2 Defesa',
          detail: 'Permite treinar permanentemente um dos atributos primários do herói.',
          spriteKey: 'prop_arena',
        };
      }

      if (obj.type === 'fountain_youth') {
        return {
          badge: 'Bênção',
          badgeTone: 'ally',
          title: 'Fonte da Juventude',
          subtitle: '+Moral e +Movimento',
          detail: 'Restaura energias do herói e eleva a moral do exército para o próximo combate.',
          spriteKey: 'prop_fountain',
        };
      }

      if (obj.type === 'campfire') {
        return {
          badge: 'Acampamento',
          badgeTone: 'gold',
          title: 'Fogueira de Aventureiros',
          subtitle: 'Ouro + Recursos',
          detail: 'Restos de um antigo acampamento com suprimentos úteis.',
          spriteKey: 'prop_campfire',
        };
      }

      if (obj.type === 'learning_stone') {
        return {
          badge: 'Monumento',
          badgeTone: 'ally',
          title: 'Obelisco do Aprendizado',
          subtitle: obj.xpValue ? `+${obj.xpValue} XP` : '+1000 Experiência',
          detail: 'Runas antigas concedem sabedoria de batalha ao herói que visitá-la.',
          spriteKey: 'prop_learning_stone',
        };
      }

      if (obj.type === 'shrine_power' || obj.type === 'artifact_relic') {
        const art = obj.artifactId ? ARTIFACTS[obj.artifactId] : undefined;
        return {
          badge: obj.type === 'artifact_relic' ? 'Relíquia' : 'Santuário',
          badgeTone: 'gold',
          title: art ? art.name : obj.label || (obj.type === 'artifact_relic' ? 'Artefato Antigo' : 'Santuário do Poder'),
          subtitle: art ? `Slot: ${art.slot}` : 'Bônus Mágico Permanente',
          detail: art
            ? art.description
            : 'Fortalece o Poder Mágico ou Conhecimento do herói que alcançá-lo.',
          spriteKey: obj.type === 'artifact_relic' ? 'prop_artifact_relic' : 'prop_shrine',
        };
      }

      return {
        badge: 'Local',
        badgeTone: 'neutral',
        title: obj.label || 'Local de Aventura',
        subtitle: obj.visitedThisWeek ? 'Já visitado esta semana' : 'Disponível',
        detail: 'Clique esquerdo com seu herói para visitar.',
      };
    }

    const cost = getTerrainMoveCost(terrain);
    return {
      badge: cost === Infinity ? 'Bloqueado' : `${cost} PM`,
      badgeTone: 'neutral',
      title: TERRAIN_LABELS[terrain],
      subtitle: cost === Infinity ? 'Terreno intransponível' : `Custo de movimento: ${cost} PM`,
      detail: 'Clique esquerdo para planejar rota até aqui.',
    };
  };

  const getHexDescription = (q: number, r: number) => {
    const info = getInspectDetails(q, r);
    return {
      title: info.subtitle ? `${info.title} (${info.subtitle})` : info.title,
      detail: info.detail,
      badge: info.badge,
    };
  };

  const hoveredInfo = hoveredHex ? getHexDescription(hoveredHex.q, hoveredHex.r) : null;
  const inspectInfo = inspectPopup ? getInspectDetails(inspectPopup.q, inspectPopup.r) : null;

  const mineColor = (type: MapObject['type']) => {
    switch (type) {
      case 'mine_gold': return '#FACC15';
      case 'mine_wood': return '#926239';
      case 'mine_ore': return '#CBD5E1';
      case 'mine_mercury': return '#94A3B8';
      case 'mine_sulfur': return '#EAB308';
      case 'mine_crystal': return '#F43F5E';
      case 'mine_gems': return '#38BDF8';
      default: return '#D4AF37';
    }
  };

  const applyZoom = (nextZoom: number) => {
    const clamped = Math.max(0.75, Math.min(3.5, Number(nextZoom.toFixed(2))));
    const el = scrollRef.current;
    const prevCenterNormX = el ? (el.scrollLeft + el.clientWidth / 2) / Math.max(1, el.scrollWidth) : 0.5;
    const prevCenterNormY = el ? (el.scrollTop + el.clientHeight / 2) / Math.max(1, el.scrollHeight) : 0.5;
    setZoom(clamped);
    requestAnimationFrame(() => {
      const target = scrollRef.current;
      if (!target) return;
      target.scrollTo({
        left: Math.max(0, prevCenterNormX * target.scrollWidth - target.clientWidth / 2),
        top: Math.max(0, prevCenterNormY * target.scrollHeight - target.clientHeight / 2),
        behavior: 'auto',
      });
      emitViewport();
    });
  };

  const centerOnSelectedHero = () => {
    if (!selectedHero) return;
    scrollToHexCoord(selectedHero.q, selectedHero.r, 'smooth');
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    applyZoom(zoom + delta);
  };

  const handlePointerDown = (e: React.MouseEvent) => {
    if (e.button !== 0 || !scrollRef.current) return;
    if (camRafRef.current !== null) {
      cancelAnimationFrame(camRafRef.current);
      camRafRef.current = null;
      camTargetRef.current = null;
    }
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollL: scrollRef.current.scrollLeft,
      scrollT: scrollRef.current.scrollTop,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.MouseEvent) => {
    if (!dragRef.current.active || !scrollRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      dragRef.current.moved = true;
      scrollRef.current.scrollLeft = dragRef.current.scrollL - dx;
      scrollRef.current.scrollTop = dragRef.current.scrollT - dy;
      emitViewport();
    }
  };

  const endDrag = () => {
    dragRef.current.active = false;
  };

  const activePathToDraw =
    isMarching && plannedRoute && plannedRoute.length > 0
      ? plannedRoute.map((s) => ({ ...s, reachableNow: true, dayNumber: 1 }))
      : previewPath;

  const lastStep = activePathToDraw ? activePathToDraw[activePathToDraw.length - 1] : null;
  const lastStepKey = lastStep ? hexKey(lastStep.q, lastStep.r) : '';
  const targetIsAttack =
    lastStep &&
    ((heroByHex.get(lastStepKey) && heroByHex.get(lastStepKey)!.ownerId !== viewingPlayerId) ||
      Boolean(objectByHex.get(lastStepKey)?.guardedBy?.length) ||
      (castleByHex.get(lastStepKey) &&
        castleByHex.get(lastStepKey)!.ownerId !== viewingPlayerId &&
        castleByHex.get(lastStepKey)!.garrison.some((s) => s !== null && s.count > 0)));

  return (
    <div
      ref={wrapperRef}
      onContextMenu={(e) => e.preventDefault()}
      className="relative flex flex-col h-full bg-[#0E180B] overflow-hidden select-none"
    >
      {/* Classic Top Location & Hover Status Strip */}
      <div className="flex items-center justify-between px-3 py-1 bg-[#1B120B] border-b border-[#6E5225] text-[11px] gap-2 shrink-0">
        <div className="flex items-center gap-2 text-[#E5D3AD] truncate">
          <span className="font-display font-semibold text-[#F2CE66] shrink-0">
            {state.mapName}
          </span>
          <span className="text-[#6E5225]">·</span>
          <span className="text-[#D4BE92] truncate">
            {hoveredInfo
              ? `${hoveredInfo.title} — ${hoveredInfo.detail}`
              : 'Clique para cavalgar · Botão direito inspeciona · Arraste para mover câmera'}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {selectedHero && (
            <>
              <button
                type="button"
                onClick={() => setFollowHero((v) => !v)}
                className={`px-2 py-0.5 text-[10.5px] flex items-center gap-1 whitespace-nowrap cursor-pointer border ${
                  followHero
                    ? 'bg-[#5A421E] border-[#E5C25C] text-[#FFF3CD]'
                    : 'homm-btn text-[#CBB58A]'
                }`}
                title="Manter câmera centralizada no herói enquanto caminha"
              >
                {followHero ? <Lock className="w-3 h-3 text-[#F4CE52]" /> : <Unlock className="w-3 h-3" />}
                Seguir
              </button>
              <button
                type="button"
                onClick={centerOnSelectedHero}
                className="homm-btn px-2 py-0.5 text-[11px] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                title="Centralizar câmera no herói selecionado"
              >
                <Crosshair className="w-3 h-3 text-[#F4CE52]" />
                Herói
              </button>
            </>
          )}
          <div className="flex items-center gap-0.5 bg-[#120C07] border border-[#5A421E] p-0.5">
            {[1, 2, 3].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => applyZoom(preset)}
                className={`px-1.5 py-0.5 text-[10.5px] font-mono-nums cursor-pointer whitespace-nowrap ${
                  Math.abs(zoom - preset) < 0.15
                    ? 'bg-[#8C6D2E] text-[#FFF8DE] font-bold'
                    : 'text-[#CBB58A] hover:text-[#FFF3CD]'
                }`}
                title={`Zoom ${preset}x`}
              >
                {preset}×
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => applyZoom(zoom - 0.25)}
            className="homm-btn px-2 py-0.5 text-[11px] cursor-pointer"
            aria-label="Reduzir zoom"
          >
            −
          </button>
          <span className="font-mono-nums text-[#E5D3AD] w-11 text-center text-[10.5px]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => applyZoom(zoom + 0.25)}
            className="homm-btn px-2 py-0.5 text-[11px] cursor-pointer"
            aria-label="Aumentar zoom"
          >
            +
          </button>
        </div>
      </div>

      {/* Main Painted Hex Canvas */}
      <div
        ref={scrollRef}
        onScroll={emitViewport}
        onWheel={handleWheel}
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={endDrag}
        onMouseLeave={endDrag}
        className="flex-1 overflow-auto bg-[radial-gradient(circle_at_center,_#1E3518_0%,_#091008_100%)] flex p-2 cursor-grab active:cursor-grabbing"
      >
        <svg
          width={zoom === 1 ? '100%' : Math.round(svgWidth * zoom)}
          height={zoom === 1 ? '100%' : Math.round(svgHeight * zoom)}
          viewBox={`${viewMinX} ${viewMinY} ${svgWidth} ${svgHeight}`}
          preserveAspectRatio="xMidYMid meet"
          className={`m-auto shrink-0 ${zoom === 1 ? 'max-h-full' : ''}`}
        >
          <defs>
            {/* Seamless Hand-Painted HoMM3 Terrain Textures (tight tiling for sharp 2x-3x zoom) */}
            <pattern id="texGrass" patternUnits="userSpaceOnUse" width="168" height="168">
              <image
                href="/src/assets/images/homm_tex_grass_1797862649242.jpg"
                width="168"
                height="168"
                preserveAspectRatio="xMidYMid slice"
              />
            </pattern>
            <pattern id="texWater" patternUnits="userSpaceOnUse" width="168" height="168">
              <image
                href="/src/assets/images/homm_tex_water_1797862651442.jpg"
                width="168"
                height="168"
                preserveAspectRatio="xMidYMid slice"
              />
            </pattern>
            <pattern id="texSand" patternUnits="userSpaceOnUse" width="168" height="168">
              <image
                href="/src/assets/images/homm_tex_sand_1797862651801.jpg"
                width="168"
                height="168"
                preserveAspectRatio="xMidYMid slice"
              />
            </pattern>
            <pattern id="texSwamp" patternUnits="userSpaceOnUse" width="168" height="168">
              <image
                href="/src/assets/images/homm_tex_swamp_1797862650356.jpg"
                width="168"
                height="168"
                preserveAspectRatio="xMidYMid slice"
              />
            </pattern>
            <radialGradient id="roadDirt" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#D7B780" />
              <stop offset="70%" stopColor="#B89055" />
              <stop offset="100%" stopColor="#8E6A3B" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="forestShade" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#0E2811" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#0E2811" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="shroudMist" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#080604" stopOpacity="1" />
              <stop offset="74%" stopColor="#0B0805" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#0B0805" stopOpacity="0" />
            </radialGradient>
            <filter id="glowGold" x="-40%" y="-40%" width="180%" height="180%">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#F4CE52" floodOpacity="0.95" />
            </filter>
            <filter id="glowEmerald" x="-40%" y="-40%" width="180%" height="180%">
              <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#10B981" floodOpacity="0.85" />
            </filter>
          </defs>

          {/* 0. Full-Bleed Painted Ocean Canvas */}
          <rect
            x={viewMinX - 16}
            y={viewMinY - 16}
            width={svgWidth + 32}
            height={svgHeight + 32}
            fill="url(#texWater)"
          />

          {/* 1A. Organic Shoreline Foam & Sandy Beaches around Land */}
          <g pointerEvents="none">
            {state.tiles.map((tile) => {
              if (tile.terrain === 'water') return null;
              const { x, y } = hexToPixel(tile.q, tile.r, HEX_SIZE);
              return (
                <g key={`shore_${tile.q}_${tile.r}`}>
                  <circle cx={x} cy={y} r={HEX_SIZE * 1.18} fill="#67B7D1" opacity="0.34" />
                  <circle cx={x} cy={y} r={HEX_SIZE * 1.07} fill="#D9BE82" opacity="0.85" />
                </g>
              );
            })}
          </g>

          {/* 1B. Seamless Overlapping Painted Grass Continent */}
          <g pointerEvents="none">
            {state.tiles.map((tile) => {
              if (tile.terrain === 'water') return null;
              const { x, y } = hexToPixel(tile.q, tile.r, HEX_SIZE);
              return (
                <circle
                  key={`land_${tile.q}_${tile.r}`}
                  cx={x}
                  cy={y}
                  r={HEX_SIZE * 0.99}
                  fill="url(#texGrass)"
                />
              );
            })}
          </g>

          {/* 1C. Seamless Biome Overlays (Sand Deserts & Mossy Swamps) */}
          <g pointerEvents="none">
            {state.tiles.map((tile) => {
              if (tile.terrain !== 'sand' && tile.terrain !== 'swamp') return null;
              const { x, y } = hexToPixel(tile.q, tile.r, HEX_SIZE);
              return (
                <circle
                  key={`bio_${tile.q}_${tile.r}`}
                  cx={x}
                  cy={y}
                  r={HEX_SIZE * 1.05}
                  fill={TERRAIN_FILLS[tile.terrain]}
                  opacity="0.96"
                />
              );
            })}
          </g>

          {/* 1D. Subtle Shadowed Ground under Forests & Mountains */}
          <g pointerEvents="none">
            {state.tiles.map((tile) => {
              if (tile.terrain !== 'forest' && tile.terrain !== 'mountain') return null;
              const { x, y } = hexToPixel(tile.q, tile.r, HEX_SIZE);
              return (
                <circle
                  key={`shade_${tile.q}_${tile.r}`}
                  cx={x}
                  cy={y + 4}
                  r={HEX_SIZE * 1.06}
                  fill={tile.terrain === 'forest' ? 'url(#forestShade)' : 'rgba(58, 52, 46, 0.55)'}
                />
              );
            })}
          </g>

          {/* 1E. Continuous Winding Royal Roads (Connected Ribbons, Zero Hex Cuts) */}
          <g pointerEvents="none" strokeLinecap="round" strokeLinejoin="round">
            {state.tiles.map((tile) => {
              if (tile.terrain !== 'road') return null;
              const { x, y } = hexToPixel(tile.q, tile.r, HEX_SIZE);
              const neighbors = getHexNeighbors(tile.q, tile.r, state.width, state.height);
              return (
                <g key={`road_${tile.q}_${tile.r}`}>
                  <circle cx={x} cy={y} r={19} fill="#8C6A3A" opacity="0.72" />
                  {neighbors.map((n) => {
                    if (tileMap.get(hexKey(n.q, n.r)) !== 'road') return null;
                    if (n.q < tile.q || (n.q === tile.q && n.r < tile.r)) return null;
                    const np = hexToPixel(n.q, n.r, HEX_SIZE);
                    return (
                      <g key={`seg_${n.q}_${n.r}`}>
                        <line
                          x1={x}
                          y1={y}
                          x2={np.x}
                          y2={np.y}
                          stroke="#76572D"
                          strokeWidth="26"
                          opacity="0.78"
                        />
                        <line
                          x1={x}
                          y1={y}
                          x2={np.x}
                          y2={np.y}
                          stroke="#C8A569"
                          strokeWidth="19"
                        />
                        <line
                          x1={x}
                          y1={y}
                          x2={np.x}
                          y2={np.y}
                          stroke="#E2C896"
                          strokeWidth="5"
                          strokeDasharray="6 9"
                          opacity="0.65"
                        />
                      </g>
                    );
                  })}
                  <circle cx={x} cy={y} r={11.5} fill="#C8A569" />
                  <ellipse cx={x - 3} cy={y - 2} rx="4" ry="2.2" fill="#E6CFA1" opacity="0.75" />
                  <ellipse cx={x + 4} cy={y + 3} rx="3.5" ry="2" fill="#D5B67E" opacity="0.7" />
                </g>
              );
            })}
          </g>

          {/* 1F. Depth-Sorted 2.5D Forests, Mountains, Reeds & Dunes */}
          <g pointerEvents="none">
            {[...state.tiles]
              .sort((a, b) => a.r - b.r || a.q - b.q)
              .map((tile) => {
                const k = hexKey(tile.q, tile.r);
                if (!exploredSet.has(k)) return null;
                const { x, y } = hexToPixel(tile.q, tile.r, HEX_SIZE);
                const hash = (tile.q * 17 + tile.r * 31) % 11;

                if (tile.terrain === 'forest') {
                  const jx = (hash % 5) - 2;
                  const jy = (hash % 3) - 1;
                  const w = 74 + (hash % 3) * 5;
                  const h = 68 + (hash % 3) * 4;
                  return (
                    <g key={`prop_${k}`}>
                      <ellipse cx={x + jx} cy={y + 15 + jy} rx="27" ry="8.5" fill="#061607" opacity="0.5" />
                      <SvgSprite
                        spriteKey="prop_forest"
                        x={x - w / 2 + jx}
                        y={y + 17 - h + jy}
                        width={w}
                        height={h}
                        flipX={hash % 2 === 0}
                      />
                    </g>
                  );
                }

                if (tile.terrain === 'mountain') {
                  const w = 86 + (hash % 2) * 8;
                  const h = 74 + (hash % 2) * 6;
                  return (
                    <g key={`prop_${k}`}>
                      <ellipse cx={x + 1} cy={y + 16} rx="33" ry="10.5" fill="#0A0908" opacity="0.48" />
                      <SvgSprite
                        spriteKey="prop_mountain"
                        x={x - w / 2}
                        y={y + 19 - h}
                        width={w}
                        height={h}
                        flipX={hash % 2 === 0}
                      />
                    </g>
                  );
                }

                return null;
              })}
          </g>

          {/* 1G. Soft Feathered Fog-of-War Shroud over Unexplored Territory */}
          <g pointerEvents="none">
            {state.tiles.map((tile) => {
              const k = hexKey(tile.q, tile.r);
              if (exploredSet.has(k)) return null;
              const { x, y } = hexToPixel(tile.q, tile.r, HEX_SIZE);
              return (
                <circle
                  key={`fog_${k}`}
                  cx={x}
                  cy={y}
                  r={HEX_SIZE * 1.28}
                  fill="url(#shroudMist)"
                />
              );
            })}
          </g>

          {/* 1H. Interactive Click / Hover Hex Layer (Optional Subtle HoMM3 Grid) */}
          {state.tiles.map((tile) => {
            const k = hexKey(tile.q, tile.r);
            const { x, y } = hexToPixel(tile.q, tile.r, HEX_SIZE);
            const explored = exploredSet.has(k);
            const isHovered = hoveredHex?.q === tile.q && hoveredHex?.r === tile.r;

            return (
              <polygon
                key={`hit_${k}`}
                points={hexPolygonPoints(x, y, HEX_SIZE - 0.35)}
                fill="transparent"
                stroke={
                  isHovered && explored
                    ? '#F7D76B'
                    : showGrid && explored
                    ? 'rgba(255, 244, 200, 0.19)'
                    : 'transparent'
                }
                strokeWidth={isHovered && explored ? 2.4 : 0.75}
                onMouseEnter={() => setHoveredHex({ q: tile.q, r: tile.r })}
                onMouseLeave={() => setHoveredHex(null)}
                onClick={() => handleHexClick(tile.q, tile.r)}
                onContextMenu={(e) => handleHexContextMenu(e, tile.q, tile.r)}
                className="cursor-pointer"
              />
            );
          })}

          {/* Subtle drifting ambient cloud shadows over the realm */}
          <g pointerEvents="none" opacity="0.8">
            <ellipse cx="120" cy="140" rx="140" ry="52" fill="#000" className="animate-cloud-drift" />
            <ellipse cx="40" cy="390" rx="180" ry="64" fill="#000" className="animate-cloud-drift-slow" />
          </g>

          {/* 2. Faction-Specific Castles */}
          {state.castles.map((castle) => {
            const k = hexKey(castle.q, castle.r);
            if (!exploredSet.has(k)) return null;
            const { x, y } = hexToPixel(castle.q, castle.r, HEX_SIZE);
            const flagColor = castle.ownerId ? playerColorById.get(castle.ownerId) || '#94A3B8' : '#78716C';
            const isMaxCastle = castle.buildings.includes('castle');
            const isCitadel = castle.buildings.includes('citadel');

            return (
              <g
                key={castle.id}
                onMouseEnter={() => setHoveredHex({ q: castle.q, r: castle.r })}
                onClick={(e) => {
                  e.stopPropagation();
                  handleHexClick(castle.q, castle.r);
                }}
                onContextMenu={(e) => handleHexContextMenu(e, castle.q, castle.r)}
                className="cursor-pointer"
              >
                <ellipse cx={x} cy={y + 16} rx="34" ry="10.5" fill="#000" opacity="0.52" />

                <g filter={castle.faction === 'necropolis' && isMaxCastle ? 'url(#glowEmerald)' : undefined}>
                  <SvgSprite
                    spriteKey={`castle_${castle.faction}`}
                    x={x - (isMaxCastle ? 52 : 48)}
                    y={y + 19 - (isMaxCastle ? 94 : isCitadel ? 88 : 82)}
                    width={isMaxCastle ? 104 : 96}
                    height={isMaxCastle ? 94 : isCitadel ? 88 : 82}
                  />
                </g>

                <line x1={x} y1={y - (isMaxCastle ? 58 : 50)} x2={x} y2={y - (isMaxCastle ? 71 : 63)} stroke="#1C1917" strokeWidth="1.8" />
                <path
                  d={`M${x} ${y - (isMaxCastle ? 71 : 63)} L${x + 15} ${y - (isMaxCastle ? 65.5 : 57.5)} L${x} ${y - (isMaxCastle ? 60 : 52)} Z`}
                  fill={flagColor}
                  stroke="#FFF2C6"
                  strokeWidth="0.8"
                  className="animate-flag-wave"
                />
                <rect x={x - 32} y={y + 15} width="64" height="13" rx="2" fill="#181009" fillOpacity="0.94" stroke={flagColor} strokeWidth="1.1" />
                <text x={x} y={y + 24.5} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#FFF0C4" className="pointer-events-none">
                  {castle.name}
                </text>
              </g>
            );
          })}

          {/* 3. Rich Adventure Map Structures, Mines, Resource Piles & Guards */}
          {state.objects.map((obj) => {
            if (obj.collected) return null;
            const k = hexKey(obj.q, obj.r);
            if (!exploredSet.has(k)) return null;
            const { x, y } = hexToPixel(obj.q, obj.r, HEX_SIZE);
            const ownerColor = obj.ownerId ? playerColorById.get(obj.ownerId) : null;
            const hasGuard = obj.guardedBy && obj.guardedBy.length > 0;

            return (
              <g
                key={obj.id}
                onMouseEnter={() => setHoveredHex({ q: obj.q, r: obj.r })}
                onClick={(e) => {
                  e.stopPropagation();
                  handleHexClick(obj.q, obj.r);
                }}
                onContextMenu={(e) => handleHexContextMenu(e, obj.q, obj.r)}
                className="cursor-pointer"
              >
                {obj.type.startsWith('mine_') && (
                  <g>
                    <ellipse cx={x} cy={y + 13} rx="23" ry="7" fill="#000" opacity="0.45" />
                    <SvgSprite
                      spriteKey="prop_mine"
                      x={x - 31}
                      y={y + 15 - 56}
                      width={62}
                      height={56}
                    />
                    <circle cx={x} cy={y + 8} r="4.2" fill={mineColor(obj.type)} stroke="#1C1917" strokeWidth="1.4" />
                    <circle cx={x} cy={y + 8} r="2.2" fill={mineColor(obj.type)} stroke="#FFF8DC" strokeWidth="0.6" />
                    {ownerColor && (
                      <g>
                        <line x1={x + 13} y1={y - 9} x2={x + 13} y2={y - 31} stroke="#1C1917" strokeWidth="1.8" />
                        <path
                          d={`M${x + 13} ${y - 31} L${x + 28} ${y - 25.5} L${x + 13} ${y - 20} Z`}
                          fill={ownerColor}
                          stroke="#FFF2C6"
                          strokeWidth="0.8"
                          className="animate-flag-wave"
                        />
                      </g>
                    )}
                  </g>
                )}

                {obj.type === 'windmill' && (
                  <g>
                    <ellipse cx={x} cy={y + 13} rx="18" ry="6" fill="#000" opacity="0.44" />
                    <SvgSprite
                      spriteKey="prop_windmill"
                      x={x - 31}
                      y={y + 15 - 64}
                      width={62}
                      height={64}
                    />
                  </g>
                )}

                {obj.type === 'water_wheel' && (
                  <g>
                    <ellipse cx={x} cy={y + 14} rx="22" ry="7" fill="#0E3B56" opacity="0.58" />
                    <SvgSprite
                      spriteKey="prop_waterwheel"
                      x={x - 32}
                      y={y + 16 - 64}
                      width={64}
                      height={64}
                    />
                  </g>
                )}

                {obj.type === 'arena' && (
                  <g>
                    <ellipse cx={x} cy={y + 12} rx="27" ry="9" fill="#000" opacity="0.42" />
                    <SvgSprite
                      spriteKey="prop_arena"
                      x={x - 34}
                      y={y - 31}
                      width={68}
                      height={54}
                    />
                    <text x={x} y={y + 22} textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#FDE68A" stroke="#000" strokeWidth="2.2" paintOrder="stroke">
                      ARENA
                    </text>
                  </g>
                )}

                {obj.type === 'fountain_youth' && (
                  <g className="animate-gentle-float">
                    <ellipse cx={x} cy={y + 11} rx="20" ry="7" fill="#000" opacity="0.4" />
                    <SvgSprite
                      spriteKey="prop_fountain"
                      x={x - 28}
                      y={y - 29}
                      width={56}
                      height={48}
                    />
                  </g>
                )}

                {obj.type === 'resource_pile' && (
                  <g className="animate-gentle-float">
                    <ellipse cx={x} cy={y + 11} rx="17" ry="5.5" fill="#000" opacity="0.46" />
                    <SvgSprite
                      spriteKey={
                        obj.resourceType === 'wood'
                          ? 'prop_wood_pile'
                          : obj.resourceType === 'ore'
                          ? 'prop_ore_pile'
                          : obj.resourceType === 'gems'
                          ? 'prop_gems_pile'
                          : obj.resourceType === 'crystal'
                          ? 'prop_crystal_pile'
                          : obj.resourceType === 'sulfur'
                          ? 'prop_sulfur_pile'
                          : obj.resourceType === 'mercury'
                          ? 'prop_mercury_pile'
                          : 'prop_gold_pile'
                      }
                      x={x - 24}
                      y={y + 13 - 44}
                      width={48}
                      height={44}
                    />
                  </g>
                )}

                {obj.type === 'treasure_chest' && (
                  <g>
                    <ellipse cx={x} cy={y + 11} rx="16" ry="5" fill="#000" opacity="0.46" />
                    <SvgSprite
                      spriteKey="prop_chest"
                      x={x - 24}
                      y={y + 13 - 42}
                      width={48}
                      height={42}
                    />
                  </g>
                )}

                {obj.type === 'campfire' && (
                  <g>
                    <ellipse cx={x} cy={y + 10} rx="20" ry="7" fill="#F97316" opacity="0.22" />
                    <ellipse cx={x} cy={y + 10} rx="16" ry="5.5" fill="#000" opacity="0.38" />
                    <SvgSprite
                      spriteKey="prop_campfire"
                      x={x - 25}
                      y={y + 13 - 44}
                      width={50}
                      height={44}
                    />
                  </g>
                )}

                {obj.type === 'learning_stone' && (
                  <g>
                    <ellipse cx={x} cy={y + 13} rx="15" ry="5.5" fill="#000" opacity="0.46" />
                    <SvgSprite
                      spriteKey="prop_learning_stone"
                      x={x - 25}
                      y={y + 15 - 56}
                      width={50}
                      height={56}
                    />
                  </g>
                )}

                {(obj.type === 'shrine_power' || obj.type === 'artifact_relic') && (
                  <g className="animate-gentle-float">
                    <ellipse cx={x} cy={y + 12} rx="18" ry="6" fill="#000" opacity="0.44" />
                    <SvgSprite
                      spriteKey={obj.type === 'artifact_relic' ? 'prop_artifact_relic' : 'prop_shrine'}
                      x={x - 27}
                      y={y + 15 - 54}
                      width={54}
                      height={54}
                    />
                  </g>
                )}

                {hasGuard && obj.guardedBy && (
                  <g>
                    <ellipse cx={x} cy={y + 12} rx="18" ry="6" fill="#000" opacity="0.54" />
                    <SvgSprite
                      spriteKey={obj.guardedBy[0].creatureId}
                      x={x - 29}
                      y={y + 14 - 58}
                      width={58}
                      height={58}
                    />
                    <rect x={x + 2} y={y + 4} width="24" height="12.5" rx="2" fill="#991B1B" stroke="#FDE047" strokeWidth="0.9" />
                    <text x={x + 14} y={y + 13.5} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#FFF">
                      {obj.guardedBy[0].count}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* 4. Classic HoMM3 Pathfinding Dots, Day Counter & Battle Swords Signifier */}
          {activePathToDraw?.map((step, i) => {
            const { x, y } = hexToPixel(step.q, step.r, HEX_SIZE);
            const isEnd = i === activePathToDraw.length - 1;
            const col = step.reachableNow ? '#4ADE80' : '#F87171';
            return isEnd ? (
              <g key={`p_${step.q}_${step.r}`} className="pointer-events-none">
                {targetIsAttack ? (
                  <g transform={`translate(${x}, ${y})`}>
                    <circle cx="0" cy="0" r="12" fill="#7F1D1D" fillOpacity="0.65" stroke="#FCA5A5" strokeWidth="1.8" />
                    <line x1="-6" y1="-6" x2="6" y2="6" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" />
                    <line x1="6" y1="-6" x2="-6" y2="6" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" />
                    <circle cx="0" cy="0" r="2.2" fill="#FFFFFF" />
                  </g>
                ) : (
                  <>
                    <circle cx={x} cy={y} r="10.5" fill="rgba(0,0,0,0.5)" stroke={col} strokeWidth="2.4" />
                    {step.dayNumber > 1 ? (
                      <text x={x} y={y + 3.5} textAnchor="middle" fontSize="10" fontWeight="800" fill={col}>
                        {step.dayNumber}d
                      </text>
                    ) : (
                      <>
                        <line x1={x - 5} y1={y - 5} x2={x + 5} y2={y + 5} stroke={col} strokeWidth="2.4" />
                        <line x1={x + 5} y1={y - 5} x2={x - 5} y2={y + 5} stroke={col} strokeWidth="2.4" />
                      </>
                    )}
                  </>
                )}
              </g>
            ) : (
              <circle
                key={`p_${step.q}_${step.r}`}
                cx={x}
                cy={y}
                r="4.8"
                fill={col}
                stroke="#0F172A"
                strokeWidth="1.4"
                className="pointer-events-none"
              />
            );
          })}

          {/* 4B. Hoof Dust Trail kicked up by galloping heroes */}
          <g pointerEvents="none">
            {dustParticles.map((p) => (
              <circle
                key={p.id}
                cx={p.x}
                cy={p.y}
                r={5.5}
                fill="#D6BE92"
                className="animate-dust-puff"
                style={{ ['--dust-dx' as string]: `${p.dx}px` }}
              />
            ))}
          </g>

          {/* 5. Smoothly Sliding Mounted Heroes with Realistic Galloping Motion */}
          {state.heroes.map((hero) => {
            const k = hexKey(hero.q, hero.r);
            if (!exploredSet.has(k) && hero.ownerId !== viewingPlayerId) return null;
            const { x, y } = hexToPixel(hero.q, hero.r, HEX_SIZE);
            const isSelected = hero.id === state.selectedHeroId;
            const color = playerColorById.get(hero.ownerId) || '#2F6CD6';
            const facing = heroFacingRef.current.get(hero.id)?.facing || 1;
            const isWalking = movingHeroIds.has(hero.id) || (isMarching && hero.id === state.selectedHeroId);

            return (
              <g
                key={hero.id}
                transform={`translate(${x}, ${y})`}
                onMouseEnter={() => setHoveredHex({ q: hero.q, r: hero.r })}
                onClick={(e) => {
                  e.stopPropagation();
                  handleHexClick(hero.q, hero.r);
                }}
                onContextMenu={(e) => handleHexContextMenu(e, hero.q, hero.r)}
                filter={isSelected ? 'url(#glowGold)' : undefined}
                className="cursor-pointer hero-slide"
              >
                {isSelected && (
                  <ellipse cx={0} cy={13} rx="24" ry="9.5" fill="none" stroke="#F8DC70" strokeWidth="2.6" className="animate-pulse-ring" />
                )}
                <ellipse
                  cx={0}
                  cy={14}
                  rx="20"
                  ry="6.5"
                  fill="#000"
                  opacity="0.54"
                  className={isWalking ? 'animate-shadow-breathe' : undefined}
                />

                <g className={isWalking ? 'animate-hero-gallop' : undefined}>
                  <SvgSprite
                    spriteKey={`hero_${hero.faction}`}
                    x={-33}
                    y={-51}
                    width={66}
                    height={67}
                    flipX={facing === -1}
                  />

                  {/* Waving player-color heraldic flag */}
                  <g transform={`translate(${facing === -1 ? -14 : 14}, 0)`}>
                    <line x1={0} y1={-4} x2={0} y2={-42} stroke="#1C1917" strokeWidth="2" />
                    <path
                      d={facing === -1 ? 'M0 -42 L-16 -36 L0 -30 Z' : 'M0 -42 L16 -36 L0 -30 Z'}
                      fill={color}
                      stroke="#FDE047"
                      strokeWidth="0.9"
                      className={isWalking ? 'animate-flag-wave-fast' : 'animate-flag-wave'}
                    />
                  </g>
                </g>

                {hero.sleeping && (
                  <text x={-16} y={-22} fontSize="11" fontWeight="700" fill="#93C5FD" stroke="#000" strokeWidth="2" paintOrder="stroke">
                    Z
                  </text>
                )}

                <rect x={-26} y={14} width="52" height="12.5" rx="2" fill="#181009" fillOpacity="0.94" stroke={color} strokeWidth="1" />
                <text x={0} y={23} textAnchor="middle" fontSize="8" fontWeight="700" fill="#FFF2CE">
                  {hero.name.split(' ')[0]} · {hero.level}
                </text>
              </g>
            );
          })}

          {/* 6. Floating Pickup / Event Notification over Map */}
          {mapPopup && (() => {
            const pos = hexToPixel(mapPopup.q, mapPopup.r, HEX_SIZE);
            return (
              <g key={mapPopup.id} pointerEvents="none" className="animate-pickup-rise">
                <text
                  x={pos.x}
                  y={pos.y - 36}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="800"
                  fill={mapPopup.color}
                  stroke="#000000"
                  strokeWidth="3.5"
                  paintOrder="stroke"
                >
                  {mapPopup.text}
                </text>
              </g>
            );
          })()}
        </svg>
      </div>

      {/* Classic HoMM3 Right-Click Parchment Quick-Inspect Card */}
      {inspectPopup && inspectInfo && (
        <div
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
          style={{ left: inspectPopup.x, top: inspectPopup.y }}
          className="absolute z-30 w-64 homm-parchment p-3 shadow-2xl space-y-2"
        >
          <div className="flex items-start justify-between gap-2 border-b border-[#7C5B23]/40 pb-1.5">
            <span
              className={`px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider rounded-[2px] border ${
                inspectInfo.badgeTone === 'danger'
                  ? 'bg-[#7F1D1D] text-[#FEE2E2] border-[#450A0A]'
                  : inspectInfo.badgeTone === 'ally'
                  ? 'bg-[#1E3A8A] text-[#DBEAFE] border-[#172554]'
                  : inspectInfo.badgeTone === 'gold'
                  ? 'bg-[#854D0E] text-[#FEF9C3] border-[#422006]'
                  : 'bg-[#57432B] text-[#F5EAD6] border-[#352616]'
              }`}
            >
              {inspectInfo.badge}
            </span>
            <button
              type="button"
              onClick={() => setInspectPopup(null)}
              className="text-[#5C3A16] hover:text-black cursor-pointer"
              aria-label="Fechar pré-visualização"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {inspectInfo.portrait ? (
              <HeroPortrait
                portrait={inspectInfo.portrait}
                name={inspectInfo.heroName || inspectInfo.title}
                sizeClass="w-14 h-14"
              />
            ) : inspectInfo.spriteKey ? (
              <InspectSpriteThumb spriteKey={inspectInfo.spriteKey} alt={inspectInfo.title} />
            ) : null}
            <div className="min-w-0">
              <div className="text-sm font-display font-bold text-[#241407] leading-tight">
                {inspectInfo.title}
              </div>
              {inspectInfo.subtitle && (
                <div className="text-[11px] font-semibold text-[#6A3F13] mt-0.5">
                  {inspectInfo.subtitle}
                </div>
              )}
            </div>
          </div>

          {inspectInfo.stats && inspectInfo.stats.length > 0 && (
            <div className="grid grid-cols-2 gap-1 bg-[#2D1D0F]/10 p-1.5 border border-[#7C5B23]/30 text-[10.5px]">
              {inspectInfo.stats.map((st) => (
                <div key={st.label} className="flex items-center justify-between gap-1 px-1">
                  <span className="text-[#5D3C19] font-medium">{st.label}</span>
                  <strong className={`font-mono-nums ${st.accent || 'text-[#241407]'}`}>
                    {st.value}
                  </strong>
                </div>
              ))}
            </div>
          )}

          {inspectInfo.extraLines && inspectInfo.extraLines.length > 0 && (
            <div className="space-y-0.5 bg-[#2D1D0F]/8 p-1.5 border border-[#7C5B23]/25 text-[10.5px]">
              {inspectInfo.extraLines.map((row, idx) => (
                <div key={`${row.left}_${idx}`} className="flex items-center justify-between gap-2">
                  <span className="text-[#3D2611] truncate">{row.left}</span>
                  <strong className="font-mono-nums text-[#6B3E11] shrink-0">{row.right}</strong>
                </div>
              ))}
            </div>
          )}

          <p className="text-[11px] text-[#3F2913] leading-snug">{inspectInfo.detail}</p>

          {inspectInfo.footnote && (
            <div className="text-[10px] text-[#664522] border-t border-[#7C5B23]/30 pt-1">
              {inspectInfo.footnote}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
