export type FactionId =
  | 'order'
  | 'necropolis'
  | 'arcane'
  | 'rampart'
  | 'inferno'
  | 'dungeon'
  | 'stronghold'
  | 'fortress'
  | 'conflux'
  | 'cove'
  | 'celestial'
  | 'cinder';

export type TerrainType =
  | 'grass'
  | 'road'
  | 'forest'
  | 'sand'
  | 'swamp'
  | 'mountain'
  | 'water';

// Authentic 7 HoMM3 Resources
export type ResourceType =
  | 'wood'
  | 'mercury'
  | 'ore'
  | 'sulfur'
  | 'crystal'
  | 'gems'
  | 'gold';

export type Resources = {
  wood: number;
  mercury: number;
  ore: number;
  sulfur: number;
  crystal: number;
  gems: number;
  gold: number;
};

export type CreatureAbility =
  | 'flying'
  | 'ranged'
  | 'double_strike'
  | 'no_retaliation'
  | 'unlimited_retaliation'
  | 'life_drain'
  | 'magic_resist'
  | 'fear_decay'
  | 'jousting'
  | 'death_stare';

export interface CreatureDef {
  id: string;
  name: string;
  faction: FactionId;
  tier: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  isLegendary: boolean;
  attack: number;
  defense: number;
  minDamage: number;
  maxDamage: number;
  hp: number;
  speed: number;
  growth: number;
  shots?: number;
  cost: Partial<Resources> & { gold: number };
  abilities: CreatureAbility[];
  description: string;
}

export interface ArmyStack {
  creatureId: string;
  count: number;
  upgraded?: boolean;
}

export type SpellId =
  | 'magic_arrow'
  | 'lightning'
  | 'chain_lightning'
  | 'fireball'
  | 'bless'
  | 'curse'
  | 'haste'
  | 'shield'
  | 'stone_skin'
  | 'slow'
  | 'cure'
  | 'resurrection'
  | 'meteor_shower'
  | 'implosion'
  | 'armageddon'
  | 'mass_haste';

export interface SpellDef {
  id: SpellId;
  name: string;
  level: 1 | 2 | 3 | 4 | 5;
  manaCost: number;
  school: 'damage' | 'buff' | 'debuff' | 'heal';
  element: 'ar' | 'fogo' | 'agua' | 'terra';
  description: string;
  powerMultiplier: number;
}

export type AdventureSpellId =
  | 'view_air'
  | 'haste_march'
  | 'fly'
  | 'dimension_door'
  | 'town_portal';

export interface AdventureSpellDef {
  id: AdventureSpellId;
  name: string;
  level: 1 | 2 | 3 | 4 | 5;
  manaCost: number;
  element: 'ar' | 'fogo' | 'agua' | 'terra';
  description: string;
  requiresTarget: 'none' | 'hex' | 'castle';
  maxRange?: number;
}

export type SecondarySkillId =
  | 'logistics'
  | 'offense'
  | 'armorer'
  | 'archery'
  | 'wisdom'
  | 'mysticism'
  | 'leadership'
  | 'luck'
  | 'necromancy';

export type SkillLevel = 1 | 2 | 3; // Básico | Avançado | Mestre

export interface HeroSecondarySkill {
  id: SecondarySkillId;
  level: SkillLevel;
}

export type ArtifactSlot =
  | 'weapon'
  | 'shield'
  | 'helmet'
  | 'armor'
  | 'cape'
  | 'ring'
  | 'boots'
  | 'gloves'
  | 'necklace';

export interface ArtifactDef {
  id: string;
  name: string;
  slot: ArtifactSlot;
  bonus: {
    attack?: number;
    defense?: number;
    spellPower?: number;
    knowledge?: number;
    morale?: number;
    luck?: number;
    movement?: number;
  };
  description: string;
  rarity?: 'common' | 'rare' | 'relic';
  spriteKey?: string;
  tintFilter?: string;
  setId?: string;
}

