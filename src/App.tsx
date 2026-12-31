import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Castle as CastleIcon,
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  Globe,
  Handshake,
  Hourglass,
  Home,
  Map as MapIcon,
  MessageSquareText,
  Monitor,
  ScrollText,
  Settings,
  Shield,
  Sparkles,
  Swords,
  User,
  Users,
  X,
} from 'lucide-react';
import { AdventureMap, type InspectData, type MapViewportRect } from './components/AdventureMap.tsx';
import { CastleScreen } from './components/CastleScreen.tsx';
import { CombatArena } from './components/CombatArena.tsx';
import { CreatureArt, HeroPortrait, HeroUiIcon, SvgSprite } from './components/CreatureArt.tsx';
import { HeroExchangeModal } from './components/HeroExchangeModal.tsx';
import { HeroScreen } from './components/HeroScreen.tsx';
import { KingdomOverviewModal } from './components/KingdomOverviewModal.tsx';
import { AdventureSpellbookModal } from './components/AdventureSpellbookModal.tsx';
import { MapInfoModal } from './components/MapInfoModal.tsx';
import { MapEditor } from './components/MapEditor.tsx';
import { Minimap } from './components/Minimap.tsx';
import { MultiplayerLobby } from './components/MultiplayerLobby.tsx';
import { ResourceBar } from './components/ResourceBar.tsx';
import { ScrollNoticeFrame } from './components/ScrollNoticeModal.tsx';
import { SaveLoadModal } from './components/SaveLoadModal.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';
import { SystemMenuModal } from './components/SystemMenuModal.tsx';
import { WeekRouletteModal } from './components/WeekRouletteModal.tsx';
import {
  CREATURES,
  DIFFICULTY_META,
  FACTION_CREATURES,
  FACTIONS,
  GAME_BRAND,
  getCreatureEffectiveDef,
  HERO_MOUNT_OPTIONS,
  HERO_PORTRAIT_OPTIONS,
  MAP_SIZE_PRESETS,
  type MapSizePresetId,
  PLAYER_COLORS,
  resolveScenarioById,
  RESOURCE_META,
  SCENARIO_CATALOG,
  SECONDARY_SKILLS,
  SPELLS,
  TAVERN_HERO_ROSTER,
} from './shared/gameData.ts';
import {
  autoResolveEntireCombat,
  buildCastleBuilding,
  buyWarMachine,
  closeFinishedCombat,
  createGameFromMap,
  createMicroPropBlocker,
  dismissTurnTransition,
  dismissWeekAnnouncement,
  endPlayerTurn,
  equipArtifactFromBackpack,
  exchangeHeroArmySlot,
  exchangeHeroArtifact,
  getActiveGuardForObject,
  getBlockedAdventureHexKeys,
  getCastleDailyIncome,
  interactAdjacentObject,
  isCombatTurnAiControlled,
  isMineFrontOrSide,
  isUnitAdjacentToEnemy,
  MAX_FIELD_HEROES,
  moveHeroArmySlot,
  moveHeroIntoCastleGarrison,
  moveHeroOnMap,
  moveHeroOutOfCastleGarrison,
  performCombatAction,
  recruitCastleCreature,
  recruitHeroFromTavern,
  resolveArenaChoice,
  resolveChestChoice,
  resolveDiplomacyChoice,
  resolveLevelUpChoice,
  splitHeroArmySlot,
  stepCombatAi,
  teachSpellBetweenHeroes,
  tradeResourceAtMarket,
  transferArmySlot,
  unequipArtifact,
  upgradeAllCastleStacks,
  upgradeArmyStack,
  upgradeCastleDwelling,
  visitWaterWell,
  castAdventureSpell,
} from './shared/gameEngine.ts';
import type {
  AdventureSpellId,
  AiReplayStep,
  BuildingId,
  GameDifficulty,
  CustomMapDefinition,
  FactionId,
  GameMode,
  GameState,
  HeroPortraitKey,
  OnlineRoomLobby,
  ResourceType,
  SkillLevel,
  WarMachineId,
} from './shared/gameTypes.ts';
import { findAdventurePath, getHexNeighbors, hexDistance } from './shared/hexMath.ts';
import {
  BATTLE_AI_STEP_MS,
  deleteSavedGameSlot,
  importSaveFromFile,
  listSavedGames,
  loadGameSettings,
  MOVE_STEP_MS,
  restoreSavedGame,
  saveGameByName,
  saveGameSettings,
  type GameSettings,
  type SavedGameSlot,
} from './utils/gameStorage.ts';
import { soundFx } from './utils/soundFx.ts';
import { preloadAllSprites } from './utils/spriteLoader.ts';

type AppScreen = 'menu' | 'setup' | 'bestiary' | 'online_lobby' | 'editor' | 'playing' | 'desktop_closed';

