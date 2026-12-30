import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Castle as CastleIcon, Lock, Shield, Unlock, X } from 'lucide-react';
import { ARTIFACT_SETS, ARTIFACTS, CREATURES, FACTIONS } from '../shared/gameData.ts';
import {
  getActiveGuardForObject,
  getBlockedAdventureHexKeys,
  getQuantityLabel,
  isMineFrontOrSide,
  isNoStepObject,
  isPureGuardObject,
} from '../shared/gameEngine.ts';
import type { AdventureSpellId, AiReplayStep, Castle, GameState, Hero, MapObject, ResourceType, TerrainType } from '../shared/gameTypes.ts';
import {
  buildStaticClearKeys,
  findAdventurePath,
  getForestVariantSpec,
  getHexNeighbors,
  getMicroPropAt,
  getMountainVariantSpec,
  getTerrainMoveCost,
  hexDistance,
  hexKey,
  hexPolygonPoints,
  hexToPixel,
  isMicroPropBlockingAt,
  type MicroPropKey,
  propHash,
} from '../shared/hexMath.ts';
import { SPRITE_REGISTRY, useSpriteUrl } from '../utils/spriteLoader.ts';
import { ArticulatedSvgSprite, HeroPortrait, SvgSprite } from './CreatureArt.tsx';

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
  marchGoal?: { q: number; r: number } | null;
  plannedRoute?: { q: number; r: number }[];
  onCancelMarch?: () => void;
  focusHex?: { q: number; r: number; nonce: number; instant?: boolean } | null;
  onViewportChange?: (rect: MapViewportRect) => void;
  onMoveHero: (heroId: string, q: number, r: number) => void;
  onSelectHero: (heroId: string) => void;
  onOpenCastle: (castleId: string) => void;
  onOpenHero: (heroId: string) => void;
  onMeetFriendlyHero?: (heroAId: string, heroBId: string) => void;
  onInteractObject?: (heroId: string, objectId: string) => void;
  onVisitWell?: (heroId: string, q: number, r: number) => void;
  spellTargetMode?: { spellId: AdventureSpellId; maxRange: number; spellName: string } | null;
  onCastSpellAtHex?: (q: number, r: number) => void;
  activeReplayStep?: { step: AiReplayStep; progress: number } | null;
  onSelectInspectInfo?: (info: InspectData | null) => void;
}

const HEX_SIZE = 39;
const SQRT3 = Math.sqrt(3);

const TERRAIN_FILLS: Record<TerrainType, string> = {
  grass: 'url(#texGrass)',
  road: 'url(#texGrass)',
  forest: 'url(#texForestFloor)',
  sand: 'url(#texSand)',
  swamp: 'url(#texSwamp)',
  mountain: 'url(#texRock)',
  water: 'url(#texWater)',
};

const TERRAIN_LABELS: Record<TerrainType, string> = {
  grass: 'Pradaria Verde',
  road: 'Trilha de Terra',
  forest: 'Floresta Densa (Intransponível)',
  sand: 'Deserto Dourado',
  swamp: 'Pântano Antigo',
  mountain: 'Montanhas (Intransponível)',
  water: 'Oceano (Intransponível)',
};

interface MicroPropMeta {
  name: string;
  desc: string;
  sizeBase: number;
  sinkY: number;
  shadowRx: number;
  shadowRy: number;
  shadowOpacity: number;
}

