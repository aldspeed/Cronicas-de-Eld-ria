import {
  ADVENTURE_SPELLS,
  ARTIFACT_SETS,
  ARTIFACTS,
  CREATURES,
  DIFFICULTY_META,
  FACTION_CREATURES,
  FACTIONS,
  getCreatureEffectiveDef,
  getCreatureUpgradeCost,
  getDwellingUpgradeCost,
  getFactionBuildings,
  GUILD_SPELL_QUOTA,
  INITIAL_RESOURCES,
  isDwellingTierUpgraded,
  PLAYER_COLORS,
  rollWeeklyEvent,
  SECONDARY_SKILLS,
  SPELLS,
  TAVERN_HERO_ROSTER,
  WAR_MACHINES,
  WEEK_ANNOUNCEMENTS,
} from './gameData.ts';
import type {
  AdventureSpellId,
  AiReplayStep,
  ArmyStack,
  ArtifactSlot,
  BuildingId,
  Castle,
  CombatLogEntry,
  CombatObstacle,
  CombatState,
  CombatUnit,
  CustomMapDefinition,
  FactionId,
  GameDifficulty,
  GameMode,
  GameState,
  Hero,
  HeroPortraitKey,
  MapObject,
  PlayerControlType,
  PlayerState,
  Resources,
  ResourceType,
  SecondarySkillId,
  SkillLevel,
  SpellId,
  TerrainType,
  WarMachineId,
} from './gameTypes.ts';
import {
  buildStaticClearKeys,
  findAdventurePath,
  getCombatReachableHexes,
  getHexesInRadius,
  getHexNeighbors,
  getMicroPropAt,
  isMicroPropBlockingAt,
  isTerrainPassable,
  hexDistance,
  hexKey,
} from './hexMath.ts';

function cloneState<T>(obj: T): T {
  if (obj && typeof obj === 'object' && 'tiles' in obj && Array.isArray((obj as { tiles: unknown }).tiles)) {
    const asRec = obj as Record<string, unknown>;
    const savedTiles = asRec.tiles;
    const copy = JSON.parse(JSON.stringify({ ...asRec, tiles: [] })) as Record<string, unknown>;
    copy.tiles = savedTiles;
    return copy as T;
  }
  return JSON.parse(JSON.stringify(obj)) as T;
}

/**
 * Fast shallow clone for single-step hero movement on large maps (avoids full JSON round-trip per tile).
 */
function cloneStateForHeroMove(prev: GameState, playerId: string, heroId: string): GameState {
  const players = prev.players.map((p) =>
    p.id === playerId ? { ...p, resources: { ...p.resources }, exploredHexKeys: [...p.exploredHexKeys] } : p
  );
  const heroes = prev.heroes.map((h) =>
    h.id === heroId ? { ...h, visitedObjects: [...h.visitedObjects], spells: [...h.spells] } : h
  );
  return {
    ...prev,
    players,
    heroes,
    objects: [...prev.objects],
    castles: [...prev.castles],
    eventLog: [...prev.eventLog],
  };
}

function isSameEquipmentGroup(a: ArtifactSlot, b: ArtifactSlot): boolean {
  const isHandA = a === 'ring' || a === 'gloves';
  const isHandB = b === 'ring' || b === 'gloves';
  if (isHandA && isHandB) return true;
  return a === b;
}

function getSlotGroupCapacity(slot: ArtifactSlot): number {
  return slot === 'ring' || slot === 'gloves' ? 2 : 1;
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export interface PlayerSetupConfig {
  id?: string;
  slot: number;
  name: string;
  color?: string;
  faction: FactionId;
  control: PlayerControlType;
  portrait?: HeroPortraitKey;
  mountSkin?: string;
}

function getHeroSkillLevel(hero: Hero | undefined, skillId: string): number {
  if (!hero) return 0;
  return hero.secondarySkills.find((s) => s.id === skillId)?.level || 0;
}

function revealFog(
  player: PlayerState,
  q: number,
  r: number,
  radius: number,
  width: number,
  height: number
) {
  const set = new Set(player.exploredHexKeys);
  for (const hex of getHexesInRadius(q, r, radius, width, height)) {
    set.add(hexKey(hex.q, hex.r));
  }
  player.exploredHexKeys = Array.from(set);
}

function buildStarterHero(
  owner: PlayerState,
  name: string,
  q: number,
  r: number,
  portrait?: HeroPortraitKey,
  mountSkin?: string
): Hero {
  const faction = owner.faction;
  const tierCreatures = FACTION_CREATURES[faction];
  const facMeta = FACTIONS[faction];

  const defaultSkills = facMeta.defaultSkills.map((s) => ({ ...s }));
  const defaultSpells: SpellId[] = [...facMeta.defaultSpells];
  const startStats = facMeta.startStats;
  const maxMana = Math.max(10, startStats.know * 10);
  const defaultWarMachines: WarMachineId[] = [...facMeta.defaultWarMachines];

  return {
    id: `hero_${owner.id}_1`,
    ownerId: owner.id,
    name: name || facMeta.defaultHeroName,
    heroClass: facMeta.heroClass,
    specialty: facMeta.defaultSpecialty,
    faction,
    portrait: portrait || facMeta.defaultPortrait,
    mountSkin: mountSkin || `hero_${faction}`,
    q,
    r,
    level: 1,
    xp: 0,
    attack: startStats.atk,
    defense: startStats.def,
    spellPower: startStats.pow,
    knowledge: startStats.know,
    morale: facMeta.startMorale,
    luck: facMeta.startLuck,
    mana: maxMana,
    maxMana,
    movement: 14,
    maxMovement: 14,
    army: [
      { creatureId: tierCreatures[0], count: 22 },
      { creatureId: tierCreatures[1], count: 10 },
      { creatureId: tierCreatures[2], count: 3 },
      null,
      null,
      null,
      null,
    ],
    spells: defaultSpells,
    adventureSpells: [],
    secondarySkills: defaultSkills,
    artifacts: [],
    artifactBackpack: [],
    warMachines: defaultWarMachines,
    visitedObjects: [],
  };
}

export function createGameFromMap(
  map: CustomMapDefinition,
  mode: GameMode,
  playerConfigs: PlayerSetupConfig[],
  difficulty: GameDifficulty = 'normal'
): GameState {
  const diffMeta = DIFFICULTY_META[difficulty] || DIFFICULTY_META.normal;
  const players: PlayerState[] = playerConfigs.map((cfg, idx) => {
    const mult = cfg.control === 'ai' ? diffMeta.aiResourceMult : 1;
    return {
      id: cfg.id || `p_${cfg.slot + 1}`,
      slot: cfg.slot,
      name: cfg.name,
      color: cfg.color || PLAYER_COLORS[idx % PLAYER_COLORS.length],
      faction: cfg.faction,
      control: cfg.control,
      resources: {
        gold: Math.round(INITIAL_RESOURCES.gold * mult),
        wood: Math.round(INITIAL_RESOURCES.wood * mult),
        ore: Math.round(INITIAL_RESOURCES.ore * mult),
        mercury: Math.round(INITIAL_RESOURCES.mercury * mult),
        sulfur: Math.round(INITIAL_RESOURCES.sulfur * mult),
        crystal: Math.round(INITIAL_RESOURCES.crystal * mult),
        gems: Math.round(INITIAL_RESOURCES.gems * mult),
      },
      exploredHexKeys: [],
      eliminated: false,
    };
  });

  const castles: Castle[] = map.castles.map((mc) => {
    const owner = mc.ownerSlot !== null ? players.find((p) => p.slot === mc.ownerSlot) : undefined;
    const effectiveFaction = owner ? owner.faction : mc.faction;
    const tierCreatures = FACTION_CREATURES[effectiveFaction];
    const recruits: Record<string, number> = {
      [tierCreatures[0]]: CREATURES[tierCreatures[0]].growth,
      [tierCreatures[1]]: Math.max(4, Math.floor(CREATURES[tierCreatures[1]].growth * 0.7)),
    };
    const pool = TAVERN_HERO_ROSTER[effectiveFaction].map((h) => ({
      ...h,
      faction: effectiveFaction,
    }));

    return {
      id: mc.id,
      name: owner ? FACTIONS[effectiveFaction].castleNamePrefix : mc.name,
      faction: effectiveFaction,
      ownerId: owner ? owner.id : null,
      q: mc.q,
      r: mc.r,
      buildings: owner
        ? ['village_hall', 'tavern', 'fort', 'dwelling_1', 'dwelling_2']
        : ['village_hall', 'fort', 'dwelling_1'],
      builtToday: false,
      availableRecruits: recruits,
      garrison: owner
        ? [
            { creatureId: tierCreatures[0], count: 12 },
            null,
            null,
            null,
            null,
            null,
            null,
          ]
        : [
            { creatureId: tierCreatures[0], count: 14 },
            { creatureId: tierCreatures[1], count: 6 },
            null,
            null,
            null,
            null,
            null,
          ],
      guildSpells: [],
      guildAdventureSpells: [],
      tavernHeroPool: pool,
    };
  });

  // Ensure every player in playerConfigs has at least one starting castle (even on smaller custom maps)
  for (const player of players) {
    if (!castles.some((c) => c.ownerId === player.id)) {
      const neutralCastle = castles.find((c) => c.ownerId === null);
      if (neutralCastle) {
        const effectiveFaction = player.faction;
        const tierCreatures = FACTION_CREATURES[effectiveFaction];
        neutralCastle.ownerId = player.id;
        neutralCastle.faction = effectiveFaction;
        neutralCastle.name = FACTIONS[effectiveFaction].castleNamePrefix;
        neutralCastle.buildings = ['village_hall', 'tavern', 'fort', 'dwelling_1', 'dwelling_2'];
        neutralCastle.availableRecruits = {
          [tierCreatures[0]]: CREATURES[tierCreatures[0]].growth,
          [tierCreatures[1]]: Math.max(4, Math.floor(CREATURES[tierCreatures[1]].growth * 0.7)),
        };
        neutralCastle.garrison = [
          { creatureId: tierCreatures[0], count: 12 },
          null,
          null,
          null,
          null,
          null,
          null,
        ];
        neutralCastle.tavernHeroPool = TAVERN_HERO_ROSTER[effectiveFaction].map((h) => ({
          ...h,
          faction: effectiveFaction,
        }));
      }
    }
  }

  const heroes: Hero[] = [];
  for (const player of players) {
    const cfg = playerConfigs.find((c) => c.slot === player.slot);
    const matchingSpawn = map.heroSpawns.find((hs) => hs.ownerSlot === player.slot);
    if (matchingSpawn) {
      heroes.push(
        buildStarterHero(
          player,
          cfg?.name || matchingSpawn.name,
          matchingSpawn.q,
          matchingSpawn.r,
          cfg?.portrait,
          cfg?.mountSkin
        )
      );
    } else {
      const homeCastle = castles.find((c) => c.ownerId === player.id);
      const q = homeCastle ? Math.min(map.width - 2, Math.max(1, homeCastle.q + 1)) : Math.min(map.width - 2, 2 + player.slot * 2);
      const r = homeCastle ? homeCastle.r : Math.min(map.height - 2, 2 + player.slot * 2);
      heroes.push(buildStarterHero(player, cfg?.name || FACTIONS[player.faction].defaultHeroName, q, r, cfg?.portrait, cfg?.mountSkin));
    }
  }

  // Reveal initial fog around owned castles and heroes
  for (const player of players) {
    for (const c of castles.filter((x) => x.ownerId === player.id)) {
      revealFog(player, c.q, c.r, 4, map.width, map.height);
    }
    for (const h of heroes.filter((x) => x.ownerId === player.id)) {
      revealFog(player, h.q, h.r, 4, map.width, map.height);
    }
  }

  const objects: MapObject[] = map.objects.map((o) => ({
    ...o,
    ownerId: o.ownerId ?? null,
    collected: false,
  }));

  const firstHumanIdx = players.findIndex((p) => p.control === 'human');
  const startPlayerIdx = firstHumanIdx >= 0 ? firstHumanIdx : 0;
  const startPlayer = players[startPlayerIdx];
  const firstHero =
    heroes.find((h) => h.ownerId === startPlayer.id) || heroes[0] || null;

  return {
    id: uid('game'),
    mapId: map.id,
    mapName: map.name,
    mode,
    difficulty,
    width: map.width,
    height: map.height,
    day: 1,
    week: 1,
    month: 1,
    weekAnnouncement: null,
    players,
    activePlayerIndex: startPlayerIdx,
    selectedHeroId: firstHero ? firstHero.id : null,
    tiles: map.tiles,
    castles,
    heroes,
    objects,
    combat: null,
    pendingChest: null,
    pendingArena: null,
    pendingLevelUp: null,
    pendingDiplomacy: null,
    winnerId: null,
    turnTransitionPlayerId: null,
    lastTurnReplay: [],
    eventLog: [
      {
        id: uid('ev'),
        day: 1,
        text: `Mês 1, Semana 1, Dia 1 — ${map.name}. Expanda seu reino e conquiste todas as cidades inimigas.`,
      },
    ],
  };
}

function addEvent(state: GameState, text: string) {
  state.eventLog.unshift({
    id: uid('ev'),
    day: (state.month - 1) * 28 + (state.week - 1) * 7 + state.day,
    text,
  });
  if (state.eventLog.length > 45) {
    state.eventLog = state.eventLog.slice(0, 45);
  }
}

export const MAX_FIELD_HEROES = 8;

export function getHeroMaxLearnableSpellLevel(hero: Hero): number {
  const wisdom = getHeroSkillLevel(hero, 'wisdom');
  if (wisdom >= 3) return 5;
  if (wisdom >= 2) return 4;
  if (wisdom >= 1) return 3;
  return 2;
}

export function canHeroesExchange(state: GameState, heroA: Hero, heroB: Hero): boolean {
  if (heroA.id === heroB.id || heroA.ownerId !== heroB.ownerId) return false;
  if (!heroA.garrisonedInCastleId && !heroB.garrisonedInCastleId) {
    return hexDistance(heroA.q, heroA.r, heroB.q, heroB.r) <= 1;
  }
  if (heroA.garrisonedInCastleId && !heroB.garrisonedInCastleId) {
    const castle = state.castles.find((c) => c.id === heroA.garrisonedInCastleId);
    return Boolean(castle && castle.ownerId === heroA.ownerId && heroB.q === castle.q && heroB.r === castle.r);
  }
  if (heroB.garrisonedInCastleId && !heroA.garrisonedInCastleId) {
    const castle = state.castles.find((c) => c.id === heroB.garrisonedInCastleId);
    return Boolean(castle && castle.ownerId === heroB.ownerId && heroA.q === castle.q && heroA.r === castle.r);
  }
  return heroA.garrisonedInCastleId === heroB.garrisonedInCastleId;
}

export function getBlockedAdventureHexKeys(
  state: GameState,
  movingHeroId: string
): Set<string> {
  const blocked = new Set<string>();
  for (const h of state.heroes) {
    if (h.id !== movingHeroId && !h.garrisonedInCastleId) blocked.add(hexKey(h.q, h.r));
  }
  for (const o of state.objects) {
    if (!o.collected) blocked.add(hexKey(o.q, o.r));
  }
  for (const c of state.castles) {
    blocked.add(hexKey(c.q, c.r));
  }
  return blocked;
}

export function isPureGuardObject(obj: MapObject): boolean {
  return obj.type === 'resource_pile' && obj.resourceAmount === 0;
}

export function isNoStepObject(obj: MapObject): boolean {
  if (isPureGuardObject(obj)) return false;
  return (
    obj.type === 'resource_pile' ||
    obj.type === 'artifact_relic' ||
    obj.type === 'treasure_chest' ||
    obj.type === 'campfire'
  );
}

/**
 * Odd-r hex grid front/side access check for mines:
 * Front (SW, SE: nr > mineR) and lateral (E, W: nr === mineR) are allowed.
 * Rear northern hexes (NW, NE: nr < mineR) are blocked.
 */
export function isMineFrontOrSide(
  heroQ: number,
  heroR: number,
  mineQ: number,
  mineR: number
): boolean {
  return hexDistance(heroQ, heroR, mineQ, mineR) === 1 && heroR >= mineR;
}

export function getActiveGuardForObject(
  state: GameState,
  objectId: string
): MapObject | null {
  return (
    state.objects.find(
      (o) =>
        !o.collected &&
        o.guardsObjectId === objectId &&
        o.guardedBy &&
        o.guardedBy.length > 0
    ) || null
  );
}

/**
 * HoMM3-style Zone of Control: returns all active neutral guards adjacent to (q, r).
 * Heroes cannot slip past mobs on an adjacent side hex, yet combat only starts on direct click.
 */
function getAdjacentActiveGuards(
  state: GameState,
  q: number,
  r: number
): MapObject[] {
  return state.objects.filter(
    (o) =>
      !o.collected &&
      o.guardedBy &&
      o.guardedBy.length > 0 &&
      hexDistance(q, r, o.q, o.r) === 1
  );
}

export function interactAdjacentObject(
  prevState: GameState,
  playerId: string,
  heroId: string,
  objectId: string
): GameState {
  const state = cloneState(prevState);
  if (
    state.combat ||
    state.winnerId ||
    state.pendingChest ||
    state.pendingArena ||
    state.pendingLevelUp ||
    state.pendingDiplomacy
  ) {
    return state;
  }

  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId) return state;

  const hero = state.heroes.find((h) => h.id === heroId && h.ownerId === playerId && !h.garrisonedInCastleId);
  if (!hero) return state;

  const obj = state.objects.find((o) => o.id === objectId && !o.collected);
  if (!obj || obj.type.startsWith('mine_')) return state;

  const dist = hexDistance(hero.q, hero.r, obj.q, obj.r);
  if (dist !== 1) return state;

  const linkedGuard = getActiveGuardForObject(state, obj.id);
  if (linkedGuard && linkedGuard.guardedBy && linkedGuard.guardedBy.length > 0) {
    if (activePlayer.control !== 'ai') {
      const offer = evaluateNeutralDiplomacy(activePlayer.id, hero, linkedGuard);
      if (offer) {
        state.pendingDiplomacy = offer;
        return state;
      }
    }
    state.combat = createCombatState(state, hero, null, null, linkedGuard, {
      q: linkedGuard.q,
      r: linkedGuard.r,
    });
    return state;
  }

  if (obj.guardedBy && obj.guardedBy.length > 0) {
    if (activePlayer.control !== 'ai') {
      const offer = evaluateNeutralDiplomacy(activePlayer.id, hero, obj);
      if (offer) {
        state.pendingDiplomacy = offer;
        return state;
      }
    }
    state.combat = createCombatState(state, hero, null, null, obj, { q: obj.q, r: obj.r });
    return state;
  }

  hero.sleeping = false;
  applyMapObjectInteraction(state, activePlayer, hero, obj);
  return state;
}

export function createMicroPropBlocker(
  state: GameState,
  precomputedClearKeys?: Set<string>
): (q: number, r: number, terrain: TerrainType) => boolean {
  const clearKeys =
    precomputedClearKeys || buildStaticClearKeys(state.castles, state.objects, state.width, state.height);
  const isDense = state.tiles.length === state.width * state.height;
  let fallbackMap: Map<string, TerrainType> | null = null;
  const getTerrainAt = (q: number, r: number): TerrainType | undefined => {
    if (q < 0 || q >= state.width || r < 0 || r >= state.height) return undefined;
    if (isDense) {
      const t = state.tiles[r * state.width + q];
      if (t && t.q === q && t.r === r) return t.terrain;
    }
    if (!fallbackMap) {
      fallbackMap = new Map<string, TerrainType>();
      for (const t of state.tiles) fallbackMap.set(hexKey(t.q, t.r), t.terrain);
    }
    return fallbackMap.get(hexKey(q, r));
  };
  return (q: number, r: number, terrain: TerrainType) =>
    isMicroPropBlockingAt(q, r, terrain, clearKeys, state.width, state.height, getTerrainAt);
}

const ALL_SKILL_IDS = Object.keys(SECONDARY_SKILLS) as SecondarySkillId[];

function pickLevelUpSkillOptions(hero: Hero): { skillId: SecondarySkillId; nextLevel: SkillLevel }[] {
  const candidates: { skillId: SecondarySkillId; nextLevel: SkillLevel }[] = [];
  for (const s of hero.secondarySkills) {
    if (s.level < 3) {
      candidates.push({ skillId: s.id, nextLevel: (s.level + 1) as SkillLevel });
    }
  }
  for (const id of ALL_SKILL_IDS) {
    if (!hero.secondarySkills.some((s) => s.id === id)) {
      candidates.push({ skillId: id, nextLevel: 1 });
    }
  }
  // Shuffle deterministically-enough for variety
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  return candidates.slice(0, 2);
}

function addXpToHero(hero: Hero, xpGain: number, state: GameState) {
  hero.xp += xpGain;
  const owner = state.players.find((p) => p.id === hero.ownerId);
  while (hero.xp >= hero.level * 1000) {
    hero.xp -= hero.level * 1000;
    hero.level += 1;
    const bias = FACTIONS[hero.faction].levelStatBias;
    const statRoll: ('attack' | 'defense' | 'spellPower' | 'knowledge') =
      bias === 'might'
        ? hero.level % 2 === 0 ? 'attack' : 'defense'
        : bias === 'magic'
        ? hero.level % 2 === 0 ? 'spellPower' : 'knowledge'
        : hero.level % 4 === 0
        ? 'spellPower'
        : hero.level % 3 === 0
        ? 'attack'
        : hero.level % 2 === 0
        ? 'defense'
        : 'knowledge';
    hero[statRoll] += 1;
    if (statRoll === 'knowledge') {
      hero.maxMana += 10;
      hero.mana = Math.min(hero.maxMana, hero.mana + 10);
    }
    const opts = pickLevelUpSkillOptions(hero);
    if (owner?.control === 'human' && opts.length > 0 && !state.pendingLevelUp) {
      state.pendingLevelUp = {
        playerId: owner.id,
        heroId: hero.id,
        newLevel: hero.level,
        primaryStatGained: statRoll,
        options: opts,
      };
    } else if (opts.length > 0) {
      const pick = opts[0];
      const existing = hero.secondarySkills.find((s) => s.id === pick.skillId);
      if (existing) existing.level = pick.nextLevel;
      else hero.secondarySkills.push({ id: pick.skillId, level: pick.nextLevel });
    }
    addEvent(state, `${hero.name} subiu para o Nível ${hero.level}! (+1 ${statRoll})`);
  }
}