function getOrCreateClientId(): string {
  const key = 'homm3_client_id';
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const next = `cli_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(key, next);
    return next;
  } catch {
    return `cli_${Math.random().toString(36).slice(2, 10)}`;
  }
}

const PLAYER_COLOR_LABELS: Record<string, string> = {
  '#2F6CD6': 'Azul',
  '#C93434': 'Vermelho',
  '#26945A': 'Verde',
  '#D6951D': 'Ouro',
  '#7C3AED': 'Roxo',
  '#0891B2': 'Ciano',
  '#DB2777': 'Rosa',
  '#65A30D': 'Lima',
};

const MedievalFlagIcon: React.FC<{ color: string; active?: boolean; size?: 'sm' | 'md' }> = ({
  color,
  active = false,
  size = 'md',
}) => {
  const cls = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  return (
    <svg viewBox="0 0 24 24" className={`${cls} shrink-0`} aria-hidden="true">
      {/* Wooden/gold flagpole + finial */}
      <line
        x1="4.5"
        y1="3"
        x2="4.5"
        y2="21.5"
        stroke={active ? '#FFE699' : '#B89552'}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="4.5" cy="3" r="1.6" fill={active ? '#FFE699' : '#D4AF5A'} />
      {/* Waving medieval swallow-tail pennant */}
      <path
        d="M5.5 4.6 Q11 3.3 15.5 5 L21 4.6 L18 9.2 L21 13.8 L15.5 13.4 Q11 11.7 5.5 13.6 Z"
        fill={color}
        stroke={active ? '#FFF5D1' : 'rgba(0,0,0,0.55)'}
        strokeWidth={active ? '1.3' : '0.9'}
        strokeLinejoin="round"
      />
      {/* Subtle sunlit top fold highlight */}
      <path
        d="M6.4 5.9 Q11 4.9 15.2 6.2 L18.7 5.9"
        fill="none"
        stroke="rgba(255,255,255,0.38)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Tiny gold center trim chevron */}
      <path
        d="M7.5 9.1 L13.8 9.1"
        fill="none"
        stroke="rgba(255,232,163,0.45)"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
    </svg>
  );
};

export default function App() {
  // Start on classic HoMM3 Title Menu so users get the authentic experience immediately
  const [screen, setScreen] = useState<AppScreen>('menu');
  const [maps, setMaps] = useState<CustomMapDefinition[]>([]);
  const [setupMode, setSetupMode] = useState<'solo' | 'hotseat'>('solo');
  const [selectedMapId, setSelectedMapId] = useState<string>(SCENARIO_CATALOG[0].id);
  const [sizeFilter, setSizeFilter] = useState<MapSizePresetId>('small');
  const DEFAULT_SLOT_FACTIONS: FactionId[] = [
    'order',
    'necropolis',
    'arcane',
    'rampart',
    'celestial',
    'cinder',
    'inferno',
    'dungeon',
  ];
  const DEFAULT_SLOT_MOUNTS: string[] = [
    'knight_royal_paladin',
    'knight_death_rider',
    'knight_frost_arcane',
    'knight_emerald_warden',
    'hero_celestial',
    'hero_cinder',
    'knight_hellknight',
    'knight_drake_overlord',
  ];
  const [playerCount, setPlayerCount] = useState<number>(2);
  const [playerSlots, setPlayerSlots] = useState<
    {
      name: string;
      color: string;
      faction: FactionId;
      portrait: HeroPortraitKey;
      mountSkin: string;
      control: 'human' | 'ai';
    }[]
  >(() =>
    DEFAULT_SLOT_FACTIONS.map((f, idx) => ({
      name: FACTIONS[f].defaultHeroName,
      color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
      faction: f,
      portrait: FACTIONS[f].defaultPortrait,
      mountSkin: DEFAULT_SLOT_MOUNTS[idx] || `hero_${f}`,
      control: idx === 0 ? 'human' : 'ai',
    }))
  );
  const updatePlayerSlot = (
    idx: number,
    patch: Partial<{
      name: string;
      color: string;
      faction: FactionId;
      portrait: HeroPortraitKey;
      mountSkin: string;
      control: 'human' | 'ai';
    }>
  ) => {
    setPlayerSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };
  const setPlayerSlotColor = (idx: number, chosenColor: string) => {
    setPlayerSlots((prev) => {
      const currentColor = prev[idx]?.color;
      if (!currentColor || currentColor === chosenColor) return prev;
      return prev.map((s, i) => {
        if (i === idx) return { ...s, color: chosenColor };
        if (s.color === chosenColor) return { ...s, color: currentColor };
        return s;
      });
    });
  };
  const applyModePreset = (nextMode: 'solo' | 'hotseat') => {
    setSetupMode(nextMode);
    setPlayerSlots((prev) =>
      prev.map((s, idx) => ({
        ...s,
        control: nextMode === 'solo' ? (idx === 0 ? 'human' : 'ai') : 'human',
      }))
    );
  };
  const [bestiaryFaction, setBestiaryFaction] = useState<FactionId>('order');
  const [bestiaryShowUpgraded, setBestiaryShowUpgraded] = useState<boolean>(false);

  const [gameState, setGameState] = useState<GameState | null>(null);
  const [openCastleId, setOpenCastleId] = useState<string | null>(null);
  const [openHeroId, setOpenHeroId] = useState<string | null>(null);
  const [exchangeHeroPair, setExchangeHeroPair] = useState<{ a: string; b: string } | null>(null);
  const [heroScrollOffset, setHeroScrollOffset] = useState(0);
  const [cityScrollOffset, setCityScrollOffset] = useState(0);
  const [setupDifficulty, setSetupDifficulty] = useState<GameDifficulty>('normal');
  const [kingdomOverviewOpen, setKingdomOverviewOpen] = useState(false);
  const [mapInfoOpen, setMapInfoOpen] = useState(false);
  const [spellbookOpen, setSpellbookOpen] = useState(false);
  const [pendingSpellCast, setPendingSpellCast] = useState<{
    spellId: AdventureSpellId;
    maxRange: number;
    spellName: string;
  } | null>(null);
  const [replayQueue, setReplayQueue] = useState<AiReplayStep[]>([]);
  const [replayProgress, setReplayProgress] = useState(0);
  const lastReplayRef = useRef<AiReplayStep[] | undefined>(undefined);
  const [inspectedInfo, setInspectedInfo] = useState<InspectData | null>(null);
  const [showGrid] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [systemMenuOpen, setSystemMenuOpen] = useState(false);
  const [saveLoadMode, setSaveLoadMode] = useState<'save' | 'load' | null>(null);
  const [gameSettings, setGameSettings] = useState<GameSettings>(() => loadGameSettings());
  const [savedSlots, setSavedSlots] = useState<SavedGameSlot[]>(() => listSavedGames());
  const [menuBgErr, setMenuBgErr] = useState(false);
  const [viewportRect, setViewportRect] = useState<MapViewportRect | null>(null);
  const [focusHex, setFocusHex] = useState<{ q: number; r: number; nonce: number; instant?: boolean } | null>(null);
  const [marchState, setMarchState] = useState<{
    heroId: string;
    route: { q: number; r: number }[];
    goal?: { q: number; r: number };
  } | null>(null);
  const pendingMeetHeroRef = useRef<{ heroId: string; targetHeroId: string } | null>(null);
  const pendingObjectRef = useRef<{ heroId: string; objectId: string } | null>(null);
  const pendingWellRef = useRef<{ heroId: string; q: number; r: number } | null>(null);
  const pendingMineRef = useRef<{ heroId: string; q: number; r: number } | null>(null);
  const clearPendingActions = useCallback(() => {
    pendingMeetHeroRef.current = null;
    pendingObjectRef.current = null;
    pendingWellRef.current = null;
    pendingMineRef.current = null;
  }, []);
  const prevInCombatRef = useRef(false);
  const prevCastleIdRef = useRef<string | null>(null);
  const prevLevelUpRef = useRef(false);
  const prevCombatFxIdRef = useRef<string | null>(null);
  const prevEventIdRef = useRef<string | null>(null);

  // Trigger opponent movement replay when a new lastTurnReplay arrives after ending turn
  useEffect(() => {
    const steps = gameState?.lastTurnReplay;
    if (!steps || steps === lastReplayRef.current) return;
    lastReplayRef.current = steps;
    if (steps.length > 0 && !gameState?.combat) {
      setReplayQueue(steps);
      setReplayProgress(0);
      setFocusHex({ q: steps[0].fromQ, r: steps[0].fromR, nonce: Date.now() });
    }
  }, [gameState?.lastTurnReplay, gameState?.combat]);

  useEffect(() => {
    if (replayQueue.length === 0) return;
    const step = replayQueue[0];
    const duration = 520;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setReplayProgress(t);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setReplayQueue((prev) => {
          const rest = prev.slice(1);
          if (rest.length > 0) {
            setFocusHex({ q: rest[0].fromQ, r: rest[0].fromR, nonce: Date.now() });
          }
          return rest;
        });
        setReplayProgress(0);
      }
    };
    setFocusHex({ q: step.toQ, r: step.toR, nonce: Date.now() });
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [replayQueue]);

  // Online WebSocket State
  const clientIdRef = useRef<string>(getOrCreateClientId());
  const wsRef = useRef<WebSocket | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [onlineLobby, setOnlineLobby] = useState<OnlineRoomLobby | null>(null);
  const [wsError, setWsError] = useState<string | null>(null);

  const refreshMaps = useCallback(async () => {
    try {
      const res = await fetch('/api/maps');
      if (res.ok) {
        const data = (await res.json()) as { maps: CustomMapDefinition[] };
        if (Array.isArray(data.maps)) setMaps(data.maps);
      }
    } catch {
      // fallback to built-in maps
    }
  }, []);

  useEffect(() => {
    refreshMaps();
    preloadAllSprites();
  }, [refreshMaps]);

  const ensureWebSocket = useCallback(() => {
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;
    ws.onopen = () => {
      setWsConnected(true);
      setWsError(null);
    };
    ws.onclose = () => setWsConnected(false);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as {
          type: string;
          lobby?: OnlineRoomLobby;
          state?: GameState;
          error?: string;
        };
        if (msg.type === 'room:joined' || msg.type === 'room:lobby') {
          if (msg.lobby) setOnlineLobby(msg.lobby);
          setWsError(null);
        } else if (msg.type === 'room:error') {
          setWsError(msg.error || 'Erro de conexão.');
        } else if (msg.type === 'game:state' && msg.state) {
          setGameState(msg.state);
          setScreen('playing');
        }
      } catch {
        // ignore
      }
    };
  }, []);

  useEffect(() => {
    if (screen === 'online_lobby') ensureWebSocket();
  }, [screen, ensureWebSocket]);

  // Sync persisted audio mute & 0-10 volume levels to sound engine
  useEffect(() => {
    soundFx.muted = gameSettings.muted;
    soundFx.masterVolume = gameSettings.masterVolume;
    soundFx.musicVolume = gameSettings.musicVolume;
    soundFx.sfxVolume = gameSettings.sfxVolume;
    soundFx.updateGains();
  }, [gameSettings.muted, gameSettings.masterVolume, gameSettings.musicVolume, gameSettings.sfxVolume]);

  // Unlock Web Audio autoplay on first user gesture
  useEffect(() => {
    const unlockAudio = () => {
      soundFx.unlock();
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  // Switch medieval soundtrack dynamically based on screen/context:
  // - desktop_closed -> silence
  // - playing + combat -> "chamado para a batalha" war horn + driving medieval battle theme
  // - playing + inside a city -> calm medieval sanctuary theme
  // - playing on adventure map -> noble medieval exploration theme
  // - menu / setup / lobby / editor -> soft medieval harp ambiance
  const inCombatActive = Boolean(gameState?.combat);
  const inTownActive = Boolean(openCastleId);
  useEffect(() => {
    if (screen === 'desktop_closed') {
      soundFx.stopMusic();
      return;
    }
    if (screen === 'playing') {
      if (inCombatActive) {
        soundFx.setMusicTrack('battle');
      } else if (inTownActive) {
        soundFx.setMusicTrack('town');
      } else {
        soundFx.setMusicTrack('map');
      }
      return;
    }
    soundFx.setMusicTrack('menu');
  }, [screen, inCombatActive, inTownActive]);

  // Play castle gate chime when entering a city
  useEffect(() => {
    if (screen === 'playing' && openCastleId && openCastleId !== prevCastleIdRef.current) {
      soundFx.playCastleEnter();
    }
    prevCastleIdRef.current = openCastleId;
  }, [screen, openCastleId]);

  // Play fanfare when a hero levels up
  const hasLevelUpModal = Boolean(gameState?.pendingLevelUp);
  useEffect(() => {
    if (hasLevelUpModal && !prevLevelUpRef.current) {
      soundFx.playLevelUp();
    }
    prevLevelUpRef.current = hasLevelUpModal;
  }, [hasLevelUpModal]);

  // Reset Info Panel back to the Day Summary whenever a new day starts
  useEffect(() => {
    setInspectedInfo(null);
  }, [gameState?.month, gameState?.week, gameState?.day]);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    soundFx.muted = next.muted;
    soundFx.masterVolume = next.masterVolume;
    soundFx.musicVolume = next.musicVolume;
    soundFx.sfxVolume = next.sfxVolume;
    soundFx.updateGains();
    setGameSettings(next);
    saveGameSettings(next);
  }, []);

  const handleSaveGameByName = useCallback(
    (rawName: string, overwriteSlotId?: string) => {
      if (!gameState) return { ok: false, error: 'Nenhuma partida ativa para salvar.' };
      if (gameState.mode === 'online') {
        return { ok: false, error: 'Partidas online são salvas no servidor.' };
      }
      const res = saveGameByName(rawName, gameState, overwriteSlotId);
      setSavedSlots(res.slots);
      return { ok: res.ok, error: res.error, replaced: res.replaced, slot: res.slot };
    },
    [gameState]
  );

  const handleImportSaveFile = useCallback(async (file: File) => {
    const res = await importSaveFromFile(file);
    setSavedSlots(res.slots);
    return { ok: res.ok, error: res.error, slot: res.slot };
  }, []);

  const handleLoadSavedGame = useCallback((slot: SavedGameSlot) => {
    const restored = restoreSavedGame(slot);
    if (!restored) return false;
    setMarchState(null);
    setOpenCastleId(null);
    setOpenHeroId(null);
    setGameState(restored);
    setScreen('playing');
    const firstHero = restored.heroes.find((h) => h.id === restored.selectedHeroId) || restored.heroes[0];
    if (firstHero) {
      setFocusHex({ q: firstHero.q, r: firstHero.r, nonce: Date.now(), instant: true });
    }
    return true;
  }, []);

  const handleDeleteSavedGame = useCallback((slotId: string) => {
    setSavedSlots(deleteSavedGameSlot(slotId));
  }, []);

  const handleExitDesktop = useCallback(() => {
    setMarchState(null);
    setOpenCastleId(null);
    setOpenHeroId(null);
    setSettingsOpen(false);
    setSystemMenuOpen(false);
    setGameState(null);
    setScreen('desktop_closed');
    try {
      window.close();
    } catch {
      // Browser may block closing tabs not opened by script
    }
  }, []);

  // Auto-step AI units in combat during Solo/Hotseat respecting battle speed setting
  useEffect(() => {
    if (!gameState || gameState.mode === 'online') return;
    if (!gameState.combat || gameState.combat.status !== 'active') return;
    if (!isCombatTurnAiControlled(gameState)) return;

    const timer = setTimeout(() => {
      setGameState((prev) => (prev ? stepCombatAi(prev) : prev));
    }, BATTLE_AI_STEP_MS[gameSettings.battleSpeed]);
    return () => clearTimeout(timer);
  }, [gameState, gameSettings.battleSpeed]);

  const sendWs = (payload: unknown) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const startLocalGame = (mode: GameMode, mapObj?: CustomMapDefinition) => {
    const map =
      mapObj ||
      resolveScenarioById(selectedMapId) ||
      maps.find((m) => m.id === selectedMapId) ||
      resolveScenarioById(SCENARIO_CATALOG[0].id)!;
    const activeConfigs = playerSlots.slice(0, playerCount).map((s, slot) => {
      const fMeta = FACTIONS[s.faction];
      const baseName = s.name.trim() || fMeta.defaultHeroName;
      return {
        slot,
        name: s.control === 'ai' ? `${baseName} (IA)` : baseName,
        color: s.color,
        faction: s.faction,
        control: s.control,
        portrait: s.portrait,
        mountSkin: s.mountSkin,
      };
    });
    if (!activeConfigs.some((c) => c.control === 'human')) {
      activeConfigs[0].control = 'human';
      activeConfigs[0].name = playerSlots[0].name.trim() || FACTIONS[playerSlots[0].faction].defaultHeroName;
    }
    const effectiveMode: GameMode =
      mode === 'online'
        ? 'online'
        : activeConfigs.filter((c) => c.control === 'human').length > 1
        ? 'hotseat'
        : 'solo';
    const state = createGameFromMap(map, effectiveMode, activeConfigs, setupDifficulty);
    setGameState(state);
    setOpenCastleId(null);
    setOpenHeroId(null);
    setMarchState(null);
    setPendingSpellCast(null);
    setReplayQueue([]);
    lastReplayRef.current = state.lastTurnReplay;
    const startPlayer = state.players[state.activePlayerIndex] || state.players[0];
    const firstHero =
      state.heroes.find((h) => h.ownerId === startPlayer.id) || state.heroes[0];
    if (firstHero) setFocusHex({ q: firstHero.q, r: firstHero.r, nonce: Date.now(), instant: true });
    setScreen('playing');
    soundFx.playTurnStart();
  };

  const handleSaveCustomMap = async (map: CustomMapDefinition) => {
    try {
      const res = await fetch('/api/maps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(map),
      });
      if (res.ok) {
        const data = (await res.json()) as { maps: CustomMapDefinition[]; map: CustomMapDefinition };
        setMaps(data.maps);
        setSelectedMapId(data.map.id);
      }
    } catch {
      setMaps((prev) => [map, ...prev.filter((m) => m.id !== map.id)]);
    }
  };

  const handleDeleteCustomMap = async (mapId: string) => {
    try {
      const res = await fetch(`/api/maps/${mapId}`, { method: 'DELETE' });
      if (res.ok) {
        const data = (await res.json()) as { maps: CustomMapDefinition[] };
        setMaps(data.maps);
      }
    } catch {
      // ignore
    }
  };

  const activePlayer = gameState ? gameState.players[gameState.activePlayerIndex] : null;
  const viewingPlayerId = useMemo(() => {
    if (!gameState) return '';
    if (gameState.mode === 'online') return clientIdRef.current;
    if (gameState.mode === 'hotseat') return activePlayer?.id || gameState.players[0].id;
    const firstHuman = gameState.players.find((p) => p.control === 'human');
    return firstHuman ? firstHuman.id : gameState.players[0].id;
  }, [gameState, activePlayer]);

  const viewingPlayer =
    gameState?.players.find((p) => p.id === viewingPlayerId) || gameState?.players[0] || null;

  const canControlActiveTurn = Boolean(
    gameState &&
      activePlayer &&
      !gameState.winnerId &&
      !gameState.turnTransitionPlayerId &&
      activePlayer.id === viewingPlayerId &&
      activePlayer.control === 'human'
  );

  const dispatchGameAction = (
    localUpdater: (prev: GameState) => GameState,
    wsActionPayload: Record<string, unknown>
  ) => {
    if (!gameState) return;
    if (gameState.mode === 'online') {
      sendWs({ type: 'game:action', action: wsActionPayload });
    } else {
      setGameState((prev) => (prev ? localUpdater(prev) : prev));
    }
  };

  const selectedHero = useMemo(
    () => gameState?.heroes.find((h) => h.id === gameState.selectedHeroId) || null,
    [gameState]
  );

  const openCastle = useMemo(
    () => gameState?.castles.find((c) => c.id === openCastleId) || null,
    [gameState, openCastleId]
  );

  const openHero = useMemo(
    () => gameState?.heroes.find((h) => h.id === openHeroId) || null,
    [gameState, openHeroId]
  );

  const visitingHeroAtOpenCastle = useMemo(() => {
    if (!gameState || !openCastle) return null;
    return (
      gameState.heroes.find(
        (h) =>
          !h.garrisonedInCastleId &&
          h.q === openCastle.q &&
          h.r === openCastle.r &&
          h.ownerId === openCastle.ownerId
      ) || null
    );
  }, [gameState, openCastle]);

  const garrisonHeroAtOpenCastle = useMemo(() => {
    if (!gameState || !openCastle || !openCastle.garrisonHeroId) return null;
    return (
      gameState.heroes.find(
        (h) => h.id === openCastle.garrisonHeroId && h.ownerId === openCastle.ownerId
      ) || null
    );
  }, [gameState, openCastle]);

  const exchangeHeroA = useMemo(
    () => (exchangeHeroPair && gameState ? gameState.heroes.find((h) => h.id === exchangeHeroPair.a) || null : null),
    [gameState, exchangeHeroPair]
  );
  const exchangeHeroB = useMemo(
    () => (exchangeHeroPair && gameState ? gameState.heroes.find((h) => h.id === exchangeHeroPair.b) || null : null),
    [gameState, exchangeHeroPair]
  );

  // Stop marching when entering combat (battle horn fanfare + music start via setMusicTrack('battle'))
  useEffect(() => {
    const inCombat = Boolean(gameState?.combat);
    if (inCombat && !prevInCombatRef.current) {
      setMarchState(null);
    }
    prevInCombatRef.current = inCombat;
  }, [gameState?.combat]);

  // Trigger reactive combat sound effects for AI & special events (morale/luck/siege/chain/fireball)
  useEffect(() => {
    const fx = gameState?.combat?.lastVisualEvent;
    if (!fx) {
      prevCombatFxIdRef.current = null;
      return;
    }
    if (prevCombatFxIdRef.current === fx.id) return;
    prevCombatFxIdRef.current = fx.id;

    if (fx.kind === 'morale') soundFx.playMorale();
    else if (fx.kind === 'luck') soundFx.playLuck();
    else if (fx.kind === 'siege_wall') soundFx.playSiegeHit();
    else if (fx.kind === 'chain') soundFx.playLightning();
    else if (fx.kind === 'fireball') soundFx.playFireball();
    else if (fx.kind === 'tower') soundFx.playBowShot();
    else if (fx.kind === 'ranged' && gameState?.combat && isCombatTurnAiControlled(gameState)) {
      soundFx.playBowShot();
    }
  }, [gameState?.combat?.lastVisualEvent, gameState]);

  // Trigger pickup / mine capture sounds from latest event log entry
  useEffect(() => {
    const latest = gameState?.eventLog[0];
    if (!latest) return;
    if (prevEventIdRef.current === null) {
      prevEventIdRef.current = latest.id;
      return;
    }
    if (prevEventIdRef.current === latest.id) return;
    prevEventIdRef.current = latest.id;
    const text = latest.text.toLowerCase();
    if (text.includes('capturou') || text.includes('reivindicou') || text.includes('mina')) {
      soundFx.playMineCapture();
    } else if (text.includes('baú') || text.includes('artefato') || text.includes('relíquia')) {
      soundFx.playTreasure();
    } else if (text.includes('coletou') || text.includes('encontrou')) {
      soundFx.playGold();
    } else if (text.includes('subiu') || text.includes('nível')) {
      soundFx.playLevelUp();
    }
  }, [gameState?.eventLog]);

  // Animated step-by-step Hero Gallop on local Adventure Map
  useEffect(() => {
    if (!marchState || !gameState || gameState.mode === 'online') return;
    if (
      gameState.combat ||
      gameState.pendingChest ||
      gameState.pendingArena ||
      gameState.pendingLevelUp ||
      gameState.pendingDiplomacy ||
      gameState.winnerId ||
      gameState.turnTransitionPlayerId ||
      gameState.weekAnnouncement ||
      openCastleId ||
      openHeroId ||
      exchangeHeroPair ||
      settingsOpen ||
      systemMenuOpen ||
      marchState.route.length === 0
    ) {
      setMarchState(null);
      return;
    }

    const timer = setTimeout(() => {
      const [nextStep, ...rest] = marchState.route;
      const beforeHero = gameState.heroes.find((h) => h.id === marchState.heroId);
      if (!beforeHero) {
        pendingMeetHeroRef.current = null;
        setMarchState(null);
        return;
      }

      soundFx.playGallop();
      const updated = moveHeroOnMap(
        gameState,
        viewingPlayerId,
        marchState.heroId,
        nextStep.q,
        nextStep.r,
        marchState.goal
      );
      setGameState(updated);

      const afterHero = updated.heroes.find((h) => h.id === marchState.heroId);
      const moved =
        afterHero && (afterHero.q !== beforeHero.q || afterHero.r !== beforeHero.r);
      const interrupted = Boolean(
        updated.combat ||
          updated.pendingChest ||
          updated.pendingArena ||
          updated.pendingLevelUp ||
          updated.pendingDiplomacy ||
          updated.winnerId
      );

      if (!moved || interrupted || rest.length === 0 || (afterHero && afterHero.movement <= 0.05)) {
        const meet = pendingMeetHeroRef.current;
        const pObj = pendingObjectRef.current;
        const pWell = pendingWellRef.current;
        const pMine = pendingMineRef.current;
        const arrivedAtEnd = moved && !interrupted && rest.length === 0 && Boolean(afterHero);

        clearPendingActions();
        setMarchState(null);

        if (meet && !interrupted && afterHero && meet.heroId === afterHero.id) {
          const targetH = updated.heroes.find((h) => h.id === meet.targetHeroId && !h.garrisonedInCastleId);
          if (targetH && hexDistance(afterHero.q, afterHero.r, targetH.q, targetH.r) <= 1) {
            setExchangeHeroPair({ a: afterHero.id, b: targetH.id });
          }
        } else if (arrivedAtEnd && pObj && afterHero && pObj.heroId === afterHero.id) {
          const targetObj = updated.objects.find((o) => !o.collected && o.id === pObj.objectId);
          if (targetObj && hexDistance(afterHero.q, afterHero.r, targetObj.q, targetObj.r) <= 1) {
            setGameState(interactAdjacentObject(updated, viewingPlayerId, afterHero.id, pObj.objectId));
          }
        } else if (arrivedAtEnd && pWell && afterHero && pWell.heroId === afterHero.id) {
          if (hexDistance(afterHero.q, afterHero.r, pWell.q, pWell.r) <= 1) {
            setGameState(visitWaterWell(updated, viewingPlayerId, afterHero.id, pWell.q, pWell.r));
          }
        } else if (arrivedAtEnd && pMine && afterHero && pMine.heroId === afterHero.id) {
          if (isMineFrontOrSide(afterHero.q, afterHero.r, pMine.q, pMine.r) && afterHero.movement > 0.05) {
            setGameState(moveHeroOnMap(updated, viewingPlayerId, afterHero.id, pMine.q, pMine.r));
          }
        } else if (moved && !interrupted && afterHero && !afterHero.garrisonedInCastleId) {
          const arrivedCastle = updated.castles.find(
            (c) => c.ownerId === viewingPlayerId && c.q === afterHero.q && c.r === afterHero.r
          );
          if (arrivedCastle) {
            setOpenCastleId(arrivedCastle.id);
          }
        }
      } else {
        setMarchState({ heroId: marchState.heroId, route: rest, goal: marchState.goal });
      }
    }, MOVE_STEP_MS[gameSettings.moveSpeed]);

    return () => clearTimeout(timer);
  }, [marchState, gameState, viewingPlayerId, openCastleId, openHeroId, exchangeHeroPair, settingsOpen, systemMenuOpen, gameSettings.moveSpeed, clearPendingActions]);

  // Keyboard WASD / Arrow walking + E for End Turn
  useEffect(() => {
    if (
      screen !== 'playing' ||
      !gameState ||
      gameState.combat ||
      gameState.pendingChest ||
      gameState.pendingArena ||
      gameState.pendingLevelUp ||
      gameState.pendingDiplomacy ||
      gameState.turnTransitionPlayerId ||
      gameState.weekAnnouncement ||
      openCastleId ||
      openHeroId ||
      settingsOpen ||
      systemMenuOpen
    ) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (e.key === 'e' || e.key === 'E') {
        if (canControlActiveTurn) {
          soundFx.playTurnStart();
          dispatchGameAction((prev) => endPlayerTurn(prev, viewingPlayerId), { kind: 'endTurn' });
        }
        return;
      }

      const hero = gameState.heroes.find((h) => h.id === gameState.selectedHeroId);
      if (!hero || hero.ownerId !== viewingPlayerId) return;

      let dq = 0;
      let dr = 0;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') dq = 1;
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') dq = -1;
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') dr = -1;
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') dr = 1;
      else return;

      e.preventDefault();
      const targetQ = Math.max(0, Math.min(gameState.width - 1, hero.q + dq));
      const targetR = Math.max(0, Math.min(gameState.height - 1, hero.r + dr));
      if (targetQ === hero.q && targetR === hero.r) return;

      soundFx.playStep();
      if (gameState.mode === 'online') {
        dispatchGameAction(
          (prev) => moveHeroOnMap(prev, viewingPlayerId, hero.id, targetQ, targetR),
          { kind: 'moveHero', heroId: hero.id, q: targetQ, r: targetR }
        );
      } else {
        const updated = moveHeroOnMap(gameState, viewingPlayerId, hero.id, targetQ, targetR);
        setGameState(updated);
        const afterHero = updated.heroes.find((h) => h.id === hero.id);
        const moved = afterHero && (afterHero.q !== hero.q || afterHero.r !== hero.r);
        const interrupted = Boolean(
          updated.combat ||
            updated.pendingChest ||
            updated.pendingArena ||
            updated.pendingLevelUp ||
            updated.pendingDiplomacy ||
            updated.winnerId
        );
        if (moved && !interrupted && afterHero && !afterHero.garrisonedInCastleId) {
          const arrivedCastle = updated.castles.find(
            (c) => c.ownerId === viewingPlayerId && c.q === afterHero.q && c.r === afterHero.r
          );
          if (arrivedCastle) {
            setOpenCastleId(arrivedCastle.id);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, gameState, openCastleId, openHeroId, viewingPlayerId, canControlActiveTurn]);

  // ============================================================================
  // RENDER: CLASSIC HoMM3 ADVENTURE MAP PLAYING SCREEN
  // ============================================================================
  if (screen === 'playing' && gameState && viewingPlayer) {
    const ownedCastles = gameState.castles.filter((c) => c.ownerId === viewingPlayer.id);
    const ownedHeroes = gameState.heroes.filter((h) => h.ownerId === viewingPlayer.id);
    const fieldHeroes = ownedHeroes.filter((h) => !h.garrisonedInCastleId);
    const fieldHeroCount = fieldHeroes.length;
    const castleIncome = ownedCastles.reduce((sum, c) => sum + getCastleDailyIncome(c), 0);
    const mineIncome = {
      gold: 0,
      wood: 0,
      ore: 0,
      mercury: 0,
      sulfur: 0,
      crystal: 0,
      gems: 0,
    };
    let ownedMineCount = 0;
    for (const o of gameState.objects) {
      if (o.collected || o.ownerId !== viewingPlayer.id) continue;
      if (o.type === 'mine_gold') { mineIncome.gold += 1000; ownedMineCount++; }
      else if (o.type === 'mine_wood') { mineIncome.wood += 2; ownedMineCount++; }
      else if (o.type === 'mine_ore') { mineIncome.ore += 2; ownedMineCount++; }
      else if (o.type === 'mine_mercury') { mineIncome.mercury += 1; ownedMineCount++; }
      else if (o.type === 'mine_sulfur') { mineIncome.sulfur += 1; ownedMineCount++; }
      else if (o.type === 'mine_crystal') { mineIncome.crystal += 1; ownedMineCount++; }
      else if (o.type === 'mine_gems') { mineIncome.gems += 1; ownedMineCount++; }
    }
    const dailyIncome = castleIncome + mineIncome.gold;

    const MAX_VISIBLE_SIDE = 5;
    const maxHeroOffset = Math.max(0, ownedHeroes.length - MAX_VISIBLE_SIDE);
    const safeHeroOffset = Math.min(heroScrollOffset, maxHeroOffset);
    const visibleHeroesList = ownedHeroes.slice(safeHeroOffset, safeHeroOffset + MAX_VISIBLE_SIDE);

    const maxCityOffset = Math.max(0, ownedCastles.length - MAX_VISIBLE_SIDE);
    const safeCityOffset = Math.min(cityScrollOffset, maxCityOffset);
    const visibleCitiesList = ownedCastles.slice(safeCityOffset, safeCityOffset + MAX_VISIBLE_SIDE);
    const sidebarAccent = activePlayer?.color || '#8F1512';
    const rubyBtnBg = `linear-gradient(155deg, rgba(255,255,255,0.12) 0%, transparent 42%), linear-gradient(180deg, color-mix(in srgb, ${sidebarAccent} 84%, #2B0705) 0%, color-mix(in srgb, ${sidebarAccent} 62%, #190403) 56%, color-mix(in srgb, ${sidebarAccent} 40%, #100202) 100%)`;
    const leatherPanelBg =
      'radial-gradient(ellipse at 30% 25%, rgba(92,56,30,0.45) 0%, transparent 60%), linear-gradient(165deg, #3A2313 0%, #2B190D 52%, #1F1108 100%)';

    const selectHeroItem = (h: (typeof ownedHeroes)[number], allowOpenIfSame = false) => {
      const isGarrisoned = Boolean(h.garrisonedInCastleId);
      if (isGarrisoned && h.garrisonedInCastleId) {
        if (allowOpenIfSame) setOpenCastleId(h.garrisonedInCastleId);
        return;
      }
      setFocusHex({ q: h.q, r: h.r, nonce: Date.now() });
      if (allowOpenIfSame && h.id === selectedHero?.id) {
        setOpenHeroId(h.id);
      } else {
        dispatchGameAction(
          (prev) => ({ ...prev, selectedHeroId: h.id }),
          { kind: 'selectHero', heroId: h.id }
        );
      }
    };

    const navigateHero = (dir: -1 | 1) => {
      if (ownedHeroes.length === 0) return;
      const curIdx = ownedHeroes.findIndex((h) => h.id === selectedHero?.id);
      const nextIdx =
        curIdx < 0 ? 0 : Math.max(0, Math.min(ownedHeroes.length - 1, curIdx + dir));
      if (nextIdx < safeHeroOffset) {
        setHeroScrollOffset(nextIdx);
      } else if (nextIdx >= safeHeroOffset + MAX_VISIBLE_SIDE) {
        setHeroScrollOffset(nextIdx - MAX_VISIBLE_SIDE + 1);
      } else if (curIdx === nextIdx && ownedHeroes.length > MAX_VISIBLE_SIDE) {
        setHeroScrollOffset(Math.max(0, Math.min(maxHeroOffset, safeHeroOffset + dir)));
      }
      const target = ownedHeroes[nextIdx];
      if (target && !target.garrisonedInCastleId) {
        selectHeroItem(target, false);
      }
    };

    const navigateCity = (dir: -1 | 1) => {
      if (ownedCastles.length === 0) return;
      const curIdx = openCastleId ? ownedCastles.findIndex((c) => c.id === openCastleId) : -1;
      if (curIdx >= 0) {
        const nextIdx = Math.max(0, Math.min(ownedCastles.length - 1, curIdx + dir));
        if (nextIdx < safeCityOffset) setCityScrollOffset(nextIdx);
        else if (nextIdx >= safeCityOffset + MAX_VISIBLE_SIDE) {
          setCityScrollOffset(nextIdx - MAX_VISIBLE_SIDE + 1);
        }
        setOpenCastleId(ownedCastles[nextIdx].id);
      } else {
        setCityScrollOffset(Math.max(0, Math.min(maxCityOffset, safeCityOffset + dir)));
      }
    };

    const cycleNextHero = () => {
      if (ownedHeroes.length === 0) return;
      const idx = ownedHeroes.findIndex((h) => h.id === selectedHero?.id);
      const next = ownedHeroes[(idx + 1) % ownedHeroes.length];
      setFocusHex({ q: next.q, r: next.r, nonce: Date.now() });
      dispatchGameAction(
        (prev) => ({ ...prev, selectedHeroId: next.id }),
        { kind: 'selectHero', heroId: next.id }
      );
    };

    return (
      <div className="h-screen w-screen flex bg-[#120C07] text-[#F2E6C9] overflow-hidden p-1.5 gap-1.5">
        {/* LEFT COLUMN: Framed Adventure Map + Classic 7-Resource Bottom Bar */}
        <div className="flex-1 min-w-0 flex flex-col homm-frame-border overflow-hidden">
          <div className="flex-1 min-h-0">
            <AdventureMap
              state={gameState}
              viewingPlayerId={viewingPlayerId}
              canControlActiveTurn={canControlActiveTurn}
              showGrid={showGrid}
              isMarching={Boolean(marchState)}
              marchGoal={marchState?.goal ?? null}
              plannedRoute={marchState?.route}
              onCancelMarch={() => {
                clearPendingActions();
                setMarchState(null);
              }}
              focusHex={focusHex}
              onViewportChange={setViewportRect}
              onSelectHero={(heroId) => {
                const targetHero = gameState.heroes.find((h) => h.id === heroId);
                if (targetHero) setFocusHex({ q: targetHero.q, r: targetHero.r, nonce: Date.now() });
                dispatchGameAction(
                  (prev) => ({ ...prev, selectedHeroId: heroId }),
                  { kind: 'selectHero', heroId }
                );
              }}
              onMoveHero={(heroId, q, r) => {
                clearPendingActions();
                if (gameState.mode === 'online') {
                  soundFx.playGallop();
                  dispatchGameAction(
                    (prev) => moveHeroOnMap(prev, viewingPlayerId, heroId, q, r),
                    { kind: 'moveHero', heroId, q, r }
                  );
                  return;
                }
                const hero = gameState.heroes.find((h) => h.id === heroId);
                if (!hero || hero.ownerId !== viewingPlayerId || !canControlActiveTurn) return;
                const blocked = getBlockedAdventureHexKeys(gameState, heroId);
                const microBlocker = createMicroPropBlocker(gameState);

                // If clicking a mine from the north (rear side), route to its best front/side hex and auto-claim on arrival
                const mineAtTarget = gameState.objects.find(
                  (o) => !o.collected && o.type.startsWith('mine_') && o.q === q && o.r === r
                );
                if (mineAtTarget && hero.r < mineAtTarget.r && !getActiveGuardForObject(gameState, mineAtTarget.id)) {
                  const adjTiles = getHexNeighbors(mineAtTarget.q, mineAtTarget.r, gameState.width, gameState.height).filter(
                    (n) => n.r >= mineAtTarget.r && !blocked.has(`${n.q},${n.r}`)
                  );
                  let bestPath: { q: number; r: number }[] | null = null;
                  let bestCost = Infinity;
                  for (const adj of adjTiles) {
                    const adjRes = findAdventurePath(
                      hero.q,
                      hero.r,
                      adj.q,
                      adj.r,
                      gameState.width,
                      gameState.height,
                      gameState.tiles,
                      blocked,
                      true,
                      microBlocker
                    );
                    if (adjRes && adjRes.path.length > 0 && adjRes.totalCost < bestCost) {
                      bestCost = adjRes.totalCost;
                      bestPath = adjRes.path.map((s) => ({ q: s.q, r: s.r }));
                    }
                  }
                  if (bestPath && bestPath.length > 0) {
                    pendingMineRef.current = { heroId, q: mineAtTarget.q, r: mineAtTarget.r };
                    setMarchState({ heroId, route: bestPath, goal: { q: mineAtTarget.q, r: mineAtTarget.r } });
                    return;
                  }
                }

                const result = findAdventurePath(
                  hero.q,
                  hero.r,
                  q,
                  r,
                  gameState.width,
                  gameState.height,
                  gameState.tiles,
                  blocked,
                  true,
                  microBlocker
                );
                if (!result || result.path.length === 0) return;
                if (result.path.length === 1) {
                  setMarchState(null);
                  soundFx.playGallop();
                  const updated = moveHeroOnMap(gameState, viewingPlayerId, heroId, q, r);
                  setGameState(updated);
                  const afterHero = updated.heroes.find((h) => h.id === heroId);
                  const moved = afterHero && (afterHero.q !== hero.q || afterHero.r !== hero.r);
                  const interrupted = Boolean(
                    updated.combat ||
                      updated.pendingChest ||
                      updated.pendingArena ||
                      updated.pendingLevelUp ||
                      updated.pendingDiplomacy ||
                      updated.winnerId
                  );
                  if (moved && !interrupted && afterHero && !afterHero.garrisonedInCastleId) {
                    const arrivedCastle = updated.castles.find(
                      (c) => c.ownerId === viewingPlayerId && c.q === afterHero.q && c.r === afterHero.r
                    );
                    if (arrivedCastle) {
                      setOpenCastleId(arrivedCastle.id);
                    }
                  }
                } else {
                  setMarchState({
                    heroId,
                    route: result.path.map((s) => ({ q: s.q, r: s.r })),
                    goal: { q, r },
                  });
                }
              }}
              onOpenCastle={(castleId) => {
                pendingMeetHeroRef.current = null;
                setMarchState(null);
                setOpenCastleId(castleId);
              }}
              onOpenHero={(heroId) => {
                pendingMeetHeroRef.current = null;
                setMarchState(null);
                setOpenHeroId(heroId);
              }}
              onMeetFriendlyHero={(heroAId, heroBId) => {
                const heroA = gameState.heroes.find((h) => h.id === heroAId && h.ownerId === viewingPlayerId);
                const heroB = gameState.heroes.find((h) => h.id === heroBId && h.ownerId === viewingPlayerId);
                if (!heroA || !heroB || heroA.id === heroB.id) return;
                if (hexDistance(heroA.q, heroA.r, heroB.q, heroB.r) <= 1) {
                  pendingMeetHeroRef.current = null;
                  setMarchState(null);
                  setExchangeHeroPair({ a: heroA.id, b: heroB.id });
                  return;
                }
                if (gameState.mode === 'online' || heroA.movement <= 0.05) {
                  setFocusHex({ q: heroB.q, r: heroB.r, nonce: Date.now() });
                  dispatchGameAction(
                    (prev) => ({ ...prev, selectedHeroId: heroB.id }),
                    { kind: 'selectHero', heroId: heroB.id }
                  );
                  return;
                }
                const blocked = getBlockedAdventureHexKeys(gameState, heroA.id);
                const microBlocker = createMicroPropBlocker(gameState);
                const adjTiles = getHexNeighbors(heroB.q, heroB.r, gameState.width, gameState.height).filter(
                  (n) => !blocked.has(`${n.q},${n.r}`)
                );
                let bestPath: { q: number; r: number }[] | null = null;
                let bestCost = Infinity;
                for (const adj of adjTiles) {
                  const res = findAdventurePath(
                    heroA.q,
                    heroA.r,
                    adj.q,
                    adj.r,
                    gameState.width,
                    gameState.height,
                    gameState.tiles,
                    blocked,
                    true,
                    microBlocker
                  );
                  if (res && res.path.length > 0 && res.totalCost < bestCost) {
                    bestCost = res.totalCost;
                    bestPath = res.path.map((s) => ({ q: s.q, r: s.r }));
                  }
                }
                if (bestPath && bestPath.length > 0) {
                  pendingMeetHeroRef.current = { heroId: heroA.id, targetHeroId: heroB.id };
                  setMarchState({ heroId: heroA.id, route: bestPath, goal: bestPath[bestPath.length - 1] });
                } else {
                  setFocusHex({ q: heroB.q, r: heroB.r, nonce: Date.now() });
                  dispatchGameAction(
                    (prev) => ({ ...prev, selectedHeroId: heroB.id }),
                    { kind: 'selectHero', heroId: heroB.id }
                  );
                }
              }}
              onInteractObject={(heroId, objectId) => {
                clearPendingActions();
                const hero = gameState.heroes.find((h) => h.id === heroId && h.ownerId === viewingPlayerId);
                const obj = gameState.objects.find((o) => !o.collected && o.id === objectId);
                if (!hero || !obj) return;
                if (hexDistance(hero.q, hero.r, obj.q, obj.r) <= 1 || gameState.mode === 'online') {
                  setMarchState(null);
                  dispatchGameAction(
                    (prev) => interactAdjacentObject(prev, viewingPlayerId, heroId, objectId),
                    { kind: 'interactObject', heroId, objectId }
                  );
                  return;
                }
                const blocked = getBlockedAdventureHexKeys(gameState, hero.id);
                const microBlocker = createMicroPropBlocker(gameState);
                const adjTiles = getHexNeighbors(obj.q, obj.r, gameState.width, gameState.height).filter(
                  (n) => !blocked.has(`${n.q},${n.r}`)
                );
                let bestPath: { q: number; r: number }[] | null = null;
                let bestCost = Infinity;
                for (const adj of adjTiles) {
                  const res = findAdventurePath(
                    hero.q,
                    hero.r,
                    adj.q,
                    adj.r,
                    gameState.width,
                    gameState.height,
                    gameState.tiles,
                    blocked,
                    true,
                    microBlocker
                  );
                  if (res && res.path.length > 0 && res.totalCost < bestCost) {
                    bestCost = res.totalCost;
                    bestPath = res.path.map((s) => ({ q: s.q, r: s.r }));
                  }
                }
                if (bestPath && bestPath.length > 0) {
                  pendingObjectRef.current = { heroId, objectId };
                  setMarchState({ heroId, route: bestPath, goal: { q: obj.q, r: obj.r } });
                }
              }}
              onVisitWell={(heroId, q, r) => {
                clearPendingActions();
                const hero = gameState.heroes.find((h) => h.id === heroId && h.ownerId === viewingPlayerId);
                if (!hero) return;
                if (hexDistance(hero.q, hero.r, q, r) <= 1 || gameState.mode === 'online') {
                  setMarchState(null);
                  dispatchGameAction(
                    (prev) => visitWaterWell(prev, viewingPlayerId, heroId, q, r),
                    { kind: 'visitWell', heroId, q, r }
                  );
                  return;
                }
                const blocked = getBlockedAdventureHexKeys(gameState, hero.id);
                const microBlocker = createMicroPropBlocker(gameState);
                const adjTiles = getHexNeighbors(q, r, gameState.width, gameState.height).filter(
                  (n) => !blocked.has(`${n.q},${n.r}`)
                );
                let bestPath: { q: number; r: number }[] | null = null;
                let bestCost = Infinity;
                for (const adj of adjTiles) {
                  const res = findAdventurePath(
                    hero.q,
                    hero.r,
                    adj.q,
                    adj.r,
                    gameState.width,
                    gameState.height,
                    gameState.tiles,
                    blocked,
                    true,
                    microBlocker
                  );
                  if (res && res.path.length > 0 && res.totalCost < bestCost) {
                    bestCost = res.totalCost;
                    bestPath = res.path.map((s) => ({ q: s.q, r: s.r }));
                  }
                }
                if (bestPath && bestPath.length > 0) {
                  pendingWellRef.current = { heroId, q, r };
                  setMarchState({ heroId, route: bestPath, goal: { q, r } });
                }
              }}
              spellTargetMode={pendingSpellCast}
              onCastSpellAtHex={(q, r) => {
                if (!pendingSpellCast || !selectedHero) return;
                const sp = pendingSpellCast;
                setPendingSpellCast(null);
                dispatchGameAction(
                  (prev) => castAdventureSpell(prev, viewingPlayerId, selectedHero.id, sp.spellId, { q, r }),
                  { kind: 'castAdventureSpell', heroId: selectedHero.id, spellId: sp.spellId, q, r }
                );
              }}
              activeReplayStep={
                replayQueue.length > 0
                  ? { step: replayQueue[0], progress: replayProgress }
                  : null
              }
              onSelectInspectInfo={(info) => setInspectedInfo(info)}
            />

            {/* Floating Spell Target Mode Banner */}
            {pendingSpellCast && (
              <div className="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 z-30 homm-panel border-2 border-[#7BC4FF] bg-[#0F1B2E]/95 px-4 py-2 flex items-center gap-3 shadow-2xl">
                <BookOpen className="w-4 h-4 text-[#7BC4FF] shrink-0" />
                <span className="text-xs font-display text-[#E8F4FF]">
                  <strong>{pendingSpellCast.spellName}</strong>: clique em um hexágono explorado livre (até {pendingSpellCast.maxRange})
                </span>
                <button
                  type="button"
                  onClick={() => setPendingSpellCast(null)}
                  className="homm-btn px-2.5 py-0.5 text-[11px] cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            )}

            {/* Floating Opponent Movement Replay Banner */}
            {replayQueue.length > 0 && (
              <div className="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 z-30 homm-panel border-2 border-[#F5D677] bg-[#1C1209]/95 px-4 py-2 flex items-center gap-3 shadow-2xl">
                <span
                  className="w-3.5 h-3.5 border border-[#FFF2CE] shrink-0"
                  style={{ backgroundColor: replayQueue[0].playerColor }}
                />
                <span className="text-xs font-display text-[#F8E7BD]">
                  Movendo: <strong>{replayQueue[0].heroName}</strong> ({replayQueue[0].playerName}) ·{' '}
                  <span className="text-[#E5C25C] font-mono-nums">restam {replayQueue.length}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setReplayQueue([]);
                    setReplayProgress(0);
                  }}
                  className="homm-btn-gold px-2.5 py-0.5 text-[11px] cursor-pointer"
                >
                  Pular
                </button>
              </div>
            )}
          </div>

          <ResourceBar
            resources={viewingPlayer.resources}
            day={gameState.day}
            week={gameState.week}
            month={gameState.month}
            income={dailyIncome}
          />
        </div>

        {/* RIGHT SIDEBAR: Classic HoMM3 Gilded Leather & Crimson Command Column */}
        <aside
          className="w-[248px] shrink-0 flex flex-col overflow-hidden select-none border-l-2 border-[#C9A045] shadow-[-4px_0_16px_rgba(0,0,0,0.75)]"
          style={{ background: leatherPanelBg }}
        >
          {/* 1. Ornate Compass Minimap (click to open zoomed interactive view) */}
          <div className="shrink-0">
            <Minimap
              state={gameState}
              viewingPlayerId={viewingPlayerId}
              viewportRect={viewportRect}
              frameColor={sidebarAccent}
              onPanToHex={(q, r) => setFocusHex({ q, r, nonce: Date.now() })}
              onSelectCastle={(id) => {
                if (ownedCastles.some((c) => c.id === id)) setOpenCastleId(id);
              }}
              onSelectHero={(id) => {
                const targetHero = ownedHeroes.find((h) => h.id === id);
                if (targetHero) {
                  setFocusHex({ q: targetHero.q, r: targetHero.r, nonce: Date.now() });
                  dispatchGameAction(
                    (prev) => ({ ...prev, selectedHeroId: id }),
                    { kind: 'selectHero', heroId: id }
                  );
                }
              }}
            />
          </div>

          {/* 2. Flanking Bars: Heroes (LEFT) + Embossed Command Box (CENTER) + Cities (RIGHT) */}
          <div className="shrink-0 flex items-stretch border-b-2 border-[#C9A045] bg-[#1E1108]">
            {/* LEFT: Vertical Heroes 5-slot bar */}
            <div
              className="w-[50px] shrink-0 flex flex-col border-r-2 border-[#C9A045] bg-[#24150B]"
              title={`Heróis em campo: ${fieldHeroCount}/${MAX_FIELD_HEROES}`}
            >
              <button
                type="button"
                disabled={
                  ownedHeroes.length <= 1 ||
                  (safeHeroOffset === 0 &&
                    ownedHeroes.findIndex((h) => h.id === selectedHero?.id) <= 0)
                }
                onClick={() => navigateHero(-1)}
                className="w-full h-[14px] flex items-center justify-center bg-gradient-to-b from-[#49301B] to-[#26160B] border-b border-[#8E6A30] hover:brightness-125 cursor-pointer disabled:opacity-40"
                title="Herói anterior"
                aria-label="Herói anterior"
              >
                <ChevronUp className="w-3 h-3 text-[#C9A86A]" />
              </button>
              <div className="flex flex-col">
                {Array.from({ length: MAX_VISIBLE_SIDE }).map((_, idx) => {
                  const h = visibleHeroesList[idx];
                  if (!h) {
                    return (
                      <div
                        key={`sh_empty_${idx}`}
                        className="w-full h-[36px] border-b border-[#6C4D24]/85 bg-[#2A190D] shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)]"
                      />
                    );
                  }
                  const sel = h.id === selectedHero?.id;
                  const isGarrisoned = Boolean(h.garrisonedInCastleId);
                  const movePct = Math.max(0, Math.min(100, (h.movement / Math.max(1, h.maxMovement)) * 100));
                  const manaPct = Math.max(0, Math.min(100, (h.mana / Math.max(1, h.maxMana)) * 100));
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => selectHeroItem(h, true)}
                      title={`${h.name} (Nv.${h.level})${
                        isGarrisoned
                          ? ' · Na Guarnição (clique para abrir cidade)'
                          : ` · Mov ${h.movement.toFixed(0)}/${h.maxMovement} · MP ${h.mana}`
                      }`}
                      className={`w-full h-[36px] px-[2px] py-[2px] flex items-center justify-between gap-[2px] border-b cursor-pointer relative transition-[filter] hover:brightness-110 ${
                        sel && !isGarrisoned
                          ? 'border-[#FFE066] bg-[#3E2410] shadow-[inset_0_0_0_1px_#FFE066]'
                          : 'border-[#7E5D30] bg-[#1F1209]'
                      }`}
                    >
                      <div className="w-[4px] h-[30px] bg-black border border-[#4E381B] flex flex-col justify-end overflow-hidden shrink-0">
                        <div className="w-full bg-[#1CE82B]" style={{ height: `${movePct}%` }} />
                      </div>
                      <HeroPortrait portrait={h.portrait} name={h.name} sizeClass="w-[30px] h-[30px] shrink-0" />
                      <div className="w-[4px] h-[30px] bg-black border border-[#4E381B] flex flex-col justify-end overflow-hidden shrink-0">
                        <div className="w-full bg-[#254BFF]" style={{ height: `${manaPct}%` }} />
                      </div>
                      {isGarrisoned && (
                        <CastleIcon className="w-2.5 h-2.5 text-amber-300 absolute bottom-[2px] right-[6px] drop-shadow" />
                      )}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={
                  ownedHeroes.length <= 1 ||
                  (safeHeroOffset >= maxHeroOffset &&
                    ownedHeroes.findIndex((h) => h.id === selectedHero?.id) >= ownedHeroes.length - 1)
                }
                onClick={() => navigateHero(1)}
                className="w-full h-[14px] flex items-center justify-center bg-gradient-to-b from-[#3A2413] to-[#211208] border-t border-[#8E6A30] hover:brightness-125 cursor-pointer disabled:opacity-40"
                title="Próximo herói"
                aria-label="Próximo herói"
              >
                <ChevronDown className="w-3 h-3 text-[#C9A86A]" />
              </button>
            </div>

            {/* CENTER: Embossed Crimson/Player-Color Command Grid (6 active + 2 empty reserved + Hourglass) */}
            <div className="flex-1 min-w-0 p-[4px] flex flex-col gap-[3px] bg-gradient-to-b from-[#2A170B] via-[#1C0F07] to-[#241309]">
              <div className="grid grid-cols-2 gap-[3px] flex-1">
                <button
                  type="button"
                  disabled={!selectedHero}
                  onClick={() => {
                    if (selectedHero) setOpenHeroId(selectedHero.id);
                  }}
                  style={{ background: rubyBtnBg }}
                  className="min-h-[34px] border border-[#C79E46] shadow-[inset_0_1px_0_rgba(255,232,165,0.4),inset_0_-2px_3px_rgba(0,0,0,0.7),0_1px_2px_rgba(0,0,0,0.8)] flex items-center justify-center cursor-pointer hover:brightness-125 active:brightness-90 disabled:opacity-40"
                  title="Ficha do Herói"
                  aria-label="Ficha do Herói"
                >
                  <User className="w-5 h-5 text-[#F2D17B] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                </button>

                <button
                  type="button"
                  onClick={() => setKingdomOverviewOpen(true)}
                  style={{ background: rubyBtnBg }}
                  className="min-h-[34px] border border-[#C79E46] shadow-[inset_0_1px_0_rgba(255,232,165,0.4),inset_0_-2px_3px_rgba(0,0,0,0.7),0_1px_2px_rgba(0,0,0,0.8)] flex items-center justify-center cursor-pointer hover:brightness-125 active:brightness-90"
                  title="Castelo — Panorama do Reino"
                  aria-label="Castelo — Panorama do Reino"
                >
                  <CastleIcon className="w-5 h-5 text-[#F2D17B] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                </button>

                <button
                  type="button"
                  disabled={!selectedHero}
                  onClick={() => setSpellbookOpen(true)}
                  style={{ background: rubyBtnBg }}
                  className="min-h-[34px] border border-[#C79E46] shadow-[inset_0_1px_0_rgba(255,232,165,0.4),inset_0_-2px_3px_rgba(0,0,0,0.7),0_1px_2px_rgba(0,0,0,0.8)] flex items-center justify-center cursor-pointer hover:brightness-125 active:brightness-90 disabled:opacity-40"
                  title="Livro de Magias de Aventura"
                  aria-label="Livro de Magias de Aventura"
                >
                  <BookOpen className="w-5 h-5 text-[#F6DE97] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                </button>

                <button
                  type="button"
                  onClick={() => setMapInfoOpen(true)}
                  style={{ background: rubyBtnBg }}
                  className="min-h-[34px] border border-[#C79E46] shadow-[inset_0_1px_0_rgba(255,232,165,0.4),inset_0_-2px_3px_rgba(0,0,0,0.7),0_1px_2px_rgba(0,0,0,0.8)] flex items-center justify-center cursor-pointer hover:brightness-125 active:brightness-90"
                  title="Informações do Mapa"
                  aria-label="Informações do Mapa"
                >
                  <Globe className="w-5 h-5 text-[#E8CF8C] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                </button>

                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  style={{ background: rubyBtnBg }}
                  className="min-h-[34px] border border-[#C79E46] shadow-[inset_0_1px_0_rgba(255,232,165,0.4),inset_0_-2px_3px_rgba(0,0,0,0.7),0_1px_2px_rgba(0,0,0,0.8)] flex items-center justify-center cursor-pointer hover:brightness-125 active:brightness-90"
                  title="Configurações"
                  aria-label="Configurações"
                >
                  <Settings className="w-5 h-5 text-[#E8C563] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                </button>

                <button
                  type="button"
                  onClick={() => setSystemMenuOpen(true)}
                  style={{ background: rubyBtnBg }}
                  className="min-h-[34px] border border-[#C79E46] shadow-[inset_0_1px_0_rgba(255,232,165,0.4),inset_0_-2px_3px_rgba(0,0,0,0.7),0_1px_2px_rgba(0,0,0,0.8)] flex items-center justify-center cursor-pointer hover:brightness-125 active:brightness-90"
                  title="Menu do Jogo (Salvar, Carregar, Tela Inicial, Sair)"
                  aria-label="Menu do Jogo"
                >
                  <Home className="w-5 h-5 text-[#EBD9AE] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                </button>

                {/* Reserved empty buttons (no icons) */}
                <button
                  type="button"
                  onClick={() => {}}
                  style={{ background: rubyBtnBg }}
                  className="min-h-[34px] border border-[#9E7C35] shadow-[inset_0_1px_0_rgba(255,232,165,0.2),inset_0_-2px_3px_rgba(0,0,0,0.7)] cursor-default opacity-80"
                  title="Em breve"
                  aria-label="Comando reservado 1"
                />

                <button
                  type="button"
                  onClick={() => {}}
                  style={{ background: rubyBtnBg }}
                  className="min-h-[34px] border border-[#9E7C35] shadow-[inset_0_1px_0_rgba(255,232,165,0.2),inset_0_-2px_3px_rgba(0,0,0,0.7)] cursor-default opacity-80"
                  title="Em breve"
                  aria-label="Comando reservado 2"
                />
              </div>

              {/* Full-width bottom Hourglass (End Turn) button */}
              <button
                type="button"
                disabled={!canControlActiveTurn}
                onClick={() => {
                  setMarchState(null);
                  setPendingSpellCast(null);
                  soundFx.playTurnStart();
                  dispatchGameAction(
                    (prev) => endPlayerTurn(prev, viewingPlayerId),
                    { kind: 'endTurn' }
                  );
                }}
                style={{ background: rubyBtnBg }}
                className="w-full h-[36px] border border-[#D4AA4A] shadow-[inset_0_1px_0_rgba(255,236,175,0.48),inset_0_-2px_4px_rgba(0,0,0,0.75),0_1px_2px_rgba(0,0,0,0.85)] flex items-center justify-center cursor-pointer hover:brightness-125 active:brightness-90 disabled:opacity-45 shrink-0"
                title={canControlActiveTurn ? 'Finalizar Turno (E)' : 'Turno do Oponente...'}
                aria-label={canControlActiveTurn ? 'Finalizar Turno (E)' : 'Turno do Oponente'}
              >
                <Hourglass className="w-5 h-5 text-[#F6DA7B] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" />
              </button>
            </div>

            {/* RIGHT: Vertical Cities 5-slot bar */}
            <div
              className="w-[50px] shrink-0 flex flex-col border-l-2 border-[#C9A045] bg-[#24150B]"
              title={`Cidades: ${ownedCastles.length}`}
            >
              <button
                type="button"
                disabled={ownedCastles.length <= MAX_VISIBLE_SIDE && !openCastleId}
                onClick={() => navigateCity(-1)}
                className="w-full h-[14px] flex items-center justify-center bg-gradient-to-b from-[#49301B] to-[#26160B] border-b border-[#8E6A30] hover:brightness-125 cursor-pointer disabled:opacity-40"
                title="Cidade anterior"
                aria-label="Cidade anterior"
              >
                <ChevronUp className="w-3 h-3 text-[#C9A86A]" />
              </button>
              <div className="flex flex-col">
                {Array.from({ length: MAX_VISIBLE_SIDE }).map((_, idx) => {
                  const c = visibleCitiesList[idx];
                  if (!c) {
                    return (
                      <div
                        key={`sc_empty_${idx}`}
                        className="w-full h-[36px] border-b border-[#6C4D24]/85 bg-[#2A190D] shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)]"
                      />
                    );
                  }
                  const isOpen = openCastleId === c.id;
                  const hasGarrisonHero = Boolean(c.garrisonHeroId);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setOpenCastleId(c.id)}
                      title={`${c.name} · ${FACTIONS[c.faction].name}${
                        !c.builtToday ? ' · Pode construir hoje' : ''
                      }${hasGarrisonHero ? ' · Herói na guarnição' : ''}`}
                      className={`w-full h-[36px] flex items-center justify-center border-b cursor-pointer relative hover:brightness-115 ${
                        isOpen
                          ? 'border-[#FFE066] shadow-[inset_0_0_0_1px_#FFE066]'
                          : 'border-[#7E5D30]'
                      }`}
                      style={{
                        background:
                          'radial-gradient(circle at 50% 62%, #8F3318 0%, #3E150B 58%, #150A06 100%)',
                      }}
                    >
                      <CastleIcon
                        className="w-6 h-6 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
                        style={{ color: FACTIONS[c.faction].accentColor || '#F4CE52' }}
                      />
                      {!c.builtToday && (
                        <span className="absolute top-[2px] right-[2px] w-1.5 h-1.5 rounded-full bg-amber-300 border border-black" />
                      )}
                      {hasGarrisonHero && (
                        <span
                          className="absolute bottom-[2px] right-[2px] w-1.5 h-1.5 rounded-full bg-sky-400 border border-black"
                          title="Herói na guarnição"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={ownedCastles.length <= MAX_VISIBLE_SIDE && !openCastleId}
                onClick={() => navigateCity(1)}
                className="w-full h-[14px] flex items-center justify-center bg-gradient-to-b from-[#3A2413] to-[#211208] border-t border-[#8E6A30] hover:brightness-125 cursor-pointer disabled:opacity-40"
                title="Próxima cidade"
                aria-label="Próxima cidade"
              >
                <ChevronDown className="w-3 h-3 text-[#C9A86A]" />
              </button>
            </div>
          </div>

          {/* 3. Ornate Gold-Cornered Info / Selected Hero Leather Panel */}
          <div className="shrink-0 relative border-b-2 border-[#C9A045] p-2" style={{ background: leatherPanelBg }}>
            {/* Ornate gold corner brackets matching classic HoMM3 frame */}
            <svg viewBox="0 0 24 24" className="w-5 h-5 absolute top-[1px] left-[1px] pointer-events-none" aria-hidden="true">
              <path d="M1 22 L1 1 L22 1" fill="none" stroke="#E0B852" strokeWidth="2" />
              <path d="M4 14 C4 7 7 4 14 4" fill="none" stroke="#F6DC87" strokeWidth="1.2" />
              <circle cx="5" cy="5" r="1.5" fill="#F0CA60" />
            </svg>
            <svg viewBox="0 0 24 24" className="w-5 h-5 absolute top-[1px] right-[1px] -scale-x-100 pointer-events-none" aria-hidden="true">
              <path d="M1 22 L1 1 L22 1" fill="none" stroke="#E0B852" strokeWidth="2" />
              <path d="M4 14 C4 7 7 4 14 4" fill="none" stroke="#F6DC87" strokeWidth="1.2" />
              <circle cx="5" cy="5" r="1.5" fill="#F0CA60" />
            </svg>
            <svg viewBox="0 0 24 24" className="w-5 h-5 absolute bottom-[1px] left-[1px] -scale-y-100 pointer-events-none" aria-hidden="true">
              <path d="M1 22 L1 1 L22 1" fill="none" stroke="#E0B852" strokeWidth="2" />
              <path d="M4 14 C4 7 7 4 14 4" fill="none" stroke="#F6DC87" strokeWidth="1.2" />
              <circle cx="5" cy="5" r="1.5" fill="#F0CA60" />
            </svg>
            <svg viewBox="0 0 24 24" className="w-5 h-5 absolute bottom-[1px] right-[1px] -scale-x-100 -scale-y-100 pointer-events-none" aria-hidden="true">
              <path d="M1 22 L1 1 L22 1" fill="none" stroke="#E0B852" strokeWidth="2" />
              <path d="M4 14 C4 7 7 4 14 4" fill="none" stroke="#F6DC87" strokeWidth="1.2" />
              <circle cx="5" cy="5" r="1.5" fill="#F0CA60" />
            </svg>

            <div className="relative z-10 min-h-[154px] max-h-[212px] overflow-y-auto">
              {inspectedInfo ? (
                <div className="space-y-1.5">
                  <div className="flex items-start gap-2">
                    {inspectedInfo.portrait ? (
                      <HeroPortrait
                        portrait={inspectedInfo.portrait}
                        name={inspectedInfo.heroName || inspectedInfo.title}
                        sizeClass="w-11 h-11 shrink-0"
                      />
                    ) : inspectedInfo.spriteKey ? (
                      <div className="w-11 h-11 shrink-0 bg-[#1B1008] border border-[#C9A045] flex items-center justify-center overflow-hidden shadow-[inset_0_2px_6px_rgba(0,0,0,0.75)]">
                        <svg viewBox="0 0 40 40" className="w-9 h-9">
                          <SvgSprite spriteKey={inspectedInfo.spriteKey} x={2} y={2} width={36} height={36} />
                        </svg>
                      </div>
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-[9px] font-bold uppercase tracking-wider px-1 py-0.2 rounded ${
                            inspectedInfo.badgeTone === 'danger'
                              ? 'bg-red-900/70 text-red-200 border border-red-600/60'
                              : inspectedInfo.badgeTone === 'ally'
                              ? 'bg-emerald-900/70 text-emerald-200 border border-emerald-600/60'
                              : inspectedInfo.badgeTone === 'gold'
                              ? 'bg-amber-900/70 text-amber-200 border border-amber-500/60'
                              : 'bg-[#2C2014] text-[#D8C59B] border border-[#6E5225]'
                          }`}
                        >
                          {inspectedInfo.badge}
                        </span>
                        <button
                          type="button"
                          onClick={() => setInspectedInfo(null)}
                          className="text-[#C9A86A] hover:text-[#FFF2CE] cursor-pointer"
                          title="Voltar ao herói selecionado"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="text-[11.5px] font-display font-bold text-[#F6E2A2] leading-tight mt-0.5 truncate">
                        {inspectedInfo.title}
                      </div>
                      {inspectedInfo.subtitle && (
                        <div className="text-[9.5px] text-[#D5C097] leading-tight truncate">
                          {inspectedInfo.subtitle}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-[10px] text-[#E9D9B8] leading-snug">
                    {inspectedInfo.detail}
                  </div>

                  {inspectedInfo.stats && inspectedInfo.stats.length > 0 && (
                    <div className="grid grid-cols-4 gap-1 text-center text-[9px] font-mono-nums bg-[#1C1008]/90 border border-[#7E5D30] p-1">
                      {inspectedInfo.stats.map((st, idx) => (
                        <div key={idx}>
                          <span className="text-[#C3A878] block leading-none">{st.label}</span>
                          <strong className="text-[#FFF3CD]">{st.value}</strong>
                        </div>
                      ))}
                    </div>
                  )}

                  {inspectedInfo.extraLines && inspectedInfo.extraLines.length > 0 && (
                    <div className="bg-[#1C1008]/90 border border-[#7E5D30] px-1.5 py-1 space-y-0.5 max-h-[68px] overflow-y-auto">
                      {inspectedInfo.extraLines.map((ln, idx) => (
                        <div key={idx} className="flex justify-between text-[9.5px] gap-1">
                          <span className="text-[#D8C59B] truncate">{ln.left}</span>
                          <span className="font-mono-nums text-[#F6E2A2] shrink-0">{ln.right}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {inspectedInfo.footnote && (
                    <div className="text-[9.5px] text-[#C8B288] italic leading-snug">
                      {inspectedInfo.footnote}
                    </div>
                  )}
                </div>
              ) : selectedHero ? (
                <div className="space-y-1.5">
                  {/* Top Row: Square Gold-Framed Portrait + Hero Name & 4 Primary Stat Boxes */}
                  <div className="flex items-stretch gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOpenHeroId(selectedHero.id)}
                      className="shrink-0 p-[1px] border-2 border-[#C9A045] bg-[#140B05] cursor-pointer hover:brightness-110 shadow-[0_2px_5px_rgba(0,0,0,0.8)]"
                      title={`Abrir ficha de ${selectedHero.name}`}
                    >
                      <HeroPortrait portrait={selectedHero.portrait} name={selectedHero.name} sizeClass="w-[54px] h-[54px]" />
                    </button>

                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => setOpenHeroId(selectedHero.id)}
                        className="w-full px-1 py-[2px] border border-[#7E5D30] bg-[#1C1008]/80 text-center text-[10.5px] font-display font-bold text-[#F5E0A0] truncate cursor-pointer hover:border-[#E5C25C]"
                      >
                        {selectedHero.name}
                      </button>

                      <div className="grid grid-cols-4 gap-[3px]">
                        {[
                          { key: 'ui_stat_attack', title: 'Ataque', val: selectedHero.attack },
                          { key: 'ui_stat_defense', title: 'Defesa', val: selectedHero.defense },
                          { key: 'ui_stat_power', title: 'Poder Mágico', val: selectedHero.spellPower },
                          { key: 'ui_stat_knowledge', title: 'Conhecimento', val: selectedHero.knowledge },
                        ].map((st) => (
                          <div key={st.key} className="flex flex-col items-center" title={st.title}>
                            <div className="w-[24px] h-[24px] overflow-hidden border border-[#9E7835] bg-[#140B06] shadow">
                              <HeroUiIcon spriteKey={st.key} alt={st.title} />
                            </div>
                            <span className="mt-[2px] w-full text-center text-[9.5px] font-mono-nums font-bold text-[#FFF2CE] bg-[#1C1008] border border-[#7E5D30] leading-[13px]">
                              {st.val}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Middle Classic Grid: Level/Move + 7 Army Slots + Spell Points Scroll */}
                  <div className="space-y-[3px]">
                    {/* Row 1: Mini Lv/Mov + Slots 0, 1, 2 + Spell Points Box */}
                    <div className="grid grid-cols-5 gap-[3px]">
                      <div
                        className="h-[40px] border border-[#7E5D30] bg-[#1E1108] flex flex-col items-center justify-center gap-0.5 text-[8.5px] font-mono-nums"
                        title={`Nível ${selectedHero.level} · Movimento ${selectedHero.movement.toFixed(0)}/${selectedHero.maxMovement}`}
                      >
                        <span className="text-[#F5D677] font-bold leading-none">Nv.{selectedHero.level}</span>
                        <div className="w-7 h-1.5 bg-black border border-[#5A4220] overflow-hidden">
                          <div
                            className="h-full bg-[#1CE82B]"
                            style={{
                              width: `${Math.max(0, Math.min(100, (selectedHero.movement / Math.max(1, selectedHero.maxMovement)) * 100))}%`,
                            }}
                          />
                        </div>
                        <span className="text-[#8CE07A] leading-none">
                          {selectedHero.movement.toFixed(0)}
                        </span>
                      </div>

                      {[0, 1, 2].map((slotIdx) => {
                        const stack = selectedHero.army[slotIdx];
                        const eff = stack ? getCreatureEffectiveDef(stack.creatureId, stack.upgraded) : null;
                        return (
                          <button
                            key={`army_r1_${slotIdx}`}
                            type="button"
                            onClick={() => setOpenHeroId(selectedHero.id)}
                            title={stack && eff ? `${eff.name}${stack.upgraded ? ' ★' : ''} (${stack.count})` : 'Espaço vazio'}
                            className={`relative h-[40px] border flex flex-col items-center justify-center p-0.5 cursor-pointer hover:brightness-115 shadow-[inset_0_2px_5px_rgba(0,0,0,0.65)] ${
                              stack?.upgraded
                                ? 'border-[#E8C152] bg-[#2D1A0C]'
                                : 'border-[#7E5D30] bg-[#22130A]'
                            }`}
                          >
                            {stack ? (
                              <>
                                {stack.upgraded && (
                                  <span className="absolute top-[1px] right-[2px] text-[7px] leading-none text-[#F5D677] font-bold">
                                    ★
                                  </span>
                                )}
                                <CreatureArt creatureId={stack.creatureId} size={22} />
                                <span className="text-[8.5px] font-mono-nums font-bold text-[#FFF2CE] leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
                                  {stack.count}
                                </span>
                              </>
                            ) : null}
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => setSpellbookOpen(true)}
                        className="h-[40px] border border-[#7E5D30] bg-[#1E1108] flex flex-col items-center justify-center gap-0.5 p-0.5 cursor-pointer hover:border-[#E5C25C] shadow-[inset_0_2px_5px_rgba(0,0,0,0.65)]"
                        title={`Pontos de Magia: ${selectedHero.mana}/${selectedHero.maxMana}`}
                      >
                        <div className="w-[24px] h-[24px] overflow-hidden border border-[#5B84B8]/80 bg-[#101C2C]">
                          <HeroUiIcon spriteKey="ui_spell_points" alt="Pontos de Magia" />
                        </div>
                        <span className="text-[8.5px] font-mono-nums font-bold text-[#FFF2CE] leading-none">
                          {selectedHero.mana}
                        </span>
                      </button>
                    </div>

                    {/* Row 2: Slots 3, 4, 5, 6 + Compact Income/City count tile */}
                    <div className="grid grid-cols-5 gap-[3px]">
                      {[3, 4, 5, 6].map((slotIdx) => {
                        const stack = selectedHero.army[slotIdx];
                        const eff = stack ? getCreatureEffectiveDef(stack.creatureId, stack.upgraded) : null;
                        return (
                          <button
                            key={`army_r2_${slotIdx}`}
                            type="button"
                            onClick={() => setOpenHeroId(selectedHero.id)}
                            title={stack && eff ? `${eff.name}${stack.upgraded ? ' ★' : ''} (${stack.count})` : 'Espaço vazio'}
                            className={`relative h-[40px] border flex flex-col items-center justify-center p-0.5 cursor-pointer hover:brightness-115 shadow-[inset_0_2px_5px_rgba(0,0,0,0.65)] ${
                              stack?.upgraded
                                ? 'border-[#E8C152] bg-[#2D1A0C]'
                                : 'border-[#7E5D30] bg-[#22130A]'
                            }`}
                          >
                            {stack ? (
                              <>
                                {stack.upgraded && (
                                  <span className="absolute top-[1px] right-[2px] text-[7px] leading-none text-[#F5D677] font-bold">
                                    ★
                                  </span>
                                )}
                                <CreatureArt creatureId={stack.creatureId} size={22} />
                                <span className="text-[8.5px] font-mono-nums font-bold text-[#FFF2CE] leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
                                  {stack.count}
                                </span>
                              </>
                            ) : null}
                          </button>
                        );
                      })}

                      <div
                        className="h-[40px] border border-[#7E5D30] bg-[#1E1108] flex flex-col items-center justify-center gap-0.5 text-[8px] font-mono-nums text-[#D8C59B] shadow-[inset_0_2px_5px_rgba(0,0,0,0.65)]"
                        title={`Renda diária: +${dailyIncome.toLocaleString('pt-BR')} ouro · ${ownedCastles.length} cidades · ${ownedMineCount} minas`}
                      >
                        <Coins className="w-3.5 h-3.5 text-[#F5CE54]" />
                        <span className="text-[#8CE07A] font-bold leading-none">
                          +{dailyIncome >= 1000 ? `${(dailyIncome / 1000).toFixed(1)}k` : dailyIncome}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 py-2 text-center">
                  <div className="text-[11px] font-display font-bold text-[#F5D677]">
                    Informações
                  </div>
                  <div className="text-[10px] text-[#C8B288]">
                    Nenhum herói selecionado.
                  </div>
                  <div className="text-[9.5px] font-mono-nums text-[#8CE07A]">
                    Renda: +{dailyIncome.toLocaleString('pt-BR')} Ouro/dia
                  </div>
                  <div className="text-[9.5px] text-[#C9B38A]">
                    {ownedCastles.length} cid. · {ownedMineCount} min.
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 4. Embossed Brown Leather Spacer / Compact Chronicle */}
          <div
            className="flex-1 overflow-y-auto px-2 py-1.5 min-h-[38px] space-y-1 shadow-[inset_0_2px_8px_rgba(0,0,0,0.55)]"
            style={{ background: leatherPanelBg }}
          >
            {gameState.eventLog.slice(0, 6).map((ev) => (
              <div key={ev.id} className="text-[9.5px] text-[#D8C299] leading-snug">
                <span className="font-mono-nums text-[#C9A045] mr-1">D{ev.day}</span>
                {ev.text}
              </div>
            ))}
          </div>

          {/* 5. Bottom Player-Colored Date Strip + Notice Button (matches screenshot footer) */}
          <div
            className="shrink-0 h-[28px] border-t-2 border-[#C9A045] flex items-stretch"
            style={{
              background: `linear-gradient(180deg, color-mix(in srgb, ${sidebarAccent} 80%, #240604) 0%, color-mix(in srgb, ${sidebarAccent} 58%, #150302) 100%)`,
            }}
          >
            <div
              className="flex-1 min-w-0 px-2 flex items-center justify-center text-[10.5px] font-display font-semibold text-[#F7EAD0] truncate drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]"
              title={`${activePlayer?.name || ''} · Mês ${gameState.month}, Semana ${gameState.week}, Dia ${gameState.day}${
                gameState.activeWeeklyEvent ? ` · ${gameState.activeWeeklyEvent.subtitle}` : ''
              }`}
            >
              Mês: {gameState.month}, Sem: {gameState.week}, Dia: {gameState.day}
            </div>
            <button
              type="button"
              onClick={() => {
                if (inspectedInfo?.title === 'Resumo do Reino') {
                  setInspectedInfo(null);
                  return;
                }
                const extraLines: { left: string; right: string }[] = [];
                if (gameState.activeWeeklyEvent) {
                  extraLines.push({
                    left: gameState.activeWeeklyEvent.title,
                    right: gameState.activeWeeklyEvent.subtitle,
                  });
                }
                if (mineIncome.wood > 0) extraLines.push({ left: 'Madeira/dia', right: `+${mineIncome.wood}` });
                if (mineIncome.ore > 0) extraLines.push({ left: 'Minério/dia', right: `+${mineIncome.ore}` });
                if (mineIncome.mercury > 0) extraLines.push({ left: 'Mercúrio/dia', right: `+${mineIncome.mercury}` });
                if (mineIncome.sulfur > 0) extraLines.push({ left: 'Enxofre/dia', right: `+${mineIncome.sulfur}` });
                if (mineIncome.crystal > 0) extraLines.push({ left: 'Cristal/dia', right: `+${mineIncome.crystal}` });
                if (mineIncome.gems > 0) extraLines.push({ left: 'Gemas/dia', right: `+${mineIncome.gems}` });
                setInspectedInfo({
                  badge: 'Reino',
                  badgeTone: 'gold',
                  title: 'Resumo do Reino',
                  subtitle: activePlayer?.name,
                  detail: `Renda diária de +${dailyIncome.toLocaleString('pt-BR')} ouro · ${ownedCastles.length} cidade(s) e ${ownedMineCount} mina(s).`,
                  extraLines,
                  footnote: gameState.eventLog[0]?.text,
                });
              }}
              style={{ background: rubyBtnBg }}
              className="w-[40px] shrink-0 border-l-2 border-[#C9A045] flex items-center justify-center cursor-pointer hover:brightness-125"
              title="Resumo do reino e evento semanal"
              aria-label="Resumo do reino e evento semanal"
            >
              <MessageSquareText className="w-4 h-4 text-[#F3D892] drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" />
            </button>
          </div>
        </aside>

        {/* CASTLE TOWN SCREEN */}
        {openCastle && (
          <CastleScreen
            castle={openCastle}
            ownedCastles={ownedCastles}
            onSwitchCastle={(castleId) => setOpenCastleId(castleId)}
            resources={viewingPlayer.resources}
            visitingHero={visitingHeroAtOpenCastle}
            garrisonHero={garrisonHeroAtOpenCastle}
            fieldHeroCount={fieldHeroCount}
            maxFieldHeroes={MAX_FIELD_HEROES}
            onMoveHeroToGarrison={(castleId) => {
              soundFx.playStep();
              dispatchGameAction(
                (prev) => moveHeroIntoCastleGarrison(prev, viewingPlayerId, castleId),
                { kind: 'enterGarrison', castleId }
              );
            }}
            onMoveHeroOutOfGarrison={(castleId) => {
              soundFx.playStep();
              dispatchGameAction(
                (prev) => moveHeroOutOfCastleGarrison(prev, viewingPlayerId, castleId),
                { kind: 'exitGarrison', castleId }
              );
            }}
            onExchangeWithGarrisonHero={() => {
              if (visitingHeroAtOpenCastle && garrisonHeroAtOpenCastle) {
                setExchangeHeroPair({
                  a: visitingHeroAtOpenCastle.id,
                  b: garrisonHeroAtOpenCastle.id,
                });
              }
            }}
            canControl={canControlActiveTurn && openCastle.ownerId === viewingPlayerId}
            onBuild={(castleId, buildingId: BuildingId) => {
              soundFx.playBuild();
              dispatchGameAction(
                (prev) => buildCastleBuilding(prev, viewingPlayerId, castleId, buildingId),
                { kind: 'build', castleId, buildingId }
              );
            }}
            onRecruit={(castleId, creatureId, amount) => {
              soundFx.playRecruit();
              dispatchGameAction(
                (prev) => recruitCastleCreature(prev, viewingPlayerId, castleId, creatureId, amount),
                { kind: 'recruit', castleId, creatureId, amount }
              );
            }}
            onUpgradeDwelling={(castleId, tier) => {
              soundFx.playBuild();
              dispatchGameAction(
                (prev) => upgradeCastleDwelling(prev, viewingPlayerId, castleId, tier),
                { kind: 'upgradeDwelling', castleId, tier }
              );
            }}
            onUpgradeStack={(castleId, zone, slotIndex) => {
              soundFx.playRecruit();
              dispatchGameAction(
                (prev) => upgradeArmyStack(prev, viewingPlayerId, castleId, zone, slotIndex),
                { kind: 'upgradeStack', castleId, zone, slotIndex }
              );
            }}
            onUpgradeAllStacks={(castleId) => {
              soundFx.playRecruit();
              dispatchGameAction(
                (prev) => upgradeAllCastleStacks(prev, viewingPlayerId, castleId),
                { kind: 'upgradeAllStacks', castleId }
              );
            }}
            onRecruitHero={(castleId, poolIndex) => {
              soundFx.playRecruit();
              dispatchGameAction(
                (prev) => recruitHeroFromTavern(prev, viewingPlayerId, castleId, poolIndex),
                { kind: 'recruitHero', castleId, poolIndex }
              );
            }}
            onBuyWarMachine={(castleId, machineId: WarMachineId) => {
              soundFx.playBuild();
              dispatchGameAction(
                (prev) => buyWarMachine(prev, viewingPlayerId, castleId, machineId),
                { kind: 'buyWarMachine', castleId, machineId }
              );
            }}
            onTradeMarket={(castleId, from: ResourceType, to: ResourceType, batches) => {
              soundFx.playGold();
              dispatchGameAction(
                (prev) => tradeResourceAtMarket(prev, viewingPlayerId, castleId, from, to, batches),
                { kind: 'tradeMarket', castleId, from, to, batches }
              );
            }}
            onTransfer={(castleId, fromZone, fromSlot, toZone, toSlot) =>
              dispatchGameAction(
                (prev) =>
                  transferArmySlot(
                    prev,
                    viewingPlayerId,
                    castleId,
                    fromZone,
                    fromSlot,
                    toZone,
                    toSlot
                  ),
                { kind: 'transfer', castleId, fromZone, fromSlot, toZone, toSlot }
              )
            }
            onClose={() => setOpenCastleId(null)}
          />
        )}

        {/* HERO SHEET MODAL */}
        {openHero && (
          <HeroScreen
            hero={openHero}
            ownerHeroes={gameState.heroes.filter((h) => h.ownerId === openHero.ownerId)}
            playerColor={
              gameState.players.find((p) => p.id === openHero.ownerId)?.color || '#B91C1C'
            }
            canControl={canControlActiveTurn && openHero.ownerId === viewingPlayerId}
            onSelectHero={(heroId) => setOpenHeroId(heroId)}
            onSwapSlot={(heroId, fromSlot, toSlot) =>
              dispatchGameAction(
                (prev) => moveHeroArmySlot(prev, viewingPlayerId, heroId, fromSlot, toSlot),
                { kind: 'moveHeroSlot', heroId, fromSlot, toSlot }
              )
            }
            onSplitSlot={(heroId, slot) =>
              dispatchGameAction(
                (prev) => splitHeroArmySlot(prev, viewingPlayerId, heroId, slot),
                { kind: 'splitArmy', heroId, slot }
              )
            }
            onEquipArtifact={(heroId, index) => {
              soundFx.playArtifactEquip();
              dispatchGameAction(
                (prev) => equipArtifactFromBackpack(prev, viewingPlayerId, heroId, index),
                { kind: 'equipArtifact', heroId, index }
              );
            }}
            onUnequipArtifact={(heroId, index) => {
              soundFx.playArtifactEquip();
              dispatchGameAction(
                (prev) => unequipArtifact(prev, viewingPlayerId, heroId, index),
                { kind: 'unequipArtifact', heroId, index }
              );
            }}
            onClose={() => setOpenHeroId(null)}
          />
        )}

        {/* KINGDOM / CASTLE OVERVIEW MODAL */}
        {kingdomOverviewOpen && (
          <KingdomOverviewModal
            state={gameState}
            playerId={viewingPlayerId}
            onClose={() => setKingdomOverviewOpen(false)}
          />
        )}

        {/* MAP INFO MODAL */}
        {mapInfoOpen && (
          <MapInfoModal
            gameState={gameState}
            onClose={() => setMapInfoOpen(false)}
          />
        )}

        {/* ADVENTURE SPELLBOOK MODAL */}
        {spellbookOpen && selectedHero && (
          <AdventureSpellbookModal
            hero={selectedHero}
            ownedCastles={ownedCastles}
            onClose={() => setSpellbookOpen(false)}
            onCastInstant={(spellId, castleId) => {
              if (gameState.mode === 'online') {
                dispatchGameAction(
                  (prev) => castAdventureSpell(prev, viewingPlayerId, selectedHero.id, spellId, { castleId }),
                  { kind: 'castAdventureSpell', heroId: selectedHero.id, spellId, castleId }
                );
                return;
              }
              const updated = castAdventureSpell(gameState, viewingPlayerId, selectedHero.id, spellId, { castleId });
              setGameState(updated);
              if (spellId === 'town_portal' && castleId) {
                const afterHero = updated.heroes.find((h) => h.id === selectedHero.id);
                const targetCastle = updated.castles.find((c) => c.id === castleId && c.ownerId === viewingPlayerId);
                if (afterHero && targetCastle && afterHero.q === targetCastle.q && afterHero.r === targetCastle.r) {
                  setOpenCastleId(targetCastle.id);
                }
              }
            }}
            onStartHexTarget={(spellId, maxRange, spellName) => {
              setPendingSpellCast({ spellId, maxRange, spellName });
            }}
          />
        )}

        {/* HERO EXCHANGE MODAL (two friendly heroes meeting or visiting/garrison at a castle) */}
        {exchangeHeroA && exchangeHeroB && (
          <HeroExchangeModal
            heroA={exchangeHeroA}
            heroB={exchangeHeroB}
            canControl={
              canControlActiveTurn &&
              exchangeHeroA.ownerId === viewingPlayerId &&
              exchangeHeroB.ownerId === viewingPlayerId
            }
            onExchangeArmy={(fromSide, fromSlot, toSide, toSlot) =>
              dispatchGameAction(
                (prev) =>
                  exchangeHeroArmySlot(
                    prev,
                    viewingPlayerId,
                    exchangeHeroA.id,
                    exchangeHeroB.id,
                    fromSide,
                    fromSlot,
                    toSide,
                    toSlot
                  ),
                {
                  kind: 'exchangeArmy',
                  heroAId: exchangeHeroA.id,
                  heroBId: exchangeHeroB.id,
                  fromSide,
                  fromSlot,
                  toSide,
                  toSlot,
                }
              )
            }
            onSplitSlot={(heroId, slot) =>
              dispatchGameAction(
                (prev) => splitHeroArmySlot(prev, viewingPlayerId, heroId, slot),
                { kind: 'splitArmy', heroId, slot }
              )
            }
            onExchangeArtifact={(fromSide, source, index, toSide) => {
              soundFx.playGold();
              dispatchGameAction(
                (prev) =>
                  exchangeHeroArtifact(
                    prev,
                    viewingPlayerId,
                    exchangeHeroA.id,
                    exchangeHeroB.id,
                    fromSide,
                    source,
                    index,
                    toSide
                  ),
                {
                  kind: 'exchangeArtifact',
                  heroAId: exchangeHeroA.id,
                  heroBId: exchangeHeroB.id,
                  fromSide,
                  source,
                  index,
                  toSide,
                }
              );
            }}
            onEquipArtifact={(heroId, index) => {
              soundFx.playArtifactEquip();
              dispatchGameAction(
                (prev) => equipArtifactFromBackpack(prev, viewingPlayerId, heroId, index),
                { kind: 'equipArtifact', heroId, index }
              );
            }}
            onUnequipArtifact={(heroId, index) => {
              soundFx.playArtifactEquip();
              dispatchGameAction(
                (prev) => unequipArtifact(prev, viewingPlayerId, heroId, index),
                { kind: 'unequipArtifact', heroId, index }
              );
            }}
            onTeachSpell={(teacherHeroId, learnerHeroId, spellId) => {
              soundFx.playMorale();
              dispatchGameAction(
                (prev) =>
                  teachSpellBetweenHeroes(
                    prev,
                    viewingPlayerId,
                    teacherHeroId,
                    learnerHeroId,
                    spellId
                  ),
                { kind: 'teachSpell', teacherHeroId, learnerHeroId, spellId }
              );
            }}
            onSelectHero={(heroId) => {
              const target = gameState.heroes.find((h) => h.id === heroId);
              if (target && !target.garrisonedInCastleId) {
                setFocusHex({ q: target.q, r: target.r, nonce: Date.now() });
                dispatchGameAction(
                  (prev) => ({ ...prev, selectedHeroId: heroId }),
                  { kind: 'selectHero', heroId }
                );
              }
              setExchangeHeroPair(null);
            }}
            onClose={() => setExchangeHeroPair(null)}
          />
        )}

        {/* TACTICAL COMBAT ARENA */}
        {gameState.combat && (
          <CombatArena
            state={gameState}
            viewingPlayerId={viewingPlayerId}
            onCombatAction={(combatAction) => {
              if (combatAction.type === 'attack') {
                const activeUnit = gameState.combat?.units.find(
                  (u) => u.uid === gameState.combat?.activeUnitUid
                );
                const isRanged =
                  activeUnit &&
                  gameState.combat &&
                  CREATURES[activeUnit.creatureId].abilities.includes('ranged') &&
                  activeUnit.shotsLeft > 0 &&
                  !isUnitAdjacentToEnemy(gameState.combat, activeUnit);
                if (isRanged) soundFx.playBowShot();
                else soundFx.playStrike();
              } else if (combatAction.type === 'spell') {
                if (
                  combatAction.spellId === 'lightning' ||
                  combatAction.spellId === 'chain_lightning'
                ) {
                  soundFx.playLightning();
                } else if (combatAction.spellId === 'fireball') {
                  soundFx.playFireball();
                } else {
                  soundFx.playSpell();
                }
              } else if (combatAction.type === 'defend') {
                soundFx.playDefend();
              } else if (combatAction.type === 'wait') {
                soundFx.playWait();
              } else if (combatAction.type === 'move') {
                soundFx.playStep();
              }
              dispatchGameAction(
                (prev) => performCombatAction(prev, viewingPlayerId, combatAction),
                { kind: 'combatAction', combatAction }
              );
            }}
            onAutoCombat={() => {
              soundFx.playStrike();
              dispatchGameAction(
                (prev) => autoResolveEntireCombat(prev),
                { kind: 'combatAuto' }
              );
            }}
            onCloseCombat={() => {
              const c = gameState.combat;
              if (c) {
                const attackerHero = gameState.heroes.find((h) => h.id === c.attackerHeroId);
                const defenderHero = c.defenderHeroId
                  ? gameState.heroes.find((h) => h.id === c.defenderHeroId)
                  : null;
                const defenderCastle = c.targetCastleId
                  ? gameState.castles.find((ct) => ct.id === c.targetCastleId)
                  : null;
                const playerIsAttacker = attackerHero?.ownerId === viewingPlayerId;
                const playerIsDefender =
                  defenderHero?.ownerId === viewingPlayerId ||
                  defenderCastle?.ownerId === viewingPlayerId;
                const won =
                  (c.status === 'attacker_won' && playerIsAttacker) ||
                  (c.status === 'defender_won' && playerIsDefender);
                if (won) soundFx.playVictory();
                else soundFx.playDefeat();
              } else {
                soundFx.playVictory();
              }
              dispatchGameAction(
                (prev) => closeFinishedCombat(prev),
                { kind: 'combatClose' }
              );
            }}
            battleSpeed={gameSettings.battleSpeed}
          />
        )}

        {/* SETTINGS SCROLL MODAL (audio & speed only) */}
        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          settings={gameSettings}
          onUpdateSettings={handleUpdateSettings}
        />

        {/* SYSTEM / GAME MENU SCROLL MODAL */}
        <SystemMenuModal
          open={systemMenuOpen}
          onClose={() => setSystemMenuOpen(false)}
          activeGame={gameState}
          savedSlots={savedSlots}
          onOpenSaveModal={() => setSaveLoadMode('save')}
          onOpenLoadModal={() => setSaveLoadMode('load')}
          onNewGame={() => {
            setGameState(null);
            setScreen('setup');
          }}
          onGoHome={() => {
            setOpenCastleId(null);
            setOpenHeroId(null);
            setScreen('menu');
          }}
          onGoMainMenu={() => {
            setOpenCastleId(null);
            setOpenHeroId(null);
            setScreen('menu');
          }}
          onExitDesktop={handleExitDesktop}
        />

        {/* NAMED SAVE / LOAD GAMES MODAL */}
        <SaveLoadModal
          open={saveLoadMode !== null}
          mode={saveLoadMode || 'load'}
          onClose={() => setSaveLoadMode(null)}
          activeGame={gameState}
          savedSlots={savedSlots}
          onSaveByName={handleSaveGameByName}
          onLoadSavedGame={handleLoadSavedGame}
          onDeleteSavedGame={handleDeleteSavedGame}
          onImportFile={handleImportSaveFile}
        />

        {/* NEUTRAL TROOP DIPLOMACY / RECRUITMENT SCROLL MODAL */}
        {gameState.pendingDiplomacy &&
          gameState.pendingDiplomacy.playerId === viewingPlayerId &&
          (() => {
            const offer = gameState.pendingDiplomacy;
            const cDef = CREATURES[offer.creatureId];
            const playerGold = viewingPlayer?.resources.gold || 0;
            const isFlee = offer.offerType === 'flee';
            const canAffordOffer = isFlee || offer.offerType === 'free' || playerGold >= offer.goldCost;
            return (
              <div className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-6">
                <ScrollNoticeFrame
                  maxWidthClass="max-w-lg"
                  variant={offer.offerType === 'free' || isFlee ? 'victory' : 'royal'}
                  sealIcon={isFlee ? <Shield className="w-6 h-6" /> : <Handshake className="w-6 h-6" />}
                >
                  <div className="text-center space-y-3.5">
                    <div>
                      <h3 className="text-xl font-display font-bold text-[#341E0A]">
                        {isFlee
                          ? 'Inimigos Muito Fracos!'
                          : offer.offerType === 'free'
                          ? 'Tropa Oferece Adesão!'
                          : 'Proposta de Contratação'}
                      </h3>
                      <p className="text-xs text-[#6B461D] mt-0.5">
                        {offer.count}× {cDef?.name || offer.creatureId} · Tier {cDef?.tier ?? 1}
                        {!isFlee ? ` · Chance: ${offer.joinChancePct}%` : ' · Recuam diante da sua força'}
                      </p>
                    </div>
                    <div className="homm-scroll-divider" />
                    <div className="flex items-center justify-center py-1">
                      <div className="p-2.5 bg-[#DFC592]/75 border border-[#8C6126]/55 shadow-inner">
                        <CreatureArt
                          creatureId={offer.creatureId}
                          size={86}
                        />
                      </div>
                    </div>
                    <p className="text-sm text-[#432910] leading-relaxed">
                      {offer.reason}
                    </p>
                    {offer.offerType === 'buy' && (
                      <div className="py-2 border-y border-[#8C6126]/45 text-sm font-mono-nums font-bold text-[#3B220B] flex items-center justify-center gap-4">
                        <span className="flex items-center gap-1.5 text-[#7A4B0E]">
                          <Coins className="w-4 h-4" />
                          Custo: {offer.goldCost.toLocaleString('pt-BR')} Ouro
                        </span>
                        <span aria-hidden="true" className="text-[#8C6126]/60">·</span>
                        <span className={canAffordOffer ? 'text-[#20582A]' : 'text-[#8E1C1C]'}>
                          Seu ouro: {playerGold.toLocaleString('pt-BR')}
                        </span>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <button
                        type="button"
                        disabled={!canAffordOffer}
                        onClick={() => {
                          soundFx.playGold();
                          dispatchGameAction(
                            (prev) =>
                              resolveDiplomacyChoice(
                                prev,
                                viewingPlayerId,
                                isFlee ? 'skip' : 'accept'
                              ),
                            { kind: 'diplomacyChoice', decision: isFlee ? 'skip' : 'accept' }
                          );
                        }}
                        className="homm-btn-gold p-3 text-center cursor-pointer disabled:opacity-45"
                      >
                        <div className="font-display font-bold text-sm">
                          {isFlee
                            ? 'Passar sem Batalhar'
                            : offer.offerType === 'free'
                            ? 'Aceitar na Equipe'
                            : `Contratar (${offer.goldCost.toLocaleString('pt-BR')} Ouro)`}
                        </div>
                        <div className="text-[11px] opacity-85 mt-0.5">
                          {isFlee
                            ? 'Os guardas fogem e liberam o caminho'
                            : offer.offerType === 'free'
                            ? `+${offer.count} ${cDef?.name || 'tropas'} sem custo`
                            : canAffordOffer
                            ? 'Sem batalha, entra no exército'
                            : 'Ouro insuficiente'}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playStrike();
                          dispatchGameAction(
                            (prev) => resolveDiplomacyChoice(prev, viewingPlayerId, 'fight'),
                            { kind: 'diplomacyChoice', decision: 'fight' }
                          );
                        }}
                        className="homm-btn p-3 text-center cursor-pointer"
                      >
                        <div className="font-display font-bold text-sm text-[#F8D08B]">
                          Atacar em Batalha
                        </div>
                        <div className="text-[11px] opacity-85 mt-0.5">
                          {isFlee ? 'Perseguir e lutar por XP' : 'Recusar e lutar por XP'}
                        </div>
                      </button>
                    </div>
                  </div>
                </ScrollNoticeFrame>
              </div>
            );
          })()}

        {/* TREASURE CHEST SCROLL MODAL */}
        {gameState.pendingChest && gameState.pendingChest.playerId === viewingPlayerId && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-6">
            <ScrollNoticeFrame
              maxWidthClass="max-w-md"
              variant="royal"
              sealIcon={<Coins className="w-6 h-6" />}
            >
              <div className="space-y-4 text-center">
                <h3 className="text-xl font-display font-bold text-[#341E0A]">Baú do Tesouro</h3>
                <div className="homm-scroll-divider" />
                <p className="text-sm text-[#432910] leading-relaxed">
                  Após abrir o antigo baú, você encontra uma fortuna em moedas de ouro. Deseja guardá-las ou distribuí-las aos camponeses por experiência?
                </p>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playGold();
                      dispatchGameAction(
                        (prev) => resolveChestChoice(prev, viewingPlayerId, 'gold'),
                        { kind: 'chestChoice', choice: 'gold' }
                      );
                    }}
                    className="homm-btn-gold p-3.5 text-center cursor-pointer"
                  >
                    <div className="font-mono-nums font-bold text-base">
                      +{gameState.pendingChest.goldAmount} Ouro
                    </div>
                    <div className="text-[11px] opacity-85 mt-0.5">Para o tesouro</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playSpell();
                      dispatchGameAction(
                        (prev) => resolveChestChoice(prev, viewingPlayerId, 'xp'),
                        { kind: 'chestChoice', choice: 'xp' }
                      );
                    }}
                    className="homm-btn p-3.5 text-center cursor-pointer"
                  >
                    <div className="font-mono-nums font-bold text-base text-[#8FD0FF]">
                      +{gameState.pendingChest.xpAmount} XP
                    </div>
                    <div className="text-[11px] opacity-85 mt-0.5">Para o herói</div>
                  </button>
                </div>
              </div>
            </ScrollNoticeFrame>
          </div>
        )}

        {/* ARENA CHOICE SCROLL MODAL */}
        {gameState.pendingArena && gameState.pendingArena.playerId === viewingPlayerId && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-6">
            <ScrollNoticeFrame
              maxWidthClass="max-w-md"
              variant="parchment"
              sealIcon={<Swords className="w-6 h-6" />}
            >
              <div className="space-y-4 text-center">
                <h3 className="text-xl font-display font-bold text-[#341E0A]">Arena de Treinamento</h3>
                <div className="homm-scroll-divider" />
                <p className="text-sm text-[#432910] leading-relaxed">
                  Você entra na arena e os mestres de armas oferecem um duelo de aprimoramento. Escolha qual atributo deseja treinar permanentemente:
                </p>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playStrike();
                      dispatchGameAction(
                        (prev) => resolveArenaChoice(prev, viewingPlayerId, 'attack'),
                        { kind: 'arenaChoice', stat: 'attack' }
                      );
                    }}
                    className="homm-btn-gold p-3.5 text-center cursor-pointer"
                  >
                    <div className="font-mono-nums font-bold text-base">+2 Ataque</div>
                    <div className="text-[11px] opacity-85 mt-0.5">Fúria ofensiva</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playStrike();
                      dispatchGameAction(
                        (prev) => resolveArenaChoice(prev, viewingPlayerId, 'defense'),
                        { kind: 'arenaChoice', stat: 'defense' }
                      );
                    }}
                    className="homm-btn p-3.5 text-center cursor-pointer"
                  >
                    <div className="font-mono-nums font-bold text-base text-[#8FD0FF]">+2 Defesa</div>
                    <div className="text-[11px] opacity-85 mt-0.5">Postura firme</div>
                  </button>
                </div>
              </div>
            </ScrollNoticeFrame>
          </div>
        )}

        {/* LEVEL-UP SECONDARY SKILL CHOICE SCROLL MODAL */}
        {gameState.pendingLevelUp &&
          gameState.pendingLevelUp.playerId === viewingPlayerId &&
          (() => {
            const lvlUp = gameState.pendingLevelUp;
            const hero = gameState.heroes.find((h) => h.id === lvlUp.heroId);
            const statNames: Record<string, string> = {
              attack: 'Ataque',
              defense: 'Defesa',
              spellPower: 'Poder Mágico',
              knowledge: 'Conhecimento',
            };
            const skillLvlNames: Record<SkillLevel, string> = {
              1: 'Básico',
              2: 'Avançado',
              3: 'Mestre',
            };
            return (
              <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6">
                <ScrollNoticeFrame
                  maxWidthClass="max-w-lg"
                  variant="victory"
                  sealIcon={<Crown className="w-6 h-6" />}
                >
                  <div className="space-y-4 text-center">
                    <div>
                      <h3 className="text-xl font-display font-bold text-[#341E0A]">
                        {hero?.name || 'Herói'} atingiu o Nível {lvlUp.newLevel}!
                      </h3>
                      <p className="text-sm text-[#432910] mt-1">
                        Você ganhou <strong>+1 de {statNames[lvlUp.primaryStatGained]}</strong>. Escolha uma perícia secundária para aprimorar:
                      </p>
                    </div>
                    <div className="homm-scroll-divider" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {lvlUp.options.map((opt) => {
                        const def = SECONDARY_SKILLS[opt.skillId];
                        return (
                          <button
                            key={opt.skillId}
                            type="button"
                            onClick={() => {
                              soundFx.playVictory();
                              dispatchGameAction(
                                (prev) => resolveLevelUpChoice(prev, viewingPlayerId, opt.skillId),
                                { kind: 'levelUpChoice', skillId: opt.skillId }
                              );
                            }}
                            className="homm-btn-gold p-3.5 text-left cursor-pointer space-y-1"
                          >
                            <div className="font-display font-bold text-sm">
                              {skillLvlNames[opt.nextLevel]} — {def.name}
                            </div>
                            <div className="text-[11px] opacity-90 leading-snug">
                              {def.description}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </ScrollNoticeFrame>
              </div>
            );
          })()}

        {/* WEEKLY ASTROLOGERS ROULETTE ANNOUNCEMENT */}
        {gameState.weekAnnouncement && !gameState.turnTransitionPlayerId && (
          <WeekRouletteModal
            month={gameState.month}
            week={gameState.week}
            event={gameState.activeWeeklyEvent || null}
            fallbackText={gameState.weekAnnouncement}
            onConfirm={() =>
              dispatchGameAction(
                (prev) => dismissWeekAnnouncement(prev),
                { kind: 'dismissWeek' }
              )
            }
          />
        )}

        {/* HOTSEAT HANDOFF SCROLL */}
        {gameState.turnTransitionPlayerId && (
          <div className="fixed inset-0 z-50 bg-[#0F0A06]/95 flex items-center justify-center p-6">
            <ScrollNoticeFrame
              maxWidthClass="max-w-md"
              variant="parchment"
              sealIcon={<Users className="w-6 h-6" />}
            >
              <div className="text-center space-y-4">
                <h3 className="text-xl font-display font-bold text-[#341E0A]">
                  Passagem de Turno (Hotseat)
                </h3>
                <div className="homm-scroll-divider" />
                <p className="text-sm text-[#432910] leading-relaxed">
                  Entregue o controle para{' '}
                  <strong style={{ color: activePlayer?.color }}>{activePlayer?.name}</strong> antes de
                  revelar o mapa.
                </p>
                <button
                  type="button"
                  onClick={() => setGameState((prev) => (prev ? dismissTurnTransition(prev) : prev))}
                  className="homm-btn-gold w-full py-2.5 text-sm cursor-pointer"
                >
                  Assumir Turno
                </button>
              </div>
            </ScrollNoticeFrame>
          </div>
        )}

        {/* VICTORY SCROLL MODAL */}
        {gameState.winnerId && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6">
            <ScrollNoticeFrame
              maxWidthClass="max-w-md"
              variant="victory"
              sealIcon={<Crown className="w-6 h-6" />}
            >
              <div className="text-center space-y-4">
                <h3 className="text-2xl font-display font-bold text-[#341E0A]">Campanha Concluída</h3>
                <div className="homm-scroll-divider" />
                <p className="text-sm text-[#432910] leading-relaxed">
                  <strong>
                    {gameState.players.find((p) => p.id === gameState.winnerId)?.name}
                  </strong>{' '}
                  conquistou todo o reino no Mês {gameState.month}, Semana {gameState.week}, Dia{' '}
                  {gameState.day}.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setGameState(null);
                    setScreen('menu');
                  }}
                  className="homm-btn-gold w-full py-2.5 text-sm cursor-pointer"
                >
                  Voltar ao Menu Principal
                </button>
              </div>
            </ScrollNoticeFrame>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // RENDER: DESKTOP CLOSED VIEW (exit without saving)
  // ============================================================================
  if (screen === 'desktop_closed') {
    return (
      <div className="h-screen w-screen bg-[#120C07] flex items-center justify-center p-6">
        <ScrollNoticeFrame
          maxWidthClass="max-w-md"
          variant="parchment"
          sealIcon={<Monitor className="w-6 h-6" />}
        >
          <div className="text-center space-y-4">
            <h2 className="text-2xl font-display font-bold text-[#341E0A]">Jogo Encerrado</h2>
            <div className="homm-scroll-divider" />
            <p className="text-sm text-[#432910] leading-relaxed">
              A sessão foi fechada sem salvar o progresso atual. Você pode fechar esta janela ou aba para voltar à tela inicial do equipamento.
            </p>
            <button
              type="button"
              onClick={() => setScreen('menu')}
              className="homm-btn-gold w-full py-2.5 text-sm cursor-pointer"
            >
              Reabrir Crônicas de Eldoria
            </button>
          </div>
        </ScrollNoticeFrame>
      </div>
    );
  }

  // ============================================================================
  // RENDER: CLASSIC HoMM3 FULL-BLEED MAIN MENU
  // ============================================================================
  if (screen === 'menu') {
    return (
      <div className="relative h-screen w-screen overflow-hidden bg-[#120C07] flex">
        {!menuBgErr ? (
          <img
            src="/src/assets/images/homm_menu_backdrop_1797627974900.jpg"
            alt={GAME_BRAND.title}
            referrerPolicy="no-referrer"
            onError={() => setMenuBgErr(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#2B3E22] via-[#1B120B] to-[#0E0905]" />
        )}
        {/* Smooth scrim blending the painted landscape cleanly into the right command column */}
        <div className="absolute inset-0 bg-gradient-to-r from-black/25 via-black/15 to-[#120C07]/90" />

        {/* Left: Classic Engraved Crest Title */}
        <div className="relative z-10 flex-1 flex flex-col justify-between p-8 lg:p-12">
          <div className="max-w-xl">
            <p className="text-xs font-display tracking-widest text-[#F5D677] homm-text-shadow mb-2">
              {GAME_BRAND.subtitle}
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-bold text-[#FFF3D1] homm-text-shadow leading-tight [text-wrap:balance]">
              {GAME_BRAND.title}
            </h1>
          </div>

          {(() => {
            const factionList = Object.values(FACTIONS);
            const factionCount = factionList.length;
            const creatureCount = Object.values(FACTION_CREATURES).reduce(
              (acc, list) => acc + list.length,
              0
            );
            const resourceCount = RESOURCE_META.length;
            const spellCount = Object.keys(SPELLS).length;
            const heroCount = Object.values(TAVERN_HERO_ROSTER).reduce(
              (acc, list) => acc + list.length,
              0
            );
            const scenarioCount = SCENARIO_CATALOG.length;
            return (
              <div className="text-xs text-[#E8D5B0]/90 homm-text-shadow max-w-2xl leading-relaxed">
                {factionCount} Cidades ({factionList.map((f) => f.name).join(', ')}) · {resourceCount} Recursos · {creatureCount} Criaturas (+ Evoluções ★) · {spellCount} Magias · {heroCount} Heróis · {scenarioCount} Mapas (P/M/G/GG) · Até 8 Jogadores (Pessoas/IA) · Taverna · Mercado · Editor de Mapas · Online
              </div>
            );
          })()}
        </div>

        {/* Right: Classic HoMM3 Floating Vertical Bronze/Wood Menu Column */}
        <aside className="relative z-10 w-80 lg:w-96 p-6 lg:p-8 flex flex-col justify-center">
          <div className="homm-frame-border homm-panel p-5 space-y-2.5">
            <div className="text-center font-display font-bold text-sm text-[#F5D677] pb-2 border-b border-[#6E5225]">
              Menu Principal
            </div>

            {gameState && (
              <button
                type="button"
                onClick={() => setScreen('playing')}
                className="homm-btn-gold w-full py-3 px-4 text-sm font-display flex items-center justify-center gap-2 cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                Continuar Partida
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                applyModePreset('solo');
                setScreen('setup');
              }}
              className={`${gameState ? 'homm-btn' : 'homm-btn-gold'} w-full py-3 px-4 text-sm font-display flex items-center justify-center gap-2 cursor-pointer`}
            >
              <Swords className="w-4 h-4" />
              Novo Jogo
            </button>

            <button
              type="button"
              onClick={() => setScreen('online_lobby')}
              className="homm-btn w-full py-3 px-4 text-sm font-display flex items-center justify-center gap-2 cursor-pointer"
            >
              <Globe className="w-4 h-4" />
              Multiplayer Online
            </button>

            <button
              type="button"
              onClick={() => setScreen('editor')}
              className="homm-btn w-full py-3 px-4 text-sm font-display flex items-center justify-center gap-2 cursor-pointer"
            >
              <MapIcon className="w-4 h-4" />
              Editor de Mapas
            </button>

            <button
              type="button"
              onClick={() => setScreen('bestiary')}
              className="homm-btn w-full py-3 px-4 text-sm font-display flex items-center justify-center gap-2 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              Bestiário & Cidades
            </button>

            <button
              type="button"
              onClick={() => setSaveLoadMode('load')}
              className="homm-btn w-full py-2.5 px-4 text-sm font-display flex items-center justify-center gap-2 cursor-pointer"
            >
              <ScrollText className="w-4 h-4 text-[#7BC4FF]" />
              Continuar jogo salvo
              {savedSlots.length > 0 ? ` (${savedSlots.length})` : ''}
            </button>

            <button
              type="button"
              onClick={handleExitDesktop}
              className="homm-btn w-full py-2.5 px-4 text-sm font-display flex items-center justify-center gap-2 cursor-pointer text-rose-200 border-[#8E3232]"
            >
              <Monitor className="w-4 h-4 text-rose-300" />
              Sair Desktop
            </button>
          </div>
        </aside>

        <SaveLoadModal
          open={saveLoadMode !== null}
          mode={saveLoadMode || 'load'}
          onClose={() => setSaveLoadMode(null)}
          activeGame={gameState}
          savedSlots={savedSlots}
          onSaveByName={handleSaveGameByName}
          onLoadSavedGame={handleLoadSavedGame}
          onDeleteSavedGame={handleDeleteSavedGame}
          onImportFile={handleImportSaveFile}
        />
      </div>
    );
  }

  // ============================================================================
  // RENDER: SUB-SCREENS (SETUP / BESTIARY / ONLINE / EDITOR)
  // ============================================================================
  return (
    <div className="min-h-screen bg-[#120C07] text-[#F2E6C9] flex flex-col">
      <header className="h-14 px-5 bg-[#1B120B] border-b-2 border-[#8C6D2E] flex items-center justify-between gap-8 shrink-0">
        <button
          type="button"
          onClick={() => setScreen('menu')}
          className="font-display text-base font-bold text-[#F5D677] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {GAME_BRAND.title}
        </button>

        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#D8C59B]">
          <button
            type="button"
            onClick={() => {
              setSetupMode('solo');
              setScreen('setup');
            }}
            className="hover:text-[#F5D677] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Novo Jogo
          </button>
          <button
            type="button"
            onClick={() => setScreen('online_lobby')}
            className="hover:text-[#F5D677] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Online
          </button>
          <button
            type="button"
            onClick={() => setScreen('editor')}
            className="hover:text-[#F5D677] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Editor
          </button>
          <button
            type="button"
            onClick={() => setScreen('bestiary')}
            className="hover:text-[#F5D677] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Bestiário
          </button>
        </nav>

        <button
          type="button"
          onClick={() => (gameState ? setScreen('playing') : setScreen('menu'))}
          className="homm-btn-gold px-4 py-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer"
        >
          {gameState ? 'Voltar ao Mapa' : 'Menu Principal'}
        </button>
      </header>

      {screen === 'online_lobby' && (
        <MultiplayerLobby
          clientId={clientIdRef.current}
          maps={maps}
          lobby={onlineLobby}
          connected={wsConnected}
          errorMsg={wsError}
          onCreateRoom={(playerName, roomName, mapId, faction, maxPlayers) =>
            sendWs({
              type: 'room:create',
              clientId: clientIdRef.current,
              playerName,
              roomName,
              mapId,
              faction,
              maxPlayers,
            })
          }
          onJoinRoom={(playerName, roomId, faction) =>
            sendWs({
              type: 'room:join',
              clientId: clientIdRef.current,
              playerName,
              roomId,
              faction,
            })
          }
          onUpdateFaction={(faction) => sendWs({ type: 'room:update_faction', faction })}
          onAddAi={() => sendWs({ type: 'room:add_ai' })}
          onRemoveAi={(targetClientId) => sendWs({ type: 'room:remove_ai', targetClientId })}
          onUpdateAiFaction={(targetClientId, faction) =>
            sendWs({ type: 'room:update_ai_faction', targetClientId, faction })
          }
          onToggleReady={() => sendWs({ type: 'room:toggle_ready' })}
          onSendChat={(text) => sendWs({ type: 'room:chat', text })}
          onStartGame={() => sendWs({ type: 'room:start' })}
          onLeaveLobby={() => {
            setOnlineLobby(null);
            wsRef.current?.close();
            setScreen('menu');
          }}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'editor' && (
        <MapEditor
          existingMaps={maps}
          onSaveMap={handleSaveCustomMap}
          onDeleteMap={handleDeleteCustomMap}
          onPlayMap={(customMap) => {
            handleSaveCustomMap(customMap);
            startLocalGame('solo', customMap);
          }}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'setup' && (
        <div className="max-w-6xl mx-auto w-full px-4 py-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#6E5225]">
            <div>
              <h2 className="text-2xl font-display font-bold text-[#F5D677]">
                {setupMode === 'solo' ? 'Novo Cenário' : 'Multiplayer Local (Hotseat)'}
              </h2>
              <p className="text-xs text-[#C8B288] mt-1">
                Escolha até 8 jogadores (Pessoas ou IA), tamanho (P/M/G/GG), {SCENARIO_CATALOG.length} mapas, {Object.keys(FACTIONS).length} cidades e {Object.values(TAVERN_HERO_ROSTER).reduce((acc, list) => acc + list.length, 0)} heróis.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 mr-2">
                <span className="text-[11px] text-[#C8B288] font-medium">Jogadores:</span>
                {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPlayerCount(n)}
                    className={`w-7 h-7 text-xs font-mono-nums font-bold cursor-pointer ${
                      playerCount === n ? 'homm-btn-gold' : 'homm-btn'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => applyModePreset('solo')}
                className={`px-3 py-1.5 text-xs cursor-pointer ${
                  setupMode === 'solo' ? 'homm-btn-gold' : 'homm-btn'
                }`}
              >
                Solo vs IA
              </button>
              <button
                type="button"
                onClick={() => applyModePreset('hotseat')}
                className={`px-3 py-1.5 text-xs cursor-pointer ${
                  setupMode === 'hotseat' ? 'homm-btn-gold' : 'homm-btn'
                }`}
              >
                Hotseat Local
              </button>
            </div>
          </div>

          {/* Difficulty Selector */}
          <div className="homm-panel p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-display font-bold text-[#F0CE68]">
                Nível de Dificuldade (IA)
              </h3>
              <p className="text-[11px] text-[#C8B288] mt-0.5">
                {DIFFICULTY_META[setupDifficulty].description}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Dificuldade">
              {(['easy', 'normal', 'hard', 'super_hard'] as GameDifficulty[]).map((diffId) => {
                const active = setupDifficulty === diffId;
                return (
                  <button
                    key={diffId}
                    type="button"
                    onClick={() => setSetupDifficulty(diffId)}
                    className={`px-3 py-1.5 text-xs font-display font-bold cursor-pointer ${
                      active ? 'homm-btn-gold' : 'homm-btn'
                    }`}
                  >
                    {DIFFICULTY_META[diffId].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="homm-panel p-5 space-y-4">
            {(() => {
              const SIZE_SHORT: Record<MapSizePresetId, string> = {
                small: 'P',
                medium: 'M',
                large: 'G',
                super: 'GG',
              };
              const filteredScenarios = SCENARIO_CATALOG.filter((s) => s.sizeId === sizeFilter);
              const customMaps = maps.filter((m) => !m.isBuiltIn);
              const activeScenario = SCENARIO_CATALOG.find((s) => s.id === selectedMapId);
              const activeCustom = customMaps.find((m) => m.id === selectedMapId);
              const activePreset = MAP_SIZE_PRESETS.find((p) => p.id === sizeFilter);

              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label
                      htmlFor="scenario-select"
                      className="block text-xs font-display font-bold text-[#F0CE68]"
                    >
                      Escolha o Tamanho e o Mapa
                    </label>
                    <div className="flex items-center gap-1.5" role="group" aria-label="Tamanho do mapa">
                      {MAP_SIZE_PRESETS.map((preset) => {
                        const active = sizeFilter === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setSizeFilter(preset.id);
                              const firstInSize = SCENARIO_CATALOG.find((s) => s.sizeId === preset.id);
                              if (firstInSize) setSelectedMapId(firstInSize.id);
                            }}
                            title={`${preset.label} (${preset.width}×${preset.height})`}
                            className={`px-3.5 py-1.5 text-xs font-display font-bold tracking-wide whitespace-nowrap cursor-pointer min-w-[46px] ${
                              active ? 'homm-btn-gold' : 'homm-btn'
                            }`}
                          >
                            {SIZE_SHORT[preset.id]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    <select
                      id="scenario-select"
                      value={selectedMapId}
                      onChange={(e) => setSelectedMapId(e.target.value)}
                      className="w-full bg-[#120C07] border border-[#8C6D2E] px-3.5 py-2.5 text-sm font-display text-[#FFF2CE] focus:outline-none focus:border-[#F0CE68] cursor-pointer"
                    >
                      <optgroup
                        label={`Mapas ${activePreset ? `${SIZE_SHORT[activePreset.id]} — ${activePreset.label} (${activePreset.width}×${activePreset.height})` : ''}`}
                      >
                        {filteredScenarios.map((scenario) => (
                          <option key={scenario.id} value={scenario.id}>
                            {scenario.name} — {scenario.themeLabel} ({scenario.castlesCount} cidades)
                          </option>
                        ))}
                      </optgroup>
                      {customMaps.length > 0 && (
                        <optgroup label="Mapas Customizados Salvos">
                          {customMaps.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.width}×{m.height})
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>

                    {(activeScenario || activeCustom) && (
                      <div className="homm-inset px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="font-display font-bold text-[#F5D677]">
                            {activeScenario ? activeScenario.name : activeCustom!.name}
                          </div>
                          <p className="text-[11px] text-[#C8B288] leading-snug">
                            {activeScenario ? activeScenario.description : activeCustom!.description}
                          </p>
                        </div>
                        <div className="flex sm:flex-col items-center sm:items-end gap-2 sm:gap-0.5 shrink-0 font-mono-nums text-[11px] text-[#E5D3AD]">
                          <span>
                            {activeScenario
                              ? `${SIZE_SHORT[activeScenario.sizeId]} · ${activeScenario.width}×${activeScenario.height}`
                              : `${activeCustom!.width}×${activeCustom!.height}`}
                          </span>
                          {activeScenario && (
                            <span className="text-[#BFA982]">
                              {activeScenario.castlesCount} cidades · {activeScenario.themeLabel}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {playerSlots.slice(0, playerCount).map((slotCfg, idx) => {
              const f = FACTIONS[slotCfg.faction];
              const slotColor = slotCfg.color || PLAYER_COLORS[idx % PLAYER_COLORS.length];
              const isAi = slotCfg.control === 'ai';
              const humanCount = playerSlots.slice(0, playerCount).filter((s) => s.control === 'human').length;
              const lockHuman = !isAi && humanCount <= 1;

              return (
                <div
                  key={idx}
                  className="homm-panel p-4 space-y-2.5"
                  style={{ borderTop: `3px solid ${slotColor}` }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-display font-bold" style={{ color: slotColor }}>
                      <MedievalFlagIcon color={slotColor} active size="sm" />
                      Jogador {idx + 1}
                    </div>
                    <div className="flex items-center gap-0.5" title="Escolher bandeira do jogador">
                      {PLAYER_COLORS.map((hex) => {
                        const selectedColor = slotColor === hex;
                        const label = PLAYER_COLOR_LABELS[hex] || hex;
                        return (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => {
                              soundFx.playUiTick();
                              setPlayerSlotColor(idx, hex);
                            }}
                            aria-label={`Bandeira ${label} para Jogador ${idx + 1}`}
                            title={`Bandeira ${label}`}
                            className={`p-0.5 rounded-xs cursor-pointer transition-all ${
                              selectedColor
                                ? 'scale-120 bg-[#F5D677]/18 ring-1 ring-[#FFE699] drop-shadow-[0_0_5px_rgba(255,230,153,0.9)]'
                                : 'opacity-65 hover:opacity-100 hover:scale-110'
                            }`}
                          >
                            <MedievalFlagIcon color={hex} active={selectedColor} size="md" />
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updatePlayerSlot(idx, { control: 'human' })}
                        className={`flex items-center gap-1 px-2 py-0.5 text-[10.5px] cursor-pointer ${
                          !isAi ? 'homm-btn-gold' : 'homm-btn opacity-75'
                        }`}
                      >
                        <User className="w-3 h-3" />
                        Pessoa
                      </button>
                      <button
                        type="button"
                        disabled={lockHuman}
                        onClick={() => updatePlayerSlot(idx, { control: 'ai' })}
                        className={`flex items-center gap-1 px-2 py-0.5 text-[10.5px] disabled:opacity-40 cursor-pointer ${
                          isAi ? 'homm-btn-gold' : 'homm-btn opacity-75'
                        }`}
                      >
                        <Bot className="w-3 h-3" />
                        IA
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={slotCfg.name}
                      onChange={(e) => updatePlayerSlot(idx, { name: e.target.value })}
                      placeholder={f.defaultHeroName}
                      className="w-full bg-[#120C07] border border-[#7A5C28] px-2.5 py-1.5 text-xs text-[#FFF2CE]"
                    />
                    <select
                      value={slotCfg.faction}
                      onChange={(e) => {
                        const next = e.target.value as FactionId;
                        updatePlayerSlot(idx, {
                          faction: next,
                          name: FACTIONS[next].defaultHeroName,
                          portrait: FACTIONS[next].defaultPortrait,
                          mountSkin: `hero_${next}`,
                        });
                      }}
                      className="w-full bg-[#120C07] border border-[#7A5C28] px-2.5 py-1.5 text-xs text-[#FFF2CE]"
                    >
                      {Object.values(FACTIONS).map((fac) => (
                        <option key={fac.id} value={fac.id}>
                          {fac.name} — {fac.heroClass}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="homm-inset p-2 flex items-center gap-2.5 text-xs">
                    <HeroPortrait portrait={slotCfg.portrait} name={f.defaultHeroName} sizeClass="w-11 h-11" />
                    <div className="homm-slot w-11 h-11 flex items-center justify-center shrink-0">
                      <CreatureArt creatureId={slotCfg.mountSkin} size={38} />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="font-display font-bold text-[#FFF2CE] text-[11.5px] truncate">
                        {slotCfg.name || f.defaultHeroName} {isAi ? '(IA)' : ''} ·{' '}
                        <span className="text-[#F0CE68] font-normal">{f.heroClass}</span>
                      </div>
                      <div className="text-[10px] text-[#C8B288] truncate">{f.defaultSpecialty}</div>
                      <div className="flex flex-wrap items-center gap-2 font-mono-nums text-[9.5px] text-[#E8D5B0]">
                        <span>ATQ {f.startStats.atk}</span>
                        <span>DEF {f.startStats.def}</span>
                        <span className="text-[#7BC4FF]">POD {f.startStats.pow}</span>
                        <span className="text-[#93C5FD]">CON {f.startStats.know}</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="space-y-0.5 text-[10px] text-[#C8B288]">
                      <span>Cavaleiro no Mapa</span>
                      <select
                        value={slotCfg.mountSkin}
                        onChange={(e) => updatePlayerSlot(idx, { mountSkin: e.target.value })}
                        className="w-full bg-[#120C07] border border-[#7A5C28] px-2 py-1 text-[11px] text-[#FFF2CE]"
                      >
                        {HERO_MOUNT_OPTIONS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-0.5 text-[10px] text-[#C8B288]">
                      <span>Retrato do Herói</span>
                      <select
                        value={slotCfg.portrait}
                        onChange={(e) => updatePlayerSlot(idx, { portrait: e.target.value as HeroPortraitKey })}
                        className="w-full bg-[#120C07] border border-[#7A5C28] px-2 py-1 text-[11px] text-[#FFF2CE]"
                      >
                        {HERO_PORTRAIT_OPTIONS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setScreen('menu')}
              className="homm-btn px-5 py-2.5 text-xs cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => startLocalGame(setupMode)}
              className="homm-btn-gold px-6 py-2.5 text-sm font-display cursor-pointer"
            >
              Iniciar Cenário
            </button>
          </div>
        </div>
      )}

      {screen === 'bestiary' && (
        <div className="max-w-6xl mx-auto w-full px-4 py-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#6E5225] pb-3">
            <div>
              <h2 className="text-2xl font-display font-bold text-[#F5D677]">
                Bestiário das {Object.keys(FACTIONS).length} Cidades (
                {Object.values(FACTION_CREATURES).reduce((acc, list) => acc + list.length, 0)} Criaturas · Base e Evoluído ★)
              </h2>
              <p className="text-xs text-[#C8B288] mt-1">
                Escolha um castelo abaixo para explorar seus {Math.max(...Object.values(FACTION_CREATURES).map((list) => list.length))} níveis de criaturas, custos e atributos evoluídos.
              </p>
              <div className="flex items-center gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setBestiaryShowUpgraded(false)}
                  className={`px-2.5 py-1 text-[11px] font-display cursor-pointer ${
                    !bestiaryShowUpgraded ? 'homm-btn-gold' : 'homm-btn'
                  }`}
                >
                  Base
                </button>
                <button
                  type="button"
                  onClick={() => setBestiaryShowUpgraded(true)}
                  className={`px-2.5 py-1 text-[11px] font-display cursor-pointer ${
                    bestiaryShowUpgraded ? 'homm-btn-gold' : 'homm-btn'
                  }`}
                >
                  Evoluído ★
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(FACTIONS) as FactionId[]).map((fid) => (
                <button
                  key={fid}
                  type="button"
                  onClick={() => setBestiaryFaction(fid)}
                  className={`px-3 py-1.5 text-xs font-display whitespace-nowrap cursor-pointer ${
                    bestiaryFaction === fid ? 'homm-btn-gold' : 'homm-btn'
                  }`}
                >
                  {FACTIONS[fid].name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {FACTION_CREATURES[bestiaryFaction].map((cId) => {
              const c = getCreatureEffectiveDef(cId, bestiaryShowUpgraded);
              return (
                <div
                  key={cId}
                  className={`homm-panel p-4 space-y-2.5 ${
                    bestiaryShowUpgraded ? 'border-[#F5D677]' : ''
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`homm-slot w-16 h-16 flex items-center justify-center shrink-0 relative ${
                        bestiaryShowUpgraded ? 'border-[#F5D677] shadow-[0_0_10px_rgba(245,214,119,0.35)]' : ''
                      }`}
                    >
                      <CreatureArt creatureId={cId} size={52} />
                      {bestiaryShowUpgraded && (
                        <span className="absolute top-0.5 right-1 text-[11px] text-[#F5D677] font-bold">
                          ★
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-[#E5C25C] font-mono-nums">
                        Tier {c.tier} {bestiaryShowUpgraded ? '· Evoluído ★' : ''} {c.isLegendary ? '· Campeão' : ''}
                      </div>
                      <h3 className={`font-display font-bold text-sm truncate ${bestiaryShowUpgraded ? 'text-[#FFE28A]' : 'text-[#FFF2CE]'}`}>
                        {c.name}
                      </h3>
                      <div className="text-[11px] font-mono-nums text-[#C9B38A]">
                        {c.cost.gold.toLocaleString('pt-BR')} Ouro
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-[#D0BB95] leading-relaxed">{c.description}</p>
                  <div className="grid grid-cols-4 gap-1 text-center text-[10px] font-mono-nums homm-inset p-1.5">
                    <div>
                      <span className="text-[#9E8A68] block">ATQ</span>
                      <strong className="text-white">{c.attack}</strong>
                    </div>
                    <div>
                      <span className="text-[#9E8A68] block">DEF</span>
                      <strong className="text-white">{c.defense}</strong>
                    </div>
                    <div>
                      <span className="text-[#9E8A68] block">PV</span>
                      <strong className="text-emerald-300">{c.hp}</strong>
                    </div>
                    <div>
                      <span className="text-[#9E8A68] block">VEL</span>
                      <strong className="text-sky-300">{c.speed}</strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-center pt-2">
            <Shield className="w-4 h-4 text-[#8C6D2E] mr-2" />
            <span className="text-xs text-[#BBA57E]">
              Dano: calculado com base em Ataque − Defesa, Habilidades Secundárias, Sorte e Bênção.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