const MICRO_PROP_META: Record<MicroPropKey, MicroPropMeta> = {
  prop_boulder_cluster: {
    name: 'Aglomerado de Rochas',
    desc: 'Pedras musgosas cravadas no solo. Compõe o cenário — o cavaleiro contorna este local.',
    sizeBase: 32,
    sinkY: 11,
    shadowRx: 13,
    shadowRy: 4.2,
    shadowOpacity: 0.78,
  },
  prop_ruin_pillars: {
    name: 'Ruínas Antigas',
    desc: 'Arco e pilares tomados pelo musgo. Compõe o cenário — o cavaleiro contorna este local.',
    sizeBase: 36,
    sinkY: 12,
    shadowRx: 14.5,
    shadowRy: 4.6,
    shadowOpacity: 0.8,
  },
  prop_thicket: {
    name: 'Arbusto Denso',
    desc: 'Moita fechada de vegetação nativa. Compõe o cenário — o cavaleiro contorna este local.',
    sizeBase: 32,
    sinkY: 11,
    shadowRx: 13,
    shadowRy: 4.2,
    shadowOpacity: 0.74,
  },
  prop_fallen_log: {
    name: 'Tronco Caído',
    desc: 'Tronco oco com musgo e cogumelos. Compõe o cenário — o cavaleiro contorna este local.',
    sizeBase: 34,
    sinkY: 11,
    shadowRx: 14.5,
    shadowRy: 4.2,
    shadowOpacity: 0.78,
  },
  decor_flowers: {
    name: 'Flores Silvestres',
    desc: 'Tufo florido que cresce na relva. Passagem livre para o cavaleiro.',
    sizeBase: 22,
    sinkY: 9,
    shadowRx: 9,
    shadowRy: 2.8,
    shadowOpacity: 0.24,
  },
  decor_mushrooms: {
    name: 'Cogumelos da Mata',
    desc: 'Cogumelos nascendo no solo úmido. Passagem livre para o cavaleiro.',
    sizeBase: 21,
    sinkY: 9,
    shadowRx: 8.5,
    shadowRy: 2.6,
    shadowOpacity: 0.28,
  },
  decor_stones: {
    name: 'Pedras do Campo',
    desc: 'Pequenas pedras assentadas na terra. Passagem livre para o cavaleiro.',
    sizeBase: 22,
    sinkY: 9,
    shadowRx: 9.5,
    shadowRy: 2.8,
    shadowOpacity: 0.34,
  },
  decor_reeds: {
    name: 'Juncos e Taboas',
    desc: 'Vegetação ribeirinha que brota perto da água. Passagem livre para o cavaleiro.',
    sizeBase: 26,
    sinkY: 10,
    shadowRx: 9.5,
    shadowRy: 2.8,
    shadowOpacity: 0.28,
  },
  decor_cactus: {
    name: 'Cacto do Deserto',
    desc: 'Planta resistente das dunas áridas. Compõe o cenário — o cavaleiro contorna este local.',
    sizeBase: 30,
    sinkY: 11,
    shadowRx: 9,
    shadowRy: 3.4,
    shadowOpacity: 0.68,
  },
  decor_crystals: {
    name: 'Afloramento de Cristais',
    desc: 'Cristais brutos cravados na encosta rochosa. Compõe o cenário — o cavaleiro contorna este local.',
    sizeBase: 32,
    sinkY: 11,
    shadowRx: 12,
    shadowRy: 4,
    shadowOpacity: 0.74,
  },
  decor_hillock: {
    name: 'Pequeno Outeiro',
    desc: 'Elevação suave coberta de capim. Passagem livre para o cavaleiro.',
    sizeBase: 26,
    sinkY: 9,
    shadowRx: 11.5,
    shadowRy: 3,
    shadowOpacity: 0.2,
  },
  decor_sand_rocks: {
    name: 'Rochas do Deserto',
    desc: 'Formações de arenito esculpidas pelo vento. Compõe o cenário — o cavaleiro contorna este local.',
    sizeBase: 32,
    sinkY: 11,
    shadowRx: 13,
    shadowRy: 4.2,
    shadowOpacity: 0.72,
  },
  decor_signpost: {
    name: 'Placa de Estrada',
    desc: 'Sinalização antiga à beira da trilha. Compõe o cenário — o cavaleiro contorna este local.',
    sizeBase: 30,
    sinkY: 12,
    shadowRx: 8.5,
    shadowRy: 3,
    shadowOpacity: 0.66,
  },
  decor_well: {
    name: 'Poço de Água',
    desc: 'Fonte cristalina encantada. Restaura toda a Mana do herói uma vez por dia! Aproxime-se e clique para beber.',
    sizeBase: 32,
    sinkY: 12,
    shadowRx: 12.5,
    shadowRy: 4.2,
    shadowOpacity: 0.78,
  },
  decor_statue: {
    name: 'Estátua Antiga',
    desc: 'Monumento desgastado de heróis esquecidos. Compõe o cenário — o cavaleiro contorna este local.',
    sizeBase: 35,
    sinkY: 12,
    shadowRx: 11.5,
    shadowRy: 4,
    shadowOpacity: 0.78,
  },
  decor_obelisk: {
    name: 'Obelisco Rúnico',
    desc: 'Pilar de pedra gravado com runas ancestrais. Compõe o cenário — o cavaleiro contorna este local.',
    sizeBase: 36,
    sinkY: 13,
    shadowRx: 10.5,
    shadowRy: 3.8,
    shadowOpacity: 0.8,
  },
  decor_wagon: {
    name: 'Carroça Abandonada',
    desc: 'Carroça de madeira à margem da estrada. Compõe o cenário — o cavaleiro contorna este local.',
    sizeBase: 35,
    sinkY: 12,
    shadowRx: 15,
    shadowRy: 4.4,
    shadowOpacity: 0.76,
  },
  decor_cairn: {
    name: 'Marco de Pedras',
    desc: 'Pilha ritualística de pedras usada como guia. Compõe o cenário — o cavaleiro contorna este local.',
    sizeBase: 30,
    sinkY: 11,
    shadowRx: 11,
    shadowRy: 3.8,
    shadowOpacity: 0.72,
  },
  decor_hay: {
    name: 'Fardos de Feno',
    desc: 'Colheita reunida pelos camponeses locais. Compõe o cenário — o cavaleiro contorna este local.',
    sizeBase: 30,
    sinkY: 11,
    shadowRx: 12.5,
    shadowRy: 4,
    shadowOpacity: 0.68,
  },
  decor_ivy_wall: {
    name: 'Muro com Hera',
    desc: 'Trecho de muralha antiga coberto de trepadeiras. Compõe o cenário — o cavaleiro contorna este local.',
    sizeBase: 34,
    sinkY: 12,
    shadowRx: 14.5,
    shadowRy: 4.2,
    shadowOpacity: 0.76,
  },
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

export interface InspectData {
  badge: string;
  badgeTone: 'gold' | 'danger' | 'ally' | 'neutral';
  title: string;
  subtitle?: string;
  detail: string;
  spriteKey?: string;
  spriteFilter?: string;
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

const InspectSpriteThumb: React.FC<{ spriteKey: string; alt: string; filter?: string }> = ({
  spriteKey,
  alt,
  filter,
}) => {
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
        referrerPolicy="no-referrer"
        draggable={false}
        style={filter ? { filter } : undefined}
        className="w-full h-full object-contain object-bottom"
      />
    </div>
  );
};

export const AdventureMap: React.FC<AdventureMapProps> = ({
  state,
  viewingPlayerId,
  canControlActiveTurn,
  showGrid = false,
  isMarching = false,
  marchGoal = null,
  plannedRoute,
  onCancelMarch,
  focusHex,
  onViewportChange,
  onMoveHero,
  onSelectHero,
  onOpenCastle,
  onOpenHero,
  onMeetFriendlyHero,
  onInteractObject,
  onVisitWell,
  spellTargetMode,
  onCastSpellAtHex,
  activeReplayStep,
  onSelectInspectInfo,
}) => {
  const [hoveredHex, setHoveredHex] = useState<{ q: number; r: number } | null>(null);
  const [lockedTarget, setLockedTarget] = useState<{ q: number; r: number } | null>(null);
  const [zoom, setZoom] = useState(2);
  const [followHero, setFollowHero] = useState(true);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 960, h: 640 });
  const [cam, setCam] = useState<{ x: number; y: number }>({ x: -54, y: -74 });
  const camRef = useRef<{ x: number; y: number }>({ x: -54, y: -74 });

  const hasAutoCenteredRef = useRef<string>('');
  const castleCycleRef = useRef<number>(0);
  const heroCycleRef = useRef<number>(0);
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
  const stageRef = useRef<HTMLDivElement | null>(null);
  const camRafRef = useRef<number | null>(null);
  const camTargetRef = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    camX: number;
    camY: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    camX: 0,
    camY: 0,
    moved: false,
  });
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const touchStateRef = useRef<
    | { mode: 'none' }
    | { mode: 'pan'; startX: number; startY: number; camX: number; camY: number; moved: boolean }
    | { mode: 'pinch'; startDist: number; startZoom: number; worldX: number; worldY: number }
  >({ mode: 'none' });
  const gestureHandlersRef = useRef<{
    applyZoomAt: (nextZoom: number, clientX?: number, clientY?: number) => void;
    clampCamera: (rawX: number, rawY: number, z?: number) => { x: number; y: number };
    emitViewportFrom: (cx: number, cy: number, z?: number) => void;
    applyCameraImmediate: (rawX: number, rawY: number, z?: number) => void;
  }>({
    applyZoomAt: () => {},
    clampCamera: (x, y) => ({ x, y }),
    emitViewportFrom: () => {},
    applyCameraImmediate: () => {},
  });
  const heroFacingRef = useRef<Map<string, { q: number; r: number; facing: 1 | -1 }>>(new Map());
  const heroMoveTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const heroAnimsRef = useRef<
    Map<string, { fromX: number; fromY: number; toX: number; toY: number; start: number; dur: number }>
  >(new Map());
  const heroCurrPosRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const heroGroupRefs = useRef<Map<string, SVGGElement>>(new Map());
  const heroAnimRafRef = useRef<number | null>(null);
  const prevSelectedHeroRef = useRef<{ id: string | null; q: number; r: number }>({
    id: null,
    q: -1,
    r: -1,
  });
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

  const ownedCastles = useMemo(
    () => state.castles.filter((c) => c.ownerId === viewingPlayerId),
    [state.castles, viewingPlayerId]
  );

  const ownedHeroes = useMemo(
    () => state.heroes.filter((h) => h.ownerId === viewingPlayerId && !h.garrisonedInCastleId),
    [state.heroes, viewingPlayerId]
  );

  // Fast O(1) dense terrain lookup for row-major maps (up to 600×600)
  const denseMatch = state.tiles.length === state.width * state.height;
  const tileFallbackMap = useMemo(() => {
    if (denseMatch) return null;
    const m = new Map<string, TerrainType>();
    for (const t of state.tiles) m.set(hexKey(t.q, t.r), t.terrain);
    return m;
  }, [state.tiles, denseMatch]);

  const getTerrainAt = useCallback(
    (q: number, r: number): TerrainType | undefined => {
      if (q < 0 || q >= state.width || r < 0 || r >= state.height) return undefined;
      if (denseMatch) return state.tiles[r * state.width + q]?.terrain;
      return tileFallbackMap?.get(hexKey(q, r));
    },
    [state.tiles, state.width, state.height, denseMatch, tileFallbackMap]
  );

  const castleByHex = useMemo(() => {
    const m = new Map<string, Castle>();
    for (const c of state.castles) m.set(hexKey(c.q, c.r), c);
    return m;
  }, [state.castles]);

  const heroByHex = useMemo(() => {
    const m = new Map<string, Hero>();
    for (const h of state.heroes) {
      if (!h.garrisonedInCastleId) m.set(hexKey(h.q, h.r), h);
    }
    return m;
  }, [state.heroes]);

  const objectByHex = useMemo(() => {
    const m = new Map<string, MapObject>();
    for (const o of state.objects) {
      if (!o.collected) m.set(hexKey(o.q, o.r), o);
    }
    return m;
  }, [state.objects]);

  const staticClearKeys = useMemo(
    () => buildStaticClearKeys(state.castles, state.objects, state.width, state.height),
    [state.castles, state.objects, state.width, state.height]
  );

  const isMicroPropBlocked = useCallback(
    (q: number, r: number, terrain: TerrainType) =>
      isMicroPropBlockingAt(q, r, terrain, staticClearKeys, state.width, state.height, getTerrainAt),
    [staticClearKeys, state.width, state.height, getTerrainAt]
  );

  // World coordinate bounds
  const worldMinX = -54;
  const worldMinY = -74;
  const worldW = Math.ceil(HEX_SIZE * SQRT3 * (state.width + 0.7) + 96);
  const worldH = Math.ceil(HEX_SIZE * 1.5 * state.height + 124);

  const viewW = viewportSize.w / zoom;
  const viewH = viewportSize.h / zoom;

  const clampCamera = useCallback(
    (rawX: number, rawY: number, z = zoom) => {
      const vw = viewportSize.w / z;
      const vh = viewportSize.h / z;
      const maxX = worldMinX + worldW - vw;
      const maxY = worldMinY + worldH - vh;
      const x = vw >= worldW ? worldMinX - (vw - worldW) / 2 : Math.max(worldMinX, Math.min(maxX, rawX));
      const y = vh >= worldH ? worldMinY - (vh - worldH) / 2 : Math.max(worldMinY, Math.min(maxY, rawY));
      return { x, y };
    },
    [viewportSize.w, viewportSize.h, zoom, worldMinX, worldMinY, worldW, worldH]
  );

  const emitViewportFrom = useCallback(
    (cx: number, cy: number, z = zoom) => {
      if (!onViewportChange) return;
      const vw = viewportSize.w / z;
      const vh = viewportSize.h / z;
      onViewportChange({
        xPct: Math.max(0, Math.min(1, (cx - worldMinX) / Math.max(1, worldW))),
        yPct: Math.max(0, Math.min(1, (cy - worldMinY) / Math.max(1, worldH))),
        wPct: Math.max(0.03, Math.min(1, vw / Math.max(1, worldW))),
        hPct: Math.max(0.03, Math.min(1, vh / Math.max(1, worldH))),
      });
    },
    [onViewportChange, viewportSize.w, viewportSize.h, zoom, worldMinX, worldMinY, worldW, worldH]
  );

  const applyCameraImmediate = useCallback(
    (rawX: number, rawY: number, z = zoom) => {
      if (camRafRef.current !== null) {
        cancelAnimationFrame(camRafRef.current);
        camRafRef.current = null;
      }
      camTargetRef.current = null;
      const clamped = clampCamera(rawX, rawY, z);
      camRef.current = clamped;
      setCam(clamped);
      emitViewportFrom(clamped.x, clamped.y, z);
    },
    [clampCamera, emitViewportFrom, zoom]
  );

  const startSmoothCameraGlide = useCallback(
    (rawTargetX: number, rawTargetY: number) => {
      const target = clampCamera(rawTargetX, rawTargetY);
      camTargetRef.current = target;
      if (camRafRef.current !== null) return;

      const tick = () => {
        const tgt = camTargetRef.current;
        if (!tgt) {
          camRafRef.current = null;
          return;
        }
        const curr = camRef.current;
        const dx = tgt.x - curr.x;
        const dy = tgt.y - curr.y;
        if (Math.abs(dx) < 0.7 && Math.abs(dy) < 0.7) {
          camRef.current = tgt;
          setCam(tgt);
          emitViewportFrom(tgt.x, tgt.y);
          camRafRef.current = null;
          camTargetRef.current = null;
          return;
        }
        const next = { x: curr.x + dx * 0.22, y: curr.y + dy * 0.22 };
        camRef.current = next;
        setCam(next);
        emitViewportFrom(next.x, next.y);
        camRafRef.current = requestAnimationFrame(tick);
      };
      camRafRef.current = requestAnimationFrame(tick);
    },
    [clampCamera, emitViewportFrom]
  );

  const panToHexCoord = useCallback(
    (q: number, r: number, behavior: 'auto' | 'smooth' = 'smooth', z = zoom) => {
      const { x, y } = hexToPixel(q, r, HEX_SIZE);
      const vw = viewportSize.w / z;
      const vh = viewportSize.h / z;
      const targetX = x - vw / 2;
      const targetY = y - vh / 2;
      if (behavior === 'auto') {
        applyCameraImmediate(targetX, targetY, z);
      } else {
        startSmoothCameraGlide(targetX, targetY);
      }
    },
    [viewportSize.w, viewportSize.h, zoom, applyCameraImmediate, startSmoothCameraGlide]
  );

  // Measure visible stage container via ResizeObserver
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        setViewportSize({ w: rect.width, h: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Track hero facing direction, smooth rAF visual glide, stride animation state, and hoof dust trail
  useEffect(() => {
    const newDust: DustParticle[] = [];
    const steppedHeroIds: string[] = [];
    const now = performance.now();

    for (const h of state.heroes) {
      const targetPos = hexToPixel(h.q, h.r, HEX_SIZE);
      const prev = heroFacingRef.current.get(h.id);
      if (!prev) {
        heroFacingRef.current.set(h.id, {
          q: h.q,
          r: h.r,
          facing: h.faction === 'necropolis' ? -1 : 1,
        });
        heroCurrPosRef.current.set(h.id, targetPos);
      } else if (h.q !== prev.q || h.r !== prev.r) {
        const nextFacing: 1 | -1 = h.q < prev.q ? -1 : h.q > prev.q ? 1 : prev.facing;
        const oldPos = heroCurrPosRef.current.get(h.id) || hexToPixel(prev.q, prev.r, HEX_SIZE);
        const dist = Math.hypot(targetPos.x - oldPos.x, targetPos.y - oldPos.y);
        heroFacingRef.current.set(h.id, { q: h.q, r: h.r, facing: nextFacing });
        steppedHeroIds.push(h.id);

        if (dist > 1 && dist < HEX_SIZE * 5) {
          heroAnimsRef.current.set(h.id, {
            fromX: oldPos.x,
            fromY: oldPos.y,
            toX: targetPos.x,
            toY: targetPos.y,
            start: now,
            dur: 150,
          });
        } else {
          heroAnimsRef.current.delete(h.id);
          heroCurrPosRef.current.set(h.id, targetPos);
          const gEl = heroGroupRefs.current.get(h.id);
          if (gEl) gEl.setAttribute('transform', `translate(${targetPos.x.toFixed(1)}, ${targetPos.y.toFixed(1)})`);
        }

        const stamp = `${h.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        newDust.push(
          {
            id: `${stamp}_a`,
            x: oldPos.x + (nextFacing === -1 ? 8 : -8),
            y: oldPos.y + 13,
            dx: nextFacing === -1 ? 14 : -14,
          },
          {
            id: `${stamp}_b`,
            x: oldPos.x + (nextFacing === -1 ? 2 : -2),
            y: oldPos.y + 15,
            dx: nextFacing === -1 ? 9 : -9,
          }
        );
      }
    }

    if (heroAnimsRef.current.size > 0 && heroAnimRafRef.current === null) {
      const tick = (ts: number) => {
        heroAnimsRef.current.forEach((anim, id) => {
          const t = Math.min(1, (ts - anim.start) / anim.dur);
          const x = anim.fromX + (anim.toX - anim.fromX) * t;
          const y = anim.fromY + (anim.toY - anim.fromY) * t;
          heroCurrPosRef.current.set(id, { x, y });
          const gEl = heroGroupRefs.current.get(id);
          if (gEl) {
            gEl.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)})`);
          }
          if (t >= 1) {
            heroAnimsRef.current.delete(id);
          }
        });
        if (heroAnimsRef.current.size > 0) {
          heroAnimRafRef.current = requestAnimationFrame(tick);
        } else {
          heroAnimRafRef.current = null;
        }
      };
      heroAnimRafRef.current = requestAnimationFrame(tick);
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
        }, 420);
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
      if (heroAnimRafRef.current !== null) cancelAnimationFrame(heroAnimRafRef.current);
    };
  }, []);

  // Floating pickup/event popup over active hero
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
    const shortText = latest.text.length > 38 ? `${latest.text.slice(0, 36)}…` : latest.text;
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

  // Auto-center camera on the active hero once when a map/match opens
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
    panToHexCoord(anchor.q, anchor.r, 'auto');
  }, [
    state.mapName,
    state.width,
    state.height,
    state.selectedHeroId,
    state.heroes,
    state.castles,
    viewingPlayerId,
    panToHexCoord,
  ]);

  // Smoothly keep active hero centered as they walk
  useEffect(() => {
    if (!followHero || !selectedHero) return;
    const prev = prevSelectedHeroRef.current;
    if (prev.id === selectedHero.id && prev.q === selectedHero.q && prev.r === selectedHero.r) {
      return;
    }
    prevSelectedHeroRef.current = {
      id: selectedHero.id,
      q: selectedHero.q,
      r: selectedHero.r,
    };
    panToHexCoord(selectedHero.q, selectedHero.r, 'smooth');
  }, [followHero, selectedHero, panToHexCoord]);

  // Re-emit viewport on resize/zoom
  useEffect(() => {
    emitViewportFrom(camRef.current.x, camRef.current.y, zoom);
  }, [viewportSize.w, viewportSize.h, zoom, emitViewportFrom]);

  // Focus hex requested by Minimap or App
  useEffect(() => {
    if (!focusHex) return;
    panToHexCoord(focusHex.q, focusHex.r, focusHex.instant ? 'auto' : 'smooth');
  }, [focusHex, panToHexCoord]);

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

  // Clear locked target when hero changes, turn changes, spell targeting starts, or marching starts
  useEffect(() => {
    setLockedTarget(null);
  }, [selectedHero?.id, canControlActiveTurn, spellTargetMode, isMarching]);

  // Locked target takes precedence over mouse hover so moving the mouse never switches targets while locked or marching
  const effectiveTargetHex = useMemo(() => {
    if (isMarching) {
      if (marchGoal) return marchGoal;
      if (plannedRoute && plannedRoute.length > 0) return plannedRoute[plannedRoute.length - 1];
      return null;
    }
    if (lockedTarget) return lockedTarget;
    return hoveredHex;
  }, [isMarching, marchGoal, plannedRoute, lockedTarget, hoveredHex]);

  const findBestAdjacentForObject = useCallback(
    (
      hero: Hero,
      obj: MapObject,
      frontSideOnly: boolean
    ): { q: number; r: number } | null => {
      const blocked = getBlockedAdventureHexKeys(state, hero.id);
      const neighbors = getHexNeighbors(obj.q, obj.r, state.width, state.height).filter((n) => {
        if (frontSideOnly && n.r < obj.r) return false;
        const t = getTerrainAt(n.q, n.r);
        if (!t || t === 'mountain' || t === 'water' || t === 'forest') return false;
        if (n.q === hero.q && n.r === hero.r) return true;
        return !blocked.has(hexKey(n.q, n.r));
      });
      if (neighbors.length === 0) return null;
      let best: { q: number; r: number } | null = null;
      let bestCost = Infinity;
      for (const n of neighbors) {
        if (n.q === hero.q && n.r === hero.r) return n;
        const res = findAdventurePath(
          hero.q,
          hero.r,
          n.q,
          n.r,
          state.width,
          state.height,
          state.tiles,
          blocked,
          true,
          isMicroPropBlocked
        );
        if (res && res.path.length > 0 && res.totalCost < bestCost) {
          bestCost = res.totalCost;
          best = n;
        }
      }
      return best;
    },
    [state, getTerrainAt, isMicroPropBlocked]
  );

  const previewPath = useMemo(() => {
    if (!effectiveTargetHex || !selectedHero || !canControlActiveTurn || isMarching) return null;
    if (selectedHero.ownerId !== viewingPlayerId) return null;
    if (!exploredSet.has(hexKey(effectiveTargetHex.q, effectiveTargetHex.r))) return null;

    let destQ = effectiveTargetHex.q;
    let destR = effectiveTargetHex.r;
    const targetObj = objectByHex.get(hexKey(destQ, destR));
    if (targetObj) {
      const linkedGuard = getActiveGuardForObject(state, targetObj.id);
      if (linkedGuard) {
        destQ = linkedGuard.q;
        destR = linkedGuard.r;
      } else if (targetObj.type.startsWith('mine_') && selectedHero.r < targetObj.r) {
        const adj = findBestAdjacentForObject(selectedHero, targetObj, true);
        if (adj) {
          destQ = adj.q;
          destR = adj.r;
        }
      } else if (isNoStepObject(targetObj)) {
        if (hexDistance(selectedHero.q, selectedHero.r, targetObj.q, targetObj.r) === 1) {
          return [{ q: targetObj.q, r: targetObj.r, cost: 0, reachableNow: true, dayNumber: 1 }];
        }
        const adj = findBestAdjacentForObject(selectedHero, targetObj, false);
        if (adj) {
          destQ = adj.q;
          destR = adj.r;
        }
      }
    }

    const blocked = getBlockedAdventureHexKeys(state, selectedHero.id);
    const res = findAdventurePath(
      selectedHero.q,
      selectedHero.r,
      destQ,
      destR,
      state.width,
      state.height,
      state.tiles,
      blocked,
      true,
      isMicroPropBlocked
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
  }, [effectiveTargetHex, selectedHero, canControlActiveTurn, isMarching, viewingPlayerId, exploredSet, state, isMicroPropBlocked, objectByHex, findBestAdjacentForObject]);

  const playerColorById = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of state.players) m.set(p.id, p.color);
    return m;
  }, [state.players]);

  // VIEWPORT CULLING: compute visible (qMin..qMax, rMin..rMax) + 3-hex padding margin
  const visibleBounds = useMemo(() => {
    const rowH = HEX_SIZE * 1.5;
    const colW = HEX_SIZE * SQRT3;
    const pad = 3;
    const rMin = Math.max(0, Math.floor(cam.y / rowH) - pad);
    const rMax = Math.min(state.height - 1, Math.ceil((cam.y + viewH) / rowH) + pad);
    const qMin = Math.max(0, Math.floor(cam.x / colW) - pad);
    const qMax = Math.min(state.width - 1, Math.ceil((cam.x + viewW) / colW) + pad);
    return { qMin, qMax, rMin, rMax };
  }, [cam.x, cam.y, viewW, viewH, state.width, state.height]);

  const visibleTiles = useMemo(() => {
    const arr: { q: number; r: number; terrain: TerrainType; x: number; y: number; k: string }[] = [];
    for (let r = visibleBounds.rMin; r <= visibleBounds.rMax; r++) {
      for (let q = visibleBounds.qMin; q <= visibleBounds.qMax; q++) {
        const terrain = getTerrainAt(q, r);
        if (!terrain) continue;
        const { x, y } = hexToPixel(q, r, HEX_SIZE);
        arr.push({ q, r, terrain, x, y, k: `${q},${r}` });
      }
    }
    return arr;
  }, [visibleBounds, getTerrainAt]);

  const visibleRoadData = useMemo(() => {
    const patches: {
      k: string;
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      rot: number;
    }[] = [];

    for (const tile of visibleTiles) {
      if (tile.terrain !== 'road') continue;
      const h = propHash(tile.q * 3 + 7, tile.r * 5 + 11);
      const jx = (((h & 0xff) / 255) - 0.5) * 14;
      const jy = ((((h >> 8) & 0xff) / 255) - 0.5) * 12;
      const tx = tile.x + jx;
      const ty = tile.y + jy;

      patches.push({
        k: `n_${tile.k}`,
        cx: tx,
        cy: ty,
        rx: 18 + (h % 9),
        ry: 14 + ((h >> 3) % 8),
        rot: ((h >> 5) % 180) - 90,
      });

      const neighbors = getHexNeighbors(tile.q, tile.r, state.width, state.height);
      for (const n of neighbors) {
        if (getTerrainAt(n.q, n.r) !== 'road') continue;
        if (n.q < tile.q || (n.q === tile.q && n.r < tile.r)) continue;
        const np = hexToPixel(n.q, n.r, HEX_SIZE);
        const nh = propHash(n.q * 3 + 7, n.r * 5 + 11);
        const ex = np.x + (((nh & 0xff) / 255) - 0.5) * 14;
        const ey = np.y + ((((nh >> 8) & 0xff) / 255) - 0.5) * 12;
        const sh = propHash(tile.q + n.q * 13, tile.r + n.r * 17);
        const midX = (tx + ex) / 2 + ((((sh & 0xff) / 255) - 0.5) * 10);
        const midY = (ty + ey) / 2 + (((((sh >> 8) & 0xff) / 255) - 0.5) * 8);

        patches.push({
          k: `m_${tile.k}_${n.q},${n.r}`,
          cx: midX,
          cy: midY,
          rx: 14 + (sh % 7),
          ry: 12 + ((sh >> 4) % 6),
          rot: (sh % 180) - 90,
        });
      }
    }

    return patches;
  }, [visibleTiles, state.width, state.height, getTerrainAt]);

  const visibleCastles = useMemo(
    () =>
      state.castles.filter(
        (c) =>
          c.q >= visibleBounds.qMin &&
          c.q <= visibleBounds.qMax &&
          c.r >= visibleBounds.rMin &&
          c.r <= visibleBounds.rMax
      ),
    [state.castles, visibleBounds]
  );

  const visibleObjects = useMemo(
    () =>
      state.objects.filter(
        (o) =>
          !o.collected &&
          o.q >= visibleBounds.qMin &&
          o.q <= visibleBounds.qMax &&
          o.r >= visibleBounds.rMin &&
          o.r <= visibleBounds.rMax
      ),
    [state.objects, visibleBounds]
  );

  const visibleHeroes = useMemo(
    () =>
      state.heroes.filter(
        (h) =>
          !h.garrisonedInCastleId &&
          h.q >= visibleBounds.qMin &&
          h.q <= visibleBounds.qMax &&
          h.r >= visibleBounds.rMin &&
          h.r <= visibleBounds.rMax
      ),
    [state.heroes, visibleBounds]
  );

  const executeHexAction = (q: number, r: number) => {
    const k = hexKey(q, r);
    const heroHere = heroByHex.get(k);
    const castleHere = castleByHex.get(k);
    const objHere = objectByHex.get(k);

    if (heroHere && heroHere.ownerId === viewingPlayerId && canControlActiveTurn) {
      if (selectedHero?.id === heroHere.id) {
        if (castleHere && castleHere.ownerId === viewingPlayerId) {
          onOpenCastle(castleHere.id);
        } else {
          onOpenHero(heroHere.id);
        }
        return;
      }
      if (selectedHero && selectedHero.ownerId === viewingPlayerId && !selectedHero.garrisonedInCastleId && onMeetFriendlyHero) {
        onMeetFriendlyHero(selectedHero.id, heroHere.id);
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
      if (objHere && objHere.type.startsWith('mine_')) {
        const linkedGuard = getActiveGuardForObject(state, objHere.id);
        if (linkedGuard) {
          onMoveHero(selectedHero.id, linkedGuard.q, linkedGuard.r);
          return;
        }
        if (isMineFrontOrSide(selectedHero.q, selectedHero.r, objHere.q, objHere.r)) {
          onMoveHero(selectedHero.id, objHere.q, objHere.r);
          return;
        }
        // If north of the mine (rear side), route around to an open front/side hex first
        if (selectedHero.r < objHere.r) {
          const adj = findBestAdjacentForObject(selectedHero, objHere, true);
          if (adj && (adj.q !== selectedHero.q || adj.r !== selectedHero.r)) {
            onMoveHero(selectedHero.id, adj.q, adj.r);
            return;
          }
        }
        // Otherwise walk straight onto the mine hex to claim it
        onMoveHero(selectedHero.id, q, r);
        return;
      }

      if (objHere && isNoStepObject(objHere)) {
        const dist = hexDistance(selectedHero.q, selectedHero.r, objHere.q, objHere.r);
        const linkedGuard = getActiveGuardForObject(state, objHere.id);

        if (dist === 1) {
          if (onInteractObject) {
            onInteractObject(selectedHero.id, objHere.id);
          }
          return;
        }

        // If defended by an adjacent guard, walk to engage the guard first
        if (linkedGuard) {
          onMoveHero(selectedHero.id, linkedGuard.q, linkedGuard.r);
          return;
        }

        // Route to best allowed open adjacent hex without stepping onto the object
        const adj = findBestAdjacentForObject(selectedHero, objHere, false);
        if (adj) {
          if (adj.q === selectedHero.q && adj.r === selectedHero.r) {
            if (onInteractObject) onInteractObject(selectedHero.id, objHere.id);
          } else {
            onMoveHero(selectedHero.id, adj.q, adj.r);
          }
        }
        return;
      }

      // Interactive Water Well (decor_well restores hero mana when adjacent)
      if (!objHere && !castleHere && !heroHere) {
        const microAtClick = getMicroPropAt(
          q,
          r,
          getTerrainAt(q, r),
          staticClearKeys,
          state.width,
          state.height,
          getTerrainAt
        );
        if (microAtClick?.spriteKey === 'decor_well') {
          const distWell = hexDistance(selectedHero.q, selectedHero.r, q, r);
          if (distWell <= 1) {
            if (onVisitWell) onVisitWell(selectedHero.id, q, r);
          } else {
            const adj = getHexNeighbors(q, r, state.width, state.height)
              .filter((n) => {
                const nt = getTerrainAt(n.q, n.r);
                if (!nt || nt === 'water' || nt === 'mountain' || nt === 'forest') return false;
                if (
                  isMicroPropBlockingAt(
                    n.q,
                    n.r,
                    nt,
                    staticClearKeys,
                    state.width,
                    state.height,
                    getTerrainAt
                  )
                ) {
                  return false;
                }
                return !heroByHex.has(hexKey(n.q, n.r));
              })
              .sort(
                (a, b) =>
                  hexDistance(selectedHero.q, selectedHero.r, a.q, a.r) -
                  hexDistance(selectedHero.q, selectedHero.r, b.q, b.r)
              )[0];
            if (adj) onMoveHero(selectedHero.id, adj.q, adj.r);
          }
          return;
        }
      }

      onMoveHero(selectedHero.id, q, r);
    }
  };

  const handleHexClick = (q: number, r: number) => {
    if (dragRef.current.moved) {
      dragRef.current.moved = false;
      return;
    }
    setInspectPopup(null);
    const k = hexKey(q, r);

    if (spellTargetMode && onCastSpellAtHex) {
      onCastSpellAtHex(q, r);
      return;
    }

    // While hero is actively walking toward a confirmed target:
    // clicking anywhere else cancels the march immediately with 1 click.
    if (isMarching) {
      const currentGoal =
        marchGoal || (plannedRoute && plannedRoute.length > 0 ? plannedRoute[plannedRoute.length - 1] : null);
      if (currentGoal && currentGoal.q === q && currentGoal.r === r) {
        return;
      }
      setLockedTarget(null);
      if (onCancelMarch) onCancelMarch();
      return;
    }

    // When a target is already locked:
    // 2nd click on the exact same target executes movement/action;
    // 1 click anywhere else cancels the locked target.
    if (lockedTarget) {
      if (lockedTarget.q === q && lockedTarget.r === r) {
        setLockedTarget(null);
        if (onSelectInspectInfo) {
          onSelectInspectInfo(exploredSet.has(k) ? getInspectDetails(q, r) : null);
        }
        executeHexAction(q, r);
      } else {
        setLockedTarget(null);
      }
      return;
    }

    const heroHere = heroByHex.get(k);
    const castleHere = castleByHex.get(k);

    if (onSelectInspectInfo) {
      onSelectInspectInfo(exploredSet.has(k) ? getInspectDetails(q, r) : null);
    }

    // Keep direct click convenient for opening your own hero/castle or switching heroes when not moving
    if (heroHere && heroHere.ownerId === viewingPlayerId && selectedHero?.id === heroHere.id) {
      executeHexAction(q, r);
      return;
    }
    if (castleHere && castleHere.ownerId === viewingPlayerId && (!selectedHero || (selectedHero.q === q && selectedHero.r === r) || !canControlActiveTurn)) {
      onOpenCastle(castleHere.id);
      return;
    }
    if (heroHere && heroHere.ownerId === viewingPlayerId && (!selectedHero || selectedHero.movement <= 0.05 || !canControlActiveTurn)) {
      onSelectHero(heroHere.id);
      return;
    }

    // 1st click on any explored target (mob, mine, resource, chest, castle, tile) locks it as target
    if (canControlActiveTurn && selectedHero && selectedHero.ownerId === viewingPlayerId && exploredSet.has(k)) {
      setLockedTarget({ q, r });
      return;
    }

    executeHexAction(q, r);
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

    const terrain = getTerrainAt(q, r) || 'grass';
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
        const guardedTarget = obj.guardsObjectId
          ? state.objects.find((o) => o.id === obj.guardsObjectId && !o.collected)
          : null;
        const isPureGuard = isPureGuardObject(obj) || (obj.type === 'resource_pile' && !obj.label);
        const protectedName = guardedTarget
          ? guardedTarget.label || (guardedTarget.resourceType ? RESOURCE_INFO[guardedTarget.resourceType].name : 'Tesouro')
          : obj.label || (obj.resourceType ? RESOURCE_INFO[obj.resourceType].name : 'Tesouro');
        return {
          badge: guardedTarget || !isPureGuard ? 'Guardião' : 'Criaturas Neutras',
          badgeTone: 'danger',
          title: def?.name || guard.creatureId,
          subtitle: `${qtyWord} · ${qtyRange}`,
          detail:
            guardedTarget || !isPureGuard
              ? `Protegendo: ${protectedName}. Derrote ou negocie para liberar o acesso.`
              : 'Grupo hostil bloqueando o caminho. Ataque para vencer e coletar XP.',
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

      const linkedGuard = getActiveGuardForObject(state, obj.id);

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
          badge: linkedGuard ? 'Recurso Guardado' : 'Monte de Recursos',
          badgeTone: linkedGuard ? 'danger' : 'gold',
          title: info.name,
          subtitle: `Quantidade: ${amountStr}`,
          detail: info.desc,
          spriteKey: info.sprite,
          footnote: linkedGuard
            ? 'Derrote o guardião ao lado/frente primeiro. Pare ao lado e clique para coletar.'
            : 'Chegue ao lado e clique no recurso para coletar (não é possível pisar em cima).',
        };
      }

      if (obj.type.startsWith('mine_')) {
        const rType = obj.type.replace('mine_', '') as ResourceType;
        const info = RESOURCE_INFO[rType] || RESOURCE_INFO.gold;
        const owner = obj.ownerId ? state.players.find((p) => p.id === obj.ownerId) : null;
        return {
          badge: linkedGuard ? 'Mina Guardada' : owner ? 'Mina Capturada' : 'Mina Neutra',
          badgeTone: linkedGuard
            ? 'danger'
            : owner?.id === viewingPlayerId
            ? 'ally'
            : owner
            ? 'danger'
            : 'gold',
          title: info.mineName,
          subtitle: `Produção: ${info.daily}`,
          detail: owner
            ? `Sob o domínio de ${owner.name}.`
            : 'Entre na mina pela frente ou lateral para hastear sua bandeira.',
          spriteKey: 'prop_mine',
          footnote: linkedGuard
            ? 'Mina protegida por guardiões à frente/lateral. Derrote-os e entre na mina para capturar.'
            : 'Fique sobre a mina (entrando pela frente ou lateral) para capturá-la.',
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
          badge: linkedGuard
            ? 'Relíquia Guardada'
            : obj.type === 'artifact_relic'
            ? 'Relíquia'
            : 'Santuário',
          badgeTone: linkedGuard ? 'danger' : 'gold',
          title: art ? art.name : obj.label || (obj.type === 'artifact_relic' ? 'Artefato Antigo' : 'Santuário do Poder'),
          subtitle: art
            ? `Slot: ${art.slot}${
                art.setId && ARTIFACT_SETS[art.setId]
                  ? ` · Conjunto: ${ARTIFACT_SETS[art.setId].name}`
                  : ''
              }`
            : 'Bônus Mágico Permanente',
          detail: art
            ? art.description
            : 'Fortalece o Poder Mágico ou Conhecimento do herói que alcançá-lo.',
          spriteKey:
            obj.type === 'artifact_relic'
              ? art?.spriteKey && SPRITE_REGISTRY[art.spriteKey]
                ? art.spriteKey
                : obj.artifactId && SPRITE_REGISTRY[`artifact_${obj.artifactId}`]
                ? `artifact_${obj.artifactId}`
                : 'prop_artifact_relic'
              : 'prop_shrine',
          spriteFilter: obj.type === 'artifact_relic' ? art?.tintFilter : undefined,
          footnote:
            obj.type === 'artifact_relic'
              ? linkedGuard
                ? 'Protegido por guerreiros ao lado/frente. Pare ao lado e clique após vencer.'
                : 'Pare ao lado e clique no artefato para equipar ou guardar na mochila.'
              : undefined,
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

    const microProp = getMicroPropAt(
      q,
      r,
      terrain,
      staticClearKeys,
      state.width,
      state.height,
      getTerrainAt
    );
    if (microProp) {
      const meta = MICRO_PROP_META[microProp.spriteKey];
      return {
        badge: microProp.spriteKey === 'decor_well' ? 'Mana' : 'Cenário',
        badgeTone: microProp.spriteKey === 'decor_well' ? 'ally' : 'neutral',
        title: meta.name,
        subtitle:
          microProp.spriteKey === 'decor_well'
            ? 'Restaura toda a Mana (1x/dia)'
            : microProp.blocking
            ? 'Elemento decorativo'
            : 'Vegetação e relevo',
        detail: meta.desc,
        spriteKey: microProp.spriteKey,
        footnote:
          microProp.spriteKey === 'decor_well'
            ? 'Clique quando estiver ao lado para renovar sua Mana.'
            : `Terreno: ${TERRAIN_LABELS[terrain]} · ${microProp.blocking ? 'Passagem bloqueada.' : 'Passagem livre.'}`,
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

  const hoveredInfo = effectiveTargetHex ? getHexDescription(effectiveTargetHex.q, effectiveTargetHex.r) : null;
  const inspectInfo = inspectPopup ? getInspectDetails(inspectPopup.q, inspectPopup.r) : null;

  const mineResourceSpriteKey = (type: MapObject['type']): string => {
    switch (type) {
      case 'mine_gold':
        return 'prop_gold_pile';
      case 'mine_wood':
        return 'prop_wood_pile';
      case 'mine_ore':
        return 'prop_ore_pile';
      case 'mine_mercury':
        return 'prop_mercury_pile';
      case 'mine_sulfur':
        return 'prop_sulfur_pile';
      case 'mine_crystal':
        return 'prop_crystal_pile';
      case 'mine_gems':
        return 'prop_gems_pile';
      default:
        return 'prop_gold_pile';
    }
  };

  const applyZoomAt = (nextZoom: number, clientX?: number, clientY?: number) => {
    const prevZoom = zoomRef.current;
    const clamped = Math.max(0.75, Math.min(3.5, Number(nextZoom.toFixed(3))));
    const stageEl = stageRef.current;

    if (clientX !== undefined && clientY !== undefined && stageEl) {
      const rect = stageEl.getBoundingClientRect();
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      const worldX = camRef.current.x + localX / prevZoom;
      const worldY = camRef.current.y + localY / prevZoom;
      zoomRef.current = clamped;
      setZoom(clamped);
      applyCameraImmediate(worldX - localX / clamped, worldY - localY / clamped, clamped);
      return;
    }

    const prevVW = viewportSize.w / prevZoom;
    const prevVH = viewportSize.h / prevZoom;
    const centerX = camRef.current.x + prevVW / 2;
    const centerY = camRef.current.y + prevVH / 2;
    const nextVW = viewportSize.w / clamped;
    const nextVH = viewportSize.h / clamped;
    zoomRef.current = clamped;
    setZoom(clamped);
    applyCameraImmediate(centerX - nextVW / 2, centerY - nextVH / 2, clamped);
  };

  const applyZoom = (nextZoom: number) => {
    applyZoomAt(Math.round(nextZoom * 100) / 100);
  };

  // Keep latest zoom/camera helpers in a ref so native non-passive wheel & touch listeners never go stale
  gestureHandlersRef.current = {
    applyZoomAt,
    clampCamera,
    emitViewportFrom,
    applyCameraImmediate,
  };

  // Direct scroll-wheel zoom (no Ctrl needed) & two-finger pinch-to-zoom + single-finger touch pan
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const onWheelNative = (e: WheelEvent) => {
      e.preventDefault();
      const normalized =
        e.deltaMode === 1 ? e.deltaY * 18 : e.deltaMode === 2 ? e.deltaY * 120 : e.deltaY;
      if (Math.abs(normalized) < 0.01) return;
      const factor = Math.exp(-normalized * 0.0014);
      gestureHandlersRef.current.applyZoomAt(zoomRef.current * factor, e.clientX, e.clientY);
    };

    const onTouchStartNative = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        if (camRafRef.current !== null) {
          cancelAnimationFrame(camRafRef.current);
          camRafRef.current = null;
          camTargetRef.current = null;
        }
        dragRef.current.active = false;
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const dist = Math.max(10, Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY));
        const mx = (t0.clientX + t1.clientX) / 2;
        const my = (t0.clientY + t1.clientY) / 2;
        const rect = el.getBoundingClientRect();
        const curZoom = zoomRef.current;
        touchStateRef.current = {
          mode: 'pinch',
          startDist: dist,
          startZoom: curZoom,
          worldX: camRef.current.x + (mx - rect.left) / curZoom,
          worldY: camRef.current.y + (my - rect.top) / curZoom,
        };
      } else if (e.touches.length === 1) {
        const t0 = e.touches[0];
        touchStateRef.current = {
          mode: 'pan',
          startX: t0.clientX,
          startY: t0.clientY,
          camX: camRef.current.x,
          camY: camRef.current.y,
          moved: false,
        };
      }
    };

    const onTouchMoveNative = (e: TouchEvent) => {
      const ts = touchStateRef.current;
      if (ts.mode === 'pinch' && e.touches.length >= 2) {
        e.preventDefault();
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const dist = Math.max(10, Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY));
        const mx = (t0.clientX + t1.clientX) / 2;
        const my = (t0.clientY + t1.clientY) / 2;
        const rect = el.getBoundingClientRect();
        const rawZoom = ts.startZoom * (dist / ts.startDist);
        const clamped = Math.max(0.75, Math.min(3.5, Number(rawZoom.toFixed(3))));
        zoomRef.current = clamped;
        setZoom(clamped);
        gestureHandlersRef.current.applyCameraImmediate(
          ts.worldX - (mx - rect.left) / clamped,
          ts.worldY - (my - rect.top) / clamped,
          clamped
        );
      } else if (ts.mode === 'pan' && e.touches.length === 1) {
        const t0 = e.touches[0];
        const dx = t0.clientX - ts.startX;
        const dy = t0.clientY - ts.startY;
        if (ts.moved || Math.abs(dx) > 5 || Math.abs(dy) > 5) {
          e.preventDefault();
          ts.moved = true;
          const clamped = gestureHandlersRef.current.clampCamera(
            ts.camX - dx / zoomRef.current,
            ts.camY - dy / zoomRef.current
          );
          camRef.current = clamped;
          setCam(clamped);
          gestureHandlersRef.current.emitViewportFrom(clamped.x, clamped.y);
        }
      }
    };

    const onTouchEndNative = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        const t0 = e.touches[0];
        touchStateRef.current = {
          mode: 'pan',
          startX: t0.clientX,
          startY: t0.clientY,
          camX: camRef.current.x,
          camY: camRef.current.y,
          moved: true,
        };
      } else if (e.touches.length === 0) {
        touchStateRef.current = { mode: 'none' };
      }
    };

    el.addEventListener('wheel', onWheelNative, { passive: false });
    el.addEventListener('touchstart', onTouchStartNative, { passive: false });
    el.addEventListener('touchmove', onTouchMoveNative, { passive: false });
    el.addEventListener('touchend', onTouchEndNative);
    el.addEventListener('touchcancel', onTouchEndNative);

    return () => {
      el.removeEventListener('wheel', onWheelNative);
      el.removeEventListener('touchstart', onTouchStartNative);
      el.removeEventListener('touchmove', onTouchMoveNative);
      el.removeEventListener('touchend', onTouchEndNative);
      el.removeEventListener('touchcancel', onTouchEndNative);
    };
  }, []);

  const jumpToCastle = () => {
    if (ownedCastles.length === 0) return;
    const idx = castleCycleRef.current % ownedCastles.length;
    castleCycleRef.current = (idx + 1) % ownedCastles.length;
    const target = ownedCastles[idx];
    panToHexCoord(target.q, target.r, 'auto');
  };

  const jumpToKnight = () => {
    if (ownedHeroes.length === 0) return;
    const curIdx = ownedHeroes.findIndex((h) => h.id === selectedHero?.id);
    const nextIdx =
      ownedHeroes.length === 1
        ? 0
        : curIdx >= 0
        ? (curIdx + 1) % ownedHeroes.length
        : heroCycleRef.current % ownedHeroes.length;
    heroCycleRef.current = nextIdx;
    const target = ownedHeroes[nextIdx];
    if (target.id !== selectedHero?.id && canControlActiveTurn) {
      onSelectHero(target.id);
    }
    panToHexCoord(target.q, target.r, 'auto');
  };

  const handlePointerDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    if (camRafRef.current !== null) {
      cancelAnimationFrame(camRafRef.current);
      camRafRef.current = null;
      camTargetRef.current = null;
    }
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      camX: camRef.current.x,
      camY: camRef.current.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.MouseEvent) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      dragRef.current.moved = true;
      const clamped = clampCamera(dragRef.current.camX - dx / zoom, dragRef.current.camY - dy / zoom);
      camRef.current = clamped;
      setCam(clamped);
      emitViewportFrom(clamped.x, clamped.y);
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
      {/* Classic Top Location & Controls Strip */}
      <div className="flex items-center justify-between px-3 py-1 bg-[#1B120B] border-b border-[#6E5225] text-[11px] gap-2 shrink-0">
        <div className="flex items-center gap-2 text-[#E5D3AD] truncate">
          <span className="font-display font-semibold text-[#F2CE66] shrink-0">
            {state.mapName}
          </span>
          <span className="text-[#6E5225] shrink-0">·</span>
          <span className="font-mono-nums text-[10px] text-[#B8A17A] shrink-0">
            {state.width}×{state.height}
          </span>
          <span className="text-[#6E5225] shrink-0">·</span>
          <span className="text-[#D4BE92] truncate">
            {hoveredInfo
              ? `${hoveredInfo.title} — ${hoveredInfo.detail}`
              : 'Clique para cavalgar · Arraste para mover · Scroll ou pinça ajusta o zoom'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={ownedCastles.length === 0}
            onClick={jumpToCastle}
            className="homm-btn px-2 py-0.5 text-[10.5px] flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-45"
            title="Posicionar câmera imediatamente no seu Castelo"
          >
            <CastleIcon className="w-3 h-3 text-[#F4CE52]" />
            Castelo
          </button>
          <button
            type="button"
            disabled={ownedHeroes.length === 0}
            onClick={jumpToKnight}
            className="homm-btn px-2 py-0.5 text-[10.5px] flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-45"
            title="Posicionar câmera imediatamente no seu Cavaleiro"
          >
            <Shield className="w-3 h-3 text-[#7DD3FC]" />
            Cavaleiro
          </button>
          {selectedHero && (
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

      {/* Viewport-Culled Full-Screen SVG Camera (supports 600×600 smoothly at 60fps!) */}
      <div
        ref={stageRef}
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={endDrag}
        onMouseLeave={endDrag}
        className="flex-1 min-h-0 relative overflow-hidden bg-[#091522] cursor-grab active:cursor-grabbing touch-none"
      >
        <svg
          width="100%"
          height="100%"
          viewBox={`${cam.x} ${cam.y} ${viewW} ${viewH}`}
          preserveAspectRatio="xMidYMid slice"
          className="block w-full h-full"
        >
          <defs>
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
            <filter id="rockTint">
              <feColorMatrix
                type="matrix"
                values="0.34 0.16 0.08 0 0.06  0.14 0.34 0.08 0 0.05  0.10 0.14 0.30 0 0.05  0 0 0 1 0"
              />
            </filter>
            <filter id="forestTint">
              <feColorMatrix
                type="matrix"
                values="0.36 0.10 0.04 0 0.01  0.08 0.42 0.06 0 0.03  0.03 0.10 0.28 0 0.01  0 0 0 1 0"
              />
            </filter>
            <pattern id="texRock" patternUnits="userSpaceOnUse" width="168" height="168">
              <image
                href="/src/assets/images/homm_tex_sand_1797862651801.jpg"
                width="168"
                height="168"
                preserveAspectRatio="xMidYMid slice"
                filter="url(#rockTint)"
              />
            </pattern>
            <filter id="dirtTint">
              <feColorMatrix
                type="matrix"
                values="0.48 0.22 0.06 0 0.02  0.16 0.44 0.06 0 0.02  0.04 0.09 0.24 0 0  0 0 0 1 0"
              />
            </filter>
            <pattern id="texDirtTrail" patternUnits="userSpaceOnUse" width="144" height="144">
              <image
                href="/src/assets/images/homm_tex_sand_1797862651801.jpg"
                width="144"
                height="144"
                preserveAspectRatio="xMidYMid slice"
                filter="url(#dirtTint)"
              />
            </pattern>
            <pattern id="texForestFloor" patternUnits="userSpaceOnUse" width="168" height="168">
              <image
                href="/src/assets/images/homm_tex_grass_1797862649242.jpg"
                width="168"
                height="168"
                preserveAspectRatio="xMidYMid slice"
                filter="url(#forestTint)"
              />
            </pattern>
            <radialGradient id="forestShade" cx="50%" cy="55%" r="50%">
              <stop offset="0%" stopColor="#102812" stopOpacity="0.32" />
              <stop offset="55%" stopColor="#142F16" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#142F16" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="mountainShade" cx="50%" cy="55%" r="50%">
              <stop offset="0%" stopColor="#2A241E" stopOpacity="0.38" />
              <stop offset="62%" stopColor="#3B342C" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#3B342C" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="groundBedGrass" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#152B12" stopOpacity="0.22" />
              <stop offset="65%" stopColor="#1A3214" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#1A3214" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="groundBedSand" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#5C401A" stopOpacity="0.2" />
              <stop offset="65%" stopColor="#6B4D20" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#6B4D20" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="groundBedSwamp" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#111F12" stopOpacity="0.24" />
              <stop offset="65%" stopColor="#1B2A18" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#1B2A18" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="groundAO" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#090C07" stopOpacity="0.36" />
              <stop offset="58%" stopColor="#0B0E09" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#0B0E09" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="castShadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#090B07" stopOpacity="0.24" />
              <stop offset="62%" stopColor="#090B07" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#090B07" stopOpacity="0" />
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
            {/* Feathered mask blur filters eliminate all visible hexagon/circle tile seams while keeping textures crisp */}
            <filter id="biomeFeather" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="11" />
            </filter>
            <filter id="shoreFeather" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="13" />
            </filter>
            <mask id="maskShoreFoam" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x={cam.x - 60} y={cam.y - 60} width={viewW + 120} height={viewH + 120}>
              <g filter="url(#shoreFeather)">
                {visibleTiles.map((tile) =>
                  tile.terrain !== 'water' ? (
                    <circle key={`msf_${tile.k}`} cx={tile.x} cy={tile.y} r={HEX_SIZE * 1.24} fill="#FFFFFF" />
                  ) : null
                )}
              </g>
            </mask>
            <mask id="maskBeach" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x={cam.x - 60} y={cam.y - 60} width={viewW + 120} height={viewH + 120}>
              <g filter="url(#shoreFeather)">
                {visibleTiles.map((tile) =>
                  tile.terrain !== 'water' ? (
                    <circle key={`mbc_${tile.k}`} cx={tile.x} cy={tile.y} r={HEX_SIZE * 1.09} fill="#FFFFFF" />
                  ) : null
                )}
              </g>
            </mask>
            <mask id="maskLand" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x={cam.x - 60} y={cam.y - 60} width={viewW + 120} height={viewH + 120}>
              <g filter="url(#biomeFeather)">
                {visibleTiles.map((tile) =>
                  tile.terrain !== 'water' ? (
                    <circle key={`mld_${tile.k}`} cx={tile.x} cy={tile.y} r={HEX_SIZE * 1.0} fill="#FFFFFF" />
                  ) : null
                )}
              </g>
            </mask>
            <mask id="maskSand" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x={cam.x - 60} y={cam.y - 60} width={viewW + 120} height={viewH + 120}>
              <g filter="url(#biomeFeather)">
                {visibleTiles.map((tile) =>
                  tile.terrain === 'sand' ? (
                    <circle key={`msd_${tile.k}`} cx={tile.x} cy={tile.y} r={HEX_SIZE * 1.08} fill="#FFFFFF" />
                  ) : null
                )}
              </g>
            </mask>
            <mask id="maskSwamp" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x={cam.x - 60} y={cam.y - 60} width={viewW + 120} height={viewH + 120}>
              <g filter="url(#biomeFeather)">
                {visibleTiles.map((tile) =>
                  tile.terrain === 'swamp' ? (
                    <circle key={`msw_${tile.k}`} cx={tile.x} cy={tile.y} r={HEX_SIZE * 1.08} fill="#FFFFFF" />
                  ) : null
                )}
              </g>
            </mask>
            <mask id="maskForestFloor" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x={cam.x - 60} y={cam.y - 60} width={viewW + 120} height={viewH + 120}>
              <g filter="url(#biomeFeather)">
                {visibleTiles.map((tile) =>
                  tile.terrain === 'forest' ? (
                    <circle key={`mff_${tile.k}`} cx={tile.x} cy={tile.y + 3} r={HEX_SIZE * 1.12} fill="#FFFFFF" />
                  ) : null
                )}
              </g>
            </mask>
            <mask id="maskRock" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x={cam.x - 60} y={cam.y - 60} width={viewW + 120} height={viewH + 120}>
              <g filter="url(#biomeFeather)">
                {visibleTiles.map((tile) =>
                  tile.terrain === 'mountain' ? (
                    <circle key={`mrk_${tile.k}`} cx={tile.x} cy={tile.y + 4} r={HEX_SIZE * 1.16} fill="#FFFFFF" />
                  ) : null
                )}
              </g>
            </mask>
            <filter id="trailOrganicEdge" x="-25%" y="-25%" width="150%" height="150%">
              <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="14" xChannelSelector="R" yChannelSelector="G" result="disp" />
              <feGaussianBlur in="disp" stdDeviation="8" />
            </filter>
            <filter id="trailSoftWide" x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="12" />
            </filter>
            <mask id="maskTrailBed" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x={cam.x - 60} y={cam.y - 60} width={viewW + 120} height={viewH + 120}>
              <g filter="url(#trailSoftWide)">
                {visibleRoadData.map((p) => (
                  <ellipse
                    key={`mtb_${p.k}`}
                    cx={p.cx}
                    cy={p.cy}
                    rx={p.rx + 8}
                    ry={p.ry + 6}
                    transform={`rotate(${p.rot} ${p.cx.toFixed(1)} ${p.cy.toFixed(1)})`}
                    fill="#FFFFFF"
                  />
                ))}
              </g>
            </mask>
            <mask id="maskTrailCore" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x={cam.x - 60} y={cam.y - 60} width={viewW + 120} height={viewH + 120}>
              <g filter="url(#trailOrganicEdge)">
                {visibleRoadData.map((p) => (
                  <ellipse
                    key={`mtc_${p.k}`}
                    cx={p.cx}
                    cy={p.cy}
                    rx={p.rx}
                    ry={p.ry}
                    transform={`rotate(${p.rot} ${p.cx.toFixed(1)} ${p.cy.toFixed(1)})`}
                    fill="#FFFFFF"
                  />
                ))}
              </g>
            </mask>
          </defs>

          {/* 0. Ocean Fill Covering Visible Viewport */}
          <rect
            x={cam.x - 16}
            y={cam.y - 16}
            width={viewW + 32}
            height={viewH + 32}
            fill="url(#texWater)"
          />

          {/* 1A. Smooth Feathered Shoreline Foam & Sandy Beaches */}
          <g pointerEvents="none">
            <rect
              x={cam.x - 16}
              y={cam.y - 16}
              width={viewW + 32}
              height={viewH + 32}
              fill="#67B7D1"
              opacity="0.34"
              mask="url(#maskShoreFoam)"
            />
            <rect
              x={cam.x - 16}
              y={cam.y - 16}
              width={viewW + 32}
              height={viewH + 32}
              fill="#D9BE82"
              opacity="0.88"
              mask="url(#maskBeach)"
            />
          </g>

          {/* 1B. Seamless Crisp Grass Continent Blended Through Soft Mask */}
          <rect
            x={cam.x - 16}
            y={cam.y - 16}
            width={viewW + 32}
            height={viewH + 32}
            fill="url(#texGrass)"
            mask="url(#maskLand)"
            pointerEvents="none"
          />

          {/* 1C. Seamless Biome Overlays (Sand, Swamp, Forest Floor & Mountain Rock) */}
          <g pointerEvents="none">
            <rect
              x={cam.x - 16}
              y={cam.y - 16}
              width={viewW + 32}
              height={viewH + 32}
              fill={TERRAIN_FILLS.sand}
              mask="url(#maskSand)"
            />
            <rect
              x={cam.x - 16}
              y={cam.y - 16}
              width={viewW + 32}
              height={viewH + 32}
              fill={TERRAIN_FILLS.swamp}
              mask="url(#maskSwamp)"
            />
            <rect
              x={cam.x - 16}
              y={cam.y - 16}
              width={viewW + 32}
              height={viewH + 32}
              fill={TERRAIN_FILLS.forest}
              mask="url(#maskForestFloor)"
            />
            <rect
              x={cam.x - 16}
              y={cam.y - 16}
              width={viewW + 32}
              height={viewH + 32}
              fill={TERRAIN_FILLS.mountain}
              mask="url(#maskRock)"
            />
          </g>

          {/* 1D. Continuous Scree & Woodland Ground Occlusion Beds */}
          <g pointerEvents="none">
            {visibleTiles.map((tile) => {
              if (tile.terrain !== 'forest' && tile.terrain !== 'mountain') return null;
              return (
                <ellipse
                  key={`shade_${tile.k}`}
                  cx={tile.x}
                  cy={tile.y + 9}
                  rx={tile.terrain === 'mountain' ? HEX_SIZE * 1.25 : HEX_SIZE * 1.15}
                  ry={tile.terrain === 'mountain' ? HEX_SIZE * 0.8 : HEX_SIZE * 0.72}
                  fill={tile.terrain === 'forest' ? 'url(#forestShade)' : 'url(#mountainShade)'}
                />
              );
            })}
          </g>

          {/* 1E. Subtle Organic Worn Ground Clearings (blended invisibly with surrounding terrain, zero drawn lines) */}
          {visibleRoadData.length > 0 && (
            <g pointerEvents="none">
              <rect
                x={cam.x - 16}
                y={cam.y - 16}
                width={viewW + 32}
                height={viewH + 32}
                fill="#443922"
                opacity="0.22"
                mask="url(#maskTrailBed)"
              />
              <rect
                x={cam.x - 16}
                y={cam.y - 16}
                width={viewW + 32}
                height={viewH + 32}
                fill="url(#texDirtTrail)"
                opacity="0.54"
                mask="url(#maskTrailCore)"
              />
            </g>
          )}

          {/* 1E.5. Interactive Ground Hit Layer (invisible hex grid by default; soft ellipse hover indicator) */}
          <g>
            {visibleTiles.map((tile) => {
              const explored = exploredSet.has(tile.k);
              const isHovered =
                effectiveTargetHex?.q === tile.q && effectiveTargetHex?.r === tile.r;
              const isHardBlockedTile =
                tile.terrain === 'mountain' ||
                tile.terrain === 'water' ||
                tile.terrain === 'forest' ||
                (explored && isMicroPropBlocked(tile.q, tile.r, tile.terrain));

              return (
                <g key={`hit_${tile.k}`}>
                  <polygon
                    points={hexPolygonPoints(tile.x, tile.y, HEX_SIZE - 0.35)}
                    fill="transparent"
                    stroke={
                      showGrid && explored && zoom >= 0.9
                        ? isHovered
                          ? isHardBlockedTile
                            ? '#F87171'
                            : '#F7D76B'
                          : 'rgba(255, 244, 200, 0.16)'
                        : 'transparent'
                    }
                    strokeWidth={isHovered && showGrid && explored ? 2.2 : 0.7}
                    onMouseEnter={() => setHoveredHex({ q: tile.q, r: tile.r })}
                    onMouseLeave={() => setHoveredHex(null)}
                    onClick={() => handleHexClick(tile.q, tile.r)}
                    onContextMenu={(e) => handleHexContextMenu(e, tile.q, tile.r)}
                    className={explored && isHardBlockedTile ? 'cursor-not-allowed' : 'cursor-pointer'}
                  />
                  {!showGrid && isHovered && explored && (
                    <ellipse
                      cx={tile.x}
                      cy={tile.y + 6}
                      rx={22}
                      ry={10.5}
                      fill={isHardBlockedTile ? 'rgba(248, 113, 113, 0.14)' : 'rgba(250, 224, 120, 0.16)'}
                      stroke={isHardBlockedTile ? '#F87171' : '#F7D76B'}
                      strokeWidth="1.6"
                      opacity="0.82"
                      pointerEvents="none"
                    />
                  )}
                </g>
              );
            })}
          </g>

          {/* 2. Unified 2.5D Y-Depth Sorted World Layer (Forests, Mountains, Micro Props, Castles, Objects & Heroes) */}
          <g>
            {(() => {
              type RenderItem = { sortY: number; sortX: number; key: string; node: React.ReactNode };
              const items: RenderItem[] = [];

              // Terrain props (forests, mountains & grounded 50%-scale micro decorative props)
              for (const tile of visibleTiles) {
                if (!exploredSet.has(tile.k)) continue;
                const hVal = propHash(tile.q, tile.r);

                if (tile.terrain === 'forest') {
                  const jx = (hVal % 7) - 3;
                  const jy = (propHash(tile.q + 5, tile.r + 9) % 5) - 2;
                  const spec = getForestVariantSpec(tile.q, tile.r, getTerrainAt);
                  const baseY = tile.y + spec.sinkY + jy;
                  items.push({
                    sortY: baseY - 2,
                    sortX: tile.x,
                    key: `prop_${tile.k}`,
                    node: (
                      <g key={`prop_${tile.k}`} pointerEvents="none">
                        <ellipse cx={tile.x + jx + 4} cy={baseY - 2} rx={spec.shadowRx + 4} ry={spec.shadowRy + 1.5} fill="url(#castShadow)" />
                        <ellipse cx={tile.x + jx} cy={baseY - 2} rx={spec.shadowRx} ry={spec.shadowRy} fill="url(#groundAO)" />
                        <SvgSprite
                          spriteKey={spec.key}
                          x={tile.x - spec.w / 2 + jx}
                          y={baseY - spec.h}
                          width={spec.w}
                          height={spec.h}
                          flipX={hVal % 2 === 0}
                        />
                      </g>
                    ),
                  });
                  continue;
                }

                if (tile.terrain === 'mountain') {
                  const jx = (hVal % 5) - 2;
                  const spec = getMountainVariantSpec(tile.q, tile.r, getTerrainAt);
                  const baseY = tile.y + spec.sinkY;
                  items.push({
                    sortY: baseY - 4,
                    sortX: tile.x,
                    key: `prop_${tile.k}`,
                    node: (
                      <g key={`prop_${tile.k}`} pointerEvents="none">
                        <SvgSprite
                          spriteKey={spec.key}
                          x={tile.x - spec.w / 2 + jx}
                          y={baseY - spec.h}
                          width={spec.w}
                          height={spec.h}
                          flipX={hVal % 2 === 0}
                        />
                      </g>
                    ),
                  });
                  continue;
                }

                const micro = getMicroPropAt(
                  tile.q,
                  tile.r,
                  tile.terrain,
                  staticClearKeys,
                  state.width,
                  state.height,
                  getTerrainAt
                );
                if (micro) {
                  const meta = MICRO_PROP_META[micro.spriteKey];
                  const flipX = micro.hVal % 2 === 1;
                  const jx = (propHash(tile.q + 11, tile.r + 3) % 7) - 3;
                  const jy = (propHash(tile.q + 7, tile.r + 17) % 5) - 2;
                  const size = meta.sizeBase + (micro.hVal % 5);
                  const baseY = tile.y + meta.sinkY + jy;
                  const cx = tile.x + jx;

                  items.push({
                    sortY: micro.blocking ? baseY - 1 : tile.y - 4,
                    sortX: cx,
                    key: `micro_${tile.k}`,
                    node: (
                      <g key={`micro_${tile.k}`} pointerEvents="none">
                        {/* Single soft contact shadow centered right under the sprite's exact base pixel */}
                        {micro.blocking && (
                          <ellipse
                            cx={cx + 2.5}
                            cy={baseY - 1.5}
                            rx={meta.shadowRx + 2.5}
                            ry={meta.shadowRy + 0.8}
                            fill="url(#castShadow)"
                          />
                        )}
                        <ellipse
                          cx={cx}
                          cy={baseY - 1.5}
                          rx={meta.shadowRx}
                          ry={meta.shadowRy}
                          fill="url(#groundAO)"
                          opacity={meta.shadowOpacity}
                        />
                        <SvgSprite
                          spriteKey={micro.spriteKey}
                          x={cx - size / 2}
                          y={baseY - size}
                          width={size}
                          height={size}
                          flipX={flipX}
                        />
                      </g>
                    ),
                  });
                }
              }

              // Faction-Specific Castles
              for (const castle of visibleCastles) {
                const k = hexKey(castle.q, castle.r);
                if (!exploredSet.has(k)) continue;
                const { x, y } = hexToPixel(castle.q, castle.r, HEX_SIZE);
                const flagColor = castle.ownerId ? playerColorById.get(castle.ownerId) || '#94A3B8' : '#78716C';
                const isMaxCastle = castle.buildings.includes('castle');
                const isCitadel = castle.buildings.includes('citadel');

                items.push({
                  sortY: y + 14.5,
                  sortX: x,
                  key: `castle_${castle.id}`,
                  node: (
                    <g
                      key={`castle_${castle.id}`}
                      onMouseEnter={() => setHoveredHex({ q: castle.q, r: castle.r })}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleHexClick(castle.q, castle.r);
                      }}
                      onContextMenu={(e) => handleHexContextMenu(e, castle.q, castle.r)}
                      className="cursor-pointer"
                    >
                      <ellipse cx={x + 6} cy={y + 17} rx="42" ry="11" fill="url(#castShadow)" />
                      <ellipse cx={x} cy={y + 17} rx="38" ry="8.8" fill="url(#groundAO)" />
                      <g filter={castle.faction === 'necropolis' && isMaxCastle ? 'url(#glowEmerald)' : undefined}>
                        <SvgSprite
                          spriteKey={`castle_${castle.faction}`}
                          x={x - (isMaxCastle ? 55 : 50)}
                          y={y + 19 - (isMaxCastle ? 99 : isCitadel ? 93 : 86)}
                          width={isMaxCastle ? 110 : 100}
                          height={isMaxCastle ? 99 : isCitadel ? 93 : 86}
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
                  ),
                });
              }

              // Adventure Map Structures, Mines, Resource Piles & Guards
              for (const obj of visibleObjects) {
                const k = hexKey(obj.q, obj.r);
                if (!exploredSet.has(k)) continue;
                const basePos = hexToPixel(obj.q, obj.r, HEX_SIZE);
                let x = basePos.x;
                let y = basePos.y;
                const ownerColor = obj.ownerId ? playerColorById.get(obj.ownerId) : null;
                const hasGuard = obj.guardedBy && obj.guardedBy.length > 0;

                // Visually pull dedicated guardian mobs closer to the mine, artifact, or resource they protect
                if (hasGuard && isPureGuardObject(obj) && obj.guardsObjectId) {
                  const guardedTarget = state.objects.find(
                    (o) => o.id === obj.guardsObjectId && !o.collected
                  );
                  if (guardedTarget) {
                    const targetPos = hexToPixel(guardedTarget.q, guardedTarget.r, HEX_SIZE);
                    const pull = guardedTarget.type.startsWith('mine_') ? 0.42 : 0.38;
                    x = basePos.x + (targetPos.x - basePos.x) * pull;
                    y = basePos.y + (targetPos.y - basePos.y) * pull;
                  }
                }

                items.push({
                  sortY: y + 14,
                  sortX: x,
                  key: `obj_${obj.id}`,
                  node: (
                    <g
                      key={`obj_${obj.id}`}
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
                          <ellipse cx={x + 3.5} cy={y + 13} rx="23" ry="6.2" fill="url(#castShadow)" />
                          <ellipse cx={x} cy={y + 13} rx="20" ry="5.2" fill="url(#groundAO)" />
                          <SvgSprite spriteKey="prop_mine" x={x - 28} y={y + 14 - 50} width={56} height={50} />
                          {/* Painted resource pile grounded right in front of the mine entrance showing what it produces */}
                          <ellipse cx={x - 8} cy={y + 15} rx="8.5" ry="2.8" fill="url(#groundAO)" />
                          <SvgSprite
                            spriteKey={mineResourceSpriteKey(obj.type)}
                            x={x - 19}
                            y={y + 16 - 22}
                            width={22}
                            height={22}
                          />
                          {ownerColor && (
                            <g>
                              <line x1={x + 12} y1={y - 8} x2={x + 12} y2={y - 28} stroke="#1C1917" strokeWidth="1.7" />
                              <path
                                d={`M${x + 12} ${y - 28} L${x + 25} ${y - 23} L${x + 12} ${y - 18} Z`}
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
                          <ellipse cx={x + 3.5} cy={y + 13} rx="19" ry="5.4" fill="url(#castShadow)" />
                          <ellipse cx={x} cy={y + 13} rx="16.5" ry="4.5" fill="url(#groundAO)" />
                          <SvgSprite spriteKey="prop_windmill" x={x - 28} y={y + 14 - 58} width={56} height={58} />
                        </g>
                      )}

                      {obj.type === 'water_wheel' && (
                        <g>
                          <ellipse cx={x + 3.5} cy={y + 14} rx="22" ry="6" fill="url(#castShadow)" />
                          <ellipse cx={x} cy={y + 14} rx="19" ry="5" fill="url(#groundAO)" />
                          <SvgSprite spriteKey="prop_waterwheel" x={x - 29} y={y + 15 - 58} width={58} height={58} />
                        </g>
                      )}

                      {obj.type === 'arena' && (
                        <g>
                          <ellipse cx={x + 4.5} cy={y + 13} rx="27" ry="7" fill="url(#castShadow)" />
                          <ellipse cx={x} cy={y + 13} rx="24" ry="5.8" fill="url(#groundAO)" />
                          <SvgSprite spriteKey="prop_arena" x={x - 31} y={y + 14 - 49} width={62} height={49} />
                          <text x={x} y={y + 22.5} textAnchor="middle" fontSize="7" fontWeight="700" fill="#FDE68A" stroke="#000" strokeWidth="2" paintOrder="stroke">
                            ARENA
                          </text>
                        </g>
                      )}

                      {obj.type === 'fountain_youth' && (
                        <g>
                          <ellipse cx={x + 3} cy={y + 12} rx="19" ry="5" fill="url(#castShadow)" />
                          <ellipse cx={x} cy={y + 12} rx="16" ry="4.2" fill="url(#groundAO)" />
                          <SvgSprite spriteKey="prop_fountain" x={x - 24} y={y + 13 - 42} width={48} height={42} />
                        </g>
                      )}

                      {obj.type === 'resource_pile' && !isPureGuardObject(obj) && (
                        <g>
                          <ellipse cx={x + 2} cy={y + 11} rx="13" ry="3.8" fill="url(#castShadow)" />
                          <ellipse cx={x} cy={y + 11} rx="11" ry="3.2" fill="url(#groundAO)" />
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
                            x={x - 17}
                            y={y + 12 - 32}
                            width={34}
                            height={32}
                          />
                        </g>
                      )}

                      {obj.type === 'treasure_chest' && (
                        <g>
                          <ellipse cx={x + 2} cy={y + 11} rx="12.5" ry="3.6" fill="url(#castShadow)" />
                          <ellipse cx={x} cy={y + 11} rx="10.5" ry="3.1" fill="url(#groundAO)" />
                          <SvgSprite spriteKey="prop_chest" x={x - 17} y={y + 12 - 30} width={34} height={30} />
                        </g>
                      )}

                      {obj.type === 'campfire' && (
                        <g>
                          <ellipse cx={x} cy={y + 11} rx="18" ry="5.8" fill="#F97316" opacity="0.2" />
                          <ellipse cx={x} cy={y + 11} rx="10.5" ry="3.4" fill="url(#groundAO)" />
                          <SvgSprite spriteKey="prop_campfire" x={x - 18} y={y + 12 - 34} width={36} height={34} />
                        </g>
                      )}

                      {obj.type === 'learning_stone' && (
                        <g>
                          <ellipse cx={x + 2.5} cy={y + 13} rx="14" ry="4.4" fill="url(#castShadow)" />
                          <ellipse cx={x} cy={y + 13} rx="11.5" ry="3.6" fill="url(#groundAO)" />
                          <SvgSprite spriteKey="prop_learning_stone" x={x - 21} y={y + 14 - 47} width={42} height={47} />
                        </g>
                      )}

                      {(obj.type === 'shrine_power' || obj.type === 'artifact_relic') && (() => {
                        const artDef = obj.type === 'artifact_relic' && obj.artifactId ? ARTIFACTS[obj.artifactId] : undefined;
                        const artSpriteKey =
                          obj.type === 'artifact_relic'
                            ? artDef?.spriteKey && SPRITE_REGISTRY[artDef.spriteKey]
                              ? artDef.spriteKey
                              : obj.artifactId && SPRITE_REGISTRY[`artifact_${obj.artifactId}`]
                              ? `artifact_${obj.artifactId}`
                              : 'prop_artifact_relic'
                            : 'prop_shrine';
                        return (
                          <g>
                            <ellipse cx={x + 2.5} cy={y + 12.5} rx={obj.type === 'artifact_relic' ? 13 : 15} ry="4.4" fill="url(#castShadow)" />
                            <ellipse cx={x} cy={y + 12.5} rx={obj.type === 'artifact_relic' ? 10.5 : 12.5} ry="3.8" fill="url(#groundAO)" />
                            {obj.type === 'artifact_relic' && (
                              <ellipse
                                cx={x}
                                cy={y + 9}
                                rx="14"
                                ry="7"
                                fill={
                                  artDef?.rarity === 'relic'
                                    ? '#FDE047'
                                    : artDef?.rarity === 'rare'
                                    ? '#60A5FA'
                                    : '#E5C25C'
                                }
                                opacity={artDef?.rarity === 'relic' ? 0.24 : 0.16}
                              />
                            )}
                            <SvgSprite
                              spriteKey={artSpriteKey}
                              filter={artDef?.tintFilter}
                              x={x - 21}
                              y={y + 14 - 42}
                              width={42}
                              height={42}
                            />
                          </g>
                        );
                      })()}

                      {hasGuard && obj.guardedBy && (() => {
                        const gTier = CREATURES[obj.guardedBy[0].creatureId]?.tier ?? 2;
                        const gSize = gTier >= 7 ? 54 : gTier >= 5 ? 49 : 44;
                        return (
                          <g>
                            <ellipse cx={x + 2.5} cy={y + 12} rx={gSize * 0.31} ry="4.2" fill="url(#castShadow)" />
                            <ellipse cx={x} cy={y + 12} rx={gSize * 0.27} ry="3.6" fill="url(#groundAO)" />
                            <SvgSprite
                              spriteKey={obj.guardedBy[0].creatureId}
                              x={x - gSize / 2}
                              y={y + 13 - gSize}
                              width={gSize}
                              height={gSize}
                            />
                            <rect x={x + 1} y={y + 3.5} width="23" height="11.5" rx="2" fill="#991B1B" stroke="#FDE047" strokeWidth="0.9" />
                            <text x={x + 12.5} y={y + 12.2} textAnchor="middle" fontSize="8" fontWeight="700" fill="#FFF">
                              {obj.guardedBy[0].count}
                            </text>
                          </g>
                        );
                      })()}
                    </g>
                  ),
                });
              }

              // Smoothly Sliding Mounted Heroes sorted with terrain so hills/trees/rocks properly overlap behind/in front!
              for (const hero of visibleHeroes) {
                const k = hexKey(hero.q, hero.r);
                if (!exploredSet.has(k) && hero.ownerId !== viewingPlayerId) continue;
                const basePos = hexToPixel(hero.q, hero.r, HEX_SIZE);
                const currAnimPos = heroAnimsRef.current.has(hero.id)
                  ? heroCurrPosRef.current.get(hero.id)
                  : undefined;
                const x = currAnimPos ? currAnimPos.x : basePos.x;
                const y = currAnimPos ? currAnimPos.y : basePos.y;
                const isSelected = hero.id === state.selectedHeroId;
                const color = playerColorById.get(hero.ownerId) || '#2F6CD6';
                const facing = heroFacingRef.current.get(hero.id)?.facing || 1;
                const isWalking =
                  heroAnimsRef.current.has(hero.id) ||
                  movingHeroIds.has(hero.id) ||
                  (isMarching && hero.id === state.selectedHeroId);

                items.push({
                  sortY: y + 15,
                  sortX: x,
                  key: `hero_${hero.id}`,
                  node: (
                    <g
                      key={`hero_${hero.id}`}
                      ref={(el) => {
                        if (el) heroGroupRefs.current.set(hero.id, el);
                        else heroGroupRefs.current.delete(hero.id);
                      }}
                      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}
                      onMouseEnter={() => setHoveredHex({ q: hero.q, r: hero.r })}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleHexClick(hero.q, hero.r);
                      }}
                      onContextMenu={(e) => handleHexContextMenu(e, hero.q, hero.r)}
                      filter={isSelected ? 'url(#glowGold)' : undefined}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <ellipse
                          cx={0}
                          cy={12.5}
                          rx="20"
                          ry="7.8"
                          fill="none"
                          stroke="#F8DC70"
                          strokeWidth="2.2"
                          className="animate-pulse-ring"
                        />
                      )}
                      <ellipse
                        cx={3.5}
                        cy={13.5}
                        rx="18"
                        ry="5.5"
                        fill="url(#castShadow)"
                        className={isWalking ? 'animate-shadow-breathe' : undefined}
                      />
                      <ellipse
                        cx={0}
                        cy={13}
                        rx="16"
                        ry="4.8"
                        fill="url(#groundAO)"
                        className={isWalking ? 'animate-shadow-breathe' : undefined}
                      />
                      <g>
                        <ArticulatedSvgSprite
                          spriteKey={hero.mountSkin || `hero_${hero.faction}`}
                          x={-27}
                          y={-40}
                          width={54}
                          height={54}
                          flipX={facing === -1}
                          mode={isWalking ? 'move' : 'idle'}
                        />
                        <g transform={`translate(${facing === -1 ? -12 : 12}, 0)`}>
                          <line x1={0} y1={-4} x2={0} y2={-35} stroke="#1C1917" strokeWidth="1.8" />
                          <path
                            d={facing === -1 ? 'M0 -35 L-14 -30 L0 -25 Z' : 'M0 -35 L14 -30 L0 -25 Z'}
                            fill={color}
                            stroke="#FDE047"
                            strokeWidth="0.85"
                            className={isWalking ? 'animate-flag-wave-fast' : 'animate-flag-wave'}
                          />
                        </g>
                      </g>
                      {hero.sleeping && (
                        <text
                          x={-16}
                          y={-22}
                          fontSize="11"
                          fontWeight="700"
                          fill="#93C5FD"
                          stroke="#000"
                          strokeWidth="2"
                          paintOrder="stroke"
                        >
                          Z
                        </text>
                      )}
                      <rect
                        x={-26}
                        y={14}
                        width="52"
                        height="12.5"
                        rx="2"
                        fill="#181009"
                        fillOpacity="0.94"
                        stroke={color}
                        strokeWidth="1"
                      />
                      <text x={0} y={23} textAnchor="middle" fontSize="8" fontWeight="700" fill="#FFF2CE">
                        {hero.name.split(' ')[0]} · {hero.level}
                      </text>
                    </g>
                  ),
                });
              }

              items.sort((a, b) => (a.sortY !== b.sortY ? a.sortY - b.sortY : a.sortX - b.sortX));
              return items.map((it) => it.node);
            })()}
          </g>

          {/* 3. Soft Feathered Fog-of-War Shroud (covers edges of tall mountains/trees cleanly) */}
          <g pointerEvents="none">
            {visibleTiles.map((tile) => {
              if (exploredSet.has(tile.k)) return null;
              return (
                <circle
                  key={`fog_${tile.k}`}
                  cx={tile.x}
                  cy={tile.y}
                  r={HEX_SIZE * 1.28}
                  fill="url(#shroudMist)"
                />
              );
            })}
          </g>

          {/* 3b. Opponent Movement Replay Overlay (strictly across explored tiles) */}
          {activeReplayStep && (() => {
            const { step, progress } = activeReplayStep;
            const fromPx = hexToPixel(step.fromQ, step.fromR, HEX_SIZE);
            const toPx = hexToPixel(step.toQ, step.toR, HEX_SIZE);
            const curX = fromPx.x + (toPx.x - fromPx.x) * progress;
            const curY = fromPx.y + (toPx.y - fromPx.y) * progress;
            const flip = toPx.x < fromPx.x;
            return (
              <g pointerEvents="none">
                <line
                  x1={fromPx.x}
                  y1={fromPx.y}
                  x2={toPx.x}
                  y2={toPx.y}
                  stroke={step.playerColor}
                  strokeWidth="3"
                  strokeDasharray="6 5"
                  strokeOpacity="0.85"
                />
                <g transform={`translate(${curX.toFixed(1)}, ${curY.toFixed(1)})`}>
                  <ellipse cx={0} cy={12.5} rx="22" ry="8.5" fill="none" stroke={step.playerColor} strokeWidth="2.4" />
                  <ArticulatedSvgSprite
                    spriteKey={step.mountSkin || `hero_order`}
                    x={-27}
                    y={-40}
                    width={54}
                    height={54}
                    flipX={flip}
                    mode="move"
                  />
                  <rect
                    x={-36}
                    y={-56}
                    width="72"
                    height="15"
                    rx="3"
                    fill="#140D07"
                    fillOpacity="0.94"
                    stroke={step.playerColor}
                    strokeWidth="1.2"
                  />
                  <text x={0} y={-45.5} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#FFF2CE">
                    {step.heroName.split(' ')[0]}
                  </text>
                </g>
              </g>
            );
          })()}

          {/* 3c. Adventure Spell Targeting Hint Ring */}
          {spellTargetMode && selectedHero && (() => {
            const hp = hexToPixel(selectedHero.q, selectedHero.r, HEX_SIZE);
            return (
              <g pointerEvents="none">
                <circle
                  cx={hp.x}
                  cy={hp.y}
                  r={spellTargetMode.maxRange * HEX_SIZE * 1.48}
                  fill="#38BDF8"
                  fillOpacity="0.06"
                  stroke="#7BC4FF"
                  strokeWidth="2.2"
                  strokeDasharray="10 6"
                />
              </g>
            );
          })()}

          {/* 4. Pathfinding Dots, Day Counter & Battle Swords */}
          {activePathToDraw?.map((step, i) => {
            const { x, y } = hexToPixel(step.q, step.r, HEX_SIZE);
            const isEnd = i === activePathToDraw.length - 1;
            const col = step.reachableNow ? '#4ADE80' : '#F87171';
            return isEnd ? (
              <g key={`p_${step.q}_${step.r}`} className="pointer-events-none">
                {targetIsAttack ? (
                  <g transform={`translate(${x}, ${y})`}>
                    <circle cx="0" cy="0" r={lockedTarget ? 14 : 12} fill="#7F1D1D" fillOpacity="0.68" stroke={lockedTarget ? '#FDE047' : '#FCA5A5'} strokeWidth={lockedTarget ? 2.4 : 1.8} />
                    <line x1="-6" y1="-6" x2="6" y2="6" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" />
                    <line x1="6" y1="-6" x2="-6" y2="6" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" />
                    <circle cx="0" cy="0" r="2.2" fill="#FFFFFF" />
                  </g>
                ) : (
                  <>
                    <circle cx={x} cy={y} r={lockedTarget ? 12.5 : 10.5} fill="rgba(0,0,0,0.52)" stroke={lockedTarget ? '#FDE047' : col} strokeWidth={lockedTarget ? 2.8 : 2.4} />
                    {step.dayNumber > 1 ? (
                      <text x={x} y={y + 3.5} textAnchor="middle" fontSize="10" fontWeight="800" fill={lockedTarget ? '#FDE047' : col}>
                        {step.dayNumber}d
                      </text>
                    ) : (
                      <>
                        <line x1={x - 5} y1={y - 5} x2={x + 5} y2={y + 5} stroke={lockedTarget ? '#FDE047' : col} strokeWidth="2.4" />
                        <line x1={x + 5} y1={y - 5} x2={x - 5} y2={y + 5} stroke={lockedTarget ? '#FDE047' : col} strokeWidth="2.4" />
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

          {/* 4A. Locked Target Reticle (always visible on top of sprites for any selected target, near or far) */}
          {lockedTarget && !isMarching && (() => {
            const { x, y } = hexToPixel(lockedTarget.q, lockedTarget.r, HEX_SIZE);
            const lk = hexKey(lockedTarget.q, lockedTarget.r);
            const objHere = objectByHex.get(lk);
            const heroHere = heroByHex.get(lk);
            const castleHere = castleByHex.get(lk);
            const isEnemyTarget = Boolean(
              (heroHere && heroHere.ownerId !== viewingPlayerId) ||
                objHere?.guardedBy?.length ||
                (castleHere &&
                  castleHere.ownerId !== viewingPlayerId &&
                  castleHere.garrison.some((s) => s !== null && s.count > 0))
            );
            const ringColor = isEnemyTarget ? '#F87171' : '#FDE047';
            return (
              <g transform={`translate(${x}, ${y})`} pointerEvents="none">
                <circle
                  cx="0"
                  cy="2"
                  r={HEX_SIZE * 0.62}
                  fill="none"
                  stroke="rgba(10,6,3,0.75)"
                  strokeWidth="4.4"
                  strokeDasharray="7 5"
                />
                <circle
                  cx="0"
                  cy="2"
                  r={HEX_SIZE * 0.62}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth="2.4"
                  strokeDasharray="7 5"
                />
                <circle cx="0" cy="2" r="3.2" fill={ringColor} stroke="#1C1917" strokeWidth="1.2" />
              </g>
            );
          })()}

          {/* 4B. Hoof Dust Trail */}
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

          {/* 5. Hoof Dust Trail (rendered inside unified 2.5D layer above) */}

          {/* 6. Floating Pickup / Event Notification */}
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
              <InspectSpriteThumb
                spriteKey={inspectInfo.spriteKey}
                alt={inspectInfo.title}
                filter={inspectInfo.spriteFilter}
              />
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