export function resolveLevelUpChoice(
  prevState: GameState,
  playerId: string,
  skillId: SecondarySkillId
): GameState {
  const state = cloneState(prevState);
  if (!state.pendingLevelUp || state.pendingLevelUp.playerId !== playerId) return state;
  const hero = state.heroes.find((h) => h.id === state.pendingLevelUp!.heroId);
  const option = state.pendingLevelUp.options.find((o) => o.skillId === skillId);
  if (hero && option) {
    const existing = hero.secondarySkills.find((s) => s.id === option.skillId);
    if (existing) existing.level = option.nextLevel;
    else hero.secondarySkills.push({ id: option.skillId, level: option.nextLevel });
    hero.maxMovement = getHeroMaxMovement(hero);
    addEvent(
      state,
      `${hero.name} escolheu ${SECONDARY_SKILLS[option.skillId].name} (Nv.${option.nextLevel})!`
    );
  }
  state.pendingLevelUp = null;
  return state;
}

function getHeroActiveSetBonus(
  hero: Hero,
  key: 'movement' | 'morale' | 'luck'
): number {
  const activeIds = hero.activeArtifactSetIds;
  if (!activeIds || activeIds.length === 0) return 0;
  let sum = 0;
  for (const id of activeIds) {
    sum += ARTIFACT_SETS[id]?.bonus[key] || 0;
  }
  return sum;
}

function getHeroMaxMovement(hero: Hero): number {
  const logBonus = getHeroSkillLevel(hero, 'logistics') * 2;
  const artBonus = hero.artifacts.reduce((acc, a) => acc + (a.bonus.movement || 0), 0);
  const setBonus = getHeroActiveSetBonus(hero, 'movement');
  return 14 + logBonus + artBonus + setBonus;
}

function getHeroEffectiveMorale(hero: Hero): number {
  const lead = getHeroSkillLevel(hero, 'leadership');
  const art = hero.artifacts.reduce((acc, a) => acc + (a.bonus.morale || 0), 0);
  const setBonus = getHeroActiveSetBonus(hero, 'morale');
  return Math.max(-3, Math.min(3, hero.morale + lead + art + setBonus));
}

function getHeroEffectiveLuck(hero: Hero): number {
  const luckSkill = getHeroSkillLevel(hero, 'luck');
  const art = hero.artifacts.reduce((acc, a) => acc + (a.bonus.luck || 0), 0);
  const setBonus = getHeroActiveSetBonus(hero, 'luck');
  return Math.max(-3, Math.min(3, hero.luck + luckSkill + art + setBonus));
}

export function moveHeroOnMap(
  prevState: GameState,
  playerId: string,
  heroId: string,
  targetQ: number,
  targetR: number,
  intendedFinalTarget?: { q: number; r: number }
): GameState {
  if (
    prevState.combat ||
    prevState.winnerId ||
    prevState.pendingChest ||
    prevState.pendingArena ||
    prevState.pendingLevelUp ||
    prevState.pendingDiplomacy
  ) {
    return prevState;
  }

  const prevActive = prevState.players[prevState.activePlayerIndex];
  if (!prevActive || prevActive.id !== playerId) return prevState;
  const prevHero = prevState.heroes.find((h) => h.id === heroId && h.ownerId === playerId);
  if (!prevHero) return prevState;

  const isSingleAdjacent = hexDistance(prevHero.q, prevHero.r, targetQ, targetR) === 1;
  let pathResult: { path: { q: number; r: number; cost: number }[]; totalCost: number } | null = null;

  if (isSingleAdjacent) {
    const isDense = prevState.tiles.length === prevState.width * prevState.height;
    const tile = isDense
      ? prevState.tiles[targetR * prevState.width + targetQ]
      : prevState.tiles.find((t) => t.q === targetQ && t.r === targetR);
    if (!tile || !isTerrainPassable(tile.terrain)) return prevState;
    const cost = tile.terrain === 'road' ? 0.7 : tile.terrain === 'sand' || tile.terrain === 'swamp' ? 1.5 : 1;
    pathResult = { path: [{ q: targetQ, r: targetR, cost }], totalCost: cost };
  } else {
    const blocked = getBlockedAdventureHexKeys(prevState, prevHero.id);
    const microBlocker = createMicroPropBlocker(prevState);
    pathResult = findAdventurePath(
      prevHero.q,
      prevHero.r,
      targetQ,
      targetR,
      prevState.width,
      prevState.height,
      prevState.tiles,
      blocked,
      true,
      microBlocker
    );
  }

  if (!pathResult || pathResult.path.length === 0) return prevState;

  const hasInteractionAtTarget =
    isSingleAdjacent &&
    (prevState.heroes.some((h) => !h.garrisonedInCastleId && h.id !== heroId && h.q === targetQ && h.r === targetR) ||
      prevState.castles.some((c) => c.q === targetQ && c.r === targetR) ||
      prevState.objects.some((o) => !o.collected && o.q === targetQ && o.r === targetR));

  const state =
    isSingleAdjacent && !hasInteractionAtTarget
      ? cloneStateForHeroMove(prevState, playerId, heroId)
      : cloneState(prevState);
  const activePlayer = state.players[state.activePlayerIndex];
  const hero = state.heroes.find((h) => h.id === heroId && h.ownerId === playerId)!;

  hero.sleeping = false;

  const goalQ = intendedFinalTarget ? intendedFinalTarget.q : targetQ;
  const goalR = intendedFinalTarget ? intendedFinalTarget.r : targetR;
  const targetObj = state.objects.find(
    (o) => !o.collected && o.q === goalQ && o.r === goalR
  );
  const intendedGuardId =
    targetObj && targetObj.guardedBy && targetObj.guardedBy.length > 0
      ? targetObj.id
      : targetObj
      ? getActiveGuardForObject(state, targetObj.id)?.id ?? null
      : null;

  for (let i = 0; i < pathResult.path.length; i++) {
    const step = pathResult.path[i];
    if (hero.movement + 0.01 < step.cost) break;

    const isLastStep = i === pathResult.path.length - 1;
    const enemyHero = state.heroes.find(
      (h) => !h.garrisonedInCastleId && h.q === step.q && h.r === step.r && h.id !== hero.id
    );
    const castleAt = state.castles.find((c) => c.q === step.q && c.r === step.r);
    const objAt = state.objects.find((o) => !o.collected && o.q === step.q && o.r === step.r);

    if (enemyHero) {
      if (enemyHero.ownerId === playerId) break;
      hero.movement = Math.max(0, Number((hero.movement - step.cost).toFixed(2)));
      state.combat = createCombatState(
        state,
        hero,
        enemyHero,
        castleAt && castleAt.ownerId !== playerId ? castleAt : null,
        null,
        { q: step.q, r: step.r }
      );
      return state;
    }

    if (castleAt && castleAt.ownerId !== playerId) {
      const garrisonHero = castleAt.garrisonHeroId
        ? state.heroes.find((h) => h.id === castleAt.garrisonHeroId && h.ownerId === castleAt.ownerId)
        : null;
      const hasGarrison = castleAt.garrison.some((s) => s !== null && s.count > 0);
      hero.movement = Math.max(0, Number((hero.movement - step.cost).toFixed(2)));
      if (garrisonHero) {
        state.combat = createCombatState(state, hero, garrisonHero, castleAt, null, { q: step.q, r: step.r });
        return state;
      } else if (hasGarrison) {
        state.combat = createCombatState(state, hero, null, castleAt, null, { q: step.q, r: step.r });
        return state;
      } else {
        castleAt.ownerId = playerId;
        castleAt.garrisonHeroId = null;
        hero.q = step.q;
        hero.r = step.r;
        revealFog(activePlayer, hero.q, hero.r, 4, state.width, state.height);
        addEvent(state, `${hero.name} conquistou a cidade ${castleAt.name}!`);
        checkVictory(state);
        return state;
      }
    }

    if (objAt && objAt.guardedBy && objAt.guardedBy.length > 0) {
      if (targetQ !== objAt.q || targetR !== objAt.r) {
        if (activePlayer.control !== 'ai') {
          addEvent(state, 'O caminho está bloqueado por inimigos. Clique neles para atacar.');
        }
        break;
      }
      hero.movement = Math.max(0, Number((hero.movement - step.cost).toFixed(2)));
      if (activePlayer.control !== 'ai') {
        const offer = evaluateNeutralDiplomacy(activePlayer.id, hero, objAt);
        if (offer) {
          state.pendingDiplomacy = offer;
          return state;
        }
      }
      state.combat = createCombatState(state, hero, null, null, objAt, { q: step.q, r: step.r });
      return state;
    }

    if (objAt && objAt.type.startsWith('mine_')) {
      if (hero.r < objAt.r) {
        addEvent(state, `A entrada de ${objAt.label || 'esta mina'} só é acessível pela frente ou lateral.`);
        break;
      }
      const linkedGuard = getActiveGuardForObject(state, objAt.id);
      if (linkedGuard && linkedGuard.guardedBy && linkedGuard.guardedBy.length > 0) {
        if (activePlayer.control !== 'ai') {
          const offer = evaluateNeutralDiplomacy(activePlayer.id, hero, linkedGuard);
          if (offer) {
            state.pendingDiplomacy = offer;
            return state;
          }
        }
        state.combat = createCombatState(state, hero, null, null, linkedGuard, {
          q: linkedGuard.q,
          r: linkedGuard.r,
        });
        return state;
      }
    }

    if (objAt && isNoStepObject(objAt)) {
      const linkedGuard = getActiveGuardForObject(state, objAt.id);
      if (linkedGuard && linkedGuard.guardedBy && linkedGuard.guardedBy.length > 0) {
        if (activePlayer.control !== 'ai') {
          const offer = evaluateNeutralDiplomacy(activePlayer.id, hero, linkedGuard);
          if (offer) {
            state.pendingDiplomacy = offer;
            return state;
          }
        }
        state.combat = createCombatState(state, hero, null, null, linkedGuard, {
          q: linkedGuard.q,
          r: linkedGuard.r,
        });
        return state;
      }
      if (activePlayer.control === 'ai') {
        applyMapObjectInteraction(state, activePlayer, hero, objAt);
      }
      break;
    }

    // Zone of Control: prevent slipping sideways or walking past neutral guards without auto-attacking.
    // Combat only triggers when clicking directly on the mob (or its guarded object).
    const isFriendlyCastleStep = Boolean(castleAt && castleAt.ownerId === playerId);
    const stepIsDirectGoal = Boolean(intendedGuardId && step.q === goalQ && step.r === goalR);
    const blockingGuardsAtPrev =
      isFriendlyCastleStep || stepIsDirectGoal
        ? []
        : getAdjacentActiveGuards(state, hero.q, hero.r).filter((g) => g.id !== intendedGuardId);
    const tryingToSlideSideways = blockingGuardsAtPrev.some(
      (g) => hexDistance(step.q, step.r, g.q, g.r) === 1
    );
    if (tryingToSlideSideways && !intendedFinalTarget) {
      if (activePlayer.control !== 'ai') {
        addEvent(state, 'Você não pode contornar inimigos pelo lado. Clique neles para atacar.');
      }
      break;
    }
    if (tryingToSlideSideways && intendedFinalTarget && hexDistance(step.q, step.r, goalQ, goalR) >= hexDistance(hero.q, hero.r, goalQ, goalR)) {
      if (activePlayer.control !== 'ai') {
        addEvent(state, 'Você não pode contornar inimigos pelo lado. Clique neles para atacar.');
      }
      break;
    }

    hero.q = step.q;
    hero.r = step.r;
    hero.movement = Math.max(0, Number((hero.movement - step.cost).toFixed(2)));
    revealFog(activePlayer, hero.q, hero.r, 4, state.width, state.height);

    if (!isLastStep && !isFriendlyCastleStep) {
      const guardsNowAdjacent = getAdjacentActiveGuards(state, hero.q, hero.r).filter(
        (g) => g.id !== intendedGuardId
      );
      if (guardsNowAdjacent.length > 0) {
        if (activePlayer.control !== 'ai') {
          addEvent(state, 'Inimigos bloqueiam a passagem. Clique neles para atacar.');
        }
        break;
      }
    }

    if (objAt && isLastStep) {
      applyMapObjectInteraction(state, activePlayer, hero, objAt);
      if (state.pendingChest || state.pendingArena) return state;
    }

    if (castleAt && castleAt.ownerId === playerId && castleAt.buildings.includes('mage_guild')) {
      hero.mana = hero.maxMana;
      teachCastleGuildSpells(hero, castleAt);
    }
  }

  return state;
}

function getCastleGuildLevel(castle: Castle): 0 | 1 | 2 | 3 | 4 | 5 {
  if (castle.buildings.includes('mage_guild_5')) return 5;
  if (castle.buildings.includes('mage_guild_4')) return 4;
  if (castle.buildings.includes('mage_guild_3')) return 3;
  if (castle.buildings.includes('mage_guild_2')) return 2;
  if (castle.buildings.includes('mage_guild')) return 1;
  return 0;
}

function hashSeedString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rollSpellsForGuildLevel(
  seedKey: string,
  castle: Castle,
  level: 1 | 2 | 3 | 4 | 5,
  targetCount: number
) {
  if (!castle.guildAdventureSpells) castle.guildAdventureSpells = [];
  const existingCombatAtLvl = castle.guildSpells.filter((id) => SPELLS[id]?.level === level);
  const existingAdvAtLvl = castle.guildAdventureSpells.filter(
    (id) => ADVENTURE_SPELLS.find((s) => s.id === id)?.level === level
  );
  let needed = targetCount - (existingCombatAtLvl.length + existingAdvAtLvl.length);
  if (needed <= 0) return;

  type Candidate =
    | { kind: 'combat'; id: SpellId }
    | { kind: 'adv'; id: AdventureSpellId };

  const candidates: Candidate[] = [];
  for (const spId of Object.keys(SPELLS) as SpellId[]) {
    if (SPELLS[spId].level === level && !castle.guildSpells.includes(spId)) {
      candidates.push({ kind: 'combat', id: spId });
    }
  }
  for (const advSp of ADVENTURE_SPELLS) {
    if (advSp.level === level && !castle.guildAdventureSpells.includes(advSp.id)) {
      candidates.push({ kind: 'adv', id: advSp.id });
    }
  }

  // Deterministic per-game, per-castle Fisher-Yates shuffle
  let rng = hashSeedString(`${seedKey}:${castle.id}:lvl${level}`);
  const nextRand = () => {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    return rng / 4294967296;
  };
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  for (let i = 0; i < candidates.length && needed > 0; i++) {
    const c = candidates[i];
    if (c.kind === 'combat') castle.guildSpells.push(c.id);
    else castle.guildAdventureSpells.push(c.id);
    needed--;
  }
}

function teachCastleGuildSpells(hero: Hero, castle: Castle) {
  const maxSpellLevel = getCastleGuildLevel(castle);
  if (maxSpellLevel <= 0) return;

  const learnable = getHeroMaxLearnableSpellLevel(hero);
  for (const spId of castle.guildSpells) {
    const sp = SPELLS[spId];
    if (!sp) continue;
    if (sp.level <= maxSpellLevel && sp.level <= learnable && !hero.spells.includes(spId)) {
      hero.spells.push(spId);
    }
  }
  if (!hero.adventureSpells) hero.adventureSpells = [];
  for (const advId of castle.guildAdventureSpells || []) {
    const advSp = ADVENTURE_SPELLS.find((s) => s.id === advId);
    if (!advSp) continue;
    if (advSp.level <= maxSpellLevel && advSp.level <= learnable && !hero.adventureSpells.includes(advId)) {
      hero.adventureSpells.push(advId);
    }
  }
}

function applyMapObjectInteraction(
  state: GameState,
  player: PlayerState,
  hero: Hero,
  obj: MapObject
) {
  if (obj.type.startsWith('mine_')) {
    if (obj.ownerId !== player.id) {
      obj.ownerId = player.id;
      addEvent(state, `${player.name} hasteou sua bandeira em ${obj.label || 'uma Mina'}.`);
    }
    return;
  }

  if (obj.type === 'campfire') {
    const goldGain = obj.goldValue || 600;
    const bonusRes: ResourceType[] = ['wood', 'ore', 'mercury', 'sulfur', 'crystal', 'gems'];
    const picked = bonusRes[Math.floor(Math.random() * bonusRes.length)];
    player.resources.gold += goldGain;
    player.resources[picked] += 4;
    obj.collected = true;
    addEvent(state, `${hero.name} encontrou ${goldGain} de Ouro e 4 recursos no Acampamento.`);
    return;
  }

  if (obj.type === 'learning_stone') {
    if (!hero.visitedObjects.includes(obj.id)) {
      hero.visitedObjects.push(obj.id);
      const xpGain = obj.xpValue || 1000;
      addXpToHero(hero, xpGain, state);
      addEvent(state, `${hero.name} estudou a Pedra do Saber (+${xpGain} XP).`);
    }
    return;
  }

  if (obj.type === 'treasure_chest') {
    const goldAmount = obj.goldValue || 1500;
    const xpAmount = obj.xpValue || 1000;
    if (player.control === 'ai') {
      player.resources.gold += goldAmount;
      obj.collected = true;
      addEvent(state, `${hero.name} recolheu ${goldAmount} de Ouro de um Baú.`);
    } else {
      state.pendingChest = {
        playerId: player.id,
        heroId: hero.id,
        objectId: obj.id,
        goldAmount,
        xpAmount,
      };
    }
    return;
  }

  if (obj.type === 'resource_pile') {
    if (obj.resourceAmount === 0) {
      obj.collected = true;
      return;
    }
    const resType: ResourceType = obj.resourceType || 'gold';
    const amt = obj.resourceAmount || 5;
    player.resources[resType] += amt;
    obj.collected = true;
    addEvent(state, `${hero.name} coletou +${amt} de ${obj.label || resType}.`);
    return;
  }

  if (obj.type === 'windmill') {
    if (!obj.visitedThisWeek) {
      const rare: ResourceType[] = ['mercury', 'sulfur', 'crystal', 'gems', 'wood', 'ore'];
      const picked = rare[Math.floor(Math.random() * rare.length)];
      const amt = 3 + Math.floor(Math.random() * 4);
      player.resources[picked] += amt;
      obj.visitedThisWeek = true;
      addEvent(state, `${hero.name} visitou o Moinho de Vento e obteve +${amt} ${picked}.`);
    } else {
      addEvent(state, `O Moinho de Vento já foi visitado esta semana.`);
    }
    return;
  }

  if (obj.type === 'water_wheel') {
    if (!obj.visitedThisWeek) {
      player.resources.gold += 1000;
      obj.visitedThisWeek = true;
      addEvent(state, `${hero.name} recolheu +1.000 de Ouro na Roda d'Água.`);
    } else {
      addEvent(state, `A Roda d'Água já entregou ouro esta semana.`);
    }
    return;
  }

  if (obj.type === 'fountain_youth') {
    if (!hero.visitedObjects.includes(`${obj.id}_w${state.week}`)) {
      hero.visitedObjects.push(`${obj.id}_w${state.week}`);
      hero.morale = Math.min(3, hero.morale + 1);
      hero.movement = Math.min(hero.maxMovement + 4, hero.movement + 4);
      addEvent(state, `${hero.name} bebeu da Fonte da Juventude (+1 Moral e +4 Movimento!).`);
    }
    return;
  }

  if (obj.type === 'arena') {
    if (!hero.visitedObjects.includes(obj.id)) {
      if (player.control === 'ai') {
        hero.attack += 2;
        hero.visitedObjects.push(obj.id);
        addEvent(state, `${hero.name} treinou na Arena (+2 Ataque).`);
      } else {
        state.pendingArena = { playerId: player.id, heroId: hero.id, objectId: obj.id };
      }
    }
    return;
  }

  if (obj.type === 'shrine_power' || obj.type === 'artifact_relic') {
    if (!hero.visitedObjects.includes(obj.id)) {
      hero.visitedObjects.push(obj.id);
      if (obj.artifactId && ARTIFACTS[obj.artifactId]) {
        const art = ARTIFACTS[obj.artifactId];
        const maxForSlot = getSlotGroupCapacity(art.slot);
        const equippedCountInSlot = hero.artifacts.filter((a) => isSameEquipmentGroup(a.slot, art.slot)).length;
        if (equippedCountInSlot >= maxForSlot) {
          hero.artifactBackpack.push(art);
          addEvent(state, `${hero.name} guardou ${art.name} na mochila.`);
        } else {
          hero.artifacts.push(art);
          applyArtifactBonus(hero, art.bonus, 1);
          addEvent(state, `${hero.name} equipou o artefato ${art.name}!`);
          reconcileHeroArtifactSets(hero, state);
        }
        obj.collected = true;
      } else if (obj.statBonus) {
        hero.attack += obj.statBonus.attack || 0;
        hero.defense += obj.statBonus.defense || 0;
        hero.spellPower += obj.statBonus.spellPower || 0;
        hero.knowledge += obj.statBonus.knowledge || 0;
        if (obj.statBonus.knowledge) {
          hero.maxMana += obj.statBonus.knowledge * 10;
          hero.mana += obj.statBonus.knowledge * 10;
        }
        if (obj.type === 'artifact_relic') obj.collected = true;
        addEvent(state, `${hero.name} recebeu a bênção de ${obj.label || 'Relíquia'}.`);
      }
    }
  }
}

