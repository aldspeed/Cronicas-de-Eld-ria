import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Castle as CastleIcon,
  ChevronDown,
  Coins,
  Crown,
  Globe,
  Handshake,
  Hourglass,
  Home,
  Map as MapIcon,
  Monitor,
  Settings,
  Shield,
  Swords,
  User,
  Users,
} from 'lucide-react';
import { AdventureMap, type MapViewportRect } from './components/AdventureMap.tsx';
import { CastleScreen } from './components/CastleScreen.tsx';
import { CombatArena } from './components/CombatArena.tsx';
import { CreatureArt, HeroPortrait } from './components/CreatureArt.tsx';
import { HeroExchangeModal } from './components/HeroExchangeModal.tsx';
import { HeroScreen } from './components/HeroScreen.tsx';
import { MapEditor } from './components/MapEditor.tsx';
import { Minimap } from './components/Minimap.tsx';
import { MultiplayerLobby } from './components/MultiplayerLobby.tsx';
import { ResourceBar } from './components/ResourceBar.tsx';
import { ScrollNoticeFrame } from './components/ScrollNoticeModal.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';
import {
  CREATURES,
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
  getBlockedAdventureHexKeys,
  getCastleDailyIncome,
  isCombatTurnAiControlled,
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
} from './shared/gameEngine.ts';
import type {
  BuildingId,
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
  listSavedGames,
  loadGameSettings,
  MOVE_STEP_MS,
  restoreSavedGame,
  saveGameSettings,
  saveGameToSlot,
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
      faction: FactionId;
      portrait: HeroPortraitKey;
      mountSkin: string;
      control: 'human' | 'ai';
    }[]
  >(() =>
    DEFAULT_SLOT_FACTIONS.map((f, idx) => ({
      name: FACTIONS[f].defaultHeroName,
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
      faction: FactionId;
      portrait: HeroPortraitKey;
      mountSkin: string;
      control: 'human' | 'ai';
    }>
  ) => {
    setPlayerSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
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
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [heroPickerOpen, setHeroPickerOpen] = useState(false);
  const [showGrid] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gameSettings, setGameSettings] = useState<GameSettings>(() => loadGameSettings());
  const [savedSlots, setSavedSlots] = useState<SavedGameSlot[]>(() => listSavedGames());
  const [menuBgErr, setMenuBgErr] = useState(false);
  const [viewportRect, setViewportRect] = useState<MapViewportRect | null>(null);
  const [focusHex, setFocusHex] = useState<{ q: number; r: number; nonce: number; instant?: boolean } | null>(null);
  const [marchState, setMarchState] = useState<{
    heroId: string;
    route: { q: number; r: number }[];
  } | null>(null);
  const pendingMeetHeroRef = useRef<{ heroId: string; targetHeroId: string } | null>(null);
  const prevInCombatRef = useRef(false);
  const prevCombatFxIdRef = useRef<string | null>(null);
  const prevEventIdRef = useRef<string | null>(null);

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

  // Sync persisted audio mute state to sound engine
  useEffect(() => {
    soundFx.muted = gameSettings.muted;
  }, [gameSettings.muted]);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    soundFx.muted = next.muted;
    setGameSettings(next);
    saveGameSettings(next);
  }, []);

  const handleSaveCurrentGame = useCallback(() => {
    if (!gameState) return { ok: false, error: 'Nenhuma partida ativa para salvar.' };
    if (gameState.mode === 'online') {
      return { ok: false, error: 'Partidas online são salvas no servidor.' };
    }
    const slotId = `save_${gameState.mapId}_${gameState.mode}`;
    const res = saveGameToSlot(slotId, gameState);
    setSavedSlots(res.slots);
    return { ok: res.ok, error: res.error };
  }, [gameState]);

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
    const state = createGameFromMap(map, effectiveMode, activeConfigs);
    setGameState(state);
    setOpenCastleId(null);
    setOpenHeroId(null);
    setMarchState(null);
    const firstHero = state.heroes.find((h) => h.ownerId === state.players[0].id);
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
    return gameState.players[0].id;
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

  // Trigger battle fanfare & stop marching when entering combat
  useEffect(() => {
    const inCombat = Boolean(gameState?.combat);
    if (inCombat && !prevInCombatRef.current) {
      setMarchState(null);
      soundFx.playBattleStart();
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
    } else if (text.includes('coletou') || text.includes('encontrou') || text.includes('baú')) {
      soundFx.playGold();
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
        nextStep.r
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
        pendingMeetHeroRef.current = null;
        setMarchState(null);
        if (meet && !interrupted && afterHero && meet.heroId === afterHero.id) {
          const targetH = updated.heroes.find((h) => h.id === meet.targetHeroId && !h.garrisonedInCastleId);
          if (targetH && hexDistance(afterHero.q, afterHero.r, targetH.q, targetH.r) <= 1) {
            setExchangeHeroPair({ a: afterHero.id, b: targetH.id });
          }
        }
      } else {
        setMarchState({ heroId: marchState.heroId, route: rest });
      }
    }, MOVE_STEP_MS[gameSettings.moveSpeed]);

    return () => clearTimeout(timer);
  }, [marchState, gameState, viewingPlayerId, openCastleId, openHeroId, exchangeHeroPair, settingsOpen, gameSettings.moveSpeed]);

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
      settingsOpen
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
      dispatchGameAction(
        (prev) => moveHeroOnMap(prev, viewingPlayerId, hero.id, targetQ, targetR),
        { kind: 'moveHero', heroId: hero.id, q: targetQ, r: targetR }
      );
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
    const dailyIncome = ownedCastles.reduce((sum, c) => sum + getCastleDailyIncome(c), 0);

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
              plannedRoute={marchState?.route}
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
                  setGameState((prev) =>
                    prev ? moveHeroOnMap(prev, viewingPlayerId, heroId, q, r) : prev
                  );
                } else {
                  setMarchState({
                    heroId,
                    route: result.path.map((s) => ({ q: s.q, r: s.r })),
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
                  setMarchState({ heroId: heroA.id, route: bestPath });
                } else {
                  setFocusHex({ q: heroB.q, r: heroB.r, nonce: Date.now() });
                  dispatchGameAction(
                    (prev) => ({ ...prev, selectedHeroId: heroB.id }),
                    { kind: 'selectHero', heroId: heroB.id }
                  );
                }
              }}
            />
          </div>

          <ResourceBar
            resources={viewingPlayer.resources}
            day={gameState.day}
            week={gameState.week}
            month={gameState.month}
            income={dailyIncome}
          />
        </div>

        {/* VERTICAL HEROES & CITIES BARS right beside the command box */}
        <div className="shrink-0 flex gap-1">
          {/* Heroes Bar (max 8 field heroes + garrisoned shown with badge) */}
          <div
            className="w-[58px] sm:w-[64px] homm-frame-border homm-panel flex flex-col overflow-hidden"
            title={`Heróis em campo: ${fieldHeroCount}/${MAX_FIELD_HEROES}`}
          >
            <div className="px-1 py-1 bg-[#1B120B] border-b border-[#6E5225] flex flex-col items-center justify-center shrink-0">
              <div className="flex items-center gap-0.5 text-[9.5px] font-display font-bold text-[#F5D677] leading-none">
                <User className="w-3 h-3 shrink-0" />
                <span>Heróis</span>
              </div>
              <span
                className={`text-[9px] font-mono-nums leading-tight mt-0.5 ${
                  fieldHeroCount >= MAX_FIELD_HEROES ? 'text-amber-300' : 'text-[#CBB58A]'
                }`}
              >
                {fieldHeroCount}/{MAX_FIELD_HEROES}
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-1 space-y-1 min-h-0">
              {ownedHeroes.length === 0 ? (
                <div className="text-[9px] text-[#7D6B4E] text-center py-2">—</div>
              ) : (
                ownedHeroes.map((h) => {
                  const sel = h.id === selectedHero?.id;
                  const isGarrisoned = Boolean(h.garrisonedInCastleId);
                  const movePct = Math.max(0, Math.min(100, (h.movement / Math.max(1, h.maxMovement)) * 100));
                  const manaPct = Math.max(0, Math.min(100, (h.mana / Math.max(1, h.maxMana)) * 100));
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => {
                        setCityPickerOpen(false);
                        setHeroPickerOpen(false);
                        if (isGarrisoned && h.garrisonedInCastleId) {
                          setOpenCastleId(h.garrisonedInCastleId);
                          return;
                        }
                        setFocusHex({ q: h.q, r: h.r, nonce: Date.now() });
                        if (sel) {
                          setOpenHeroId(h.id);
                        } else {
                          dispatchGameAction(
                            (prev) => ({ ...prev, selectedHeroId: h.id }),
                            { kind: 'selectHero', heroId: h.id }
                          );
                        }
                      }}
                      title={`${h.name} (Nv.${h.level})${
                        isGarrisoned
                          ? ' · Na Guarnição (clique para abrir cidade)'
                          : ` · Mov ${h.movement.toFixed(0)}/${h.maxMovement} · MP ${h.mana}`
                      }`}
                      className={`w-full p-1 flex flex-col items-center gap-0.5 homm-slot cursor-pointer relative ${
                        sel && !isGarrisoned ? 'homm-slot-selected' : 'hover:border-[#F0CE68]'
                      }`}
                    >
                      {isGarrisoned && (
                        <span
                          className="absolute top-0.5 right-0.5 z-10 w-3.5 h-3.5 bg-[#1B120B] border border-[#D4AF37] flex items-center justify-center"
                          title="Dentro da cidade"
                        >
                          <CastleIcon className="w-2.5 h-2.5 text-[#F5D677]" />
                        </span>
                      )}
                      <div className="flex items-center justify-center gap-0.5 w-full">
                        <div className="w-1 h-8 bg-[#0E0A07] flex flex-col justify-end overflow-hidden shrink-0">
                          <div className="w-full bg-emerald-400" style={{ height: `${movePct}%` }} />
                        </div>
                        <HeroPortrait portrait={h.portrait} name={h.name} sizeClass="w-8 h-8 shrink-0" />
                        <div className="w-1 h-8 bg-[#0E0A07] flex flex-col justify-end overflow-hidden shrink-0">
                          <div className="w-full bg-sky-400" style={{ height: `${manaPct}%` }} />
                        </div>
                      </div>
                      <span className="text-[8.5px] leading-tight text-[#F2E2B2] font-semibold truncate w-full text-center">
                        {h.name.split(' ')[0]}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Cities Bar (unlimited count, scrollable vertically) */}
          <div
            className="w-[58px] sm:w-[64px] homm-frame-border homm-panel flex flex-col overflow-hidden"
            title={`Cidades: ${ownedCastles.length} (ilimitado)`}
          >
            <div className="px-1 py-1 bg-[#1B120B] border-b border-[#6E5225] flex flex-col items-center justify-center shrink-0">
              <div className="flex items-center gap-0.5 text-[9.5px] font-display font-bold text-[#F5D677] leading-none">
                <CastleIcon className="w-3 h-3 shrink-0" />
                <span>Cidades</span>
              </div>
              <span className="text-[9px] font-mono-nums text-[#CBB58A] leading-tight mt-0.5">
                {ownedCastles.length}
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-1 space-y-1 min-h-0">
              {ownedCastles.length === 0 ? (
                <div className="text-[9px] text-[#7D6B4E] text-center py-2">—</div>
              ) : (
                ownedCastles.map((c) => {
                  const isOpen = openCastleId === c.id;
                  const hasGarrisonHero = Boolean(c.garrisonHeroId);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setCityPickerOpen(false);
                        setHeroPickerOpen(false);
                        setOpenCastleId(c.id);
                      }}
                      title={`${c.name} · ${FACTIONS[c.faction].name}${
                        !c.builtToday ? ' · Pode construir hoje' : ''
                      }${hasGarrisonHero ? ' · Herói na guarnição' : ''}`}
                      className={`w-full p-1 flex flex-col items-center gap-0.5 homm-slot cursor-pointer relative ${
                        isOpen ? 'homm-slot-selected' : 'hover:border-[#F0CE68]'
                      }`}
                    >
                      {!c.builtToday && (
                        <span
                          className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-amber-400 border border-[#1B120B]"
                          title="Pode construir hoje"
                        />
                      )}
                      {hasGarrisonHero && (
                        <span
                          className="absolute top-0.5 left-0.5 w-2 h-2 rounded-full bg-sky-400 border border-[#1B120B]"
                          title="Herói na guarnição"
                        />
                      )}
                      <div className="w-8 h-8 flex items-center justify-center bg-[#21170E] border border-[#6E5225]">
                        <CastleIcon
                          className="w-5 h-5"
                          style={{ color: FACTIONS[c.faction].accentColor || '#F0CE68' }}
                        />
                      </div>
                      <span className="text-[8.5px] leading-tight text-[#F2E2B2] font-semibold truncate w-full text-center">
                        {c.name.split(' ')[0]}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* RIGHT SIDEBAR: Authentic HoMM3 Bronze/Wood Command Column */}
        <aside className="w-[264px] shrink-0 homm-frame-border homm-panel flex flex-col overflow-hidden">
          {/* 1. Minimap */}
          <div className="p-2 border-b border-[#6E5225]">
            <Minimap
              state={gameState}
              viewingPlayerId={viewingPlayerId}
              viewportRect={viewportRect}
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

          {/* 2. Date / Turn Banner */}
          <div className="px-2.5 py-1.5 bg-[#1B120B] border-b border-[#6E5225] flex items-center justify-between text-[11px]">
            <span className="font-display font-bold truncate" style={{ color: activePlayer?.color }}>
              {activePlayer?.name}
            </span>
            <span className="font-mono-nums text-[#E5C25C] shrink-0">
              M{gameState.month}·S{gameState.week}·D{gameState.day}
            </span>
          </div>

          {/* 3. Unified Command Field — all buttons & selectors together in one single grid */}
          <div className="relative p-2 border-b border-[#6E5225] space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              {/* Herói (Cavaleiro) selector button */}
              <button
                type="button"
                disabled={ownedHeroes.length === 0}
                onClick={() => {
                  setCityPickerOpen(false);
                  if (ownedHeroes.length === 1) {
                    const only = ownedHeroes[0];
                    setFocusHex({ q: only.q, r: only.r, nonce: Date.now() });
                    dispatchGameAction(
                      (prev) => ({ ...prev, selectedHeroId: only.id }),
                      { kind: 'selectHero', heroId: only.id }
                    );
                  } else if (ownedHeroes.length > 1) {
                    setHeroPickerOpen((v) => !v);
                  }
                }}
                className={`homm-btn h-9 px-2 flex items-center justify-between gap-1 text-[11px] font-display cursor-pointer ${
                  heroPickerOpen ? 'border-[#F4CE52]' : ''
                }`}
                title={
                  ownedHeroes.length > 1
                    ? 'Escolher cavaleiro'
                    : selectedHero
                    ? `Centralizar em ${selectedHero.name}`
                    : 'Sem heróis'
                }
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  {selectedHero ? (
                    <HeroPortrait portrait={selectedHero.portrait} name={selectedHero.name} sizeClass="w-5 h-5" />
                  ) : (
                    <User className="w-3.5 h-3.5 text-[#F4CE52] shrink-0" />
                  )}
                  <span className="truncate">
                    {selectedHero ? selectedHero.name.split(' ')[0] : 'Herói'}
                  </span>
                </span>
                {ownedHeroes.length > 1 && (
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#E5C25C] shrink-0 transition-transform ${
                      heroPickerOpen ? 'rotate-180' : ''
                    }`}
                  />
                )}
              </button>

              {/* Cidades button — direct open if 1, scrollable list if >1 */}
              <button
                type="button"
                disabled={ownedCastles.length === 0}
                onClick={() => {
                  setHeroPickerOpen(false);
                  if (ownedCastles.length === 1) {
                    setCityPickerOpen(false);
                    setOpenCastleId(ownedCastles[0].id);
                  } else if (ownedCastles.length > 1) {
                    setCityPickerOpen((v) => !v);
                  }
                }}
                className={`homm-btn h-9 px-2 flex items-center justify-between gap-1 text-[11px] font-display cursor-pointer whitespace-nowrap ${
                  cityPickerOpen ? 'border-[#F4CE52]' : ''
                }`}
                title={
                  ownedCastles.length > 1
                    ? 'Escolher cidade para abrir'
                    : ownedCastles[0]
                    ? `Abrir ${ownedCastles[0].name}`
                    : 'Sem cidades'
                }
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <CastleIcon className="w-3.5 h-3.5 text-[#F4CE52] shrink-0" />
                  <span className="truncate">Cidades ({ownedCastles.length})</span>
                </span>
                {ownedCastles.length > 1 && (
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#E5C25C] shrink-0 transition-transform ${
                      cityPickerOpen ? 'rotate-180' : ''
                    }`}
                  />
                )}
              </button>

              {/* Abrir Ficha do Herói */}
              <button
                type="button"
                disabled={!selectedHero}
                onClick={() => {
                  setCityPickerOpen(false);
                  setHeroPickerOpen(false);
                  if (selectedHero) setOpenHeroId(selectedHero.id);
                }}
                className="homm-btn h-9 px-2 flex items-center justify-center gap-1.5 text-[11px] font-display cursor-pointer whitespace-nowrap"
                title="Abrir Ficha do Herói"
              >
                <User className="w-3.5 h-3.5 text-[#F4CE52] shrink-0" />
                <span>Ficha do Herói</span>
              </button>

              {/* Configurações */}
              <button
                type="button"
                onClick={() => {
                  setCityPickerOpen(false);
                  setHeroPickerOpen(false);
                  setSettingsOpen(true);
                }}
                className="homm-btn h-9 px-2 flex items-center justify-center gap-1.5 text-[11px] font-display cursor-pointer whitespace-nowrap"
                title="Configurações"
              >
                <Settings className="w-3.5 h-3.5 text-[#E5C25C] shrink-0" />
                <span>Configurações</span>
              </button>

              {/* Menu Principal */}
              <button
                type="button"
                onClick={() => {
                  setCityPickerOpen(false);
                  setHeroPickerOpen(false);
                  setScreen('menu');
                }}
                className="homm-btn col-span-2 h-8 px-2 flex items-center justify-center gap-1.5 text-[11px] font-display cursor-pointer whitespace-nowrap"
                title="Menu Principal"
              >
                <Home className="w-3.5 h-3.5 shrink-0" />
                <span>Menu Principal</span>
              </button>

              {/* Iconic Golden End Turn Hourglass Button */}
              <button
                type="button"
                disabled={!canControlActiveTurn}
                onClick={() => {
                  setCityPickerOpen(false);
                  setHeroPickerOpen(false);
                  setMarchState(null);
                  soundFx.playTurnStart();
                  dispatchGameAction(
                    (prev) => endPlayerTurn(prev, viewingPlayerId),
                    { kind: 'endTurn' }
                  );
                }}
                className="homm-btn-gold col-span-2 py-2.5 text-xs font-display flex items-center justify-center gap-2 cursor-pointer"
              >
                <Hourglass className="w-4 h-4" />
                {canControlActiveTurn ? 'Finalizar Turno (E)' : 'Turno do Oponente...'}
              </button>
            </div>

            {/* Scrollable Hero Picker Dropdown (shown when >1 hero) */}
            {heroPickerOpen && ownedHeroes.length > 1 && (
              <div className="absolute left-2 right-2 top-[48px] z-40 homm-panel border-2 border-[#D4AF37] shadow-2xl p-1.5 max-h-48 overflow-y-auto space-y-1">
                <div className="text-[10px] font-display text-[#E5C25C] px-1 pb-1 border-b border-[#6E5225]/60">
                  Escolher Cavaleiro ({ownedHeroes.length})
                </div>
                {ownedHeroes.map((h) => {
                  const sel = h.id === selectedHero?.id;
                  const movePct = Math.max(0, Math.min(100, (h.movement / h.maxMovement) * 100));
                  const manaPct = Math.max(0, Math.min(100, (h.mana / h.maxMana) * 100));
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => {
                        setHeroPickerOpen(false);
                        setFocusHex({ q: h.q, r: h.r, nonce: Date.now() });
                        if (sel) setOpenHeroId(h.id);
                        else
                          dispatchGameAction(
                            (prev) => ({ ...prev, selectedHeroId: h.id }),
                            { kind: 'selectHero', heroId: h.id }
                          );
                      }}
                      className={`w-full p-1.5 flex items-center gap-1.5 homm-slot cursor-pointer ${
                        sel ? 'homm-slot-selected' : 'hover:border-[#F0CE68]'
                      }`}
                    >
                      <div className="w-1.5 h-7 bg-[#0E0A07] flex flex-col justify-end overflow-hidden shrink-0">
                        <div className="w-full bg-emerald-400" style={{ height: `${movePct}%` }} />
                      </div>
                      <HeroPortrait portrait={h.portrait} name={h.name} sizeClass="w-7 h-7" />
                      <div className="w-1.5 h-7 bg-[#0E0A07] flex flex-col justify-end overflow-hidden shrink-0">
                        <div className="w-full bg-sky-400" style={{ height: `${manaPct}%` }} />
                      </div>
                      <div className="min-w-0 flex-1 text-left">
                        <div className="text-[11px] font-bold text-[#F6E2A2] truncate">{h.name}</div>
                        <div className="text-[9.5px] font-mono-nums text-[#C8B288]">
                          Nv.{h.level} · Mov {h.movement.toFixed(0)} · MP {h.mana}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Scrollable City Picker Dropdown (shown when >1 city) */}
            {cityPickerOpen && ownedCastles.length > 1 && (
              <div className="absolute left-2 right-2 top-[48px] z-40 homm-panel border-2 border-[#D4AF37] shadow-2xl p-1.5 max-h-52 overflow-y-auto space-y-1">
                <div className="text-[10px] font-display text-[#E5C25C] px-1 pb-1 border-b border-[#6E5225]/60">
                  Escolher Cidade ({ownedCastles.length})
                </div>
                {ownedCastles.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setCityPickerOpen(false);
                      setOpenCastleId(c.id);
                    }}
                    className="w-full p-2 homm-slot hover:border-[#F0CE68] flex items-center gap-2 cursor-pointer text-left"
                  >
                    <CastleIcon className="w-4 h-4 text-[#F0CE68] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-display font-bold text-[#F6E2A2] truncate">
                        {c.name}
                      </div>
                      <div className="text-[9.5px] text-[#C8B288] truncate">
                        {FACTIONS[c.faction].name} · {getCastleDailyIncome(c).toLocaleString('pt-BR')} Ouro/dia
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 5. Selected Hero Card + 7-Slot Army Preview */}
          <div className="p-2 border-b border-[#6E5225] space-y-2">
            {selectedHero ? (
              <>
                <button
                  type="button"
                  onClick={() => setOpenHeroId(selectedHero.id)}
                  className="w-full flex items-center gap-2 text-left hover:brightness-110 cursor-pointer"
                >
                  <HeroPortrait portrait={selectedHero.portrait} name={selectedHero.name} sizeClass="w-11 h-11" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-display font-bold text-[#F6E2A2] truncate">
                      {selectedHero.name}
                    </div>
                    <div className="text-[10px] text-[#C8B288]">
                      {selectedHero.heroClass} · Nv.{selectedHero.level}
                    </div>
                    <div className="text-[10px] font-mono-nums text-[#8CE07A]">
                      Mov {selectedHero.movement.toFixed(1)}/{selectedHero.maxMovement} · MP {selectedHero.mana}
                    </div>
                  </div>
                </button>

                <div className="grid grid-cols-4 gap-1 text-center text-[10px] font-mono-nums homm-inset p-1">
                  <div>
                    <span className="text-[#B8A17A] block">ATQ</span>
                    <strong className="text-[#FFF3CD]">{selectedHero.attack}</strong>
                  </div>
                  <div>
                    <span className="text-[#B8A17A] block">DEF</span>
                    <strong className="text-[#FFF3CD]">{selectedHero.defense}</strong>
                  </div>
                  <div>
                    <span className="text-[#B8A17A] block">POD</span>
                    <strong className="text-sky-300">{selectedHero.spellPower}</strong>
                  </div>
                  <div>
                    <span className="text-[#B8A17A] block">CON</span>
                    <strong className="text-emerald-300">{selectedHero.knowledge}</strong>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-0.5">
                  {selectedHero.army.map((stack, idx) => {
                    const eff = stack ? getCreatureEffectiveDef(stack.creatureId, stack.upgraded) : null;
                    return (
                      <div
                        key={idx}
                        title={stack && eff ? `${eff.name}${stack.upgraded ? ' ★' : ''} (${stack.count})` : 'Vazio'}
                        className={`relative homm-slot h-11 flex flex-col items-center justify-center p-0.5 ${
                          stack?.upgraded ? 'border-[#F5D677]' : ''
                        }`}
                      >
                        {stack ? (
                          <>
                            {stack.upgraded && (
                              <span className="absolute top-0 right-0.5 text-[8px] leading-none text-[#F5D677] font-bold">
                                ★
                              </span>
                            )}
                            <CreatureArt creatureId={stack.creatureId} size={22} />
                            <span className="text-[9px] font-mono-nums font-bold text-[#FFF2CE] leading-none">
                              {stack.count}
                            </span>
                          </>
                        ) : (
                          <span className="text-[8px] text-[#5C4B32]">—</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="text-xs text-[#A99573] text-center py-3">
                Nenhum herói selecionado.
              </div>
            )}
          </div>

          {/* 6. Compact Chronicle Log */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5 min-h-[70px] bg-[#160F09]">
            <div className="text-[10px] font-display text-[#C9B38A]">Crônica</div>
            {gameState.eventLog.slice(0, 10).map((ev) => (
              <div key={ev.id} className="text-[10.5px] text-[#D8C59B] leading-snug">
                <span className="font-mono-nums text-[#8C6D2E] mr-1">D{ev.day}</span>
                {ev.text}
              </div>
            ))}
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
              soundFx.playGold();
              dispatchGameAction(
                (prev) => buildCastleBuilding(prev, viewingPlayerId, castleId, buildingId),
                { kind: 'build', castleId, buildingId }
              );
            }}
            onRecruit={(castleId, creatureId, amount) => {
              soundFx.playGold();
              dispatchGameAction(
                (prev) => recruitCastleCreature(prev, viewingPlayerId, castleId, creatureId, amount),
                { kind: 'recruit', castleId, creatureId, amount }
              );
            }}
            onUpgradeDwelling={(castleId, tier) => {
              soundFx.playTurnStart();
              dispatchGameAction(
                (prev) => upgradeCastleDwelling(prev, viewingPlayerId, castleId, tier),
                { kind: 'upgradeDwelling', castleId, tier }
              );
            }}
            onUpgradeStack={(castleId, zone, slotIndex) => {
              soundFx.playGold();
              dispatchGameAction(
                (prev) => upgradeArmyStack(prev, viewingPlayerId, castleId, zone, slotIndex),
                { kind: 'upgradeStack', castleId, zone, slotIndex }
              );
            }}
            onUpgradeAllStacks={(castleId) => {
              soundFx.playTurnStart();
              dispatchGameAction(
                (prev) => upgradeAllCastleStacks(prev, viewingPlayerId, castleId),
                { kind: 'upgradeAllStacks', castleId }
              );
            }}
            onRecruitHero={(castleId, poolIndex) => {
              soundFx.playTurnStart();
              dispatchGameAction(
                (prev) => recruitHeroFromTavern(prev, viewingPlayerId, castleId, poolIndex),
                { kind: 'recruitHero', castleId, poolIndex }
              );
            }}
            onBuyWarMachine={(castleId, machineId: WarMachineId) => {
              soundFx.playGold();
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
            canControl={canControlActiveTurn && openHero.ownerId === viewingPlayerId}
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
              soundFx.playGold();
              dispatchGameAction(
                (prev) => equipArtifactFromBackpack(prev, viewingPlayerId, heroId, index),
                { kind: 'equipArtifact', heroId, index }
              );
            }}
            onUnequipArtifact={(heroId, index) => {
              dispatchGameAction(
                (prev) => unequipArtifact(prev, viewingPlayerId, heroId, index),
                { kind: 'unequipArtifact', heroId, index }
              );
            }}
            onClose={() => setOpenHeroId(null)}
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
              soundFx.playGold();
              dispatchGameAction(
                (prev) => equipArtifactFromBackpack(prev, viewingPlayerId, heroId, index),
                { kind: 'equipArtifact', heroId, index }
              );
            }}
            onUnequipArtifact={(heroId, index) =>
              dispatchGameAction(
                (prev) => unequipArtifact(prev, viewingPlayerId, heroId, index),
                { kind: 'unequipArtifact', heroId, index }
              )
            }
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
              soundFx.playVictory();
              dispatchGameAction(
                (prev) => closeFinishedCombat(prev),
                { kind: 'combatClose' }
              );
            }}
            battleSpeed={gameSettings.battleSpeed}
          />
        )}

        {/* SETTINGS SCROLL MODAL */}
        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          settings={gameSettings}
          onUpdateSettings={handleUpdateSettings}
          activeGame={gameState}
          savedSlots={savedSlots}
          onSaveCurrentGame={handleSaveCurrentGame}
          onLoadSavedGame={handleLoadSavedGame}
          onDeleteSavedGame={handleDeleteSavedGame}
          onNewGame={() => {
            setGameState(null);
            setScreen('setup');
          }}
          onGoHome={() => setScreen('menu')}
          onExitDesktop={handleExitDesktop}
        />

        {/* NEUTRAL TROOP DIPLOMACY / RECRUITMENT SCROLL MODAL */}
        {gameState.pendingDiplomacy &&
          gameState.pendingDiplomacy.playerId === viewingPlayerId &&
          (() => {
            const offer = gameState.pendingDiplomacy;
            const cDef = CREATURES[offer.creatureId];
            const playerGold = viewingPlayer?.resources.gold || 0;
            const canAffordOffer = offer.offerType === 'free' || playerGold >= offer.goldCost;
            return (
              <div className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-6">
                <ScrollNoticeFrame
                  maxWidthClass="max-w-lg"
                  variant={offer.offerType === 'free' ? 'victory' : 'royal'}
                  sealIcon={<Handshake className="w-6 h-6" />}
                >
                  <div className="text-center space-y-3.5">
                    <div>
                      <h3 className="text-xl font-display font-bold text-[#341E0A]">
                        {offer.offerType === 'free'
                          ? 'Tropa Oferece Adesão!'
                          : 'Proposta de Contratação'}
                      </h3>
                      <p className="text-xs text-[#6B461D] mt-0.5">
                        {offer.count}× {cDef?.name || offer.creatureId} · Tier {cDef?.tier ?? 1} · Chance de persuasão: {offer.joinChancePct}%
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
                            (prev) => resolveDiplomacyChoice(prev, viewingPlayerId, 'accept'),
                            { kind: 'diplomacyChoice', decision: 'accept' }
                          );
                        }}
                        className="homm-btn-gold p-3 text-center cursor-pointer disabled:opacity-45"
                      >
                        <div className="font-display font-bold text-sm">
                          {offer.offerType === 'free'
                            ? 'Aceitar na Equipe'
                            : `Contratar (${offer.goldCost.toLocaleString('pt-BR')} Ouro)`}
                        </div>
                        <div className="text-[11px] opacity-85 mt-0.5">
                          {offer.offerType === 'free'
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
                          Recusar e lutar por XP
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

        {/* WEEKLY ASTROLOGERS ANNOUNCEMENT SCROLL */}
        {gameState.weekAnnouncement && !gameState.turnTransitionPlayerId && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-6">
            <ScrollNoticeFrame
              maxWidthClass="max-w-md"
              variant="royal"
              sealIcon={<Crown className="w-6 h-6" />}
            >
              <div className="text-center space-y-4">
                <h3 className="text-xl font-display font-bold text-[#341E0A]">
                  Mês {gameState.month}, Semana {gameState.week}
                </h3>
                <div className="homm-scroll-divider" />
                <p className="text-sm text-[#432910] leading-relaxed">{gameState.weekAnnouncement}</p>
                <button
                  type="button"
                  onClick={() =>
                    dispatchGameAction(
                      (prev) => dismissWeekAnnouncement(prev),
                      { kind: 'dismissWeek' }
                    )
                  }
                  className="homm-btn-gold px-8 py-2 text-sm cursor-pointer"
                >
                  Confirmar
                </button>
              </div>
            </ScrollNoticeFrame>
          </div>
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
              Novo Jogo (vs IA)
            </button>

            <button
              type="button"
              onClick={() => {
                applyModePreset('hotseat');
                setScreen('setup');
              }}
              className="homm-btn w-full py-3 px-4 text-sm font-display flex items-center justify-center gap-2 cursor-pointer"
            >
              <Users className="w-4 h-4" />
              Multiplayer Local (Hotseat)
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
          </div>
        </aside>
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
                {setupMode === 'solo' ? 'Novo Cenário vs IA' : 'Multiplayer Local (Hotseat / IA)'}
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
              const slotColor = PLAYER_COLORS[idx % PLAYER_COLORS.length];
              const isAi = slotCfg.control === 'ai';
              const humanCount = playerSlots.slice(0, playerCount).filter((s) => s.control === 'human').length;
              const lockHuman = !isAi && humanCount <= 1;

              return (
                <div
                  key={idx}
                  className="homm-panel p-4 space-y-2.5"
                  style={{ borderTop: `3px solid ${slotColor}` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-display font-bold" style={{ color: slotColor }}>
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: slotColor }} />
                      Jogador {idx + 1}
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