export interface ArtifactSetDef {
  id: string;
  name: string;
  description: string;
  pieceIds: string[];
  bonus: ArtifactDef['bonus'];
}

export type WarMachineId = 'ballista' | 'ammo_cart' | 'first_aid_tent';

export interface WarMachineDef {
  id: WarMachineId;
  name: string;
  cost: number;
  description: string;
}

export type HeroPortraitKey =
  | 'paladin'
  | 'warlock'
  | 'necromancer'
  | 'warden'
  | 'ranger'
  | 'demoniac'
  | 'overlord'
  | 'barbarian'
  | 'witch'
  | 'elementalist'
  | 'captain'
  | 'dragon_knight'
  | 'paladin_lady'
  | 'crimson_templar'
  | 'sun_prince'
  | 'emerald_archer'
  | 'frost_mage'
  | 'death_commander'
  | 'pirate_commodore'
  | 'inferno_warlord'
  | 'seraph_knight'
  | 'solar_oracle'
  | 'forge_thane'
  | 'pyro_smith';

export interface Hero {
  id: string;
  ownerId: string;
  name: string;
  heroClass: string;
  specialty: string;
  faction: FactionId;
  portrait: HeroPortraitKey;
  mountSkin?: string;
  q: number;
  r: number;
  level: number;
  xp: number;
  attack: number;
  defense: number;
  spellPower: number;
  knowledge: number;
  morale: number; // -3..+3
  luck: number; // -3..+3
  mana: number;
  maxMana: number;
  movement: number;
  maxMovement: number;
  army: (ArmyStack | null)[]; // 7 slots
  spells: SpellId[];
  adventureSpells?: AdventureSpellId[];
  secondarySkills: HeroSecondarySkill[];
  artifacts: ArtifactDef[]; // equipped (2 for ring, 1 for all other slots)
  artifactBackpack: ArtifactDef[]; // stored unequipped artifacts
  activeArtifactSetIds?: string[]; // currently active HoMM3 combination sets
  warMachines: WarMachineId[];
  visitedObjects: string[];
  sleeping?: boolean;
  flyingToday?: boolean;
  garrisonedInCastleId?: string | null;
}

export type BuildingId =
  | 'village_hall'
  | 'town_hall'
  | 'city_hall'
  | 'capitol'
  | 'fort'
  | 'citadel'
  | 'castle'
  | 'tavern'
  | 'marketplace'
  | 'blacksmith'
  | 'resource_silo'
  | 'mage_guild'
  | 'mage_guild_2'
  | 'mage_guild_3'
  | 'mage_guild_4'
  | 'mage_guild_5'
  | 'library'
  | 'dwelling_1'
  | 'dwelling_2'
  | 'dwelling_3'
  | 'dwelling_4'
  | 'dwelling_5'
  | 'dwelling_6'
  | 'dwelling_7';

export interface BuildingDef {
  id: BuildingId;
  name: string;
  category: 'civic' | 'defense' | 'utility' | 'dwelling';
  description: string;
  cost: Resources;
  requires?: BuildingId[];
  creatureId?: string;
}

export interface Castle {
  id: string;
  name: string;
  faction: FactionId;
  ownerId: string | null;
  q: number;
  r: number;
  buildings: BuildingId[];
  upgradedDwellings?: number[];
  builtToday: boolean;
  availableRecruits: Record<string, number>;
  garrison: (ArmyStack | null)[];
  garrisonHeroId?: string | null;
  guildSpells: SpellId[];
  guildAdventureSpells?: AdventureSpellId[];
  tavernHeroPool: {
    name: string;
    heroClass: string;
    specialty: string;
    bio: string;
    faction: FactionId;
    portrait: HeroPortraitKey;
    mountSkin?: string;
    attack: number;
    defense: number;
    spellPower: number;
    knowledge: number;
    spells: SpellId[];
    skills: HeroSecondarySkill[];
  }[];
}