function applyArtifactBonus(
  hero: Hero,
  bonus: {
    attack?: number;
    defense?: number;
    spellPower?: number;
    knowledge?: number;
    morale?: number;
    luck?: number;
    movement?: number;
  },
  sign: 1 | -1
) {
  hero.attack += (bonus.attack || 0) * sign;
  hero.defense += (bonus.defense || 0) * sign;
  hero.spellPower += (bonus.spellPower || 0) * sign;
  hero.knowledge += (bonus.knowledge || 0) * sign;
  if (bonus.knowledge) {
    hero.maxMana = Math.max(10, hero.maxMana + bonus.knowledge * 10 * sign);
    hero.mana = Math.min(hero.maxMana, Math.max(0, hero.mana + (sign > 0 ? bonus.knowledge * 10 : 0)));
  }
  hero.maxMovement = getHeroMaxMovement(hero);
}

function reconcileHeroArtifactSets(hero: Hero, state?: GameState) {
  const prevActive = new Set(hero.activeArtifactSetIds || []);
  const equippedIds = new Set(hero.artifacts.map((a) => a.id));
  const nextActive: string[] = [];

  for (const setDef of Object.values(ARTIFACT_SETS)) {
    const isComplete = setDef.pieceIds.every((pid) => equippedIds.has(pid));
    if (isComplete) {
      nextActive.push(setDef.id);
      if (!prevActive.has(setDef.id)) {
        applyArtifactBonus(hero, setDef.bonus, 1);
        if (state) {
          addEvent(
            state,
            `${hero.name} ativou o conjunto ${setDef.name}! (${setDef.description})`
          );
        }
      }
    } else if (prevActive.has(setDef.id)) {
      applyArtifactBonus(hero, setDef.bonus, -1);
    }
  }

  hero.activeArtifactSetIds = nextActive;
  hero.maxMovement = getHeroMaxMovement(hero);
}

export function resolveArenaChoice(
  prevState: GameState,
  playerId: string,
  stat: 'attack' | 'defense'
): GameState {
  const state = cloneState(prevState);
  if (!state.pendingArena || state.pendingArena.playerId !== playerId) return state;
  const hero = state.heroes.find((h) => h.id === state.pendingArena!.heroId);
  if (hero) {
    hero[stat] += 2;
    hero.visitedObjects.push(state.pendingArena.objectId);
    addEvent(
      state,
      `${hero.name} treinou na Arena e ganhou +2 de ${stat === 'attack' ? 'Ataque' : 'Defesa'}!`
    );
  }
  state.pendingArena = null;
  return state;
}

export function equipArtifactFromBackpack(
  prevState: GameState,
  playerId: string,
  heroId: string,
  backpackIndex: number
): GameState {
  const state = cloneState(prevState);
  const hero = state.heroes.find((h) => h.id === heroId && h.ownerId === playerId);
  if (!hero) return state;
  const art = hero.artifactBackpack[backpackIndex];
  if (!art) return state;
  hero.artifactBackpack.splice(backpackIndex, 1);
  const maxForSlot = getSlotGroupCapacity(art.slot);
  const matchingIndices: number[] = [];
  hero.artifacts.forEach((a, idx) => {
    if (isSameEquipmentGroup(a.slot, art.slot)) matchingIndices.push(idx);
  });
  if (matchingIndices.length >= maxForSlot) {
    const prevIdx = matchingIndices[0];
    const oldArt = hero.artifacts.splice(prevIdx, 1)[0];
    applyArtifactBonus(hero, oldArt.bonus, -1);
    hero.artifactBackpack.push(oldArt);
  }
  hero.artifacts.push(art);
  applyArtifactBonus(hero, art.bonus, 1);
  reconcileHeroArtifactSets(hero, state);
  return state;
}

export function unequipArtifact(
  prevState: GameState,
  playerId: string,
  heroId: string,
  slotIndex: number
): GameState {
  const state = cloneState(prevState);
  const hero = state.heroes.find((h) => h.id === heroId && h.ownerId === playerId);
  if (!hero) return state;
  const art = hero.artifacts[slotIndex];
  if (!art) return state;
  hero.artifacts.splice(slotIndex, 1);
  applyArtifactBonus(hero, art.bonus, -1);
  reconcileHeroArtifactSets(hero, state);
  hero.artifactBackpack.push(art);
  return state;
}

export function buyWarMachine(
  prevState: GameState,
  playerId: string,
  castleId: string,
  machineId: WarMachineId
): GameState {
  const state = cloneState(prevState);
  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId) return state;
  const castle = state.castles.find((c) => c.id === castleId && c.ownerId === playerId);
  if (!castle || !castle.buildings.includes('blacksmith')) return state;
  const hero = state.heroes.find(
    (h) => !h.garrisonedInCastleId && h.q === castle.q && h.r === castle.r && h.ownerId === playerId
  );
  if (!hero || hero.warMachines.includes(machineId)) return state;
  const wm = WAR_MACHINES[machineId];
  if (!wm || activePlayer.resources.gold < wm.cost) return state;
  activePlayer.resources.gold -= wm.cost;
  hero.warMachines.push(machineId);
  addEvent(state, `${hero.name} adquiriu ${wm.name} no Ferreiro de ${castle.name}!`);
  return state;
}

export function resolveChestChoice(
  prevState: GameState,
  playerId: string,
  choice: 'gold' | 'xp'
): GameState {
  const state = cloneState(prevState);
  if (!state.pendingChest || state.pendingChest.playerId !== playerId) return state;

  const { heroId, objectId, goldAmount, xpAmount } = state.pendingChest;
  const player = state.players.find((p) => p.id === playerId);
  const hero = state.heroes.find((h) => h.id === heroId);
  const obj = state.objects.find((o) => o.id === objectId);

  if (player && hero && obj) {
    if (choice === 'gold') {
      player.resources.gold += goldAmount;
      addEvent(state, `${hero.name} escolheu +${goldAmount} de Ouro.`);
    } else {
      addXpToHero(hero, xpAmount, state);
      addEvent(state, `${hero.name} escolheu +${xpAmount} de Experiência.`);
    }
    obj.collected = true;
  }

  state.pendingChest = null;
  return state;
}

function estimateArmyPower(army: (ArmyStack | null)[]): number {
  let total = 0;
  for (const s of army) {
    if (!s || s.count <= 0) continue;
    const def = getCreatureEffectiveDef(s.creatureId, s.upgraded);
    total += s.count * (def.hp + (def.minDamage + def.maxDamage) * 1.3 + def.tier * 12);
  }
  return total;
}

function hasArmyRoomFor(hero: Hero, creatureId: string): boolean {
  return hero.army.some(
    (s) => s === null || (s.creatureId === creatureId && !s.upgraded)
  );
}

/**
 * Avalia aleatoriamente (favorecido pelos atributos do cavaleiro, nível, Liderança e força do exército)
 * se uma tropa neutra oferece adesão/contrato (bem raro) ou foge diante de inimigos muito fracos.
 */
function evaluateNeutralDiplomacy(
  playerId: string,
  hero: Hero,
  obj: MapObject
): GameState['pendingDiplomacy'] {
  const guard = obj.guardedBy?.[0];
  if (!guard || guard.count <= 0) return null;
  const def = CREATURES[guard.creatureId];
  if (!def) return null;

  const attrSum = hero.attack + hero.defense + hero.spellPower + hero.knowledge;
  const levelBonus = (hero.level - 1) * 2.5;
  const leadershipBonus = getHeroSkillLevel(hero, 'leadership') * 6;
  const moraleBonus = Math.max(0, getHeroEffectiveMorale(hero)) * 2;
  const diplomacyScore = attrSum * 0.9 + levelBonus + leadershipBonus + moraleBonus;

  const heroPower = estimateArmyPower(hero.army);
  const guardPower = estimateArmyPower(obj.guardedBy || []);
  const powerRatio = heroPower / Math.max(1, guardPower);
  const isVeryWeak = powerRatio >= 2.8;

  // Rare recruitment/contract offer (only if hero has army space)
  if (hasArmyRoomFor(hero, guard.creatureId)) {
    const tierPenalty = Math.max(0, (def.tier - 1) * 4);
    const strengthBonus = powerRatio >= 2.8 ? 6 : powerRatio >= 2.0 ? 3 : powerRatio >= 1.4 ? 1 : 0;
    const freeChance = Math.min(
      8,
      Math.max(0, Math.round(diplomacyScore * 0.08 + strengthBonus * 0.25 - tierPenalty))
    );
    const buyChance = Math.min(
      14,
      Math.max(2, Math.round(2 + diplomacyScore * 0.1 + strengthBonus * 0.25 - tierPenalty * 0.5))
    );
    const totalOfferChance = Math.min(20, freeChance + buyChance);

    const roll = Math.random() * 100;
    if (roll < totalOfferChance) {
      const isFree = roll < freeChance;
      // Stricter mercenary pricing: 85% to 125% of castle price
      const priceFactor = Math.max(0.85, Math.min(1.25, 1.25 - diplomacyScore * 0.005));
      const unitGold = Math.max(60, def.cost.gold || 140);
      const goldCost = isFree
        ? 0
        : Math.max(250, Math.round((unitGold * guard.count * priceFactor) / 50) * 50);

      const reason = isFree
        ? `Raramente impressionados, estes guerreiros admiram a fama de ${hero.name} e oferecem juntar-se sem cobrar ouro.`
        : `Estes mercenários evitam o combate, mas exigem pagamento elevado para reforçar o exército de ${hero.name}.`;

      return {
        playerId,
        heroId: hero.id,
        objectId: obj.id,
        creatureId: guard.creatureId,
        count: guard.count,
        offerType: isFree ? 'free' : 'buy',
        goldCost,
        joinChancePct: isFree ? freeChance : totalOfferChance,
        reason,
      };
    }
  }

  // Allow skipping battle altogether against very weak neutral enemies
  if (isVeryWeak) {
    return {
      playerId,
      heroId: hero.id,
      objectId: obj.id,
      creatureId: guard.creatureId,
      count: guard.count,
      offerType: 'flee',
      goldCost: 0,
      joinChancePct: 100,
      reason: `Estes inimigos são muito fracos diante do exército de ${hero.name} e recuam apavorados. Deseja passar sem batalhar?`,
    };
  }

  return null;
}

export function resolveDiplomacyChoice(
  prevState: GameState,
  playerId: string,
  decision: 'accept' | 'skip' | 'fight'
): GameState {
  const state = cloneState(prevState);
  const offer = state.pendingDiplomacy;
  if (!offer || offer.playerId !== playerId) return state;

  const player = state.players.find((p) => p.id === playerId);
  const hero = state.heroes.find((h) => h.id === offer.heroId);
  const obj = state.objects.find((o) => o.id === offer.objectId);
  state.pendingDiplomacy = null;

  if (!player || !hero || !obj) return state;

  if (decision === 'skip' || (offer.offerType === 'flee' && decision === 'accept')) {
    const cName = CREATURES[offer.creatureId]?.name || offer.creatureId;
    if (!isNoStepObject(obj)) {
      hero.q = obj.q;
      hero.r = obj.r;
    }
    obj.guardedBy = undefined;
    revealFog(player, hero.q, hero.r, 4, state.width, state.height);
    addEvent(state, `${offer.count}× ${cName} recuaram diante da força de ${hero.name}!`);
    if (isPureGuardObject(obj)) {
      obj.collected = true;
    } else if (!isNoStepObject(obj)) {
      applyMapObjectInteraction(state, player, hero, obj);
    }
    return state;
  }

  if (decision === 'accept') {
    if (offer.offerType === 'buy' && player.resources.gold < offer.goldCost) {
      return prevState;
    }
    if (!hasArmyRoomFor(hero, offer.creatureId)) {
      state.combat = createCombatState(state, hero, null, null, obj, { q: obj.q, r: obj.r });
      return state;
    }
    if (offer.offerType === 'buy') {
      player.resources.gold -= offer.goldCost;
    }
    addCreatureToArmy(hero.army, offer.creatureId, offer.count);
    const cName = CREATURES[offer.creatureId]?.name || offer.creatureId;
    if (!isNoStepObject(obj)) {
      hero.q = obj.q;
      hero.r = obj.r;
    }
    obj.guardedBy = undefined;
    revealFog(player, hero.q, hero.r, 4, state.width, state.height);

    if (offer.offerType === 'free') {
      addEvent(state, `${offer.count}× ${cName} aderiram gratuitamente ao exército de ${hero.name}!`);
    } else {
      addEvent(state, `${hero.name} contratou ${offer.count}× ${cName} por ${offer.goldCost} de Ouro.`);
    }

    if (isPureGuardObject(obj)) {
      obj.collected = true;
    } else if (!isNoStepObject(obj)) {
      applyMapObjectInteraction(state, player, hero, obj);
    }
    return state;
  }

  state.combat = createCombatState(state, hero, null, null, obj, { q: obj.q, r: obj.r });
  return state;
}

export function dismissWeekAnnouncement(prevState: GameState): GameState {
  const state = cloneState(prevState);
  state.weekAnnouncement = null;
  return state;
}

export function toggleHeroSleep(prevState: GameState, playerId: string, heroId: string): GameState {
  const state = cloneState(prevState);
  const hero = state.heroes.find((h) => h.id === heroId && h.ownerId === playerId);
  if (hero) {
    hero.sleeping = !hero.sleeping;
  }
  return state;
}

export function canAfford(res: Resources, cost: Partial<Resources>): boolean {
  return (
    res.gold >= (cost.gold || 0) &&
    res.wood >= (cost.wood || 0) &&
    res.mercury >= (cost.mercury || 0) &&
    res.ore >= (cost.ore || 0) &&
    res.sulfur >= (cost.sulfur || 0) &&
    res.crystal >= (cost.crystal || 0) &&
    res.gems >= (cost.gems || 0)
  );
}

function deductResources(res: Resources, cost: Partial<Resources>) {
  res.gold -= cost.gold || 0;
  res.wood -= cost.wood || 0;
  res.mercury -= cost.mercury || 0;
  res.ore -= cost.ore || 0;
  res.sulfur -= cost.sulfur || 0;
  res.crystal -= cost.crystal || 0;
  res.gems -= cost.gems || 0;
}

function getGrowthMultiplier(castle: Castle): number {
  if (castle.buildings.includes('castle')) return 2.0;
  if (castle.buildings.includes('citadel')) return 1.5;
  return 1.0;
}

export function getCastleDailyIncome(castle: Castle): number {
  if (castle.buildings.includes('capitol')) return 4000;
  if (castle.buildings.includes('city_hall')) return 2000;
  if (castle.buildings.includes('town_hall')) return 1000;
  return 500;
}

export function buildCastleBuilding(
  prevState: GameState,
  playerId: string,
  castleId: string,
  buildingId: BuildingId
): GameState {
  const state = cloneState(prevState);
  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId) return state;

  const castle = state.castles.find((c) => c.id === castleId && c.ownerId === playerId);
  if (!castle || castle.builtToday) return state;
  if (castle.buildings.includes(buildingId)) return state;

  const defs = getFactionBuildings(castle.faction);
  const def = defs[buildingId];
  if (!def) return state;

  if (buildingId === 'library' && castle.faction !== 'arcane') return state;
  if (def.requires && !def.requires.every((req) => castle.buildings.includes(req))) {
    return state;
  }
  if (!canAfford(activePlayer.resources, def.cost)) return state;

  deductResources(activePlayer.resources, def.cost);
  castle.buildings.push(buildingId);
  castle.builtToday = true;

  if (def.creatureId) {
    const baseGrowth = CREATURES[def.creatureId].growth;
    const total = Math.ceil(baseGrowth * getGrowthMultiplier(castle));
    castle.availableRecruits[def.creatureId] =
      (castle.availableRecruits[def.creatureId] || 0) + total;
  }

  const teachHeroesInCastle = () => {
    const visitingHero = state.heroes.find(
      (h) => !h.garrisonedInCastleId && h.q === castle.q && h.r === castle.r && h.ownerId === playerId
    );
    if (visitingHero) {
      teachCastleGuildSpells(visitingHero, castle);
      visitingHero.mana = visitingHero.maxMana;
    }
    const garrisonHero = castle.garrisonHeroId
      ? state.heroes.find((h) => h.id === castle.garrisonHeroId && h.ownerId === playerId)
      : null;
    if (garrisonHero) {
      teachCastleGuildSpells(garrisonHero, castle);
      garrisonHero.mana = garrisonHero.maxMana;
    }
  };

  if (
    buildingId === 'mage_guild' ||
    buildingId === 'mage_guild_2' ||
    buildingId === 'mage_guild_3' ||
    buildingId === 'mage_guild_4' ||
    buildingId === 'mage_guild_5'
  ) {
    const guildLevel: 1 | 2 | 3 | 4 | 5 =
      buildingId === 'mage_guild_5'
        ? 5
        : buildingId === 'mage_guild_4'
        ? 4
        : buildingId === 'mage_guild_3'
        ? 3
        : buildingId === 'mage_guild_2'
        ? 2
        : 1;
    const libBonus = castle.faction === 'arcane' && castle.buildings.includes('library') ? 1 : 0;
    rollSpellsForGuildLevel(state.id, castle, guildLevel, GUILD_SPELL_QUOTA[guildLevel] + libBonus);
    teachHeroesInCastle();
  } else if (buildingId === 'library') {
    const builtLevel = getCastleGuildLevel(castle);
    for (let lv = 1; lv <= builtLevel; lv++) {
      const level = lv as 1 | 2 | 3 | 4 | 5;
      rollSpellsForGuildLevel(state.id, castle, level, GUILD_SPELL_QUOTA[level] + 1);
    }
    teachHeroesInCastle();
  }

  addEvent(state, `${castle.name} construiu ${def.name}.`);
  return state;
}

export function recruitHeroFromTavern(
  prevState: GameState,
  playerId: string,
  castleId: string,
  poolIndex: number
): GameState {
  const state = cloneState(prevState);
  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId) return state;

  const castle = state.castles.find((c) => c.id === castleId && c.ownerId === playerId);
  if (!castle || !castle.buildings.includes('tavern')) return state;
  if (activePlayer.resources.gold < 2500) return state;

  const fieldHeroCount = state.heroes.filter(
    (h) => h.ownerId === playerId && !h.garrisonedInCastleId
  ).length;
  if (fieldHeroCount >= MAX_FIELD_HEROES) return state;

  const candidate = castle.tavernHeroPool[poolIndex];
  if (!candidate) return state;

  // Find free hex on or next to castle (garrisoned heroes don't block the gate)
  const occupiedHero = (q: number, r: number) =>
    state.heroes.some((h) => !h.garrisonedInCastleId && h.q === q && h.r === r);
  let spawnQ = castle.q;
  let spawnR = castle.r;
  if (occupiedHero(spawnQ, spawnR)) {
    const adj = getHexNeighbors(castle.q, castle.r, state.width, state.height).find(
      (n) => !occupiedHero(n.q, n.r)
    );
    if (!adj) return state;
    spawnQ = adj.q;
    spawnR = adj.r;
  }

  const tierCreatures = FACTION_CREATURES[candidate.faction];
  const maxMana = Math.max(10, candidate.knowledge * 10);
  const newHero: Hero = {
    id: uid('hero'),
    ownerId: playerId,
    name: candidate.name,
    heroClass: candidate.heroClass,
    specialty: candidate.specialty,
    faction: candidate.faction,
    portrait: candidate.portrait,
    mountSkin: candidate.mountSkin || `hero_${candidate.faction}`,
    q: spawnQ,
    r: spawnR,
    level: 1,
    xp: 0,
    attack: candidate.attack,
    defense: candidate.defense,
    spellPower: candidate.spellPower,
    knowledge: candidate.knowledge,
    morale: 1,
    luck: 0,
    mana: maxMana,
    maxMana,
    movement: 14,
    maxMovement: 14,
    army: [
      { creatureId: tierCreatures[0], count: 14 },
      { creatureId: tierCreatures[1], count: 4 },
      null,
      null,
      null,
      null,
      null,
    ],
    spells: [...candidate.spells],
    adventureSpells: [],
    secondarySkills: candidate.skills.map((s) => ({ ...s })),
    artifacts: [],
    artifactBackpack: [],
    warMachines: [],
    visitedObjects: [],
  };
  newHero.maxMovement = getHeroMaxMovement(newHero);
  newHero.movement = newHero.maxMovement;

  activePlayer.resources.gold -= 2500;
  castle.tavernHeroPool.splice(poolIndex, 1);
  state.heroes.push(newHero);
  state.selectedHeroId = newHero.id;
  revealFog(activePlayer, spawnQ, spawnR, 4, state.width, state.height);
  addEvent(state, `${newHero.name} foi contratado na Taverna de ${castle.name}!`);
  return state;
}

export function getMarketTradeRate(from: ResourceType, to: ResourceType): { give: number; receive: number } {
  if (from === to) return { give: 1, receive: 1 };
  const isCommon = (r: ResourceType) => r === 'wood' || r === 'ore';
  if (from === 'gold') {
    return { give: isCommon(to) ? 500 : 1000, receive: 1 };
  }
  if (to === 'gold') {
    return { give: 1, receive: isCommon(from) ? 125 : 250 };
  }
  if (isCommon(from) && !isCommon(to)) return { give: 5, receive: 1 };
  if (!isCommon(from) && isCommon(to)) return { give: 1, receive: 2 };
  return { give: 3, receive: 1 };
}

export function tradeResourceAtMarket(
  prevState: GameState,
  playerId: string,
  castleId: string,
  from: ResourceType,
  to: ResourceType,
  batches: number = 1
): GameState {
  const state = cloneState(prevState);
  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId || from === to || batches <= 0) return state;

  const castle = state.castles.find((c) => c.id === castleId && c.ownerId === playerId);
  if (!castle || !castle.buildings.includes('marketplace')) return state;

  const rate = getMarketTradeRate(from, to);
  const totalGive = rate.give * batches;
  const totalRecv = rate.receive * batches;
  if (activePlayer.resources[from] < totalGive) return state;

  activePlayer.resources[from] -= totalGive;
  activePlayer.resources[to] += totalRecv;
  return state;
}

export function upgradeCastleDwelling(
  prevState: GameState,
  playerId: string,
  castleId: string,
  tier: number
): GameState {
  const state = cloneState(prevState);
  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId) return state;

  const castle = state.castles.find((c) => c.id === castleId && c.ownerId === playerId);
  if (!castle || castle.builtToday || tier < 1 || tier > 7) return state;

  const buildingId = `dwelling_${tier}` as BuildingId;
  if (!castle.buildings.includes(buildingId)) return state;
  if (isDwellingTierUpgraded(castle, tier)) return state;

  const upgradeCost = getDwellingUpgradeCost(castle.faction, tier);
  if (!canAfford(activePlayer.resources, upgradeCost)) return state;

  deductResources(activePlayer.resources, upgradeCost);
  castle.upgradedDwellings = [...(castle.upgradedDwellings || []), tier];
  castle.builtToday = true;

  const def = getFactionBuildings(castle.faction)[buildingId];
  if (def?.creatureId) {
    castle.availableRecruits[def.creatureId] = (castle.availableRecruits[def.creatureId] || 0) + 1;
    const evolvedName = getCreatureEffectiveDef(def.creatureId, true).name;
    addEvent(state, `${castle.name} evoluiu ${def.name} para ${evolvedName}!`);
  }
  return state;
}

export function upgradeArmyStack(
  prevState: GameState,
  playerId: string,
  castleId: string,
  zone: 'hero' | 'garrison',
  slotIndex: number
): GameState {
  const state = cloneState(prevState);
  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId) return state;

  const castle = state.castles.find((c) => c.id === castleId && c.ownerId === playerId);
  if (!castle) return state;

  const visitingHero = state.heroes.find(
    (h) => !h.garrisonedInCastleId && h.q === castle.q && h.r === castle.r && h.ownerId === playerId
  );
  const arr = zone === 'hero' ? visitingHero?.army : castle.garrison;
  if (!arr || slotIndex < 0 || slotIndex >= arr.length) return state;

  const stack = arr[slotIndex];
  if (!stack || stack.count <= 0 || stack.upgraded) return state;

  const baseDef = CREATURES[stack.creatureId];
  if (!baseDef) return state;
  if (!isDwellingTierUpgraded(castle, baseDef.tier)) return state;
  if (baseDef.faction !== castle.faction) return state;

  const goldCost = getCreatureUpgradeCost(stack.creatureId, stack.count);
  if (activePlayer.resources.gold < goldCost) return state;

  activePlayer.resources.gold -= goldCost;
  stack.upgraded = true;

  // Merge with an identical upgraded stack if one exists in the same army
  const mergeTargetIdx = arr.findIndex(
    (s, i) =>
      i !== slotIndex &&
      s !== null &&
      s.creatureId === stack.creatureId &&
      Boolean(s.upgraded) === true
  );
  if (mergeTargetIdx !== -1 && arr[mergeTargetIdx]) {
    arr[mergeTargetIdx]!.count += stack.count;
    arr[slotIndex] = null;
  }

  const evolvedName = getCreatureEffectiveDef(stack.creatureId, true).name;
  addEvent(state, `${castle.name} evoluiu ${stack.count}x ${baseDef.name} → ${evolvedName}.`);
  return state;
}

export function upgradeAllCastleStacks(
  prevState: GameState,
  playerId: string,
  castleId: string
): GameState {
  let state = cloneState(prevState);
  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId) return state;

  const castle = state.castles.find((c) => c.id === castleId && c.ownerId === playerId);
  if (!castle) return state;

  const visitingHero = state.heroes.find(
    (h) => !h.garrisonedInCastleId && h.q === castle.q && h.r === castle.r && h.ownerId === playerId
  );

  // Upgrade highest-tier or hero stacks first
  const zones: Array<'hero' | 'garrison'> = visitingHero ? ['hero', 'garrison'] : ['garrison'];
  let upgradedAny = false;

  for (const zone of zones) {
    const arr = zone === 'hero' ? visitingHero!.army : castle.garrison;
    for (let i = 0; i < arr.length; i++) {
      const s = arr[i];
      if (!s || s.count <= 0 || s.upgraded) continue;
      const baseDef = CREATURES[s.creatureId];
      if (!baseDef || baseDef.faction !== castle.faction) continue;
      if (!isDwellingTierUpgraded(castle, baseDef.tier)) continue;
      const costGold = getCreatureUpgradeCost(s.creatureId, s.count);
      const curPlayer = state.players[state.activePlayerIndex];
      if (curPlayer.resources.gold >= costGold) {
        state = upgradeArmyStack(state, playerId, castleId, zone, i);
        upgradedAny = true;
      }
    }
  }

  return upgradedAny ? state : prevState;
}

export function addCreatureToArmy(
  army: (ArmyStack | null)[],
  creatureId: string,
  amount: number,
  upgraded?: boolean
): boolean {
  const isUpg = Boolean(upgraded);
  const existing = army.find(
    (s) => s !== null && s.creatureId === creatureId && Boolean(s.upgraded) === isUpg
  );
  if (existing) {
    existing.count += amount;
    return true;
  }
  const emptyIdx = army.findIndex((s) => s === null);
  if (emptyIdx !== -1) {
    army[emptyIdx] = isUpg ? { creatureId, count: amount, upgraded: true } : { creatureId, count: amount };
    return true;
  }
  return false;
}

export function recruitCastleCreature(
  prevState: GameState,
  playerId: string,
  castleId: string,
  creatureId: string,
  amount: number
): GameState {
  const state = cloneState(prevState);
  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId || amount <= 0) return state;

  const castle = state.castles.find((c) => c.id === castleId && c.ownerId === playerId);
  if (!castle) return state;

  const avail = castle.availableRecruits[creatureId] || 0;
  const qty = Math.min(amount, avail);
  if (qty <= 0) return state;

  const baseDef = CREATURES[creatureId];
  if (!baseDef) return state;

  const upgraded =
    baseDef.faction === castle.faction && isDwellingTierUpgraded(castle, baseDef.tier);
  const cDef = getCreatureEffectiveDef(creatureId, upgraded);

  const totalCost: Partial<Resources> = {
    gold: cDef.cost.gold * qty,
    wood: (cDef.cost.wood || 0) * qty,
    mercury: (cDef.cost.mercury || 0) * qty,
    ore: (cDef.cost.ore || 0) * qty,
    sulfur: (cDef.cost.sulfur || 0) * qty,
    crystal: (cDef.cost.crystal || 0) * qty,
    gems: (cDef.cost.gems || 0) * qty,
  };

  if (!canAfford(activePlayer.resources, totalCost)) return state;

  const visitingHero = state.heroes.find(
    (h) => !h.garrisonedInCastleId && h.q === castle.q && h.r === castle.r && h.ownerId === playerId
  );
  const targetArmy = visitingHero ? visitingHero.army : castle.garrison;

  const added = addCreatureToArmy(targetArmy, creatureId, qty, upgraded);
  if (!added) return state;

  deductResources(activePlayer.resources, totalCost);
  castle.availableRecruits[creatureId] = avail - qty;
  return state;
}

export function transferArmySlot(
  prevState: GameState,
  playerId: string,
  castleId: string,
  fromZone: 'hero' | 'garrison',
  fromSlot: number,
  toZone: 'hero' | 'garrison',
  toSlot: number
): GameState {
  const state = cloneState(prevState);
  const castle = state.castles.find((c) => c.id === castleId && c.ownerId === playerId);
  const hero = state.heroes.find(
    (h) => castle && !h.garrisonedInCastleId && h.q === castle.q && h.r === castle.r && h.ownerId === playerId
  );
  if (!castle || !hero) return state;

  const srcArr = fromZone === 'hero' ? hero.army : castle.garrison;
  const dstArr = toZone === 'hero' ? hero.army : castle.garrison;

  if (fromSlot < 0 || fromSlot >= 7 || toSlot < 0 || toSlot >= 7) return state;
  if (fromZone === toZone && fromSlot === toSlot) return state;

  const srcStack = srcArr[fromSlot];
  if (!srcStack) return state;

  if (fromZone === 'hero' && toZone === 'garrison') {
    const heroStacksCount = hero.army.filter((s) => s !== null && s.count > 0).length;
    if (heroStacksCount <= 1 && !dstArr[toSlot]) return state;
  }

  const dstStack = dstArr[toSlot];
  if (!dstStack) {
    dstArr[toSlot] = { ...srcStack };
    srcArr[fromSlot] = null;
  } else if (
    dstStack.creatureId === srcStack.creatureId &&
    Boolean(dstStack.upgraded) === Boolean(srcStack.upgraded)
  ) {
    dstStack.count += srcStack.count;
    srcArr[fromSlot] = null;
  } else {
    dstArr[toSlot] = { ...srcStack };
    srcArr[fromSlot] = { ...dstStack };
  }

  return state;
}

export function moveHeroArmySlot(
  prevState: GameState,
  playerId: string,
  heroId: string,
  fromSlot: number,
  toSlot: number
): GameState {
  const state = cloneState(prevState);
  const hero = state.heroes.find((h) => h.id === heroId && h.ownerId === playerId);
  if (!hero) return state;
  if (fromSlot < 0 || fromSlot >= 7 || toSlot < 0 || toSlot >= 7 || fromSlot === toSlot) return state;

  const src = hero.army[fromSlot];
  if (!src) return state;
  const dst = hero.army[toSlot];
  if (!dst) {
    hero.army[toSlot] = { ...src };
    hero.army[fromSlot] = null;
  } else if (dst.creatureId === src.creatureId && Boolean(dst.upgraded) === Boolean(src.upgraded)) {
    dst.count += src.count;
    hero.army[fromSlot] = null;
  } else {
    hero.army[toSlot] = { ...src };
    hero.army[fromSlot] = { ...dst };
  }
  return state;
}

export function splitHeroArmySlot(
  prevState: GameState,
  playerId: string,
  heroId: string,
  slot: number
): GameState {
  const state = cloneState(prevState);
  const hero = state.heroes.find((h) => h.id === heroId && h.ownerId === playerId);
  if (!hero) return state;
  const stack = hero.army[slot];
  if (!stack || stack.count < 2) return state;
  const emptyIdx = hero.army.findIndex((s) => s === null);
  if (emptyIdx === -1) return state;

  const splitAmt = Math.floor(stack.count / 2);
  stack.count -= splitAmt;
  hero.army[emptyIdx] = stack.upgraded
    ? { creatureId: stack.creatureId, count: splitAmt, upgraded: true }
    : { creatureId: stack.creatureId, count: splitAmt };
  return state;
}

export function moveHeroIntoCastleGarrison(
  prevState: GameState,
  playerId: string,
  castleId: string
): GameState {
  const state = cloneState(prevState);
  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId) return state;

  const castle = state.castles.find((c) => c.id === castleId && c.ownerId === playerId);
  if (!castle) return state;

  const visitingHero = state.heroes.find(
    (h) => !h.garrisonedInCastleId && h.q === castle.q && h.r === castle.r && h.ownerId === playerId
  );
  if (!visitingHero) return state;

  const prevGarrisonHero = castle.garrisonHeroId
    ? state.heroes.find((h) => h.id === castle.garrisonHeroId && h.ownerId === playerId)
    : null;

  visitingHero.garrisonedInCastleId = castle.id;
  visitingHero.q = castle.q;
  visitingHero.r = castle.r;
  castle.garrisonHeroId = visitingHero.id;

  if (castle.buildings.includes('mage_guild')) {
    teachCastleGuildSpells(visitingHero, castle);
    visitingHero.mana = visitingHero.maxMana;
  }

  if (prevGarrisonHero && prevGarrisonHero.id !== visitingHero.id) {
    prevGarrisonHero.garrisonedInCastleId = null;
    prevGarrisonHero.q = castle.q;
    prevGarrisonHero.r = castle.r;
    state.selectedHeroId = prevGarrisonHero.id;
    addEvent(
      state,
      `${visitingHero.name} entrou na guarnição de ${castle.name} e ${prevGarrisonHero.name} saiu para o portão.`
    );
  } else {
    const nextField = state.heroes.find((h) => h.ownerId === playerId && !h.garrisonedInCastleId);
    state.selectedHeroId = nextField ? nextField.id : visitingHero.id;
    addEvent(
      state,
      `${visitingHero.name} entrou para a guarnição de ${castle.name}. O portão está livre!`
    );
  }
  return state;
}

export function moveHeroOutOfCastleGarrison(
  prevState: GameState,
  playerId: string,
  castleId: string
): GameState {
  const state = cloneState(prevState);
  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId) return state;

  const castle = state.castles.find((c) => c.id === castleId && c.ownerId === playerId);
  if (!castle || !castle.garrisonHeroId) return state;

  const garrisonHero = state.heroes.find(
    (h) => h.id === castle.garrisonHeroId && h.ownerId === playerId
  );
  if (!garrisonHero) {
    castle.garrisonHeroId = null;
    return state;
  }

  const visitingHero = state.heroes.find(
    (h) => !h.garrisonedInCastleId && h.q === castle.q && h.r === castle.r && h.ownerId === playerId
  );

  if (visitingHero) {
    visitingHero.garrisonedInCastleId = castle.id;
    visitingHero.q = castle.q;
    visitingHero.r = castle.r;
    castle.garrisonHeroId = visitingHero.id;
    garrisonHero.garrisonedInCastleId = null;
    garrisonHero.q = castle.q;
    garrisonHero.r = castle.r;
    state.selectedHeroId = garrisonHero.id;
    addEvent(
      state,
      `${garrisonHero.name} saiu para o portão e ${visitingHero.name} entrou na guarnição de ${castle.name}.`
    );
    return state;
  }

  const fieldCount = state.heroes.filter(
    (h) => h.ownerId === playerId && !h.garrisonedInCastleId
  ).length;
  if (fieldCount >= MAX_FIELD_HEROES) {
    addEvent(state, `Limite máximo de ${MAX_FIELD_HEROES} heróis em campo atingido.`);
    return state;
  }

  garrisonHero.garrisonedInCastleId = null;
  garrisonHero.q = castle.q;
  garrisonHero.r = castle.r;
  castle.garrisonHeroId = null;
  state.selectedHeroId = garrisonHero.id;
  addEvent(state, `${garrisonHero.name} saiu da guarnição de ${castle.name}.`);
  return state;
}

export function exchangeHeroArmySlot(
  prevState: GameState,
  playerId: string,
  heroAId: string,
  heroBId: string,
  fromSide: 'a' | 'b',
  fromSlot: number,
  toSide: 'a' | 'b',
  toSlot: number
): GameState {
  const state = cloneState(prevState);
  const heroA = state.heroes.find((h) => h.id === heroAId && h.ownerId === playerId);
  const heroB = state.heroes.find((h) => h.id === heroBId && h.ownerId === playerId);
  if (!heroA || !heroB || !canHeroesExchange(state, heroA, heroB)) return state;
  if (fromSlot < 0 || fromSlot >= 7 || toSlot < 0 || toSlot >= 7) return state;
  if (fromSide === toSide && fromSlot === toSlot) return state;

  const srcArr = fromSide === 'a' ? heroA.army : heroB.army;
  const dstArr = toSide === 'a' ? heroA.army : heroB.army;
  const srcStack = srcArr[fromSlot];
  if (!srcStack) return state;

  // Prevent leaving a hero completely without troops
  if (fromSide !== toSide && !dstArr[toSlot]) {
    const srcStacksCount = srcArr.filter((s) => s !== null && s.count > 0).length;
    if (srcStacksCount <= 1) return state;
  }

  const dstStack = dstArr[toSlot];
  if (!dstStack) {
    dstArr[toSlot] = { ...srcStack };
    srcArr[fromSlot] = null;
  } else if (
    dstStack.creatureId === srcStack.creatureId &&
    Boolean(dstStack.upgraded) === Boolean(srcStack.upgraded)
  ) {
    dstStack.count += srcStack.count;
    srcArr[fromSlot] = null;
  } else {
    dstArr[toSlot] = { ...srcStack };
    srcArr[fromSlot] = { ...dstStack };
  }
  return state;
}

export function exchangeHeroArtifact(
  prevState: GameState,
  playerId: string,
  heroAId: string,
  heroBId: string,
  fromSide: 'a' | 'b',
  source: 'equipped' | 'backpack',
  index: number,
  toSide: 'a' | 'b'
): GameState {
  const state = cloneState(prevState);
  if (fromSide === toSide) return state;
  const heroA = state.heroes.find((h) => h.id === heroAId && h.ownerId === playerId);
  const heroB = state.heroes.find((h) => h.id === heroBId && h.ownerId === playerId);
  if (!heroA || !heroB || !canHeroesExchange(state, heroA, heroB)) return state;

  const srcHero = fromSide === 'a' ? heroA : heroB;
  const dstHero = toSide === 'a' ? heroA : heroB;

  if (source === 'equipped') {
    const art = srcHero.artifacts[index];
    if (!art) return state;
    srcHero.artifacts.splice(index, 1);
    applyArtifactBonus(srcHero, art.bonus, -1);
    reconcileHeroArtifactSets(srcHero, state);
    dstHero.artifactBackpack.push(art);
    addEvent(state, `${srcHero.name} entregou ${art.name} para ${dstHero.name}.`);
  } else {
    const art = srcHero.artifactBackpack[index];
    if (!art) return state;
    srcHero.artifactBackpack.splice(index, 1);
    dstHero.artifactBackpack.push(art);
    addEvent(state, `${srcHero.name} entregou ${art.name} para ${dstHero.name}.`);
  }
  return state;
}

export function teachSpellBetweenHeroes(
  prevState: GameState,
  playerId: string,
  teacherHeroId: string,
  learnerHeroId: string,
  spellId: SpellId
): GameState {
  const state = cloneState(prevState);
  const teacher = state.heroes.find((h) => h.id === teacherHeroId && h.ownerId === playerId);
  const learner = state.heroes.find((h) => h.id === learnerHeroId && h.ownerId === playerId);
  if (!teacher || !learner || !canHeroesExchange(state, teacher, learner)) return state;
  const spell = SPELLS[spellId];
  if (!spell) return state;
  if (!teacher.spells.includes(spellId) || learner.spells.includes(spellId)) return state;
  if (spell.level > getHeroMaxLearnableSpellLevel(learner)) return state;

  learner.spells.push(spellId);
  addEvent(state, `${learner.name} aprendeu ${spell.name} com ${teacher.name}!`);
  return state;
}

export function visitWaterWell(
  prevState: GameState,
  playerId: string,
  heroId: string,
  q: number,
  r: number
): GameState {
  const state = cloneState(prevState);
  if (state.combat || state.winnerId) return state;
  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId) return state;

  const hero = state.heroes.find(
    (h) => h.id === heroId && h.ownerId === playerId && !h.garrisonedInCastleId
  );
  if (!hero) return state;
  if (hexDistance(hero.q, hero.r, q, r) > 1) return state;

  const tile = state.tiles[r * state.width + q];
  if (!tile || tile.q !== q || tile.r !== r) return state;

  const staticClear = buildStaticClearKeys(state.castles, state.objects, state.width, state.height);
  const prop = getMicroPropAt(
    q,
    r,
    tile.terrain,
    staticClear,
    state.width,
    state.height,
    (nq, nr) => state.tiles[nr * state.width + nq]?.terrain
  );
  if (!prop || prop.spriteKey !== 'decor_well') return state;

  const visitKey = `well_${q}_${r}_m${state.month}w${state.week}d${state.day}`;
  if (hero.visitedObjects.includes(visitKey)) {
    addEvent(state, `${hero.name} já bebeu deste poço hoje.`);
    return state;
  }

  hero.visitedObjects.push(visitKey);
  const restored = Math.max(0, hero.maxMana - hero.mana);
  hero.mana = hero.maxMana;
  addEvent(
    state,
    restored > 0
      ? `${hero.name} renovou as forças no Poço de Água (+${restored} Mana).`
      : `${hero.name} bebeu no Poço de Água (Mana já estava completa).`
  );
  return state;
}