export type MapObjectType =
  | 'mine_gold'
  | 'mine_wood'
  | 'mine_ore'
  | 'mine_crystal'
  | 'mine_mercury'
  | 'mine_sulfur'
  | 'mine_gems'
  | 'treasure_chest'
  | 'shrine_power'
  | 'artifact_relic'
  | 'neutral_guard'
  | 'campfire'
  | 'learning_stone'
  | 'windmill'
  | 'water_wheel'
  | 'arena'
  | 'fountain_youth'
  | 'resource_pile';

export interface MapObject {
  id: string;
  type: MapObjectType;
  q: number;
  r: number;
  ownerId?: string | null;
  guardedBy?: ArmyStack[];
  guardsObjectId?: string;
  goldValue?: number;
  xpValue?: number;
  resourceType?: ResourceType;
  resourceAmount?: number;
  artifactId?: string;
  statBonus?: { attack?: number; defense?: number; spellPower?: number; knowledge?: number };
  label?: string;
  collected?: boolean;
  visitedThisWeek?: boolean;
}

export interface HexTile {
  q: number;
  r: number;
  terrain: TerrainType;
}

export interface CustomMapDefinition {
  id: string;
  name: string;
  description: string;
  width: number;
  height: number;
  tiles: HexTile[];
  castles: {
    id: string;
    name: string;
    faction: FactionId;
    ownerSlot: number | null; // 0..7 = Jogadores 1–8, null = Neutro
    q: number;
    r: number;
  }[];
  heroSpawns: {
    ownerSlot: number;
    name: string;
    faction: FactionId;
    q: number;
    r: number;
  }[];
  objects: MapObject[];
  createdAt: string;
  isBuiltIn?: boolean;
}

export type PlayerControlType = 'human' | 'ai' | 'remote';

export interface PlayerState {
  id: string;
  slot: number;
  name: string;
  color: string;
  faction: FactionId;
  control: PlayerControlType;
  resources: Resources;
  exploredHexKeys: string[];
  eliminated: boolean;
}

export interface CombatUnit {
  uid: string;
  side: 'attacker' | 'defender';
  ownerId: string;
  creatureId: string;
  upgraded?: boolean;
  count: number;
  initialCount: number;
  currentHp: number;
  maxHp: number;
  shotsLeft: number;
  q: number;
  r: number;
  retaliatedThisRound: boolean;
  retaliationsLeft: number;
  defending: boolean;
  waitedThisRound: boolean;
  actedThisRound: boolean;
  buffBlessRounds: number;
  buffHasteRounds: number;
  buffShieldRounds: number;
  buffStoneSkinRounds: number;
  debuffSlowRounds: number;
  debuffCurseRounds: number;
}

export interface CombatObstacle {
  q: number;
  r: number;
  kind: 'rock' | 'ruin' | 'tree' | 'wall' | 'gate' | 'moat';
  hp?: number;
  maxHp?: number;
}

export interface CombatLogEntry {
  id: string;
  text: string;
  tone: 'info' | 'damage' | 'spell' | 'victory';
}

export interface CombatVisualEvent {
  id: string;
  kind:
    | 'damage'
    | 'heal'
    | 'spell'
    | 'morale'
    | 'luck'
    | 'ranged'
    | 'tower'
    | 'chain'
    | 'fireball'
    | 'buff'
    | 'debuff'
    | 'siege_wall';
  targetQ: number;
  targetR: number;
  fromQ?: number;
  fromR?: number;
  chainHexes?: { q: number; r: number }[];
  aoeRadius?: number;
  label: string;
}