export function castAdventureSpell(
  prevState: GameState,
  playerId: string,
  heroId: string,
  spellId: AdventureSpellId,
  target?: { q?: number; r?: number; castleId?: string }
): GameState {
  const state = cloneState(prevState);
  if (state.combat || state.winnerId || state.pendingChest || state.pendingDiplomacy) return state;
  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId) return state;

  const hero = state.heroes.find(
    (h) => h.id === heroId && h.ownerId === playerId && !h.garrisonedInCastleId
  );
  if (!hero) return state;

  const sp = ADVENTURE_SPELLS.find((s) => s.id === spellId);
  if (!sp || hero.mana < sp.manaCost) return state;
  if (!hero.adventureSpells?.includes(spellId)) {
    addEvent(
      state,
      `${hero.name} ainda não aprendeu ${sp.name}. Visite uma cidade com Guilda dos Magos Nv.${sp.level}.`
    );
    return state;
  }

  if (spellId === 'view_air') {
    hero.mana -= sp.manaCost;
    revealFog(activePlayer, hero.q, hero.r, 12, state.width, state.height);
    addEvent(state, `${hero.name} conjurou Visão Arcana e revelou os arredores!`);
    return state;
  }

  if (spellId === 'haste_march') {
    hero.mana -= sp.manaCost;
    hero.movement = Math.round((hero.movement + 6) * 100) / 100;
    addEvent(state, `${hero.name} conjurou Marcha Forçada (+6 de movimento hoje)!`);
    return state;
  }

  if (spellId === 'fly' || spellId === 'dimension_door') {
    const tq = target?.q;
    const tr = target?.r;
    if (tq === undefined || tr === undefined) return state;
    if (tq < 0 || tq >= state.width || tr < 0 || tr >= state.height) return state;
    const range = sp.maxRange || 8;
    if (hexDistance(hero.q, hero.r, tq, tr) > range) return state;
    const key = hexKey(tq, tr);
    if (!activePlayer.exploredHexKeys.includes(key)) return state;
    const tile = state.tiles[tr * state.width + tq];
    if (!tile || !isTerrainPassable(tile.terrain)) return state;

    const occupiedHero = state.heroes.some(
      (h) => !h.garrisonedInCastleId && h.q === tq && h.r === tr && h.id !== hero.id
    );
    const enemyCastle = state.castles.some((c) => c.q === tq && c.r === tr && c.ownerId !== playerId);
    const guardedObj = state.objects.some(
      (o) => !o.collected && o.q === tq && o.r === tr && o.guardedBy && o.guardedBy.length > 0
    );
    if (occupiedHero || enemyCastle || guardedObj) return state;

    const staticClear = buildStaticClearKeys(state.castles, state.objects, state.width, state.height);
    const blockingProp = isMicroPropBlockingAt(
      tq,
      tr,
      tile.terrain,
      staticClear,
      state.width,
      state.height,
      (nq, nr) => state.tiles[nr * state.width + nq]?.terrain
    );
    if (blockingProp) return state;

    hero.mana -= sp.manaCost;
    hero.q = tq;
    hero.r = tr;
    if (spellId === 'fly') hero.flyingToday = true;
    revealFog(activePlayer, hero.q, hero.r, 4, state.width, state.height);
    addEvent(
      state,
      `${hero.name} conjurou ${sp.name} até (${tq}, ${tr})!`
    );
    return state;
  }

  if (spellId === 'town_portal') {
    const castle = state.castles.find((c) => c.id === target?.castleId && c.ownerId === playerId);
    if (!castle) return state;
    const occupiedAtGate = state.heroes.some(
      (h) => !h.garrisonedInCastleId && h.q === castle.q && h.r === castle.r && h.id !== hero.id
    );
    let destQ = castle.q;
    let destR = castle.r;
    if (occupiedAtGate) {
      const openNeighbor = getHexNeighbors(castle.q, castle.r, state.width, state.height).find((n) => {
        const t = state.tiles[n.r * state.width + n.q];
        if (!t || !isTerrainPassable(t.terrain)) return false;
        return !state.heroes.some((h) => !h.garrisonedInCastleId && h.q === n.q && h.r === n.r);
      });
      if (!openNeighbor) return state;
      destQ = openNeighbor.q;
      destR = openNeighbor.r;
    }
    hero.mana -= sp.manaCost;
    hero.q = destQ;
    hero.r = destR;
    revealFog(activePlayer, hero.q, hero.r, 4, state.width, state.height);
    if (castle.buildings.includes('mage_guild')) {
      teachCastleGuildSpells(hero, castle);
    }
    addEvent(state, `${hero.name} usou Portal da Cidade para retornar a ${castle.name}!`);
    return state;
  }

  return state;
}

interface ReplayCollector {
  viewerId: string;
  steps: AiReplayStep[];
}

export function endPlayerTurn(
  prevState: GameState,
  playerId: string,
  aiDepth = 0,
  replayCollector?: ReplayCollector
): GameState {
  let state = cloneState(prevState);
  if (state.combat || state.winnerId || state.pendingChest || state.pendingDiplomacy) return state;

  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId) return state;

  const collector: ReplayCollector | undefined =
    aiDepth === 0
      ? activePlayer.control === 'human'
        ? { viewerId: activePlayer.id, steps: [] }
        : undefined
      : replayCollector;

  let nextIdx = (state.activePlayerIndex + 1) % state.players.length;
  let wrappedRound = nextIdx <= state.activePlayerIndex;

  let safety = 0;
  while (state.players[nextIdx].eliminated && safety < state.players.length) {
    const prev = nextIdx;
    nextIdx = (nextIdx + 1) % state.players.length;
    if (nextIdx <= prev) wrappedRound = true;
    safety++;
  }

  state.activePlayerIndex = nextIdx;
  const diffMeta = DIFFICULTY_META[state.difficulty || 'normal'] || DIFFICULTY_META.normal;

  if (wrappedRound) {
    state.day += 1;
    let isNewWeek = false;
    if (state.day > 7) {
      state.day = 1;
      state.week += 1;
      isNewWeek = true;
      if (state.week > 4) {
        state.week = 1;
        state.month += 1;
      }
    }

    let weeklyEvent = null;
    if (isNewWeek) {
      const rollSeed =
        Math.floor(Math.random() * 1_000_000) +
        state.month * 37 +
        state.week * 131 +
        state.heroes.length * 17;
      weeklyEvent = rollWeeklyEvent(state.month, state.week, rollSeed);
      state.activeWeeklyEvent = weeklyEvent;
    }

    for (const p of state.players) {
      if (p.eliminated) continue;
      if (isNewWeek && weeklyEvent?.kind === 'prosperity' && weeklyEvent.goldBonus) {
        p.resources.gold += weeklyEvent.goldBonus;
      }
      for (const c of state.castles.filter((x) => x.ownerId === p.id)) {
        p.resources.gold += getCastleDailyIncome(c);
        if (c.buildings.includes('resource_silo')) {
          const fm = FACTIONS[c.faction];
          p.resources[fm.siloResource] += fm.siloAmount;
        }
        c.builtToday = false;

        if (isNewWeek) {
          if (weeklyEvent?.kind === 'plague') {
            for (const cId of Object.keys(c.availableRecruits)) {
              c.availableRecruits[cId] = 0;
            }
          } else {
            const defs = getFactionBuildings(c.faction);
            const baseMult = getGrowthMultiplier(c);
            const weekPopMult = weeklyEvent?.kind === 'double_population' ? 2 : 1;
            for (const bId of c.buildings) {
              const def = defs[bId];
              if (def?.creatureId) {
                const baseGrowth = CREATURES[def.creatureId].growth;
                const creatureBonusMult =
                  weeklyEvent?.kind === 'creature_double' &&
                  weeklyEvent.creatureId === def.creatureId
                    ? 2
                    : 1;
                c.availableRecruits[def.creatureId] =
                  (c.availableRecruits[def.creatureId] || 0) +
                  Math.ceil(baseGrowth * baseMult * weekPopMult * creatureBonusMult);
              }
            }
          }
        }
      }

      if (p.control === 'ai') {
        p.resources.gold += diffMeta.aiDailyGoldBonus;
        if (diffMeta.aiDailyRareBonus > 0) {
          p.resources.wood += diffMeta.aiDailyRareBonus;
          p.resources.ore += diffMeta.aiDailyRareBonus;
          p.resources.crystal += diffMeta.aiDailyRareBonus;
          p.resources.mercury += diffMeta.aiDailyRareBonus;
          p.resources.sulfur += diffMeta.aiDailyRareBonus;
          p.resources.gems += diffMeta.aiDailyRareBonus;
        }
      }

      for (const obj of state.objects) {
        if (isNewWeek) obj.visitedThisWeek = false;
        if (obj.ownerId === p.id) {
          if (obj.type === 'mine_gold') p.resources.gold += 1000;
          if (obj.type === 'mine_wood') p.resources.wood += 2;
          if (obj.type === 'mine_ore') p.resources.ore += 2;
          if (obj.type === 'mine_mercury') p.resources.mercury += 1;
          if (obj.type === 'mine_sulfur') p.resources.sulfur += 1;
          if (obj.type === 'mine_crystal') p.resources.crystal += 1;
          if (obj.type === 'mine_gems') p.resources.gems += 1;
        }
      }
    }

    if (isNewWeek) {
      // Apply plague/event to neutral castles too for consistency
      for (const c of state.castles.filter((x) => !x.ownerId)) {
        if (weeklyEvent?.kind === 'plague') {
          for (const cId of Object.keys(c.availableRecruits)) {
            c.availableRecruits[cId] = 0;
          }
        } else {
          const defs = getFactionBuildings(c.faction);
          const baseMult = getGrowthMultiplier(c);
          const weekPopMult = weeklyEvent?.kind === 'double_population' ? 2 : 1;
          for (const bId of c.buildings) {
            const def = defs[bId];
            if (def?.creatureId) {
              const baseGrowth = CREATURES[def.creatureId].growth;
              const creatureBonusMult =
                weeklyEvent?.kind === 'creature_double' &&
                weeklyEvent.creatureId === def.creatureId
                  ? 2
                  : 1;
              c.availableRecruits[def.creatureId] =
                (c.availableRecruits[def.creatureId] || 0) +
                Math.ceil(baseGrowth * baseMult * weekPopMult * creatureBonusMult);
            }
          }
        }
      }

      // Weekly neutral map mob growth (e.g. 7 -> 9, compounding every week)
      for (const obj of state.objects) {
        if (obj.collected || !obj.guardedBy || obj.guardedBy.length === 0) continue;
        for (const stack of obj.guardedBy) {
          const creTier = CREATURES[stack.creatureId]?.tier ?? 2;
          if (creTier >= 7 && stack.count < 4) {
            if (state.week % 2 === 1) {
              stack.count = Math.min(999, stack.count + 1);
            }
          } else {
            const add = Math.max(stack.count >= 4 ? 1 : 0, Math.round(stack.count * 0.25));
            stack.count = Math.min(999, stack.count + add);
          }
        }
      }
    }

    for (const h of state.heroes) {
      h.maxMovement = getHeroMaxMovement(h);
      h.movement = h.maxMovement;
      h.flyingToday = false;
      const mystBonus = getHeroSkillLevel(h, 'mysticism') * 2;
      h.mana = Math.min(h.maxMana, h.mana + 1 + mystBonus);
    }

    if (isNewWeek) {
      const msg = weeklyEvent
        ? weeklyEvent.description
        : WEEK_ANNOUNCEMENTS[(state.week - 1) % WEEK_ANNOUNCEMENTS.length];
      state.weekAnnouncement = msg;
      addEvent(
        state,
        `Mês ${state.month}, Semana ${state.week}: ${weeklyEvent?.title || 'Nova Semana'} — ${msg}`
      );
    }
  }

  const nextPlayer = state.players[state.activePlayerIndex];
  const nextHero =
    state.heroes.find((h) => h.ownerId === nextPlayer.id && !h.garrisonedInCastleId && !h.sleeping) ||
    state.heroes.find((h) => h.ownerId === nextPlayer.id && !h.garrisonedInCastleId) ||
    state.heroes.find((h) => h.ownerId === nextPlayer.id);
  state.selectedHeroId = nextHero ? nextHero.id : null;

  if (state.mode === 'hotseat' && nextPlayer.control === 'human') {
    state.turnTransitionPlayerId = nextPlayer.id;
  }

  if (nextPlayer.control === 'ai' && !state.winnerId && aiDepth < state.players.length) {
    state = runAiAdventureTurn(state, nextPlayer.id, aiDepth + 1, collector);
  }

  if (aiDepth === 0) {
    state.lastTurnReplay = collector ? collector.steps.slice(0, 60) : [];
  }

  return state;
}

export function dismissTurnTransition(prevState: GameState): GameState {
  const state = cloneState(prevState);
  state.turnTransitionPlayerId = null;
  return state;
}

function recordAiHeroMove(
  state: GameState,
  collector: ReplayCollector | undefined,
  aiPlayer: PlayerState,
  hero: Hero,
  fromQ: number,
  fromR: number,
  toQ: number,
  toR: number
) {
  if (!collector || (fromQ === toQ && fromR === toR)) return;
  const viewer = state.players.find((p) => p.id === collector.viewerId);
  if (!viewer) return;
  const explored = new Set(viewer.exploredHexKeys);
  if (explored.has(hexKey(fromQ, fromR)) || explored.has(hexKey(toQ, toR))) {
    collector.steps.push({
      heroId: hero.id,
      ownerId: aiPlayer.id,
      playerName: aiPlayer.name,
      playerColor: aiPlayer.color,
      heroName: hero.name,
      portrait: hero.portrait,
      mountSkin: hero.mountSkin,
      fromQ,
      fromR,
      toQ,
      toR,
    });
  }
}

function runAiAdventureTurn(
  state: GameState,
  aiPlayerId: string,
  aiDepth = 1,
  replayCollector?: ReplayCollector
): GameState {
  const aiPlayer = state.players.find((p) => p.id === aiPlayerId);
  if (!aiPlayer) return state;

  const difficulty = state.difficulty || 'normal';
  const diffMeta = DIFFICULTY_META[difficulty] || DIFFICULTY_META.normal;

  const aiCastles = state.castles.filter((c) => c.ownerId === aiPlayerId);

  // 1) Develop castles: build priority structure OR upgrade dwelling (respecting daily limit!)
  for (const castle of aiCastles) {
    const defs = getFactionBuildings(castle.faction);
    const buildOrder: BuildingId[] = [
      'town_hall',
      'marketplace',
      'dwelling_2',
      'dwelling_3',
      'mage_guild',
      ...(castle.faction === 'arcane' ? (['library'] as BuildingId[]) : []),
      'citadel',
      'blacksmith',
      'dwelling_4',
      'resource_silo',
      'mage_guild_2',
      'dwelling_5',
      'city_hall',
      'castle',
      'mage_guild_3',
      'dwelling_6',
      'capitol',
      'mage_guild_4',
      'dwelling_7',
      'mage_guild_5',
    ];

    if (!castle.builtToday) {
      let didBuild = false;
      for (const bId of buildOrder) {
        if (bId === 'library' && castle.faction !== 'arcane') continue;
        const def = defs[bId];
        if (
          def &&
          !castle.buildings.includes(bId) &&
          (!def.requires || def.requires.every((r) => castle.buildings.includes(r))) &&
          canAfford(aiPlayer.resources, def.cost)
        ) {
          state = buildCastleBuilding(state, aiPlayerId, castle.id, bId);
          didBuild = true;
          break;
        }
      }
      // On normal/hard/super_hard, if no new building was built, try upgrading an existing dwelling
      if (!didBuild && difficulty !== 'easy') {
        const updatedCastle = state.castles.find((c) => c.id === castle.id);
        const curAi = state.players.find((p) => p.id === aiPlayerId);
        if (updatedCastle && curAi && !updatedCastle.builtToday) {
          for (let tier = 7; tier >= 1; tier--) {
            const bId = `dwelling_${tier}` as BuildingId;
            if (
              updatedCastle.buildings.includes(bId) &&
              !isDwellingTierUpgraded(updatedCastle, tier) &&
              canAfford(curAi.resources, getDwellingUpgradeCost(updatedCastle.faction, tier))
            ) {
              state = upgradeCastleDwelling(state, aiPlayerId, castle.id, tier);
              break;
            }
          }
        }
      }
    }

    // Recruit troops from highest tier down
    const freshAi = state.players.find((p) => p.id === aiPlayerId);
    const freshCastle = state.castles.find((c) => c.id === castle.id);
    if (freshAi && freshCastle) {
      const tierIds = [...FACTION_CREATURES[freshCastle.faction]].reverse();
      for (const cId of tierIds) {
        const avail = freshCastle.availableRecruits[cId] || 0;
        if (avail > 0) {
          const cDef = CREATURES[cId];
          const curPlayer = state.players.find((p) => p.id === aiPlayerId);
          if (!curPlayer) break;
          const maxGold = Math.floor(curPlayer.resources.gold / cDef.cost.gold);
          const qty = Math.min(avail, maxGold);
          if (qty > 0) {
            state = recruitCastleCreature(state, aiPlayerId, freshCastle.id, cId, qty);
          }
        }
      }
    }
  }

  // 2) Recruit extra heroes from Tavern scaled by difficulty
  const fieldHeroesCount = state.heroes.filter(
    (h) => h.ownerId === aiPlayerId && !h.garrisonedInCastleId
  ).length;
  if (fieldHeroesCount < diffMeta.aiMaxHeroes && fieldHeroesCount < MAX_FIELD_HEROES) {
    const curAi = state.players.find((p) => p.id === aiPlayerId);
    const tavernCastle = state.castles.find(
      (c) =>
        c.ownerId === aiPlayerId &&
        c.buildings.includes('tavern') &&
        c.tavernHeroPool.length > 0 &&
        !state.heroes.some((h) => !h.garrisonedInCastleId && h.q === c.q && h.r === c.r)
    );
    const reserveGold = difficulty === 'super_hard' ? 2500 : difficulty === 'hard' ? 3200 : 4000;
    if (curAi && tavernCastle && curAi.resources.gold >= reserveGold) {
      state = recruitHeroFromTavern(state, aiPlayerId, tavernCastle.id, 0);
    }
  }

  // 3) Move ALL AI field heroes strategically
  const aiHeroIds = state.heroes
    .filter((h) => h.ownerId === aiPlayerId && !h.garrisonedInCastleId)
    .map((h) => h.id);

  for (const hId of aiHeroIds) {
    for (let stepIdx = 0; stepIdx < diffMeta.aiActionsPerHero; stepIdx++) {
      const hero = state.heroes.find((h) => h.id === hId && h.ownerId === aiPlayerId && !h.garrisonedInCastleId);
      if (!hero || hero.movement < 1 || state.combat || state.winnerId) break;

      const heroPower = Math.max(100, estimateArmyPower(hero.army));
      const targets: { q: number; r: number; score: number }[] = [];

      // Map objects: resources, chests, artifacts, mines, weak neutral guards
      for (const o of state.objects) {
        if (o.collected || o.ownerId === aiPlayerId) continue;
        const dist = hexDistance(hero.q, hero.r, o.q, o.r);
        if (dist > (difficulty === 'easy' ? 12 : 24)) continue;

        let score = 0;
        if (o.guardedBy && o.guardedBy.length > 0) {
          const guardPower = Math.max(50, estimateArmyPower(o.guardedBy));
          const ratio = heroPower / guardPower;
          if (ratio < diffMeta.aiAggressionRatio) continue;
          score = dist + (o.type === 'neutral_guard' ? 4 : 1) + (ratio < 1.3 ? 4 : 0);
        } else if (o.type.startsWith('mine_')) {
          score = dist - 4;
        } else if (o.type === 'artifact_relic' || o.type === 'treasure_chest') {
          score = dist - 3;
        } else if (o.type === 'resource_pile' || o.type === 'campfire') {
          score = dist - 2;
        } else if (o.type === 'windmill' || o.type === 'water_wheel') {
          if (o.visitedThisWeek) continue;
          score = dist;
        } else {
          score = dist + 2;
        }
        targets.push({ q: o.q, r: o.r, score });
      }

      // Enemy field heroes within reach if favorable
      for (const enemyHero of state.heroes) {
        if (enemyHero.ownerId === aiPlayerId || enemyHero.garrisonedInCastleId) continue;
        const dist = hexDistance(hero.q, hero.r, enemyHero.q, enemyHero.r);
        if (dist > (difficulty === 'easy' ? 8 : 18)) continue;
        const ePower = Math.max(80, estimateArmyPower(enemyHero.army));
        if (heroPower / ePower >= diffMeta.aiAggressionRatio) {
          targets.push({ q: enemyHero.q, r: enemyHero.r, score: dist - 1.5 });
        }
      }

      // Enemy / neutral castles
      for (const c of state.castles) {
        if (c.ownerId === aiPlayerId) continue;
        const dist = hexDistance(hero.q, hero.r, c.q, c.r);
        const garrisonHero = c.garrisonHeroId
          ? state.heroes.find((h) => h.id === c.garrisonHeroId)
          : null;
        const defPower = Math.max(
          0,
          garrisonHero ? estimateArmyPower(garrisonHero.army) : estimateArmyPower(c.garrison)
        );
        if (defPower > 0 && heroPower / defPower < diffMeta.aiAggressionRatio) continue;
        targets.push({ q: c.q, r: c.r, score: dist + (c.ownerId === null ? 1 : 0.5) });
      }

      targets.sort((a, b) => a.score - b.score);

      let moved = false;
      for (const t of targets.slice(0, 4)) {
        const fromQ = hero.q;
        const fromR = hero.r;
        const nextState = moveHeroOnMap(state, aiPlayerId, hero.id, t.q, t.r);
        if (nextState.combat) {
          const movedH = nextState.heroes.find((h) => h.id === hero.id);
          if (movedH) recordAiHeroMove(nextState, replayCollector, aiPlayer, movedH, fromQ, fromR, movedH.q, movedH.r);
          const resolved = autoResolveEntireCombat(nextState);
          const defPlayer = resolved.combat?.defenderHeroId
            ? resolved.players.find(
                (p) => p.id === resolved.heroes.find((h) => h.id === resolved.combat!.defenderHeroId)?.ownerId
              )
            : null;
          if (resolved.combat && resolved.combat.status !== 'active' && (!defPlayer || defPlayer.control !== 'human')) {
            state = closeFinishedCombat(resolved);
          } else {
            state = resolved;
          }
          moved = true;
          break;
        }
        const movedHero = nextState.heroes.find((h) => h.id === hero.id);
        if (movedHero && (movedHero.q !== fromQ || movedHero.r !== fromR)) {
          recordAiHeroMove(nextState, replayCollector, aiPlayer, movedHero, fromQ, fromR, movedHero.q, movedHero.r);
          state = nextState;
          moved = true;
          break;
        }
      }
      if (!moved) break;
    }
  }

  // Auto-resolve any AI-owned pending dialogs so subsequent turns never stall
  if (state.pendingChest?.playerId === aiPlayerId) {
    state = resolveChestChoice(state, aiPlayerId, 'gold');
  }
  if (state.pendingArena?.playerId === aiPlayerId) {
    state = resolveArenaChoice(state, aiPlayerId, 'attack');
  }
  if (state.pendingLevelUp?.playerId === aiPlayerId && state.pendingLevelUp.options.length > 0) {
    state = resolveLevelUpChoice(state, aiPlayerId, state.pendingLevelUp.options[0].skillId);
  }
  if (state.pendingDiplomacy?.playerId === aiPlayerId) {
    state = resolveDiplomacyChoice(state, aiPlayerId, 'fight');
  }

  if (!state.winnerId && !state.combat) {
    return endPlayerTurn(state, aiPlayerId, aiDepth, replayCollector);
  }
  return state;
}

// ============================================================================
// TACTICAL HEX COMBAT ENGINE (11×9 Classic HoMM3 Arena)
// ============================================================================

export function computeUnitSpeed(unit: CombatUnit): number {
  const base = getCreatureEffectiveDef(unit.creatureId, unit.upgraded).speed;
  let spd = base;
  if (unit.buffHasteRounds > 0) spd += 3;
  if (unit.debuffSlowRounds > 0) spd = Math.max(1, Math.floor(spd / 2));
  return spd;
}

function buildTurnQueue(units: CombatUnit[], _round: number): string[] {
  const alive = units.filter((u) => u.count > 0 && !u.actedThisRound);
  alive.sort((a, b) => {
    const sa = computeUnitSpeed(a);
    const sb = computeUnitSpeed(b);
    if (sb !== sa) return sb - sa;
    if (a.side !== b.side) return a.side === 'attacker' ? -1 : 1;
    return a.r - b.r;
  });
  return alive.map((u) => u.uid);
}

export function createCombatState(
  state: GameState,
  attackerHero: Hero,
  defenderHero: Hero | null,
  targetCastle: Castle | null,
  targetObject: MapObject | null,
  targetHex: { q: number; r: number }
): CombatState {
  const width = 15;
  const height = 11;
  const units: CombatUnit[] = [];

  const denseTile = state.tiles[targetHex.r * state.width + targetHex.q];
  const targetTile =
    denseTile && denseTile.q === targetHex.q && denseTile.r === targetHex.r
      ? denseTile
      : state.tiles.find((t) => t.q === targetHex.q && t.r === targetHex.r);
  const terrain: TerrainType = targetTile?.terrain || 'grass';
  const siegeLevel: CombatState['siegeLevel'] = targetCastle
    ? targetCastle.buildings.includes('castle')
      ? 'castle'
      : targetCastle.buildings.includes('citadel')
      ? 'citadel'
      : targetCastle.buildings.includes('fort')
      ? 'fort'
      : 'none'
    : 'none';
  const isSiege = siegeLevel !== 'none';
  const guardTowersCount =
    siegeLevel === 'castle' ? 3 : siegeLevel === 'citadel' ? 1 : 0;

  const atkAmmoCart = attackerHero.warMachines.includes('ammo_cart');
  const defAmmoCart = Boolean(defenderHero?.warMachines.includes('ammo_cart'));

  const attackerRows = [0, 2, 4, 6, 8, 10, 5];
  let aIdx = 0;
  for (const stack of attackerHero.army) {
    if (!stack || stack.count <= 0) continue;
    const def = getCreatureEffectiveDef(stack.creatureId, stack.upgraded);
    units.push({
      uid: uid('u_atk'),
      side: 'attacker',
      ownerId: attackerHero.ownerId,
      creatureId: stack.creatureId,
      upgraded: stack.upgraded ? true : undefined,
      count: stack.count,
      initialCount: stack.count,
      currentHp: def.hp,
      maxHp: def.hp,
      shotsLeft: def.abilities.includes('ranged') ? (atkAmmoCart ? 99 : def.shots ?? 0) : 0,
      q: 0,
      r: attackerRows[aIdx % attackerRows.length],
      retaliatedThisRound: false,
      retaliationsLeft: def.abilities.includes('unlimited_retaliation') ? 99 : 1,
      defending: false,
      waitedThisRound: false,
      actedThisRound: false,
      buffBlessRounds: 0,
      buffHasteRounds: 0,
      buffShieldRounds: 0,
      buffStoneSkinRounds: 0,
      debuffSlowRounds: 0,
      debuffCurseRounds: 0,
    });
    aIdx++;
  }

  let defenderStacks: (ArmyStack | null)[] = [];
  let defenderOwnerId = 'neutral';
  if (defenderHero) {
    defenderStacks = defenderHero.army;
    defenderOwnerId = defenderHero.ownerId;
  } else if (targetCastle) {
    defenderStacks = targetCastle.garrison;
    defenderOwnerId = targetCastle.ownerId || 'neutral';
  } else if (targetObject?.guardedBy) {
    const raw = targetObject.guardedBy[0];
    if (raw && raw.count >= 4) {
      const half = Math.floor(raw.count / 2);
      const rem = raw.count - half;
      defenderStacks = [
        { creatureId: raw.creatureId, count: Math.ceil(half / 2) || 1 },
        { creatureId: raw.creatureId, count: rem },
        { creatureId: raw.creatureId, count: Math.floor(half / 2) || 1 },
      ].filter((s) => s.count > 0);
    } else {
      defenderStacks = targetObject.guardedBy;
    }
  }

  const defenderRows = [0, 2, 4, 6, 8, 10, 5];
  let dIdx = 0;
  for (const stack of defenderStacks) {
    if (!stack || stack.count <= 0) continue;
    const def = getCreatureEffectiveDef(stack.creatureId, stack.upgraded);
    units.push({
      uid: uid('u_def'),
      side: 'defender',
      ownerId: defenderOwnerId,
      creatureId: stack.creatureId,
      upgraded: stack.upgraded ? true : undefined,
      count: stack.count,
      initialCount: stack.count,
      currentHp: def.hp,
      maxHp: def.hp,
      shotsLeft: def.abilities.includes('ranged') ? (defAmmoCart ? 99 : def.shots ?? 0) : 0,
      q: width - 1,
      r: defenderRows[dIdx % defenderRows.length],
      retaliatedThisRound: false,
      retaliationsLeft: def.abilities.includes('unlimited_retaliation') ? 99 : 1,
      defending: false,
      waitedThisRound: false,
      actedThisRound: false,
      buffBlessRounds: 0,
      buffHasteRounds: 0,
      buffShieldRounds: 0,
      buffStoneSkinRounds: 0,
      debuffSlowRounds: 0,
      debuffCurseRounds: 0,
    });
    dIdx++;
  }

  // Varied open-field obstacles seeded deterministically by map hex + terrain
  let obstacles: CombatObstacle[];
  if (isSiege) {
    obstacles = [
      // Castle moat in front of wall (walkable but slows/damages non-flying units)
      { q: 9, r: 1, kind: 'moat' },
      { q: 9, r: 2, kind: 'moat' },
      { q: 9, r: 3, kind: 'moat' },
      { q: 9, r: 4, kind: 'moat' },
      { q: 9, r: 6, kind: 'moat' },
      { q: 9, r: 7, kind: 'moat' },
      { q: 9, r: 8, kind: 'moat' },
      { q: 9, r: 9, kind: 'moat' },
      // Destructible fortress walls + gatehouse
      { q: 10, r: 0, kind: 'wall', hp: 2, maxHp: 2 },
      { q: 10, r: 1, kind: 'wall', hp: 2, maxHp: 2 },
      { q: 10, r: 2, kind: 'wall', hp: 2, maxHp: 2 },
      { q: 10, r: 3, kind: 'wall', hp: 2, maxHp: 2 },
      { q: 10, r: 5, kind: 'gate', hp: 2, maxHp: 2 },
      { q: 10, r: 7, kind: 'wall', hp: 2, maxHp: 2 },
      { q: 10, r: 8, kind: 'wall', hp: 2, maxHp: 2 },
      { q: 10, r: 9, kind: 'wall', hp: 2, maxHp: 2 },
      { q: 10, r: 10, kind: 'wall', hp: 2, maxHp: 2 },
    ];
  } else {
    const seed = Math.abs(targetHex.q * 31 + targetHex.r * 17 + (terrain.charCodeAt(0) || 1));
    const kindPool: CombatObstacle['kind'][] =
      terrain === 'forest'
        ? ['tree', 'tree', 'rock']
        : terrain === 'swamp'
        ? ['tree', 'ruin', 'rock']
        : terrain === 'sand'
        ? ['rock', 'ruin', 'rock']
        : ['rock', 'ruin', 'tree'];
    const obsCount = terrain === 'road' ? 2 : 3 + (seed % 3);
    const chosen = new Set<string>();
    obstacles = [];
    for (let i = 0; i < obsCount * 3 && obstacles.length < obsCount; i++) {
      const oq = 4 + ((seed + i * 5) % 7); // center columns 4..10
      const or = 1 + ((seed + i * 7 + (oq % 2) * 3) % 9); // rows 1..9
      const k = hexKey(oq, or);
      if (chosen.has(k)) continue;
      chosen.add(k);
      obstacles.push({ q: oq, r: or, kind: kindPool[(seed + i) % kindPool.length] });
    }
  }

  const turnQueue = buildTurnQueue(units, 1);

  return {
    id: uid('cmb'),
    attackerHeroId: attackerHero.id,
    defenderHeroId: defenderHero ? defenderHero.id : null,
    targetCastleId: targetCastle ? targetCastle.id : null,
    targetObjectId: targetObject ? targetObject.id : null,
    targetHex,
    terrain,
    isSiege,
    siegeLevel,
    guardTowersCount,
    attackerWarMachines: [...attackerHero.warMachines],
    defenderWarMachines: defenderHero ? [...defenderHero.warMachines] : [],
    width,
    height,
    round: 1,
    turnQueue,
    activeUnitUid: turnQueue[0] || null,
    heroCastSpellThisRound: { attacker: false, defender: false },
    units,
    obstacles,
    log: [
      {
        id: uid('clog'),
        text: isSiege
          ? `Cerco iniciado em ${targetCastle?.name} (${siegeLevel.toUpperCase()})! ${guardTowersCount > 0 ? `${guardTowersCount} Torre(s) de Arqueiros protegem as muralhas.` : 'Quebre as muralhas!'}`
          : `Batalha iniciada! ${attackerHero.name} comanda o ataque.`,
        tone: 'info',
      },
    ],
    lastVisualEvent: null,
    status: 'active',
  };
}

export function getCombatOccupiedSet(combat: CombatState, excludeUid?: string): Set<string> {
  const occupied = new Set<string>();
  for (const obs of combat.obstacles) {
    if (obs.kind !== 'moat') occupied.add(hexKey(obs.q, obs.r));
  }
  for (const u of combat.units) {
    if (u.count > 0 && u.uid !== excludeUid) occupied.add(hexKey(u.q, u.r));
  }
  return occupied;
}

export function isUnitAdjacentToEnemy(combat: CombatState, unit: CombatUnit): boolean {
  for (const other of combat.units) {
    if (other.count > 0 && other.side !== unit.side) {
      if (hexDistance(unit.q, unit.r, other.q, other.r) <= 1) return true;
    }
  }
  return false;
}

export function getQuantityLabel(count: number): string {
  if (count <= 4) return 'Poucos (1–4)';
  if (count <= 9) return 'Vários (5–9)';
  if (count <= 19) return 'Bando (10–19)';
  if (count <= 49) return 'Multidão (20–49)';
  if (count <= 99) return 'Horda (50–99)';
  return 'Legião (100+)';
}

export function hasRangedPenalty(
  combat: CombatState | undefined,
  attacker: CombatUnit,
  target: CombatUnit
): boolean {
  const aDef = CREATURES[attacker.creatureId];
  // Top-tier arcane/divine shooters ignore range/wall penalty
  if (aDef.tier >= 7 || attacker.creatureId === 'lich' || attacker.creatureId === 'mage') {
    return false;
  }
  const dist = hexDistance(attacker.q, attacker.r, target.q, target.r);
  if (dist > 6) return true;
  if (combat?.isSiege) {
    const standingWalls = combat.obstacles.some((o) => o.kind === 'wall' || o.kind === 'gate');
    const atkOutside = attacker.q < 10;
    const tgtInside = target.q > 10;
    if (standingWalls && ((atkOutside && tgtInside) || (!atkOutside && !tgtInside))) {
      return true;
    }
  }
  return false;
}

export function getCombatUnitPath(
  combat: CombatState,
  unit: CombatUnit,
  goalQ: number,
  goalR: number
): { q: number; r: number }[] {
  if (unit.q === goalQ && unit.r === goalR) return [];
  const def = CREATURES[unit.creatureId];
  if (def.abilities.includes('flying')) {
    return [{ q: goalQ, r: goalR }];
  }
  const occupied = getCombatOccupiedSet(combat, unit.uid);
  const startKey = hexKey(unit.q, unit.r);
  const goalKey = hexKey(goalQ, goalR);
  const queue: { q: number; r: number }[] = [{ q: unit.q, r: unit.r }];
  const cameFrom = new Map<string, { q: number; r: number }>();
  const visited = new Set<string>([startKey]);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const ck = hexKey(curr.q, curr.r);
    if (ck === goalKey) break;
    for (const n of getHexNeighbors(curr.q, curr.r, combat.width, combat.height)) {
      const nk = hexKey(n.q, n.r);
      if (visited.has(nk) || (occupied.has(nk) && nk !== goalKey)) continue;
      visited.add(nk);
      cameFrom.set(nk, curr);
      queue.push(n);
    }
  }

  if (!cameFrom.has(goalKey)) return [];
  const path: { q: number; r: number }[] = [];
  let curr = goalKey;
  while (curr !== startKey) {
    const [cq, cr] = curr.split(',').map(Number);
    path.unshift({ q: cq, r: cr });
    const prev = cameFrom.get(curr)!;
    curr = hexKey(prev.q, prev.r);
  }
  return path;
}

export function estimateAttackDamage(
  attacker: CombatUnit,
  defender: CombatUnit,
  attackerHero: Hero | undefined,
  defenderHero: Hero | undefined,
  isRanged: boolean = false,
  options?: { chargeDistance?: number; rangedPenalty?: boolean }
): {
  min: number;
  max: number;
  minKills: number;
  maxKills: number;
  rangedPenalty: boolean;
  joustBonus: number;
} {
  const aDef = getCreatureEffectiveDef(attacker.creatureId, attacker.upgraded);
  const dDef = getCreatureEffectiveDef(defender.creatureId, defender.upgraded);
  const atkStat = aDef.attack + (attackerHero ? attackerHero.attack : 0);
  const defStat =
    dDef.defense +
    (defenderHero ? defenderHero.defense : 0) +
    (defender.defending ? Math.ceil(dDef.defense * 0.25) + 2 : 0);

  let mult = 1;
  if (atkStat >= defStat) {
    mult *= 1 + Math.min(3.0, (atkStat - defStat) * 0.05);
  } else {
    mult *= Math.max(0.3, 1 - (defStat - atkStat) * 0.025);
  }

  if (isRanged) {
    mult *= 1 + getHeroSkillLevel(attackerHero, 'archery') * 0.1;
  } else {
    mult *= 1 + getHeroSkillLevel(attackerHero, 'offense') * 0.1;
  }
  mult *= 1 - getHeroSkillLevel(defenderHero, 'armorer') * 0.05;

  let joustBonus = 0;
  if (!isRanged && aDef.abilities.includes('jousting') && (options?.chargeDistance || 0) > 0) {
    joustBonus = Math.min(0.4, (options!.chargeDistance || 0) * 0.05);
    mult *= 1 + joustBonus;
  }

  const rangedPenalty = Boolean(isRanged && options?.rangedPenalty);
  if (rangedPenalty) mult *= 0.5;

  if (attacker.buffBlessRounds > 0) mult *= 1.35;
  if (attacker.debuffCurseRounds > 0) mult *= 0.65;
  if (defender.buffShieldRounds > 0) mult *= 0.7;
  if (defender.buffStoneSkinRounds > 0) mult *= 0.75;

  const min = Math.max(1, Math.round(attacker.count * aDef.minDamage * mult));
  const max = Math.max(min, Math.round(attacker.count * aDef.maxDamage * mult));
  const totalHp = (defender.count - 1) * defender.maxHp + defender.currentHp;
  const calcKills = (d: number) =>
    Math.min(
      defender.count,
      Math.max(0, defender.count - Math.ceil(Math.max(0, totalHp - d) / defender.maxHp))
    );

  return {
    min,
    max,
    minKills: calcKills(min),
    maxKills: calcKills(max),
    rangedPenalty,
    joustBonus,
  };
}

function calculateDamage(
  attacker: CombatUnit,
  defender: CombatUnit,
  attackerHero: Hero | undefined,
  defenderHero: Hero | undefined,
  isRanged: boolean = false,
  options?: { chargeDistance?: number; rangedPenalty?: boolean }
): { damage: number; lucky: boolean } {
  const est = estimateAttackDamage(attacker, defender, attackerHero, defenderHero, isRanged, options);
  let damage = est.min + Math.random() * (est.max - est.min);

  const luck = attackerHero ? getHeroEffectiveLuck(attackerHero) : 0;
  let lucky = false;
  if (luck > 0 && Math.random() < luck * 0.08) {
    damage *= 2;
    lucky = true;
  }

  return { damage: Math.max(1, Math.round(damage)), lucky };
}

function applyDamageToStack(
  unit: CombatUnit,
  damage: number
): { killed: number; actualDamage: number } {
  const totalHpBefore = (unit.count - 1) * unit.maxHp + unit.currentHp;
  const totalHpAfter = Math.max(0, totalHpBefore - damage);
  const actualDamage = totalHpBefore - totalHpAfter;

  if (totalHpAfter <= 0) {
    const killed = unit.count;
    unit.count = 0;
    unit.currentHp = 0;
    return { killed, actualDamage };
  }

  const newCount = Math.ceil(totalHpAfter / unit.maxHp);
  const remHp = totalHpAfter % unit.maxHp || unit.maxHp;
  const killed = unit.count - newCount;
  unit.count = newCount;
  unit.currentHp = remHp;
  return { killed, actualDamage };
}

function addCombatLog(combat: CombatState, text: string, tone: CombatLogEntry['tone']) {
  combat.log.unshift({ id: uid('clog'), text, tone });
  if (combat.log.length > 35) combat.log = combat.log.slice(0, 35);
}

function finalizeCombatIfOver(state: GameState): boolean {
  const combat = state.combat;
  if (!combat) return false;

  const attackersAlive = combat.units.some((u) => u.side === 'attacker' && u.count > 0);
  const defendersAlive = combat.units.some((u) => u.side === 'defender' && u.count > 0);
  if (attackersAlive && defendersAlive) return false;

  const atkHero = state.heroes.find((h) => h.id === combat.attackerHeroId);
  const defHero = combat.defenderHeroId
    ? state.heroes.find((h) => h.id === combat.defenderHeroId)
    : null;
  const castle = combat.targetCastleId
    ? state.castles.find((c) => c.id === combat.targetCastleId)
    : null;
  const obj = combat.targetObjectId
    ? state.objects.find((o) => o.id === combat.targetObjectId)
    : null;

  const defeatedSide = attackersAlive ? 'defender' : 'attacker';
  let xpTotal = 0;
  let defeatedCount = 0;
  for (const u of combat.units) {
    if (u.side === defeatedSide) {
      xpTotal += u.initialCount * getCreatureEffectiveDef(u.creatureId, u.upgraded).hp;
      defeatedCount += u.initialCount;
    }
  }
  xpTotal = Math.max(250, Math.round(xpTotal * 0.8));

  if (attackersAlive) {
    combat.status = 'attacker_won';
    combat.rewards = { xp: xpTotal, gold: 500 };

    if (atkHero) {
      const survivingStacks: (ArmyStack | null)[] = [null, null, null, null, null, null, null];
      let idx = 0;
      for (const u of combat.units) {
        if (u.side === 'attacker' && u.count > 0 && idx < 7) {
          survivingStacks[idx++] = u.upgraded
            ? { creatureId: u.creatureId, count: u.count, upgraded: true }
            : { creatureId: u.creatureId, count: u.count };
        }
      }
      // Necromancy raises skeletons after victory!
      const necroLv = getHeroSkillLevel(atkHero, 'necromancy');
      if (necroLv > 0 && defeatedCount > 0) {
        const raised = Math.max(1, Math.floor(defeatedCount * (necroLv * 0.1)));
        addCreatureToArmy(survivingStacks, 'skeleton', raised);
        addCombatLog(combat, `Necromancia ergueu +${raised} Esqueletos para seu exército!`, 'spell');
      }

      atkHero.army = survivingStacks;
      if (!obj || !isNoStepObject(obj)) {
        atkHero.q = combat.targetHex.q;
        atkHero.r = combat.targetHex.r;
      }
      const atkPlayer = state.players.find((p) => p.id === atkHero.ownerId);
      if (atkPlayer) {
        atkPlayer.resources.gold += 500;
        revealFog(atkPlayer, atkHero.q, atkHero.r, 4, state.width, state.height);
      }
      addXpToHero(atkHero, xpTotal, state);
    }

    if (defHero) {
      state.heroes = state.heroes.filter((h) => h.id !== defHero.id);
      if (castle && castle.garrisonHeroId === defHero.id) castle.garrisonHeroId = null;
      addEvent(state, `${atkHero?.name || 'Atacante'} derrotou ${defHero.name}!`);
    }
    if (castle && atkHero) {
      castle.ownerId = atkHero.ownerId;
      castle.garrisonHeroId = null;
      castle.garrison = [null, null, null, null, null, null, null];
      addEvent(state, `${atkHero.name} conquistou ${castle.name}!`);
    }
    if (obj && atkHero) {
      obj.guardedBy = undefined;
      if (isPureGuardObject(obj)) {
        obj.collected = true;
      } else if (!isNoStepObject(obj)) {
        const atkPlayer = state.players.find((p) => p.id === atkHero.ownerId);
        if (atkPlayer) applyMapObjectInteraction(state, atkPlayer, atkHero, obj);
      }
    }
    addCombatLog(combat, `Vitória! (+${xpTotal} XP · +500 Ouro)`, 'victory');
  } else {
    combat.status = 'defender_won';
    combat.rewards = { xp: xpTotal, gold: 0 };
    if (atkHero) {
      state.heroes = state.heroes.filter((h) => h.id !== atkHero.id);
      addEvent(state, `${atkHero.name} caiu em batalha.`);
    }
    if (defHero) {
      const survivingStacks: (ArmyStack | null)[] = [null, null, null, null, null, null, null];
      let idx = 0;
      for (const u of combat.units) {
        if (u.side === 'defender' && u.count > 0 && idx < 7) {
          survivingStacks[idx++] = u.upgraded
            ? { creatureId: u.creatureId, count: u.count, upgraded: true }
            : { creatureId: u.creatureId, count: u.count };
        }
      }
      defHero.army = survivingStacks;
      addXpToHero(defHero, xpTotal, state);
    } else if (castle) {
      const survivingStacks: (ArmyStack | null)[] = [null, null, null, null, null, null, null];
      let idx = 0;
      for (const u of combat.units) {
        if (u.side === 'defender' && u.count > 0 && idx < 7) {
          survivingStacks[idx++] = u.upgraded
            ? { creatureId: u.creatureId, count: u.count, upgraded: true }
            : { creatureId: u.creatureId, count: u.count };
        }
      }
      castle.garrison = survivingStacks;
    }
    addCombatLog(combat, `O Defensor resistiu ao ataque!`, 'victory');
  }

  checkVictory(state);
  return true;
}