export interface CombatState {
  id: string;
  attackerHeroId: string;
  defenderHeroId: string | null;
  targetCastleId: string | null;
  targetObjectId: string | null;
  targetHex: { q: number; r: number };
  terrain: TerrainType;
  isSiege: boolean;
  siegeLevel: 'none' | 'fort' | 'citadel' | 'castle';
  guardTowersCount: number;
  attackerWarMachines: WarMachineId[];
  defenderWarMachines: WarMachineId[];
  width: number; // 11
  height: number; // 9
  round: number;
  turnQueue: string[];
  activeUnitUid: string | null;
  heroCastSpellThisRound: Record<'attacker' | 'defender', boolean>;
  units: CombatUnit[];
  obstacles: CombatObstacle[];
  log: CombatLogEntry[];
  lastVisualEvent?: CombatVisualEvent | null;
  status: 'active' | 'attacker_won' | 'defender_won';
  rewards?: {
    xp: number;
    gold: number;
  };
}

export interface PendingChestChoice {
  playerId: string;
  heroId: string;
  objectId: string;
  goldAmount: number;
  xpAmount: number;
}

export interface PendingArenaChoice {
  playerId: string;
  heroId: string;
  objectId: string;
}

export interface PendingLevelUpChoice {
  playerId: string;
  heroId: string;
  newLevel: number;
  primaryStatGained: 'attack' | 'defense' | 'spellPower' | 'knowledge';
  options: {
    skillId: SecondarySkillId;
    nextLevel: SkillLevel;
  }[];
}

export interface PendingDiplomacyOffer {
  playerId: string;
  heroId: string;
  objectId: string;
  creatureId: string;
  count: number;
  offerType: 'free' | 'buy' | 'flee';
  goldCost: number;
  joinChancePct: number;
  reason: string;
}

export type GameMode = 'solo' | 'hotseat' | 'online';

export type GameDifficulty = 'easy' | 'normal' | 'hard' | 'super_hard';

export interface AiReplayStep {
  heroId: string;
  ownerId: string;
  playerName: string;
  playerColor: string;
  heroName: string;
  portrait: HeroPortraitKey;
  mountSkin?: string;
  fromQ: number;
  fromR: number;
  toQ: number;
  toR: number;
}

export type WeeklyEventKind =
  | 'normal'
  | 'creature_double'
  | 'double_population'
  | 'plague'
  | 'prosperity';

export interface WeeklyEventState {
  kind: WeeklyEventKind;
  title: string;
  subtitle: string;
  description: string;
  creatureId?: string;
  creatureName?: string;
  growthMultiplier: number; // 0 = plague, 1 = normal, 2 = double population
  goldBonus?: number;
  flavorName: string;
  week: number;
  month: number;
}

export interface GameState {
  id: string;
  mapId: string;
  mapName: string;
  mode: GameMode;
  difficulty?: GameDifficulty;
  width: number;
  height: number;
  day: number; // 1..7
  week: number; // 1..4
  month: number; // 1+
  weekAnnouncement: string | null;
  activeWeeklyEvent?: WeeklyEventState | null;
  players: PlayerState[];
  activePlayerIndex: number;
  selectedHeroId: string | null;
  tiles: HexTile[];
  castles: Castle[];
  heroes: Hero[];
  objects: MapObject[];
  combat: CombatState | null;
  pendingChest: PendingChestChoice | null;
  pendingArena: PendingArenaChoice | null;
  pendingLevelUp: PendingLevelUpChoice | null;
  pendingDiplomacy: PendingDiplomacyOffer | null;
  winnerId: string | null;
  turnTransitionPlayerId: string | null;
  lastTurnReplay?: AiReplayStep[];
  eventLog: { id: string; day: number; text: string }[];
}

export interface OnlineRoomSummary {
  roomId: string;
  roomName: string;
  mapName: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  status: 'lobby' | 'playing';
}

export interface OnlineRoomLobby {
  roomId: string;
  roomName: string;
  mapId: string;
  mapName: string;
  maxPlayers: number;
  status: 'lobby' | 'playing';
  players: {
    clientId: string;
    slot: number;
    name: string;
    faction: FactionId;
    control: 'human' | 'ai';
    ready: boolean;
    connected: boolean;
  }[];
  chat: {
    id: string;
    sender: string;
    text: string;
    timestamp: number;
  }[];
}