function checkVictory(state: GameState) {
  for (const p of state.players) {
    const hasCastle = state.castles.some((c) => c.ownerId === p.id);
    const hasHero = state.heroes.some((h) => h.ownerId === p.id);
    if (!hasCastle && !hasHero) p.eliminated = true;
  }
  const alivePlayers = state.players.filter((p) => !p.eliminated);
  if (alivePlayers.length === 1) {
    state.winnerId = alivePlayers[0].id;
    addEvent(state, `${alivePlayers[0].name} venceu a campanha!`);
  }
}

function advanceCombatTurn(state: GameState) {
  const combat = state.combat;
  if (!combat) return;
  if (finalizeCombatIfOver(state)) return;

  combat.turnQueue = combat.turnQueue.filter((id) => {
    const u = combat.units.find((x) => x.uid === id);
    return u && u.count > 0 && !u.actedThisRound;
  });

  if (combat.turnQueue.length === 0) {
    const waiting = combat.units.filter((u) => u.count > 0 && u.waitedThisRound && !u.actedThisRound);
    if (waiting.length > 0) {
      waiting.sort((a, b) => computeUnitSpeed(a) - computeUnitSpeed(b));
      combat.turnQueue = waiting.map((u) => u.uid);
      combat.activeUnitUid = combat.turnQueue[0];
      return;
    }

    combat.round += 1;
    combat.heroCastSpellThisRound = { attacker: false, defender: false };

    // Classic HoMM3 Siege Guard Towers fire arrows at attackers each round
    if (combat.isSiege && combat.guardTowersCount > 0) {
      const aliveAttackers = combat.units.filter((u) => u.side === 'attacker' && u.count > 0);
      if (aliveAttackers.length > 0) {
        const target = aliveAttackers[Math.floor(Math.random() * aliveAttackers.length)];
        const towerDmg = combat.guardTowersCount * (12 + Math.floor(Math.random() * 8));
        const { killed } = applyDamageToStack(target, towerDmg);
        combat.lastVisualEvent = {
          id: uid('fx'),
          kind: 'tower',
          fromQ: 13,
          fromR: combat.guardTowersCount >= 3 ? 0 : 5,
          targetQ: target.q,
          targetR: target.r,
          label: `Torre -${towerDmg}`,
        };
        addCombatLog(
          combat,
          `Torre(s) de Arqueiros dispararam contra ${CREATURES[target.creatureId].name}: -${towerDmg} (${killed} abatidos).`,
          'damage'
        );
      }
    }

    // Classic HoMM3 Ballista fires at an enemy each round
    if (combat.attackerWarMachines.includes('ballista')) {
      const aliveEnemies = combat.units.filter((u) => u.side === 'defender' && u.count > 0);
      if (aliveEnemies.length > 0) {
        const target = aliveEnemies[0];
        const atkHero = state.heroes.find((h) => h.id === combat.attackerHeroId);
        const dmg = 16 + (atkHero ? atkHero.attack * 4 : 4);
        const { killed } = applyDamageToStack(target, dmg);
        combat.lastVisualEvent = {
          id: uid('fx'),
          kind: 'ranged',
          fromQ: 0,
          fromR: 5,
          targetQ: target.q,
          targetR: target.r,
          label: `Balista -${dmg}`,
        };
        addCombatLog(
          combat,
          `Balista de Cerco atingiu ${CREATURES[target.creatureId].name}: -${dmg} (${killed} abatidos).`,
          'damage'
        );
      }
    }

    // Catapult auto-damages one standing castle wall/gate during siege
    if (combat.isSiege) {
      const wallIdx = combat.obstacles.findIndex((o) => o.kind === 'gate' || o.kind === 'wall');
      if (wallIdx !== -1) {
        const wall = combat.obstacles[wallIdx];
        const wq = wall.q;
        const wr = wall.r;
        wall.hp = (wall.hp ?? 1) - 1;
        combat.lastVisualEvent = {
          id: uid('fx'),
          kind: 'siege_wall',
          fromQ: 0,
          fromR: 5,
          targetQ: wq,
          targetR: wr,
          label: wall.hp <= 0 ? 'Brecha!' : 'Catapulta!',
        };
        if (wall.hp <= 0) {
          combat.obstacles.splice(wallIdx, 1);
          addCombatLog(combat, `Catapulta derrubou parte da muralha do castelo!`, 'damage');
        } else {
          addCombatLog(combat, `Catapulta atingiu a fortificação (${wall.hp} PV restante).`, 'info');
        }
      }
    }

    // First Aid Tent heals the most wounded attacker stack
    if (combat.attackerWarMachines.includes('first_aid_tent')) {
      const wounded = combat.units.find(
        (u) => u.side === 'attacker' && u.count > 0 && u.currentHp < u.maxHp
      );
      if (wounded) {
        const heal = 25;
        wounded.currentHp = Math.min(wounded.maxHp, wounded.currentHp + heal);
        addCombatLog(
          combat,
          `Tenda de Primeiros Socorros curou ${CREATURES[wounded.creatureId].name} (+${heal} PV).`,
          'spell'
        );
      }
    }

    if (finalizeCombatIfOver(state)) return;

    for (const u of combat.units) {
      if (u.count <= 0) continue;
      const def = CREATURES[u.creatureId];
      u.actedThisRound = false;
      u.waitedThisRound = false;
      u.defending = false;
      u.retaliatedThisRound = false;
      u.retaliationsLeft = def.abilities.includes('unlimited_retaliation') ? 99 : 1;
      if (u.buffBlessRounds > 0) u.buffBlessRounds--;
      if (u.buffHasteRounds > 0) u.buffHasteRounds--;
      if (u.buffShieldRounds > 0) u.buffShieldRounds--;
      if (u.buffStoneSkinRounds > 0) u.buffStoneSkinRounds--;
      if (u.debuffSlowRounds > 0) u.debuffSlowRounds--;
      if (u.debuffCurseRounds > 0) u.debuffCurseRounds--;
    }
    combat.turnQueue = buildTurnQueue(combat.units, combat.round);
    addCombatLog(combat, `— Rodada ${combat.round} —`, 'info');
  }

  combat.activeUnitUid = combat.turnQueue[0] || null;
}

export function performCombatAction(
  prevState: GameState,
  playerId: string,
  action:
    | { type: 'move'; q: number; r: number }
    | { type: 'attack'; targetUid: string; fromQ?: number; fromR?: number }
    | { type: 'defend' }
    | { type: 'wait' }
    | { type: 'spell'; spellId: SpellId; targetUid?: string; targetQ?: number; targetR?: number }
    | { type: 'retreat' }
): GameState {
  const state = cloneState(prevState);
  const combat = state.combat;
  if (!combat || combat.status !== 'active') return state;

  const activeUnit = combat.units.find((u) => u.uid === combat.activeUnitUid && u.count > 0);
  if (!activeUnit || activeUnit.ownerId !== playerId) return state;

  const atkHero = state.heroes.find((h) => h.id === combat.attackerHeroId);
  const defHero = combat.defenderHeroId
    ? state.heroes.find((h) => h.id === combat.defenderHeroId)
    : undefined;
  const activeHero = activeUnit.side === 'attacker' ? atkHero : defHero;

  if (action.type === 'retreat') {
    if (activeUnit.side === 'attacker') {
      combat.status = 'defender_won';
      addCombatLog(combat, `${atkHero?.name || 'Atacante'} bateu em retirada.`, 'info');
      if (atkHero) {
        atkHero.army = atkHero.army.map((s) =>
          s
            ? s.upgraded
              ? { creatureId: s.creatureId, count: Math.max(1, Math.floor(s.count * 0.5)), upgraded: true }
              : { creatureId: s.creatureId, count: Math.max(1, Math.floor(s.count * 0.5)) }
            : null
        );
      }
    }
    return state;
  }

  if (action.type === 'defend') {
    activeUnit.defending = true;
    activeUnit.actedThisRound = true;
    activeUnit.waitedThisRound = false;
    addCombatLog(combat, `${CREATURES[activeUnit.creatureId].name} assume posição defensiva.`, 'info');
    advanceCombatTurn(state);
    return state;
  }

  if (action.type === 'wait') {
    if (!activeUnit.waitedThisRound) {
      activeUnit.waitedThisRound = true;
      combat.turnQueue = combat.turnQueue.filter((id) => id !== activeUnit.uid);
      addCombatLog(combat, `${CREATURES[activeUnit.creatureId].name} espera para agir depois.`, 'info');
      if (combat.turnQueue.length === 0) advanceCombatTurn(state);
      else combat.activeUnitUid = combat.turnQueue[0];
    }
    return state;
  }

  if (action.type === 'spell') {
    if (!activeHero || combat.heroCastSpellThisRound[activeUnit.side]) return state;
    const sp = SPELLS[action.spellId];
    if (!sp || activeHero.mana < sp.manaCost) return state;

    activeHero.mana -= sp.manaCost;
    combat.heroCastSpellThisRound[activeUnit.side] = true;

    if ((sp.id === 'lightning' || sp.id === 'magic_arrow') && action.targetUid) {
      const target = combat.units.find((u) => u.uid === action.targetUid && u.count > 0);
      if (target) {
        let dmg = sp.powerMultiplier * Math.max(1, activeHero.spellPower);
        if (CREATURES[target.creatureId].abilities.includes('magic_resist')) dmg = Math.round(dmg * 0.5);
        const { killed } = applyDamageToStack(target, dmg);
        combat.lastVisualEvent = {
          id: uid('fx'),
          kind: 'spell',
          targetQ: target.q,
          targetR: target.r,
          label: `-${dmg} (${sp.name})`,
        };
        addCombatLog(
          combat,
          `${activeHero.name} lançou ${sp.name} em ${CREATURES[target.creatureId].name}: -${dmg} (${killed} abatidos).`,
          'spell'
        );
      }
    } else if (sp.id === 'fireball' && action.targetQ !== undefined && action.targetR !== undefined) {
      const hitHexes = getHexesInRadius(action.targetQ, action.targetR, 1, combat.width, combat.height);
      const hitSet = new Set(hitHexes.map((h) => hexKey(h.q, h.r)));
      let totalHits = 0;
      for (const u of combat.units) {
        if (u.count > 0 && hitSet.has(hexKey(u.q, u.r))) {
          let dmg = sp.powerMultiplier * Math.max(1, activeHero.spellPower);
          if (CREATURES[u.creatureId].abilities.includes('magic_resist')) dmg = Math.round(dmg * 0.5);
          applyDamageToStack(u, dmg);
          totalHits++;
        }
      }
        combat.lastVisualEvent = {
          id: uid('fx'),
          kind: 'fireball',
          targetQ: action.targetQ,
          targetR: action.targetR,
          aoeRadius: 1,
          label: `Bola de Fogo!`,
        };
      addCombatLog(combat, `${activeHero.name} lançou Bola de Fogo (${totalHits} pelotões atingidos).`, 'spell');
    } else if (sp.id === 'bless' && action.targetUid) {
      const target = combat.units.find((u) => u.uid === action.targetUid && u.count > 0);
      if (target) {
        target.buffBlessRounds = 3;
        target.debuffCurseRounds = 0;
        combat.lastVisualEvent = { id: uid('fx'), kind: 'buff', targetQ: target.q, targetR: target.r, label: 'Bênção!' };
        addCombatLog(combat, `${CREATURES[target.creatureId].name} recebeu Bênção (+35% dano).`, 'spell');
      }
    } else if (sp.id === 'curse' && action.targetUid) {
      const target = combat.units.find((u) => u.uid === action.targetUid && u.count > 0);
      if (target) {
        target.debuffCurseRounds = 3;
        target.buffBlessRounds = 0;
        combat.lastVisualEvent = { id: uid('fx'), kind: 'debuff', targetQ: target.q, targetR: target.r, label: 'Maldição' };
        addCombatLog(combat, `${CREATURES[target.creatureId].name} foi amaldiçoado (-35% dano).`, 'spell');
      }
    } else if (sp.id === 'haste' && action.targetUid) {
      const target = combat.units.find((u) => u.uid === action.targetUid && u.count > 0);
      if (target) {
        target.buffHasteRounds = 3;
        target.debuffSlowRounds = 0;
        combat.lastVisualEvent = { id: uid('fx'), kind: 'buff', targetQ: target.q, targetR: target.r, label: '+3 Vel' };
        addCombatLog(combat, `${CREATURES[target.creatureId].name} recebeu Aceleração (+3 Velocidade).`, 'spell');
      }
    } else if (sp.id === 'shield' && action.targetUid) {
      const target = combat.units.find((u) => u.uid === action.targetUid && u.count > 0);
      if (target) {
        target.buffShieldRounds = 3;
        combat.lastVisualEvent = { id: uid('fx'), kind: 'buff', targetQ: target.q, targetR: target.r, label: 'Escudo' };
        addCombatLog(combat, `${CREATURES[target.creatureId].name} recebeu Escudo Arcano.`, 'spell');
      }
    } else if (sp.id === 'stone_skin' && action.targetUid) {
      const target = combat.units.find((u) => u.uid === action.targetUid && u.count > 0);
      if (target) {
        target.buffStoneSkinRounds = 3;
        combat.lastVisualEvent = { id: uid('fx'), kind: 'buff', targetQ: target.q, targetR: target.r, label: 'Pele de Pedra' };
        addCombatLog(combat, `${CREATURES[target.creatureId].name} recebeu Pele de Pedra (+25% defesa).`, 'spell');
      }
    } else if (sp.id === 'slow' && action.targetUid) {
      const target = combat.units.find((u) => u.uid === action.targetUid && u.count > 0);
      if (target) {
        target.debuffSlowRounds = 3;
        target.buffHasteRounds = 0;
        combat.lastVisualEvent = { id: uid('fx'), kind: 'debuff', targetQ: target.q, targetR: target.r, label: 'Lentidão' };
        addCombatLog(combat, `${CREATURES[target.creatureId].name} sofreu Lentidão.`, 'spell');
      }
    } else if (sp.id === 'chain_lightning' && action.targetUid) {
      const first = combat.units.find((u) => u.uid === action.targetUid && u.count > 0);
      if (first) {
        const hitIds = new Set<string>([first.uid]);
        const chain: CombatUnit[] = [first];
        for (let hop = 0; hop < 2; hop++) {
          const prev = chain[chain.length - 1];
          const next = combat.units
            .filter((u) => u.count > 0 && u.side === first.side && !hitIds.has(u.uid))
            .sort((a, b) => hexDistance(prev.q, prev.r, a.q, a.r) - hexDistance(prev.q, prev.r, b.q, b.r))[0];
          if (next) {
            hitIds.add(next.uid);
            chain.push(next);
          }
        }
        const chainHexes = chain.map((u) => ({ q: u.q, r: u.r }));
        let mult = 1;
        for (const u of chain) {
          let dmg = Math.round(sp.powerMultiplier * Math.max(1, activeHero.spellPower) * mult);
          if (CREATURES[u.creatureId].abilities.includes('magic_resist')) dmg = Math.round(dmg * 0.5);
          applyDamageToStack(u, dmg);
          mult *= 0.6;
        }
        combat.lastVisualEvent = {
          id: uid('fx'),
          kind: 'chain',
          targetQ: first.q,
          targetR: first.r,
          chainHexes,
          label: `Relâmpago x${chain.length}!`,
        };
        addCombatLog(combat, `${activeHero.name} lançou Relâmpago em Cadeia (${chain.length} alvos atingidos)!`, 'spell');
      }
    } else if (sp.id === 'resurrection' && action.targetUid) {
      const target = combat.units.find((u) => u.uid === action.targetUid && u.count > 0);
      if (target) {
        const healTotal = sp.powerMultiplier * Math.max(1, activeHero.spellPower);
        const maxTotal = target.initialCount * target.maxHp;
        const currTotal = (target.count - 1) * target.maxHp + target.currentHp;
        const nextTotal = Math.min(maxTotal, currTotal + healTotal);
        const oldCount = target.count;
        target.count = Math.ceil(nextTotal / target.maxHp);
        target.currentHp = nextTotal % target.maxHp || target.maxHp;
        const revived = Math.max(0, target.count - oldCount);
        combat.lastVisualEvent = {
          id: uid('fx'),
          kind: 'heal',
          targetQ: target.q,
          targetR: target.r,
          label: revived > 0 ? `+${revived} revividos!` : `+${healTotal} PV`,
        };
        addCombatLog(
          combat,
          `${activeHero.name} lançou Ressurreição em ${CREATURES[target.creatureId].name} (+${revived} revividos).`,
          'spell'
        );
      }
    } else if (sp.id === 'cure' && action.targetUid) {
      const target = combat.units.find((u) => u.uid === action.targetUid && u.count > 0);
      if (target) {
        const heal = sp.powerMultiplier * Math.max(1, activeHero.spellPower);
        target.currentHp = Math.min(target.maxHp, target.currentHp + heal);
        target.debuffSlowRounds = 0;
        target.debuffCurseRounds = 0;
        combat.lastVisualEvent = { id: uid('fx'), kind: 'heal', targetQ: target.q, targetR: target.r, label: `+${heal} PV` };
        addCombatLog(combat, `${CREATURES[target.creatureId].name} foi curado (+${heal} PV).`, 'spell');
      }
    } else if (sp.id === 'mass_haste') {
      for (const u of combat.units) {
        if (u.count > 0 && u.side === activeUnit.side) {
          u.buffHasteRounds = 3;
          u.debuffSlowRounds = 0;
        }
      }
      combat.lastVisualEvent = {
        id: uid('fx'),
        kind: 'buff',
        targetQ: activeUnit.q,
        targetR: activeUnit.r,
        label: 'Aceleração em Massa!',
      };
      addCombatLog(combat, `${activeHero.name} lançou Aceleração em Massa em todas as tropas aliadas!`, 'spell');
    } else if (sp.id === 'meteor_shower' && action.targetQ !== undefined && action.targetR !== undefined) {
      const hitHexes = getHexesInRadius(action.targetQ, action.targetR, 1, combat.width, combat.height);
      const hitSet = new Set(hitHexes.map((h) => hexKey(h.q, h.r)));
      let totalHits = 0;
      for (const u of combat.units) {
        if (u.count > 0 && hitSet.has(hexKey(u.q, u.r))) {
          let dmg = sp.powerMultiplier * Math.max(1, activeHero.spellPower);
          if (CREATURES[u.creatureId].abilities.includes('magic_resist')) dmg = Math.round(dmg * 0.5);
          applyDamageToStack(u, dmg);
          totalHits++;
        }
      }
      combat.lastVisualEvent = {
        id: uid('fx'),
        kind: 'fireball',
        targetQ: action.targetQ,
        targetR: action.targetR,
        aoeRadius: 1,
        label: 'Chuva de Meteoros!',
      };
      addCombatLog(combat, `${activeHero.name} lançou Chuva de Meteoros (${totalHits} pelotões atingidos)!`, 'spell');
    } else if (sp.id === 'implosion' && action.targetUid) {
      const target = combat.units.find((u) => u.uid === action.targetUid && u.count > 0);
      if (target) {
        let dmg = sp.powerMultiplier * Math.max(1, activeHero.spellPower);
        if (CREATURES[target.creatureId].abilities.includes('magic_resist')) dmg = Math.round(dmg * 0.5);
        const { killed } = applyDamageToStack(target, dmg);
        combat.lastVisualEvent = {
          id: uid('fx'),
          kind: 'spell',
          targetQ: target.q,
          targetR: target.r,
          label: `-${dmg} (Implosão!)`,
        };
        addCombatLog(
          combat,
          `${activeHero.name} lançou Implosão em ${CREATURES[target.creatureId].name}: -${dmg} (${killed} abatidos)!`,
          'spell'
        );
      }
    } else if (sp.id === 'armageddon') {
      let totalHits = 0;
      for (const u of combat.units) {
        if (u.count > 0) {
          let dmg = sp.powerMultiplier * Math.max(1, activeHero.spellPower);
          if (CREATURES[u.creatureId].abilities.includes('magic_resist')) dmg = Math.round(dmg * 0.5);
          applyDamageToStack(u, dmg);
          totalHits++;
        }
      }
      combat.lastVisualEvent = {
        id: uid('fx'),
        kind: 'fireball',
        targetQ: Math.floor(combat.width / 2),
        targetR: Math.floor(combat.height / 2),
        aoeRadius: 5,
        label: 'ARMAGEDOM!',
      };
      addCombatLog(combat, `${activeHero.name} desencadeou Armagedom (${totalHits} tropas queimadas)!`, 'spell');
    }

    finalizeCombatIfOver(state);
    return state;
  }

  if (action.type === 'move') {
    const def = CREATURES[activeUnit.creatureId];
    const occupied = getCombatOccupiedSet(combat, activeUnit.uid);
    const reachable = getCombatReachableHexes(
      activeUnit.q,
      activeUnit.r,
      computeUnitSpeed(activeUnit),
      def.abilities.includes('flying'),
      combat.width,
      combat.height,
      occupied
    );
    if (!reachable.has(hexKey(action.q, action.r))) return state;

    activeUnit.q = action.q;
    activeUnit.r = action.r;
    // Moat damage when crossing fortress moat!
    const steppedOnMoat = combat.obstacles.some(
      (o) => o.kind === 'moat' && o.q === action.q && o.r === action.r
    );
    if (steppedOnMoat && !def.abilities.includes('flying')) {
      applyDamageToStack(activeUnit, 12);
      combat.lastVisualEvent = {
        id: uid('fx'),
        kind: 'damage',
        targetQ: action.q,
        targetR: action.r,
        label: 'Fosso -12!',
      };
      addCombatLog(combat, `${def.name} sofreu -12 de dano ao atravessar o fosso!`, 'damage');
    }
    activeUnit.actedThisRound = true;
    activeUnit.waitedThisRound = false;
    advanceCombatTurn(state);
    return state;
  }

  if (action.type === 'attack') {
    const target = combat.units.find(
      (u) => u.uid === action.targetUid && u.count > 0 && u.side !== activeUnit.side
    );
    if (!target) return state;

    executeUnitAttack(
      state,
      combat,
      activeUnit,
      target,
      atkHero,
      defHero,
      action.fromQ !== undefined && action.fromR !== undefined
        ? { q: action.fromQ, r: action.fromR }
        : undefined
    );
    advanceCombatTurn(state);
    return state;
  }

  return state;
}

function executeUnitAttack(
  _state: GameState,
  combat: CombatState,
  attacker: CombatUnit,
  target: CombatUnit,
  atkHero: Hero | undefined,
  defHero: Hero | undefined,
  preferredFromHex?: { q: number; r: number }
) {
  const aDef = getCreatureEffectiveDef(attacker.creatureId, attacker.upgraded);
  const dDef = getCreatureEffectiveDef(target.creatureId, target.upgraded);
  const isRangedUnit = aDef.abilities.includes('ranged') && attacker.shotsLeft > 0;
  const engagedInMelee = isUnitAdjacentToEnemy(combat, attacker);

  const heroOfAttacker = attacker.side === 'attacker' ? atkHero : defHero;
  const heroOfTarget = target.side === 'attacker' ? atkHero : defHero;

  if (isRangedUnit && !engagedInMelee) {
    attacker.shotsLeft = Math.max(0, attacker.shotsLeft - 1);
    const penalty = hasRangedPenalty(combat, attacker, target);
    const { damage, lucky } = calculateDamage(attacker, target, heroOfAttacker, heroOfTarget, true, {
      rangedPenalty: penalty,
    });
    const { killed } = applyDamageToStack(target, damage);
    combat.lastVisualEvent = {
      id: uid('fx'),
      kind: lucky ? 'luck' : 'ranged',
      fromQ: attacker.q,
      fromR: attacker.r,
      targetQ: target.q,
      targetR: target.r,
      label: lucky ? `SORTE! -${damage}` : penalty ? `-${damage} (½)` : `-${damage}`,
    };
    addCombatLog(
      combat,
      `${aDef.name} (${attacker.count}) disparou em ${dDef.name}${penalty ? ' [Alcance Longo]' : ''}${lucky ? ' (SORTE!)' : ''}: -${damage} (${killed} mortos).`,
      'damage'
    );
    if (aDef.abilities.includes('double_strike') && target.count > 0) {
      const s2 = calculateDamage(attacker, target, heroOfAttacker, heroOfTarget, true, {
        rangedPenalty: penalty,
      });
      const r2 = applyDamageToStack(target, s2.damage);
      addCombatLog(combat, `${aDef.name} disparou novamente: -${s2.damage} (${r2.killed} mortos).`, 'damage');
    }
    const morale = heroOfAttacker ? getHeroEffectiveMorale(heroOfAttacker) : 0;
    if (attacker.count > 0 && target.count > 0 && !attacker.actedThisRound && morale > 0 && Math.random() < morale * 0.08) {
      combat.lastVisualEvent = {
        id: uid('fx'),
        kind: 'morale',
        targetQ: attacker.q,
        targetR: attacker.r,
        label: 'MORAL! +1 Turno',
      };
      addCombatLog(combat, `Moral elevada! ${aDef.name} age novamente imediatamente!`, 'victory');
      attacker.waitedThisRound = false;
      return;
    }
    attacker.actedThisRound = true;
    attacker.waitedThisRound = false;
    return;
  }

  let chargeDistance = 0;
  const dist = hexDistance(attacker.q, attacker.r, target.q, target.r);
  const wantsReposition = Boolean(
    preferredFromHex &&
      (preferredFromHex.q !== attacker.q || preferredFromHex.r !== attacker.r) &&
      hexDistance(preferredFromHex.q, preferredFromHex.r, target.q, target.r) === 1
  );
  if (dist > 1 || wantsReposition) {
    const occupied = getCombatOccupiedSet(combat, attacker.uid);
    const reachable = getCombatReachableHexes(
      attacker.q,
      attacker.r,
      computeUnitSpeed(attacker),
      aDef.abilities.includes('flying'),
      combat.width,
      combat.height,
      occupied
    );
    const adjToTarget = getHexNeighbors(target.q, target.r, combat.width, combat.height).filter((n) =>
      reachable.has(hexKey(n.q, n.r))
    );

    let chosenHex: { q: number; r: number } | null = null;
    if (
      preferredFromHex &&
      adjToTarget.some((h) => h.q === preferredFromHex.q && h.r === preferredFromHex.r)
    ) {
      chosenHex = preferredFromHex;
    } else if (dist > 1) {
      if (adjToTarget.length === 0) return;
      adjToTarget.sort(
        (a, b) =>
          hexDistance(attacker.q, attacker.r, a.q, a.r) -
          hexDistance(attacker.q, attacker.r, b.q, b.r)
      );
      chosenHex = adjToTarget[0];
    }

    if (chosenHex) {
      chargeDistance = hexDistance(attacker.q, attacker.r, chosenHex.q, chosenHex.r);
      attacker.q = chosenHex.q;
      attacker.r = chosenHex.r;

      // Trigger Siege Moat damage if a non-flying unit charged onto the moat!
      const steppedOnMoat = combat.obstacles.some(
        (o) => o.kind === 'moat' && o.q === attacker.q && o.r === attacker.r
      );
      if (steppedOnMoat && !aDef.abilities.includes('flying')) {
        applyDamageToStack(attacker, 12);
        addCombatLog(combat, `${aDef.name} sofreu -12 ao cruzar o fosso para atacar!`, 'damage');
        if (attacker.count <= 0) {
          attacker.actedThisRound = true;
          return;
        }
      }
    }
  }

  const hit1 = calculateDamage(attacker, target, heroOfAttacker, heroOfTarget, false, {
    chargeDistance,
  });
  const res1 = applyDamageToStack(target, hit1.damage);
  const joustTag = aDef.abilities.includes('jousting') && chargeDistance > 0 ? ` [Investida +${Math.min(40, chargeDistance * 5)}%]` : '';
  combat.lastVisualEvent = {
    id: uid('fx'),
    kind: hit1.lucky ? 'luck' : 'damage',
    fromQ: attacker.q,
    fromR: attacker.r,
    targetQ: target.q,
    targetR: target.r,
    label: hit1.lucky ? `SORTE! -${hit1.damage}` : `-${hit1.damage}`,
  };
  addCombatLog(
    combat,
    `${aDef.name} golpeou ${dDef.name}${joustTag}${hit1.lucky ? ' (SORTE!)' : ''}: -${hit1.damage} (${res1.killed} mortos).`,
    'damage'
  );

  // Death Stare ability bonus kill
  if (aDef.abilities.includes('death_stare') && target.count > 0 && Math.random() < 0.25) {
    const stareKills = Math.min(target.count, Math.max(1, Math.ceil(attacker.count * 0.1)));
    applyDamageToStack(target, stareKills * target.maxHp);
    addCombatLog(combat, `Olhar Mortal de ${aDef.name} fulminou +${stareKills} ${dDef.name}!`, 'spell');
  }

  if (aDef.abilities.includes('life_drain') && res1.actualDamage > 0) {
    const healAmt = Math.max(1, Math.round(res1.actualDamage * 0.45));
    const maxTotal = attacker.initialCount * attacker.maxHp;
    const currTotal = (attacker.count - 1) * attacker.maxHp + attacker.currentHp;
    const nextTotal = Math.min(maxTotal, currTotal + healAmt);
    attacker.count = Math.ceil(nextTotal / attacker.maxHp);
    attacker.currentHp = nextTotal % attacker.maxHp || attacker.maxHp;
  }

  if (target.count > 0 && target.retaliationsLeft > 0 && !aDef.abilities.includes('no_retaliation')) {
    target.retaliationsLeft -= 1;
    target.retaliatedThisRound = true;
    const ret = calculateDamage(target, attacker, heroOfTarget, heroOfAttacker, false);
    const retRes = applyDamageToStack(attacker, ret.damage);
    addCombatLog(
      combat,
      `${dDef.name} contra-atacou ${aDef.name}: -${ret.damage} (${retRes.killed} mortos).`,
      'damage'
    );
  }

  if (attacker.count > 0 && target.count > 0 && aDef.abilities.includes('double_strike')) {
    const hit2 = calculateDamage(attacker, target, heroOfAttacker, heroOfTarget, false);
    const res2 = applyDamageToStack(target, hit2.damage);
    addCombatLog(
      combat,
      `${aDef.name} desferiu 2º golpe em ${dDef.name}: -${hit2.damage} (${res2.killed} mortos).`,
      'damage'
    );
  }

  // Real HoMM3 Positive Morale grants an IMMEDIATE extra turn!
  const morale = heroOfAttacker ? getHeroEffectiveMorale(heroOfAttacker) : 0;
  if (
    attacker.count > 0 &&
    target.count > 0 &&
    !attacker.actedThisRound &&
    morale > 0 &&
    Math.random() < morale * 0.08
  ) {
    combat.lastVisualEvent = {
      id: uid('fx'),
      kind: 'morale',
      targetQ: attacker.q,
      targetR: attacker.r,
      label: 'MORAL! +1 Turno',
    };
    addCombatLog(combat, `Moral elevada! ${aDef.name} age novamente imediatamente!`, 'victory');
    attacker.waitedThisRound = false;
    return;
  }

  attacker.actedThisRound = true;
  attacker.waitedThisRound = false;
}

export function isCombatTurnAiControlled(state: GameState): boolean {
  const combat = state.combat;
  if (!combat || combat.status !== 'active') return false;
  const activeUnit = combat.units.find((u) => u.uid === combat.activeUnitUid && u.count > 0);
  if (!activeUnit) return false;
  if (activeUnit.ownerId === 'neutral') return true;
  const owner = state.players.find((p) => p.id === activeUnit.ownerId);
  return owner?.control === 'ai';
}

export function stepCombatAi(prevState: GameState): GameState {
  const state = cloneState(prevState);
  const combat = state.combat;
  if (!combat || combat.status !== 'active') return state;

  const activeUnit = combat.units.find((u) => u.uid === combat.activeUnitUid && u.count > 0);
  if (!activeUnit) return state;

  const atkHero = state.heroes.find((h) => h.id === combat.attackerHeroId);
  const defHero = combat.defenderHeroId
    ? state.heroes.find((h) => h.id === combat.defenderHeroId)
    : undefined;

  const enemies = combat.units.filter((u) => u.count > 0 && u.side !== activeUnit.side);
  if (enemies.length === 0) {
    finalizeCombatIfOver(state);
    return state;
  }

  const activeHero = activeUnit.side === 'attacker' ? atkHero : defHero;

  // Smart AI Hero Spellcasting (once per round if AI hero owns the unit and has mana)
  if (
    activeHero &&
    activeHero.ownerId === activeUnit.ownerId &&
    !combat.heroCastSpellThisRound[activeUnit.side]
  ) {
    const castableDmg = (['implosion', 'chain_lightning', 'lightning', 'magic_arrow'] as SpellId[]).find(
      (id) => activeHero.spells.includes(id) && activeHero.mana >= SPELLS[id].manaCost
    );
    const castableBuff = (['mass_haste', 'bless', 'haste', 'stone_skin'] as SpellId[]).find(
      (id) => activeHero.spells.includes(id) && activeHero.mana >= SPELLS[id].manaCost
    );
    if (castableDmg && Math.random() < 0.72) {
      const sp = SPELLS[castableDmg];
      activeHero.mana -= sp.manaCost;
      combat.heroCastSpellThisRound[activeUnit.side] = true;
      const target = enemies[0];
      if (castableDmg === 'chain_lightning') {
        const hitIds = new Set<string>([target.uid]);
        const chain: CombatUnit[] = [target];
        for (let hop = 0; hop < 2; hop++) {
          const prev = chain[chain.length - 1];
          const next = enemies
            .filter((u) => !hitIds.has(u.uid))
            .sort((a, b) => hexDistance(prev.q, prev.r, a.q, a.r) - hexDistance(prev.q, prev.r, b.q, b.r))[0];
          if (next) {
            hitIds.add(next.uid);
            chain.push(next);
          }
        }
        let mult = 1;
        for (const u of chain) {
          let dmg = Math.round(sp.powerMultiplier * Math.max(1, activeHero.spellPower) * mult);
          if (CREATURES[u.creatureId].abilities.includes('magic_resist')) dmg = Math.round(dmg * 0.5);
          applyDamageToStack(u, dmg);
          mult *= 0.6;
        }
        combat.lastVisualEvent = {
          id: uid('fx'),
          kind: 'chain',
          targetQ: target.q,
          targetR: target.r,
          chainHexes: chain.map((u) => ({ q: u.q, r: u.r })),
          label: `Relâmpago x${chain.length}!`,
        };
      } else {
        let dmg = sp.powerMultiplier * Math.max(1, activeHero.spellPower);
        if (CREATURES[target.creatureId].abilities.includes('magic_resist')) dmg = Math.round(dmg * 0.5);
        applyDamageToStack(target, dmg);
        combat.lastVisualEvent = {
          id: uid('fx'),
          kind: 'spell',
          targetQ: target.q,
          targetR: target.r,
          label: `-${dmg} (${sp.name})`,
        };
      }
      addCombatLog(combat, `${activeHero.name} lançou ${sp.name} em ${CREATURES[target.creatureId].name}!`, 'spell');
      if (finalizeCombatIfOver(state)) return state;
    } else if (castableBuff && Math.random() < 0.45) {
      const sp = SPELLS[castableBuff];
      activeHero.mana -= sp.manaCost;
      combat.heroCastSpellThisRound[activeUnit.side] = true;
      if (castableBuff === 'mass_haste') {
        for (const u of combat.units) {
          if (u.count > 0 && u.side === activeUnit.side) {
            u.buffHasteRounds = 3;
            u.debuffSlowRounds = 0;
          }
        }
      } else if (castableBuff === 'bless') activeUnit.buffBlessRounds = 3;
      else if (castableBuff === 'haste') activeUnit.buffHasteRounds = 3;
      else if (castableBuff === 'stone_skin') activeUnit.buffStoneSkinRounds = 3;
      combat.lastVisualEvent = {
        id: uid('fx'),
        kind: 'buff',
        targetQ: activeUnit.q,
        targetR: activeUnit.r,
        label: sp.name,
      };
      addCombatLog(combat, `${activeHero.name} lançou ${sp.name} em ${CREATURES[activeUnit.creatureId].name}!`, 'spell');
    }
  }

  // Re-evaluate alive enemies after AI spellcasting
  const aliveEnemies = combat.units.filter((u) => u.count > 0 && u.side !== activeUnit.side);
  if (aliveEnemies.length === 0) {
    finalizeCombatIfOver(state);
    return state;
  }

  // Check Negative Morale freeze
  const morale = activeHero ? getHeroEffectiveMorale(activeHero) : 0;
  if (morale < 0 && Math.random() < Math.abs(morale) * 0.08) {
    combat.lastVisualEvent = {
      id: uid('fx'),
      kind: 'debuff',
      targetQ: activeUnit.q,
      targetR: activeUnit.r,
      label: 'Moral Baixa!',
    };
    addCombatLog(combat, `${CREATURES[activeUnit.creatureId].name} hesitou devido à Moral baixa!`, 'info');
    activeUnit.actedThisRound = true;
    advanceCombatTurn(state);
    return state;
  }

  const aDef = CREATURES[activeUnit.creatureId];
  const isRanged = aDef.abilities.includes('ranged') && activeUnit.shotsLeft > 0;
  const engaged = isUnitAdjacentToEnemy(combat, activeUnit);

  aliveEnemies.sort(
    (a, b) =>
      hexDistance(activeUnit.q, activeUnit.r, a.q, a.r) -
      hexDistance(activeUnit.q, activeUnit.r, b.q, b.r)
  );
  const nearestEnemy = aliveEnemies[0];

  if (isRanged && !engaged) {
    executeUnitAttack(state, combat, activeUnit, nearestEnemy, atkHero, defHero);
    advanceCombatTurn(state);
    return state;
  }

  const occupied = getCombatOccupiedSet(combat, activeUnit.uid);
  const reachable = getCombatReachableHexes(
    activeUnit.q,
    activeUnit.r,
    computeUnitSpeed(activeUnit),
    aDef.abilities.includes('flying'),
    combat.width,
    combat.height,
    occupied
  );

  for (const enemy of aliveEnemies) {
    const isAdj = hexDistance(activeUnit.q, activeUnit.r, enemy.q, enemy.r) <= 1;
    const adjHex = getHexNeighbors(enemy.q, enemy.r, combat.width, combat.height).find((n) =>
      reachable.has(hexKey(n.q, n.r))
    );
    if (isAdj || adjHex) {
      executeUnitAttack(state, combat, activeUnit, enemy, atkHero, defHero);
      advanceCombatTurn(state);
      return state;
    }
  }

  // BFS Pathfinding around siege walls & obstacles so AI never gets stuck!
  const speed = computeUnitSpeed(activeUnit);
  const pathToEnemy = getCombatUnitPath(combat, activeUnit, nearestEnemy.q, nearestEnemy.r);
  let bestHex: { q: number; r: number } | null = null;
  if (pathToEnemy.length > 1) {
    const steps = Math.min(speed, pathToEnemy.length - 1);
    for (let i = steps - 1; i >= 0; i--) {
      const candidate = pathToEnemy[i];
      if (reachable.has(hexKey(candidate.q, candidate.r))) {
        bestHex = candidate;
        break;
      }
    }
  }
  if (!bestHex) {
    let bestDist = hexDistance(activeUnit.q, activeUnit.r, nearestEnemy.q, nearestEnemy.r);
    for (const [, hex] of reachable) {
      const d = hexDistance(hex.q, hex.r, nearestEnemy.q, nearestEnemy.r);
      if (d < bestDist) {
        bestDist = d;
        bestHex = { q: hex.q, r: hex.r };
      }
    }
  }

  if (bestHex) {
    activeUnit.q = bestHex.q;
    activeUnit.r = bestHex.r;
    const onMoat = combat.obstacles.some(
      (o) => o.kind === 'moat' && o.q === bestHex!.q && o.r === bestHex!.r
    );
    if (onMoat && !aDef.abilities.includes('flying')) {
      applyDamageToStack(activeUnit, 12);
      addCombatLog(combat, `${aDef.name} sofreu -12 ao cruzar o fosso!`, 'damage');
    }
  } else {
    activeUnit.defending = true;
  }
  activeUnit.actedThisRound = true;
  activeUnit.waitedThisRound = false;
  advanceCombatTurn(state);
  return state;
}

export function autoResolveEntireCombat(prevState: GameState): GameState {
  let state = cloneState(prevState);
  let guard = 0;
  while (state.combat && state.combat.status === 'active' && guard < 120) {
    state = stepCombatAi(state);
    guard++;
  }
  return state;
}

export function closeFinishedCombat(prevState: GameState): GameState {
  const state = cloneState(prevState);
  if (state.combat && state.combat.status !== 'active') state.combat = null;
  return state;
}
