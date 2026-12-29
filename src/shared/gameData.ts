import type {
  ArtifactDef,
  BuildingDef,
  BuildingId,
  Castle,
  CreatureDef,
  CustomMapDefinition,
  FactionId,
  HeroPortraitKey,
  HexTile,
  MapObject,
  Resources,
  ResourceType,
  SecondarySkillId,
  SpellDef,
  SpellId,
  TerrainType,
  WarMachineDef,
  WarMachineId,
  WeeklyEventState,
} from './gameTypes.ts';
import { hexKey } from './hexMath.ts';
import { ARTIFACTS, ARTIFACT_SETS, getHeroArtifactSetProgress } from './artifactsData.ts';

export { ARTIFACTS, ARTIFACT_SETS, getHeroArtifactSetProgress };

/**
 * ============================================================================
 * CONFIGURAÇÃO CENTRAL DO JOGO (Fácil de personalizar depois!)
 * ============================================================================
 * Altere nomes de título, facções, heróis, criaturas, magias e artefatos aqui.
 */
export const GAME_BRAND = {
  title: 'Crônicas de Eldoria',
  subtitle: 'O Despertar das Cinzas',
};

export const PLAYER_COLORS = [
  '#2F6CD6', // 1 Azul
  '#C93434', // 2 Vermelho
  '#26945A', // 3 Verde
  '#D6951D', // 4 Ouro
  '#7C3AED', // 5 Roxo
  '#0891B2', // 6 Ciano
  '#DB2777', // 7 Rosa
  '#65A30D', // 8 Lima
];

export const RESOURCE_META: {
  id: ResourceType;
  label: string;
  short: string;
  color: string;
  accent: string;
}[] = [
  { id: 'wood', label: 'Madeira', short: 'Mad', color: '#A97848', accent: '#6B4423' },
  { id: 'mercury', label: 'Mercúrio', short: 'Mer', color: '#BFCAD6', accent: '#5D7085' },
  { id: 'ore', label: 'Minério', short: 'Min', color: '#A3A8B2', accent: '#4C525C' },
  { id: 'sulfur', label: 'Enxofre', short: 'Enx', color: '#E2C93B', accent: '#8F7B12' },
  { id: 'crystal', label: 'Cristal', short: 'Cri', color: '#F06A8A', accent: '#991B3B' },
  { id: 'gems', label: 'Gemas', short: 'Gem', color: '#58C4F6', accent: '#0D6B99' },
  { id: 'gold', label: 'Ouro', short: 'Ouro', color: '#F4CE52', accent: '#9E7312' },
];

export const EMPTY_RESOURCES: Resources = {
  wood: 0,
  mercury: 0,
  ore: 0,
  sulfur: 0,
  crystal: 0,
  gems: 0,
  gold: 0,
};

export const INITIAL_RESOURCES: Resources = {
  wood: 20,
  mercury: 10,
  ore: 20,
  sulfur: 10,
  crystal: 10,
  gems: 10,
  gold: 10000,
};

export const SECONDARY_SKILLS: Record<
  SecondarySkillId,
  { id: SecondarySkillId; name: string; description: string }
> = {
  logistics: {
    id: 'logistics',
    name: 'Logística',
    description: 'Aumenta os pontos de movimento diários do herói no mapa de aventura.',
  },
  offense: {
    id: 'offense',
    name: 'Ofensa',
    description: 'Aumenta o dano corpo a corpo causado pelas tropas do herói.',
  },
  armorer: {
    id: 'armorer',
    name: 'Armeiro',
    description: 'Reduz o dano físico recebido pelas tropas do herói.',
  },
  archery: {
    id: 'archery',
    name: 'Arquearia',
    description: 'Aumenta o dano dos ataques à distância das criaturas atiradoras.',
  },
  wisdom: {
    id: 'wisdom',
    name: 'Sabedoria',
    description: 'Permite aprender feitiços de nível mais elevado na Guilda dos Magos.',
  },
  mysticism: {
    id: 'mysticism',
    name: 'Misticismo',
    description: 'Recupera pontos de mana adicionais no início de cada novo dia.',
  },
  leadership: {
    id: 'leadership',
    name: 'Liderança',
    description: 'Concede +1 de Moral às tropas aliadas no campo de batalha.',
  },
  luck: {
    id: 'luck',
    name: 'Sorte',
    description: 'Concede +1 de Sorte para acertos críticos dobrarem o dano.',
  },
  necromancy: {
    id: 'necromancy',
    name: 'Necromancia',
    description: 'Ergue esqueletos adicionais após vencer batalhas contra seres vivos.',
  },
};


export const WAR_MACHINES: Record<WarMachineId, WarMachineDef> = {
  ballista: {
    id: 'ballista',
    name: 'Balista de Cerco',
    cost: 2500,
    description: 'Máquina de guerra que dispara um virote contra um inimigo em todas as rodadas de combate.',
  },
  ammo_cart: {
    id: 'ammo_cart',
    name: 'Carroça de Munição',
    cost: 1000,
    description: 'Garante munição ilimitada a todas as criaturas atiradoras do seu exército.',
  },
  first_aid_tent: {
    id: 'first_aid_tent',
    name: 'Tenda de Primeiros Socorros',
    cost: 750,
    description: 'Cura automaticamente a tropa aliada mais ferida a cada rodada de combate.',
  },
};

export const TAVERN_RUMORS = [
  'Dizem que os cofres de Bracada guardam pergaminhos ancestrais que dobram o poder de um arquimago.',
  'Os batedores relataram que uma Relíquia Antiga repousa ao norte, vigiada por constructos de ferro.',
  'Comandantes que visitam a Arena antes de grandes cercos raramente perdem a primeira investida.',
  'A Semana do Grifo se aproxima — garanta uma Cidadela ou Castelo para multiplicar seus recrutamentos!',
  'Uma Carroça de Munição adquirida no Ferreiro impede que seus arqueiros fiquem sem flechas em cercos longos.',
];

export const FACTIONS: Record<
  FactionId,
  {
    id: FactionId;
    name: string;
    subtitle: string;
    heroClass: string;
    defaultSpecialty: string;
    accentColor: string;
    defaultHeroName: string;
    defaultPortrait: HeroPortraitKey;
    castleNamePrefix: string;
    townBackdrop: string;
    townBackdropFilter?: string;
    townTintOverlay?: string;
    siloResource: ResourceType;
    siloAmount: number;
    startStats: { atk: number; def: number; pow: number; know: number };
    startMorale: number;
    startLuck: number;
    defaultSkills: { id: SecondarySkillId; level: 1 | 2 | 3 }[];
    defaultSpells: SpellId[];
    defaultWarMachines: WarMachineId[];
    levelStatBias: 'might' | 'magic' | 'balanced';
  }
> = {
  order: {
    id: 'order',
    name: 'Castle',
    subtitle: 'Alabardeiros, Grifos, Cruzados, Monges, Cavaleiros e Arcanjos',
    heroClass: 'Cavaleiro',
    defaultSpecialty: 'Balista de Cerco',
    accentColor: '#3B82F6',
    defaultHeroName: 'Christian',
    defaultPortrait: 'paladin',
    castleNamePrefix: 'Steadwick',
    townBackdrop: '/src/assets/images/castle_haven_interior_1797622186826.jpg',
    siloResource: 'wood',
    siloAmount: 2,
    startStats: { atk: 2, def: 2, pow: 1, know: 1 },
    startMorale: 1,
    startLuck: 0,
    defaultSkills: [{ id: 'leadership', level: 1 }, { id: 'archery', level: 1 }],
    defaultSpells: ['magic_arrow', 'bless', 'cure', 'haste'],
    defaultWarMachines: ['ballista'],
    levelStatBias: 'might',
  },
  necropolis: {
    id: 'necropolis',
    name: 'Necropolis',
    subtitle: 'Esqueletos, Vampiros, Liches, Cavaleiros do Terror e Dragões Ósseos',
    heroClass: 'Necromante',
    defaultSpecialty: 'Necromancia',
    accentColor: '#10B981',
    defaultHeroName: 'Sandro',
    defaultPortrait: 'necromancer',
    castleNamePrefix: 'Deyja Keep',
    townBackdrop: '/src/assets/images/castle_necropolis_interior_1797622186997.jpg',
    siloResource: 'mercury',
    siloAmount: 1,
    startStats: { atk: 1, def: 0, pow: 2, know: 2 },
    startMorale: 0,
    startLuck: 0,
    defaultSkills: [{ id: 'necromancy', level: 2 }, { id: 'wisdom', level: 1 }],
    defaultSpells: ['magic_arrow', 'slow', 'lightning'],
    defaultWarMachines: ['first_aid_tent'],
    levelStatBias: 'magic',
  },
  arcane: {
    id: 'arcane',
    name: 'Tower',
    subtitle: 'Gremlins, Gárgulas, Golems, Magos, Gênios, Nagas e Titãs',
    heroClass: 'Alquimista',
    defaultSpecialty: 'Relâmpago em Cadeia',
    accentColor: '#6366F1',
    defaultHeroName: 'Solmyr',
    defaultPortrait: 'warlock',
    castleNamePrefix: 'Bracada',
    townBackdrop: '/src/assets/images/castle_tower_interior_1797627975494.jpg',
    siloResource: 'gems',
    siloAmount: 1,
    startStats: { atk: 1, def: 1, pow: 2, know: 2 },
    startMorale: 0,
    startLuck: 0,
    defaultSkills: [{ id: 'wisdom', level: 2 }, { id: 'mysticism', level: 1 }],
    defaultSpells: ['magic_arrow', 'lightning', 'haste', 'shield'],
    defaultWarMachines: ['ammo_cart'],
    levelStatBias: 'magic',
  },
  rampart: {
    id: 'rampart',
    name: 'Bastião Élfico',
    subtitle: 'Centauros, Anões, Elfos, Pégasos, Dendróides, Unicórnios e Dragões Verdes',
    heroClass: 'Patrulheiro',
    defaultSpecialty: 'Armaria & Floresta (+15% Defesa)',
    accentColor: '#22C55E',
    defaultHeroName: 'Mephala',
    defaultPortrait: 'ranger',
    castleNamePrefix: 'AvLee',
    townBackdrop: '/src/assets/images/castle_haven_interior_1797622186826.jpg',
    townBackdropFilter: 'hue-rotate(55deg) saturate(1.22) brightness(0.92)',
    townTintOverlay: 'rgba(16, 80, 42, 0.34)',
    siloResource: 'crystal',
    siloAmount: 1,
    startStats: { atk: 1, def: 3, pow: 1, know: 1 },
    startMorale: 0,
    startLuck: 1,
    defaultSkills: [{ id: 'armorer', level: 2 }, { id: 'archery', level: 1 }],
    defaultSpells: ['bless', 'shield', 'cure'],
    defaultWarMachines: ['first_aid_tent'],
    levelStatBias: 'balanced',
  },
  inferno: {
    id: 'inferno',
    name: 'Inferno',
    subtitle: 'Diabretes, Gogs, Cérberos, Demônios, Ifrits e Arquidiabos',
    heroClass: 'Demoníaco',
    defaultSpecialty: 'Bola de Fogo & Fúria Vulcânica',
    accentColor: '#EF4444',
    defaultHeroName: 'Xeron',
    defaultPortrait: 'demoniac',
    castleNamePrefix: 'Eeofol',
    townBackdrop: '/src/assets/images/castle_necropolis_interior_1797622186997.jpg',
    townBackdropFilter: 'hue-rotate(-140deg) saturate(1.6) brightness(0.88)',
    townTintOverlay: 'rgba(120, 22, 12, 0.42)',
    siloResource: 'sulfur',
    siloAmount: 1,
    startStats: { atk: 3, def: 1, pow: 2, know: 1 },
    startMorale: 0,
    startLuck: 0,
    defaultSkills: [{ id: 'offense', level: 2 }, { id: 'logistics', level: 1 }],
    defaultSpells: ['magic_arrow', 'curse', 'fireball'],
    defaultWarMachines: ['ballista'],
    levelStatBias: 'might',
  },
  dungeon: {
    id: 'dungeon',
    name: 'Masmorra',
    subtitle: 'Trogloditas, Harpias, Observadores, Medusas, Minotauros e Dragões Negros',
    heroClass: 'Senhor Sombrio',
    defaultSpecialty: 'Poder Arcano & Magia de Ruína',
    accentColor: '#A855F7',
    defaultHeroName: 'Mutare',
    defaultPortrait: 'overlord',
    castleNamePrefix: 'Nighon',
    townBackdrop: '/src/assets/images/castle_necropolis_interior_1797622186997.jpg',
    townBackdropFilter: 'hue-rotate(115deg) saturate(1.35) brightness(0.82)',
    townTintOverlay: 'rgba(62, 18, 96, 0.42)',
    siloResource: 'sulfur',
    siloAmount: 1,
    startStats: { atk: 2, def: 2, pow: 2, know: 1 },
    startMorale: 0,
    startLuck: 0,
    defaultSkills: [{ id: 'wisdom', level: 1 }, { id: 'offense', level: 1 }],
    defaultSpells: ['magic_arrow', 'lightning', 'slow'],
    defaultWarMachines: ['ballista'],
    levelStatBias: 'balanced',
  },
  stronghold: {
    id: 'stronghold',
    name: 'Fortaleza Bárbara',
    subtitle: 'Goblins, Montadores de Lobo, Orcs, Ogros, Rocs, Ciclopes e Behemoths',
    heroClass: 'Bárbaro',
    defaultSpecialty: 'Ofensiva Brutal (+20% Ataque Corpo a Corpo)',
    accentColor: '#F59E0B',
    defaultHeroName: 'Crag Hack',
    defaultPortrait: 'barbarian',
    castleNamePrefix: 'Krewlod',
    townBackdrop: '/src/assets/images/castle_haven_interior_1797622186826.jpg',
    townBackdropFilter: 'hue-rotate(-32deg) saturate(1.3) brightness(0.86)',
    townTintOverlay: 'rgba(110, 52, 16, 0.36)',
    siloResource: 'ore',
    siloAmount: 2,
    startStats: { atk: 4, def: 1, pow: 0, know: 1 },
    startMorale: 1,
    startLuck: 0,
    defaultSkills: [{ id: 'offense', level: 2 }, { id: 'logistics', level: 1 }],
    defaultSpells: ['haste', 'magic_arrow'],
    defaultWarMachines: ['ballista'],
    levelStatBias: 'might',
  },
  fortress: {
    id: 'fortress',
    name: 'Pântano Selvagem',
    subtitle: 'Gnolls, Homens-Lagarto, Moscas-Serpente, Basiliscos, Górgonas e Hidras',
    heroClass: 'Bruxa',
    defaultSpecialty: 'Muralha do Brejo & Resistência Física',
    accentColor: '#14B8A6',
    defaultHeroName: 'Tazar',
    defaultPortrait: 'witch',
    castleNamePrefix: 'Tatalia',
    townBackdrop: '/src/assets/images/castle_necropolis_interior_1797622186997.jpg',
    townBackdropFilter: 'hue-rotate(38deg) saturate(1.1) brightness(0.86)',
    townTintOverlay: 'rgba(14, 72, 62, 0.38)',
    siloResource: 'wood',
    siloAmount: 2,
    startStats: { atk: 1, def: 3, pow: 2, know: 1 },
    startMorale: 0,
    startLuck: 0,
    defaultSkills: [{ id: 'armorer', level: 2 }, { id: 'wisdom', level: 1 }],
    defaultSpells: ['stone_skin', 'shield', 'slow', 'curse'],
    defaultWarMachines: ['first_aid_tent'],
    levelStatBias: 'balanced',
  },
  conflux: {
    id: 'conflux',
    name: 'Confluência',
    subtitle: 'Fadas, Elementais do Ar, Água, Fogo, Terra, Psíquicos e Fênix',
    heroClass: 'Elementalista',
    defaultSpecialty: 'Domínio Planar (+1 Poder & +1 Conhecimento)',
    accentColor: '#38BDF8',
    defaultHeroName: 'Ciele',
    defaultPortrait: 'elementalist',
    castleNamePrefix: 'Altar Planar',
    townBackdrop: '/src/assets/images/castle_tower_interior_1797627975494.jpg',
    townBackdropFilter: 'hue-rotate(18deg) saturate(1.38) brightness(1.02)',
    townTintOverlay: 'rgba(18, 86, 130, 0.28)',
    siloResource: 'gems',
    siloAmount: 1,
    startStats: { atk: 0, def: 1, pow: 3, know: 3 },
    startMorale: 0,
    startLuck: 1,
    defaultSkills: [{ id: 'wisdom', level: 2 }, { id: 'mysticism', level: 2 }],
    defaultSpells: ['magic_arrow', 'lightning', 'haste', 'cure'],
    defaultWarMachines: ['ammo_cart'],
    levelStatBias: 'magic',
  },
  cove: {
    id: 'cove',
    name: 'Enseada Pirata',
    subtitle: 'Ninfas, Marujos, Piratas, Aves da Tempestade, Bruxas do Mar e Serpentes',
    heroClass: 'Capitão',
    defaultSpecialty: 'Navegação & Sorte dos Mares (+1 Sorte)',
    accentColor: '#06B6D4',
    defaultHeroName: 'Jeremy',
    defaultPortrait: 'captain',
    castleNamePrefix: 'Regna',
    townBackdrop: '/src/assets/images/castle_tower_interior_1797627975494.jpg',
    townBackdropFilter: 'hue-rotate(-18deg) saturate(1.22) brightness(0.9)',
    townTintOverlay: 'rgba(12, 68, 92, 0.36)',
    siloResource: 'gold',
    siloAmount: 500,
    startStats: { atk: 3, def: 1, pow: 1, know: 1 },
    startMorale: 1,
    startLuck: 1,
    defaultSkills: [{ id: 'logistics', level: 1 }, { id: 'luck', level: 2 }],
    defaultSpells: ['magic_arrow', 'haste', 'bless'],
    defaultWarMachines: ['ammo_cart'],
    levelStatBias: 'might',
  },
  celestial: {
    id: 'celestial',
    name: 'Cidadela Celestial',
    subtitle: 'Querubins, Lanceiros do Céu, Grifos Solares, Valquírias, Pégasos e Serafins',
    heroClass: 'Arcanjo Comandante',
    defaultSpecialty: 'Bênção Solar (+1 Moral & +1 Poder)',
    accentColor: '#FACC15',
    defaultHeroName: 'Aurelia',
    defaultPortrait: 'seraph_knight',
    castleNamePrefix: 'Aethergard',
    townBackdrop: '/src/assets/images/castle_haven_interior_1797622186826.jpg',
    townBackdropFilter: 'brightness(1.12) saturate(1.18) sepia(0.18)',
    townTintOverlay: 'rgba(180, 140, 28, 0.2)',
    siloResource: 'crystal',
    siloAmount: 1,
    startStats: { atk: 2, def: 2, pow: 2, know: 2 },
    startMorale: 2,
    startLuck: 1,
    defaultSkills: [{ id: 'leadership', level: 2 }, { id: 'wisdom', level: 1 }],
    defaultSpells: ['bless', 'cure', 'magic_arrow', 'haste'],
    defaultWarMachines: ['first_aid_tent'],
    levelStatBias: 'balanced',
  },
  cinder: {
    id: 'cinder',
    name: 'Forja Vulcânica',
    subtitle: 'Goblins de Brasa, Anões da Forja, Cães de Lava, Autômatos, Drakes e Colossos',
    heroClass: 'Thane da Forja',
    defaultSpecialty: 'Couraça de Obsidiana (+2 Defesa)',
    accentColor: '#F97316',
    defaultHeroName: 'Balgor',
    defaultPortrait: 'forge_thane',
    castleNamePrefix: 'Ignis Hold',
    townBackdrop: '/src/assets/images/castle_necropolis_interior_1797622186997.jpg',
    townBackdropFilter: 'hue-rotate(-155deg) saturate(1.45) brightness(0.9)',
    townTintOverlay: 'rgba(146, 54, 12, 0.36)',
    siloResource: 'ore',
    siloAmount: 2,
    startStats: { atk: 3, def: 3, pow: 1, know: 1 },
    startMorale: 0,
    startLuck: 0,
    defaultSkills: [{ id: 'armorer', level: 2 }, { id: 'offense', level: 1 }],
    defaultSpells: ['stone_skin', 'shield', 'fireball'],
    defaultWarMachines: ['ballista'],
    levelStatBias: 'might',
  },
};

export const HERO_MOUNT_OPTIONS: { id: string; label: string }[] = [
  { id: 'hero_order', label: 'Cavaleiro de Erathia' },
  { id: 'knight_royal_paladin', label: 'Paladino Real (Corcel Branco)' },
  { id: 'knight_crimson_templar', label: 'Templário Carmesim' },
  { id: 'knight_sun_cavalier', label: 'Cavaleiro do Sol Dourado' },
  { id: 'knight_valkyrie', label: 'Valquíria de Bronze' },
  { id: 'knight_sky_pegasus', label: 'Cavaleiro de Pégaso Alado' },
  { id: 'hero_necropolis', label: 'Cavaleiro de Necropolis' },
  { id: 'knight_death_rider', label: 'Cavaleiro da Morte (Corcel Ósseo)' },
  { id: 'knight_obsidian_black', label: 'Cavaleiro Negro de Obsidiana' },
  { id: 'hero_arcane', label: 'Mago Montado de Tower' },
  { id: 'knight_frost_arcane', label: 'Cavaleiro Glacial Arcano' },
  { id: 'knight_desert_nomad', label: 'Nômade do Deserto Dourado' },
  { id: 'hero_rampart', label: 'Patrulheiro de Bastião' },
  { id: 'knight_emerald_warden', label: 'Guardião Esmeralda' },
  { id: 'knight_unicorn_ranger', label: 'Arqueiro de Unicórnio' },
  { id: 'hero_inferno', label: 'Senhor de Inferno' },
  { id: 'knight_hellknight', label: 'Cavaleiro Infernal (Pesadelo)' },
  { id: 'hero_dungeon', label: 'Overlord de Masmorra' },
  { id: 'knight_drake_overlord', label: 'Senhor Dracônico de Obsidiana' },
  { id: 'knight_shadow_wyvern', label: 'Domador de Wyvern Sombria' },
  { id: 'hero_stronghold', label: 'Bárbaro da Fortaleza' },
  { id: 'knight_wolf_warchief', label: 'Chefe-Lobo Bárbaro' },
  { id: 'knight_boar_dwarf', label: 'Paladino Anão de Javali' },
  { id: 'hero_fortress', label: 'Mestre das Feras (Pântano)' },
  { id: 'hero_conflux', label: 'Caminhante Planar (Confluência)' },
  { id: 'hero_cove', label: 'Capitão Corsário (Enseada)' },
  { id: 'hero_celestial', label: 'Comandante Celestial (Aethergard)' },
  { id: 'hero_cinder', label: 'Warlord de Carneiro (Forja Vulcânica)' },
];

export const HERO_PORTRAIT_OPTIONS: { id: HeroPortraitKey; label: string }[] = [
  { id: 'paladin', label: 'Paladino Real' },
  { id: 'paladin_lady', label: 'Lady Paladina' },
  { id: 'crimson_templar', label: 'Templário Carmesim' },
  { id: 'sun_prince', label: 'Príncipe do Sol' },
  { id: 'warden', label: 'Clériga / Guardiã' },
  { id: 'necromancer', label: 'Necromante' },
  { id: 'death_commander', label: 'Comandante da Morte' },
  { id: 'warlock', label: 'Feiticeiro Arcano' },
  { id: 'frost_mage', label: 'Maga Glacial' },
  { id: 'ranger', label: 'Patrulheiro Élfico' },
  { id: 'emerald_archer', label: 'Arqueiro Esmeralda' },
  { id: 'demoniac', label: 'Demoníaco' },
  { id: 'inferno_warlord', label: 'Senhor Infernal' },
  { id: 'overlord', label: 'Senhor Sombrio' },
  { id: 'dragon_knight', label: 'Cavaleiro Dragão' },
  { id: 'barbarian', label: 'Bárbaro' },
  { id: 'witch', label: 'Bruxa do Pântano' },
  { id: 'elementalist', label: 'Elementalista' },
  { id: 'captain', label: 'Capitão Corsário' },
  { id: 'pirate_commodore', label: 'Comodora Pirata' },
  { id: 'seraph_knight', label: 'Cavaleira Serafim' },
  { id: 'solar_oracle', label: 'Oráculo Solar' },
  { id: 'forge_thane', label: 'Thane da Forja' },
  { id: 'pyro_smith', label: 'Ferreiro Vulcânico' },
];

export const TAVERN_HERO_ROSTER: Record<
  FactionId,
  {
    name: string;
    heroClass: string;
    specialty: string;
    bio: string;
    portrait: HeroPortraitKey;
    mountSkin?: string;
    attack: number;
    defense: number;
    spellPower: number;
    knowledge: number;
    spells: SpellId[];
    skills: { id: SecondarySkillId; level: 1 | 2 | 3 }[];
  }[]
> = {
  order: [
    {
      name: 'Orrin',
      heroClass: 'Cavaleiro',
      specialty: 'Arquearia (+15% dano à distância)',
      bio: 'Veterano mestre dos Arqueiros Reais de Steadwick.',
      portrait: 'crimson_templar',
      mountSkin: 'knight_crimson_templar',
      attack: 3,
      defense: 2,
      spellPower: 1,
      knowledge: 1,
      spells: ['bless', 'magic_arrow'],
      skills: [{ id: 'archery', level: 2 }, { id: 'leadership', level: 1 }],
    },
    {
      name: 'Adela',
      heroClass: 'Paladina',
      specialty: 'Bênção (+2 Duração & Cura)',
      bio: 'Comandante devota conhecida por inspirar legiões em desvantagem.',
      portrait: 'paladin_lady',
      mountSkin: 'knight_valkyrie',
      attack: 1,
      defense: 1,
      spellPower: 3,
      knowledge: 3,
      spells: ['bless', 'cure', 'shield', 'resurrection'],
      skills: [{ id: 'wisdom', level: 2 }, { id: 'mysticism', level: 1 }],
    },
  ],
  necropolis: [
    {
      name: 'Thant',
      heroClass: 'Necromante',
      specialty: 'Ressurreição das Sombras',
      bio: 'Sábio sombrio que manipula almas antigas nos pântanos de Deyja.',
      portrait: 'death_commander',
      mountSkin: 'knight_death_rider',
      attack: 1,
      defense: 1,
      spellPower: 3,
      knowledge: 3,
      spells: ['slow', 'lightning', 'curse', 'resurrection'],
      skills: [{ id: 'necromancy', level: 2 }, { id: 'wisdom', level: 1 }],
    },
    {
      name: 'Isra',
      heroClass: 'Cavaleira da Morte',
      specialty: 'Necromancia (+10% esqueletos)',
      bio: 'Estrategista implacável que comanda legiões incansáveis.',
      portrait: 'necromancer',
      mountSkin: 'knight_obsidian_black',
      attack: 3,
      defense: 2,
      spellPower: 1,
      knowledge: 2,
      spells: ['shield', 'magic_arrow', 'stone_skin'],
      skills: [{ id: 'necromancy', level: 2 }, { id: 'offense', level: 1 }],
    },
  ],
  arcane: [
    {
      name: 'Cyra',
      heroClass: 'Maga Glacial',
      specialty: 'Aceleração Arcana',
      bio: 'Estudiosa das academias celestes de Bracada.',
      portrait: 'frost_mage',
      mountSkin: 'knight_frost_arcane',
      attack: 0,
      defense: 1,
      spellPower: 3,
      knowledge: 4,
      spells: ['haste', 'lightning', 'fireball', 'chain_lightning'],
      skills: [{ id: 'wisdom', level: 2 }, { id: 'logistics', level: 1 }],
    },
    {
      name: 'Piquedram',
      heroClass: 'Alquimista',
      specialty: 'Golems Blindados',
      bio: 'Mestre construtor das oficinas arcanas nas montanhas geladas.',
      portrait: 'sun_prince',
      mountSkin: 'knight_sun_cavalier',
      attack: 2,
      defense: 3,
      spellPower: 2,
      knowledge: 2,
      spells: ['shield', 'stone_skin', 'slow'],
      skills: [{ id: 'armorer', level: 2 }, { id: 'luck', level: 1 }],
    },
  ],
  rampart: [
    {
      name: 'Ivor',
      heroClass: 'Patrulheiro',
      specialty: 'Elfos da Floresta (+Velocidade)',
      bio: 'Guardião incansável dos antigos bosques de AvLee.',
      portrait: 'emerald_archer',
      mountSkin: 'knight_unicorn_ranger',
      attack: 2,
      defense: 2,
      spellPower: 1,
      knowledge: 1,
      spells: ['bless', 'magic_arrow'],
      skills: [{ id: 'archery', level: 2 }, { id: 'offense', level: 1 }],
    },
    {
      name: 'Melodia',
      heroClass: 'Druida',
      specialty: 'Sorte & Bênção Natural',
      bio: 'Sábia cantora das raízes milenares que protege unicórnios e pégasos.',
      portrait: 'warden',
      mountSkin: 'knight_emerald_warden',
      attack: 1,
      defense: 2,
      spellPower: 2,
      knowledge: 3,
      spells: ['cure', 'shield', 'resurrection'],
      skills: [{ id: 'luck', level: 2 }, { id: 'wisdom', level: 1 }],
    },
  ],
  inferno: [
    {
      name: 'Ignatius',
      heroClass: 'Cavaleiro Infernal',
      specialty: 'Legião de Diabretes',
      bio: 'Lorde menor que comanda enxames flamejantes vindos da fenda.',
      portrait: 'inferno_warlord',
      mountSkin: 'knight_hellknight',
      attack: 3,
      defense: 1,
      spellPower: 1,
      knowledge: 1,
      spells: ['curse', 'magic_arrow'],
      skills: [{ id: 'offense', level: 2 }, { id: 'logistics', level: 1 }],
    },
    {
      name: 'Nymus',
      heroClass: 'Herege',
      specialty: 'Fogo Infernal (Bola de Fogo)',
      bio: 'Piromante voraz que transforma campos inteiros em cinzas.',
      portrait: 'demoniac',
      mountSkin: 'knight_obsidian_black',
      attack: 1,
      defense: 1,
      spellPower: 3,
      knowledge: 2,
      spells: ['fireball', 'lightning', 'curse'],
      skills: [{ id: 'wisdom', level: 2 }, { id: 'mysticism', level: 1 }],
    },
  ],
  dungeon: [
    {
      name: 'Gunnar',
      heroClass: 'Senhor Dracônico',
      specialty: 'Logística Subterrânea',
      bio: 'Mestre dos túneis de Nighon, famoso por emboscadas fulminantes.',
      portrait: 'overlord',
      mountSkin: 'knight_drake_overlord',
      attack: 3,
      defense: 2,
      spellPower: 1,
      knowledge: 1,
      spells: ['haste', 'magic_arrow'],
      skills: [{ id: 'logistics', level: 2 }, { id: 'offense', level: 1 }],
    },
    {
      name: 'Jeddite',
      heroClass: 'Domador de Wyvern',
      specialty: 'Ressurreição Sombria',
      bio: 'Conjurador lendário que extrai mana de cristais violetas.',
      portrait: 'dragon_knight',
      mountSkin: 'knight_shadow_wyvern',
      attack: 1,
      defense: 1,
      spellPower: 3,
      knowledge: 3,
      spells: ['resurrection', 'chain_lightning', 'slow'],
      skills: [{ id: 'wisdom', level: 2 }, { id: 'mysticism', level: 2 }],
    },
  ],
  stronghold: [
    {
      name: 'Gundula',
      heroClass: 'Bárbara',
      specialty: 'Fúria de Batalha (+Ataque)',
      bio: 'Campeã temida das tribos do desfiladeiro vermelho.',
      portrait: 'barbarian',
      mountSkin: 'knight_wolf_warchief',
      attack: 4,
      defense: 1,
      spellPower: 0,
      knowledge: 1,
      spells: ['haste'],
      skills: [{ id: 'offense', level: 2 }, { id: 'armorer', level: 1 }],
    },
    {
      name: 'Saurug',
      heroClass: 'Campeão de Ferro',
      specialty: 'Behemoths & Trovões',
      bio: 'Invoca a fúria dos ancestrais para endurecer suas tropas.',
      portrait: 'crimson_templar',
      mountSkin: 'knight_boar_dwarf',
      attack: 2,
      defense: 2,
      spellPower: 2,
      knowledge: 1,
      spells: ['stone_skin', 'lightning', 'haste'],
      skills: [{ id: 'logistics', level: 1 }, { id: 'leadership', level: 1 }],
    },
  ],
  fortress: [
    {
      name: 'Bron',
      heroClass: 'Mestre das Feras',
      specialty: 'Basiliscos do Brejo',
      bio: 'Domador silencioso que conhece cada trilha oculta de Tatalia.',
      portrait: 'ranger',
      mountSkin: 'hero_fortress',
      attack: 2,
      defense: 3,
      spellPower: 1,
      knowledge: 1,
      spells: ['stone_skin', 'shield'],
      skills: [{ id: 'armorer', level: 2 }, { id: 'logistics', level: 1 }],
    },
    {
      name: 'Verdish',
      heroClass: 'Bruxa',
      specialty: 'Cura Ancestral & Maldições',
      bio: 'Curandeira mística que comanda serpentes e enxerga através da névoa.',
      portrait: 'witch',
      mountSkin: 'knight_desert_nomad',
      attack: 0,
      defense: 2,
      spellPower: 2,
      knowledge: 3,
      spells: ['cure', 'slow', 'curse'],
      skills: [{ id: 'wisdom', level: 2 }, { id: 'mysticism', level: 1 }],
    },
  ],
  conflux: [
    {
      name: 'Aenain',
      heroClass: 'Elementalista',
      specialty: 'Tempestade Planar (Relâmpago)',
      bio: 'Canaliza raios diretos do plano elemental do ar.',
      portrait: 'elementalist',
      mountSkin: 'hero_conflux',
      attack: 0,
      defense: 1,
      spellPower: 3,
      knowledge: 3,
      spells: ['lightning', 'chain_lightning', 'haste'],
      skills: [{ id: 'wisdom', level: 2 }, { id: 'mysticism', level: 2 }],
    },
    {
      name: 'Erdamon',
      heroClass: 'Cavaleiro Celeste',
      specialty: 'Elementais da Terra',
      bio: 'Comandante estóico de pele marcada por runas de granito vivo.',
      portrait: 'sun_prince',
      mountSkin: 'knight_sky_pegasus',
      attack: 2,
      defense: 2,
      spellPower: 2,
      knowledge: 1,
      spells: ['stone_skin', 'shield', 'magic_arrow'],
      skills: [{ id: 'armorer', level: 1 }, { id: 'offense', level: 1 }],
    },
  ],
  cove: [
    {
      name: 'Corkes',
      heroClass: 'Capitão',
      specialty: 'Abordagem Rápida (+Ofensiva)',
      bio: 'Corsário destemido que liderou dezenas de saques no Mar Infinito.',
      portrait: 'captain',
      mountSkin: 'hero_cove',
      attack: 3,
      defense: 1,
      spellPower: 1,
      knowledge: 1,
      spells: ['haste', 'magic_arrow'],
      skills: [{ id: 'offense', level: 2 }, { id: 'luck', level: 1 }],
    },
    {
      name: 'Astra',
      heroClass: 'Comodora Pirata',
      specialty: 'Cura das Marés & Ventos',
      bio: 'Leitora de estrelas e correntes marítimas temida até pelos tritões.',
      portrait: 'pirate_commodore',
      mountSkin: 'knight_royal_paladin',
      attack: 1,
      defense: 1,
      spellPower: 2,
      knowledge: 3,
      spells: ['cure', 'bless', 'lightning'],
      skills: [{ id: 'wisdom', level: 2 }, { id: 'logistics', level: 1 }],
    },
  ],
  celestial: [
    {
      name: 'Lyra Solar',
      heroClass: 'Arcanjo Comandante',
      specialty: 'Luz da Aurora (+Moral & Cura)',
      bio: 'Guardiã dos pilares de Aethergard, abençoada com asas douradas e fé inabalável.',
      portrait: 'seraph_knight',
      mountSkin: 'hero_celestial',
      attack: 2,
      defense: 2,
      spellPower: 2,
      knowledge: 2,
      spells: ['bless', 'cure', 'haste'],
      skills: [{ id: 'leadership', level: 2 }, { id: 'archery', level: 1 }],
    },
    {
      name: 'Orin do Sol',
      heroClass: 'Oráculo Celestial',
      specialty: 'Sabedoria das Nuvens (+Mana)',
      bio: 'Profeta que interpreta a luz solar para curar aliados e fulminar invasores.',
      portrait: 'solar_oracle',
      mountSkin: 'knight_sky_pegasus',
      attack: 1,
      defense: 1,
      spellPower: 3,
      knowledge: 3,
      spells: ['magic_arrow', 'lightning', 'cure', 'shield'],
      skills: [{ id: 'wisdom', level: 2 }, { id: 'mysticism', level: 1 }],
    },
  ],
  cinder: [
    {
      name: 'Thordak Brasa',
      heroClass: 'Thane da Forja',
      specialty: 'Muralha de Bronze (+Armadura)',
      bio: 'Mestre das grandes fornalhas rúnicas, lidera carneiros blindados em cargas imparáveis.',
      portrait: 'forge_thane',
      mountSkin: 'hero_cinder',
      attack: 3,
      defense: 3,
      spellPower: 1,
      knowledge: 1,
      spells: ['stone_skin', 'shield'],
      skills: [{ id: 'armorer', level: 2 }, { id: 'offense', level: 1 }],
    },
    {
      name: 'Kael Piroforja',
      heroClass: 'Artífice Vulcânico',
      specialty: 'Mestre do Magma (+Bola de Fogo)',
      bio: 'Alquimista e ferreiro de obsidiana que combina autômatos a vapor com chamas antigas.',
      portrait: 'pyro_smith',
      mountSkin: 'knight_boar_dwarf',
      attack: 2,
      defense: 2,
      spellPower: 3,
      knowledge: 2,
      spells: ['fireball', 'magic_arrow', 'haste'],
      skills: [{ id: 'offense', level: 1 }, { id: 'wisdom', level: 2 }],
    },
  ],
};

// ============================================================================
// CRIATURAS OFICIAIS (84 de Cidade + Neutras) — 12 Cidades × 7 Tiers
// ============================================================================
export const CREATURES: Record<string, CreatureDef> = {
  // --- CASTLE (order) ---
  pikeman: {
    id: 'pikeman',
    name: 'Alabardeiro',
    faction: 'order',
    tier: 1,
    isLegendary: false,
    attack: 6,
    defense: 5,
    minDamage: 1,
    maxDamage: 3,
    hp: 10,
    speed: 4,
    growth: 14,
    cost: { gold: 60 },
    abilities: [],
    description: 'Infantaria disciplinada armada com longas alabardas reais.',
  },
  marksman: {
    id: 'marksman',
    name: 'Arqueiro Real',
    faction: 'order',
    tier: 2,
    isLegendary: false,
    attack: 6,
    defense: 3,
    minDamage: 2,
    maxDamage: 3,
    hp: 10,
    speed: 6,
    growth: 9,
    shots: 24,
    cost: { gold: 100 },
    abilities: ['ranged', 'double_strike'],
    description: 'Besteiros treinados que disparam duas setas por rodada.',
  },
  griffin: {
    id: 'griffin',
    name: 'Grifo Real',
    faction: 'order',
    tier: 3,
    isLegendary: false,
    attack: 9,
    defense: 9,
    minDamage: 3,
    maxDamage: 6,
    hp: 25,
    speed: 9,
    growth: 7,
    cost: { gold: 240 },
    abilities: ['flying', 'unlimited_retaliation'],
    description: 'Fera alada que sobrevoa muralhas e contra-ataca sem limites.',
  },
  crusader: {
    id: 'crusader',
    name: 'Cruzado',
    faction: 'order',
    tier: 4,
    isLegendary: false,
    attack: 12,
    defense: 12,
    minDamage: 7,
    maxDamage: 10,
    hp: 35,
    speed: 6,
    growth: 4,
    cost: { gold: 400 },
    abilities: ['double_strike'],
    description: 'Espadachim consagrado que desfere dois golpes por ataque.',
  },
  monk: {
    id: 'monk',
    name: 'Zelote',
    faction: 'order',
    tier: 5,
    isLegendary: false,
    attack: 12,
    defense: 10,
    minDamage: 10,
    maxDamage: 12,
    hp: 30,
    speed: 7,
    growth: 3,
    shots: 24,
    cost: { gold: 450 },
    abilities: ['ranged'],
    description: 'Clérigo guerreiro que dispara rajadas solares à distância.',
  },
  cavalier: {
    id: 'cavalier',
    name: 'Campeão',
    faction: 'order',
    tier: 6,
    isLegendary: false,
    attack: 16,
    defense: 16,
    minDamage: 20,
    maxDamage: 25,
    hp: 100,
    speed: 9,
    growth: 2,
    cost: { gold: 1200 },
    abilities: ['jousting'],
    description: 'Cavalaria pesada devastadora em investidas pelo campo aberto.',
  },
  archangel: {
    id: 'archangel',
    name: 'Arcanjo',
    faction: 'order',
    tier: 7,
    isLegendary: true,
    attack: 30,
    defense: 30,
    minDamage: 50,
    maxDamage: 50,
    hp: 250,
    speed: 14,
    growth: 1,
    cost: { gold: 5000, gems: 3 },
    abilities: ['flying', 'no_retaliation'],
    description: 'Campeão supremo de Castle; golpeia com espada flamejante sem retaliação.',
  },

  // --- NECROPOLIS (necropolis) ---
  skeleton: {
    id: 'skeleton',
    name: 'Esqueleto',
    faction: 'necropolis',
    tier: 1,
    isLegendary: false,
    attack: 6,
    defense: 6,
    minDamage: 1,
    maxDamage: 3,
    hp: 6,
    speed: 5,
    growth: 12,
    cost: { gold: 60 },
    abilities: [],
    description: 'Guerreiros reanimados em grandes hordas pela arte da Necromancia.',
  },
  zombie: {
    id: 'zombie',
    name: 'Zumbi',
    faction: 'necropolis',
    tier: 2,
    isLegendary: false,
    attack: 5,
    defense: 5,
    minDamage: 2,
    maxDamage: 3,
    hp: 20,
    speed: 4,
    growth: 8,
    cost: { gold: 100 },
    abilities: ['fear_decay'],
    description: 'Mortos-vivos resistentes que suportam pesados ataques.',
  },
  wraith: {
    id: 'wraith',
    name: 'Espectro',
    faction: 'necropolis',
    tier: 3,
    isLegendary: false,
    attack: 7,
    defense: 7,
    minDamage: 3,
    maxDamage: 5,
    hp: 18,
    speed: 7,
    growth: 7,
    cost: { gold: 200 },
    abilities: ['flying', 'life_drain'],
    description: 'Aparição espectral capaz de voar e drenar vitalidade.',
  },
  vampire_lord: {
    id: 'vampire_lord',
    name: 'Lorde Vampiro',
    faction: 'necropolis',
    tier: 4,
    isLegendary: false,
    attack: 10,
    defense: 10,
    minDamage: 5,
    maxDamage: 8,
    hp: 40,
    speed: 9,
    growth: 4,
    cost: { gold: 500 },
    abilities: ['flying', 'life_drain', 'no_retaliation'],
    description: 'Nobre imortal que ressuscita suas próprias fileiras ao atacar.',
  },
  lich: {
    id: 'lich',
    name: 'Lich Poderoso',
    faction: 'necropolis',
    tier: 5,
    isLegendary: false,
    attack: 13,
    defense: 10,
    minDamage: 11,
    maxDamage: 15,
    hp: 40,
    speed: 7,
    growth: 3,
    shots: 24,
    cost: { gold: 600 },
    abilities: ['ranged', 'fear_decay'],
    description: 'Feiticeiro imortal que arremessa nuvens da morte à distância.',
  },
  dread_knight: {
    id: 'dread_knight',
    name: 'Cavaleiro do Terror',
    faction: 'necropolis',
    tier: 6,
    isLegendary: false,
    attack: 18,
    defense: 18,
    minDamage: 15,
    maxDamage: 30,
    hp: 120,
    speed: 9,
    growth: 2,
    cost: { gold: 1500 },
    abilities: ['double_strike', 'death_stare'],
    description: 'Paladino caído temido por golpes mortais devastadores.',
  },
  bone_dragon: {
    id: 'bone_dragon',
    name: 'Dragão Ósseo',
    faction: 'necropolis',
    tier: 7,
    isLegendary: true,
    attack: 19,
    defense: 19,
    minDamage: 25,
    maxDamage: 50,
    hp: 200,
    speed: 12,
    growth: 1,
    cost: { gold: 3800, mercury: 2 },
    abilities: ['flying', 'fear_decay'],
    description: 'Dragão esquelético colossal que envelhece e apavora o inimigo.',
  },

  // --- TOWER (arcane) ---
  gremlin: {
    id: 'gremlin',
    name: 'Gremlin Mestre',
    faction: 'arcane',
    tier: 1,
    isLegendary: false,
    attack: 4,
    defense: 4,
    minDamage: 1,
    maxDamage: 2,
    hp: 4,
    speed: 5,
    growth: 16,
    shots: 8,
    cost: { gold: 40 },
    abilities: ['ranged'],
    description: 'Engenhoso atirador de esferas metálicas em grande número.',
  },
  gargoyle: {
    id: 'gargoyle',
    name: 'Gárgula de Obsidiana',
    faction: 'arcane',
    tier: 2,
    isLegendary: false,
    attack: 7,
    defense: 7,
    minDamage: 2,
    maxDamage: 3,
    hp: 16,
    speed: 9,
    growth: 9,
    cost: { gold: 160 },
    abilities: ['flying'],
    description: 'Sentinela alada de pedra extremamente veloz.',
  },
  iron_golem: {
    id: 'iron_golem',
    name: 'Golem de Ferro',
    faction: 'arcane',
    tier: 3,
    isLegendary: false,
    attack: 9,
    defense: 10,
    minDamage: 4,
    maxDamage: 5,
    hp: 35,
    speed: 5,
    growth: 6,
    cost: { gold: 200 },
    abilities: ['magic_resist'],
    description: 'Constructo blindado com altíssima resistência a feitiços.',
  },
  mage: {
    id: 'mage',
    name: 'Arquimago',
    faction: 'arcane',
    tier: 4,
    isLegendary: false,
    attack: 12,
    defense: 9,
    minDamage: 7,
    maxDamage: 9,
    hp: 30,
    speed: 7,
    growth: 4,
    shots: 24,
    cost: { gold: 400 },
    abilities: ['ranged', 'magic_resist'],
    description: 'Mestre das artes arcanas que conjura projéteis à distância.',
  },
  genie: {
    id: 'genie',
    name: 'Gênio Mestre',
    faction: 'arcane',
    tier: 5,
    isLegendary: false,
    attack: 12,
    defense: 12,
    minDamage: 13,
    maxDamage: 16,
    hp: 40,
    speed: 11,
    growth: 3,
    cost: { gold: 600 },
    abilities: ['flying', 'magic_resist'],
    description: 'Espírito veloz dos ares abençoado com magia primordial.',
  },
  naga_queen: {
    id: 'naga_queen',
    name: 'Rainha Naga',
    faction: 'arcane',
    tier: 6,
    isLegendary: false,
    attack: 16,
    defense: 13,
    minDamage: 30,
    maxDamage: 30,
    hp: 110,
    speed: 7,
    growth: 2,
    cost: { gold: 1600 },
    abilities: ['no_retaliation'],
    description: 'Guerreira de seis lâminas que sempre causa dano máximo sem retaliação.',
  },
  titan: {
    id: 'titan',
    name: 'Titã Celeste',
    faction: 'arcane',
    tier: 7,
    isLegendary: true,
    attack: 24,
    defense: 24,
    minDamage: 40,
    maxDamage: 60,
    hp: 300,
    speed: 11,
    growth: 1,
    shots: 24,
    cost: { gold: 5000, gems: 2 },
    abilities: ['ranged', 'magic_resist'],
    description: 'Colosso lendário armado com relâmpagos celestiais e imunidade mental.',
  },

  // --- BOSSES / COMPATIBILIDADE DE MAPAS ---
  minotaur_king: {
    id: 'minotaur_king',
    name: 'Rei Minotauro',
    faction: 'arcane',
    tier: 5,
    isLegendary: false,
    attack: 15,
    defense: 15,
    minDamage: 12,
    maxDamage: 20,
    hp: 50,
    speed: 8,
    growth: 4,
    cost: { gold: 575 },
    abilities: ['double_strike'],
    description: 'Guardião lendário das cavernas subterrâneas.',
  },
  ruby_dragon: {
    id: 'ruby_dragon',
    name: 'Dragão Negro',
    faction: 'arcane',
    tier: 7,
    isLegendary: true,
    attack: 25,
    defense: 25,
    minDamage: 40,
    maxDamage: 50,
    hp: 300,
    speed: 15,
    growth: 1,
    cost: { gold: 4000, sulfur: 2 },
    abilities: ['flying', 'magic_resist'],
    description: 'Dragão ancestral quase imune à magia.',
  },

  // --- RAMPART (rampart) ---
  centaur: {
    id: 'centaur',
    name: 'Centauro',
    faction: 'rampart',
    tier: 1,
    isLegendary: false,
    attack: 5,
    defense: 3,
    minDamage: 2,
    maxDamage: 3,
    hp: 8,
    speed: 6,
    growth: 14,
    cost: { gold: 70 },
    abilities: ['jousting'],
    description: 'Batedor veloz das florestas élficas armado com lança pesada.',
  },
  dwarf: {
    id: 'dwarf',
    name: 'Anão de Batalha',
    faction: 'rampart',
    tier: 2,
    isLegendary: false,
    attack: 6,
    defense: 7,
    minDamage: 2,
    maxDamage: 4,
    hp: 20,
    speed: 4,
    growth: 8,
    cost: { gold: 120 },
    abilities: ['magic_resist'],
    description: 'Guerreiro incansável com resistência natural a feitiços inimigos.',
  },
  wood_elf: {
    id: 'wood_elf',
    name: 'Elfo da Floresta',
    faction: 'rampart',
    tier: 3,
    isLegendary: false,
    attack: 9,
    defense: 5,
    minDamage: 3,
    maxDamage: 5,
    hp: 15,
    speed: 6,
    growth: 7,
    shots: 24,
    cost: { gold: 200 },
    abilities: ['ranged', 'double_strike'],
    description: 'Arqueiro de precisão mortal capaz de disparar duas flechas por turno.',
  },
  pegasus: {
    id: 'pegasus',
    name: 'Pégaso',
    faction: 'rampart',
    tier: 4,
    isLegendary: false,
    attack: 9,
    defense: 8,
    minDamage: 5,
    maxDamage: 9,
    hp: 30,
    speed: 9,
    growth: 5,
    cost: { gold: 250 },
    abilities: ['flying'],
    description: 'Corcel alado que atravessa qualquer obstáculo em velocidade máxima.',
  },
  dendroid: {
    id: 'dendroid',
    name: 'Dendróide Guardião',
    faction: 'rampart',
    tier: 5,
    isLegendary: false,
    attack: 9,
    defense: 12,
    minDamage: 10,
    maxDamage: 14,
    hp: 55,
    speed: 4,
    growth: 3,
    cost: { gold: 350 },
    abilities: ['unlimited_retaliation'],
    description: 'Árvore ancestral viva que esmaga inimigos com raízes impenetráveis.',
  },
  unicorn: {
    id: 'unicorn',
    name: 'Unicórnio',
    faction: 'rampart',
    tier: 6,
    isLegendary: false,
    attack: 15,
    defense: 14,
    minDamage: 18,
    maxDamage: 22,
    hp: 90,
    speed: 8,
    growth: 2,
    cost: { gold: 850 },
    abilities: ['magic_resist', 'jousting'],
    description: 'Criatura sagrada cuja aura enfraquece a magia hostil.',
  },
  green_dragon: {
    id: 'green_dragon',
    name: 'Dragão Verde',
    faction: 'rampart',
    tier: 7,
    isLegendary: true,
    attack: 18,
    defense: 18,
    minDamage: 40,
    maxDamage: 50,
    hp: 180,
    speed: 10,
    growth: 1,
    cost: { gold: 2400, crystal: 1 },
    abilities: ['flying', 'magic_resist'],
    description: 'Soberano esmeralda dos céus e guardião imortal das florestas.',
  },

  // --- INFERNO (inferno) ---
  imp: {
    id: 'imp',
    name: 'Diabrete',
    faction: 'inferno',
    tier: 1,
    isLegendary: false,
    attack: 4,
    defense: 2,
    minDamage: 1,
    maxDamage: 2,
    hp: 5,
    speed: 5,
    growth: 15,
    cost: { gold: 50 },
    abilities: ['flying'],
    description: 'Demônio alado astuto que ataca em enxames incessantes.',
  },
  gog: {
    id: 'gog',
    name: 'Gog',
    faction: 'inferno',
    tier: 2,
    isLegendary: false,
    attack: 6,
    defense: 4,
    minDamage: 2,
    maxDamage: 4,
    hp: 13,
    speed: 5,
    growth: 8,
    shots: 16,
    cost: { gold: 125 },
    abilities: ['ranged'],
    description: 'Piromante demoníaco que lança esferas de fogo abrasadoras.',
  },
  hell_hound: {
    id: 'hell_hound',
    name: 'Cérbero',
    faction: 'inferno',
    tier: 3,
    isLegendary: false,
    attack: 10,
    defense: 6,
    minDamage: 2,
    maxDamage: 7,
    hp: 25,
    speed: 8,
    growth: 5,
    cost: { gold: 220 },
    abilities: ['no_retaliation'],
    description: 'Fera tricéfala voraz que rasga inimigos sem sofrer retaliação.',
  },
  demon: {
    id: 'demon',
    name: 'Demônio Abissal',
    faction: 'inferno',
    tier: 4,
    isLegendary: false,
    attack: 10,
    defense: 10,
    minDamage: 7,
    maxDamage: 9,
    hp: 35,
    speed: 6,
    growth: 4,
    cost: { gold: 260 },
    abilities: ['fear_decay'],
    description: 'Guerreiro de chifres robustos forjado nas caldeiras de Eeofol.',
  },
  pit_fiend: {
    id: 'pit_fiend',
    name: 'Senhor do Abismo',
    faction: 'inferno',
    tier: 5,
    isLegendary: false,
    attack: 13,
    defense: 13,
    minDamage: 13,
    maxDamage: 17,
    hp: 45,
    speed: 6,
    growth: 3,
    cost: { gold: 500 },
    abilities: ['flying'],
    description: 'General infernal armado com lâmina negra e açoite flamejante.',
  },
  efreet: {
    id: 'efreet',
    name: 'Ifrit',
    faction: 'inferno',
    tier: 6,
    isLegendary: false,
    attack: 16,
    defense: 12,
    minDamage: 16,
    maxDamage: 24,
    hp: 90,
    speed: 9,
    growth: 2,
    cost: { gold: 900 },
    abilities: ['flying', 'magic_resist'],
    description: 'Espírito de fogo puro envolto em labaredas escaldantes.',
  },
  devil: {
    id: 'devil',
    name: 'Arquidiabo',
    faction: 'inferno',
    tier: 7,
    isLegendary: true,
    attack: 19,
    defense: 21,
    minDamage: 30,
    maxDamage: 40,
    hp: 160,
    speed: 11,
    growth: 1,
    cost: { gold: 2700, mercury: 1 },
    abilities: ['flying', 'no_retaliation'],
    description: 'Nobre do submundo veloz como sombra e letal sem retaliação.',
  },

  // --- DUNGEON (dungeon) ---
  troglodyte: {
    id: 'troglodyte',
    name: 'Troglodita',
    faction: 'dungeon',
    tier: 1,
    isLegendary: false,
    attack: 4,
    defense: 3,
    minDamage: 1,
    maxDamage: 3,
    hp: 5,
    speed: 4,
    growth: 14,
    cost: { gold: 50 },
    abilities: [],
    description: 'Habitante cego das cavernas que combate com lanças toscas.',
  },
  harpy: {
    id: 'harpy',
    name: 'Harpia',
    faction: 'dungeon',
    tier: 2,
    isLegendary: false,
    attack: 6,
    defense: 5,
    minDamage: 1,
    maxDamage: 4,
    hp: 14,
    speed: 8,
    growth: 8,
    cost: { gold: 130 },
    abilities: ['flying', 'no_retaliation'],
    description: 'Predadora veloz que ataca em mergulho e escapa sem retaliação.',
  },
  beholder: {
    id: 'beholder',
    name: 'Observador',
    faction: 'dungeon',
    tier: 3,
    isLegendary: false,
    attack: 9,
    defense: 7,
    minDamage: 3,
    maxDamage: 5,
    hp: 22,
    speed: 5,
    growth: 7,
    shots: 18,
    cost: { gold: 250 },
    abilities: ['ranged', 'flying'],
    description: 'Esfera de múltiplos olhos que dispara raios violetas perfurantes.',
  },
  medusa: {
    id: 'medusa',
    name: 'Medusa',
    faction: 'dungeon',
    tier: 4,
    isLegendary: false,
    attack: 9,
    defense: 9,
    minDamage: 6,
    maxDamage: 8,
    hp: 25,
    speed: 5,
    growth: 4,
    shots: 8,
    cost: { gold: 300 },
    abilities: ['ranged', 'death_stare'],
    description: 'Arqueira serpentina cujo olhar petrifica até mesmo cavaleiros.',
  },
  minotaur: {
    id: 'minotaur',
    name: 'Minotauro',
    faction: 'dungeon',
    tier: 5,
    isLegendary: false,
    attack: 14,
    defense: 12,
    minDamage: 12,
    maxDamage: 20,
    hp: 50,
    speed: 6,
    growth: 3,
    cost: { gold: 500 },
    abilities: ['double_strike'],
    description: 'Guardião brutal dos labirintos armado com machado duplo.',
  },
  manticore: {
    id: 'manticore',
    name: 'Mantícora',
    faction: 'dungeon',
    tier: 6,
    isLegendary: false,
    attack: 15,
    defense: 13,
    minDamage: 14,
    maxDamage: 20,
    hp: 80,
    speed: 7,
    growth: 2,
    cost: { gold: 850 },
    abilities: ['flying', 'fear_decay'],
    description: 'Besta alada venenosa capaz de paralisar e aterrorizar inimigos.',
  },
  black_dragon: {
    id: 'black_dragon',
    name: 'Dragão Negro',
    faction: 'dungeon',
    tier: 7,
    isLegendary: true,
    attack: 25,
    defense: 25,
    minDamage: 40,
    maxDamage: 50,
    hp: 300,
    speed: 12,
    growth: 1,
    cost: { gold: 4000, sulfur: 2 },
    abilities: ['flying', 'magic_resist'],
    description: 'Ápice do poder subterrâneo, temido por todos os reinos.',
  },

  // --- STRONGHOLD (stronghold) ---
  goblin: {
    id: 'goblin',
    name: 'Goblin',
    faction: 'stronghold',
    tier: 1,
    isLegendary: false,
    attack: 4,
    defense: 2,
    minDamage: 1,
    maxDamage: 2,
    hp: 5,
    speed: 5,
    growth: 15,
    cost: { gold: 40 },
    abilities: [],
    description: 'Saqueador pequeno e numerosos que luta com porretes cravados.',
  },
  wolf_rider: {
    id: 'wolf_rider',
    name: 'Montador de Lobo',
    faction: 'stronghold',
    tier: 2,
    isLegendary: false,
    attack: 7,
    defense: 5,
    minDamage: 2,
    maxDamage: 4,
    hp: 10,
    speed: 7,
    growth: 9,
    cost: { gold: 100 },
    abilities: ['double_strike', 'jousting'],
    description: 'Cavaleiro veloz que ataca duas vezes antes do inimigo reagir.',
  },
  orc: {
    id: 'orc',
    name: 'Orc',
    faction: 'stronghold',
    tier: 3,
    isLegendary: false,
    attack: 8,
    defense: 4,
    minDamage: 2,
    maxDamage: 5,
    hp: 15,
    speed: 5,
    growth: 7,
    shots: 16,
    cost: { gold: 150 },
    abilities: ['ranged'],
    description: 'Guerreiro bárbaro que arremessa machados pesados com força bruta.',
  },
  ogre: {
    id: 'ogre',
    name: 'Ogro',
    faction: 'stronghold',
    tier: 4,
    isLegendary: false,
    attack: 13,
    defense: 7,
    minDamage: 6,
    maxDamage: 12,
    hp: 40,
    speed: 4,
    growth: 4,
    cost: { gold: 300 },
    abilities: [],
    description: 'Colosso verde de pele grossa e porrete devastador.',
  },
  roc: {
    id: 'roc',
    name: 'Pássaro Trovão',
    faction: 'stronghold',
    tier: 5,
    isLegendary: false,
    attack: 13,
    defense: 11,
    minDamage: 11,
    maxDamage: 15,
    hp: 60,
    speed: 10,
    growth: 3,
    cost: { gold: 600 },
    abilities: ['flying'],
    description: 'Águia titânica envolta em centelhas elétricas das montanhas.',
  },
  cyclops: {
    id: 'cyclops',
    name: 'Ciclope',
    faction: 'stronghold',
    tier: 6,
    isLegendary: false,
    attack: 15,
    defense: 12,
    minDamage: 16,
    maxDamage: 20,
    hp: 70,
    speed: 6,
    growth: 2,
    shots: 16,
    cost: { gold: 750 },
    abilities: ['ranged'],
    description: 'Gigante de um olho só que arremessa rochedos como catapultas.',
  },
  behemoth: {
    id: 'behemoth',
    name: 'Behemoth Ancestral',
    faction: 'stronghold',
    tier: 7,
    isLegendary: true,
    attack: 19,
    defense: 19,
    minDamage: 30,
    maxDamage: 50,
    hp: 300,
    speed: 8,
    growth: 1,
    cost: { gold: 3000, crystal: 1 },
    abilities: ['fear_decay', 'no_retaliation'],
    description: 'Fera primal cujas garras rasgam qualquer armadura como papel.',
  },

  // --- FORTRESS (fortress) ---
  gnoll: {
    id: 'gnoll',
    name: 'Gnoll',
    faction: 'fortress',
    tier: 1,
    isLegendary: false,
    attack: 3,
    defense: 5,
    minDamage: 2,
    maxDamage: 3,
    hp: 6,
    speed: 4,
    growth: 12,
    cost: { gold: 50 },
    abilities: [],
    description: 'Sentinelas resistentes das cabanas lamacentas do brejo.',
  },
  lizardman: {
    id: 'lizardman',
    name: 'Homem-Lagarto',
    faction: 'fortress',
    tier: 2,
    isLegendary: false,
    attack: 5,
    defense: 6,
    minDamage: 2,
    maxDamage: 3,
    hp: 14,
    speed: 4,
    growth: 9,
    shots: 16,
    cost: { gold: 110 },
    abilities: ['ranged'],
    description: 'Caçador escamoso especialista em arcos de madeira envenenada.',
  },
  serpent_fly: {
    id: 'serpent_fly',
    name: 'Mosca-Serpente',
    faction: 'fortress',
    tier: 3,
    isLegendary: false,
    attack: 7,
    defense: 9,
    minDamage: 2,
    maxDamage: 5,
    hp: 20,
    speed: 9,
    growth: 8,
    cost: { gold: 220 },
    abilities: ['flying', 'fear_decay'],
    description: 'Criatura veloz do pântano cuja picada dissolve bênçãos inimigas.',
  },
  basilisk: {
    id: 'basilisk',
    name: 'Basilisco',
    faction: 'fortress',
    tier: 4,
    isLegendary: false,
    attack: 11,
    defense: 11,
    minDamage: 6,
    maxDamage: 10,
    hp: 35,
    speed: 5,
    growth: 4,
    cost: { gold: 325 },
    abilities: ['death_stare'],
    description: 'Réptil blindado capaz de transformar adversários em pedra.',
  },
  gorgon: {
    id: 'gorgon',
    name: 'Górgona Poderosa',
    faction: 'fortress',
    tier: 5,
    isLegendary: false,
    attack: 11,
    defense: 16,
    minDamage: 12,
    maxDamage: 16,
    hp: 70,
    speed: 6,
    growth: 3,
    cost: { gold: 600 },
    abilities: ['death_stare'],
    description: 'Fera de metal e hálito mortal que aniquila tropas inteiras.',
  },
  wyvern: {
    id: 'wyvern',
    name: 'Wyvern',
    faction: 'fortress',
    tier: 6,
    isLegendary: false,
    attack: 14,
    defense: 14,
    minDamage: 14,
    maxDamage: 18,
    hp: 70,
    speed: 7,
    growth: 2,
    cost: { gold: 800 },
    abilities: ['flying', 'life_drain'],
    description: 'Serpente dracônica venenosa que ronda os ziggurates de musgo.',
  },
  hydra: {
    id: 'hydra',
    name: 'Hidra do Caos',
    faction: 'fortress',
    tier: 7,
    isLegendary: true,
    attack: 16,
    defense: 18,
    minDamage: 25,
    maxDamage: 45,
    hp: 250,
    speed: 7,
    growth: 1,
    cost: { gold: 3500, sulfur: 1 },
    abilities: ['unlimited_retaliation', 'no_retaliation'],
    description: 'Monstro de múltiplas cabeças que devora todos os inimigos ao redor.',
  },

  // --- CONFLUX (conflux) ---
  pixie: {
    id: 'pixie',
    name: 'Fada Planar',
    faction: 'conflux',
    tier: 1,
    isLegendary: false,
    attack: 2,
    defense: 2,
    minDamage: 1,
    maxDamage: 3,
    hp: 4,
    speed: 9,
    growth: 20,
    cost: { gold: 30 },
    abilities: ['flying', 'no_retaliation'],
    description: 'Espírito luminoso ultrarrápido que golpeia sem sofrer revide.',
  },
  air_elemental: {
    id: 'air_elemental',
    name: 'Elemental do Ar',
    faction: 'conflux',
    tier: 2,
    isLegendary: false,
    attack: 9,
    defense: 9,
    minDamage: 2,
    maxDamage: 8,
    hp: 25,
    speed: 8,
    growth: 6,
    cost: { gold: 250 },
    abilities: ['flying'],
    description: 'Tormenta viva convocada dos ventos mais altos do éter.',
  },
  water_elemental: {
    id: 'water_elemental',
    name: 'Elemental da Água',
    faction: 'conflux',
    tier: 3,
    isLegendary: false,
    attack: 8,
    defense: 10,
    minDamage: 3,
    maxDamage: 7,
    hp: 30,
    speed: 6,
    growth: 6,
    shots: 18,
    cost: { gold: 300 },
    abilities: ['ranged'],
    description: 'Vórtice cristalino que dispara jatos congelantes precisos.',
  },
  fire_elemental: {
    id: 'fire_elemental',
    name: 'Elemental do Fogo',
    faction: 'conflux',
    tier: 4,
    isLegendary: false,
    attack: 10,
    defense: 8,
    minDamage: 4,
    maxDamage: 6,
    hp: 35,
    speed: 7,
    growth: 5,
    cost: { gold: 350 },
    abilities: ['magic_resist'],
    description: 'Energia pura de chamas imune às magias elementais comuns.',
  },
  earth_elemental: {
    id: 'earth_elemental',
    name: 'Elemental da Terra',
    faction: 'conflux',
    tier: 5,
    isLegendary: false,
    attack: 10,
    defense: 10,
    minDamage: 4,
    maxDamage: 8,
    hp: 40,
    speed: 5,
    growth: 4,
    cost: { gold: 400 },
    abilities: ['magic_resist'],
    description: 'Muralha viva de rocha ancestral quase inabalável.',
  },
  psychic_elemental: {
    id: 'psychic_elemental',
    name: 'Elemental Psíquico',
    faction: 'conflux',
    tier: 6,
    isLegendary: false,
    attack: 15,
    defense: 13,
    minDamage: 10,
    maxDamage: 20,
    hp: 75,
    speed: 9,
    growth: 2,
    cost: { gold: 750 },
    abilities: ['no_retaliation', 'magic_resist'],
    description: 'Manifestação mental pura que esmaga defesas sem contra-ataque.',
  },
  phoenix: {
    id: 'phoenix',
    name: 'Fênix',
    faction: 'conflux',
    tier: 7,
    isLegendary: true,
    attack: 21,
    defense: 18,
    minDamage: 30,
    maxDamage: 40,
    hp: 200,
    speed: 14,
    growth: 2,
    cost: { gold: 2000, mercury: 1 },
    abilities: ['flying', 'magic_resist', 'life_drain'],
    description: 'Ave lendária de fogo solar que se renova em combate.',
  },

  // --- COVE (cove) ---
  nymph: {
    id: 'nymph',
    name: 'Ninfa',
    faction: 'cove',
    tier: 1,
    isLegendary: false,
    attack: 5,
    defense: 2,
    minDamage: 1,
    maxDamage: 2,
    hp: 4,
    speed: 7,
    growth: 16,
    cost: { gold: 35 },
    abilities: ['flying', 'no_retaliation'],
    description: 'Espírito oceânico ágil que desponta sobre as ondas.',
  },
  crew_mate: {
    id: 'crew_mate',
    name: 'Marujo',
    faction: 'cove',
    tier: 2,
    isLegendary: false,
    attack: 7,
    defense: 4,
    minDamage: 2,
    maxDamage: 4,
    hp: 15,
    speed: 5,
    growth: 9,
    shots: 16,
    cost: { gold: 110 },
    abilities: ['ranged'],
    description: 'Atirador veterano armado com bacamarte das docas de Regna.',
  },
  pirate: {
    id: 'pirate',
    name: 'Corsário',
    faction: 'cove',
    tier: 3,
    isLegendary: false,
    attack: 9,
    defense: 6,
    minDamage: 3,
    maxDamage: 7,
    hp: 18,
    speed: 6,
    growth: 7,
    cost: { gold: 225 },
    abilities: ['double_strike', 'no_retaliation'],
    description: 'Duelista temível que corta duas vezes com sabres gêmeos.',
  },
  stormbird: {
    id: 'stormbird',
    name: 'Ave da Tempestade',
    faction: 'cove',
    tier: 4,
    isLegendary: false,
    attack: 10,
    defense: 8,
    minDamage: 6,
    maxDamage: 9,
    hp: 30,
    speed: 10,
    growth: 4,
    cost: { gold: 275 },
    abilities: ['flying'],
    description: 'Albatroz colossal que mergulha em meio a raios costeiros.',
  },
  sea_witch: {
    id: 'sea_witch',
    name: 'Bruxa do Mar',
    faction: 'cove',
    tier: 5,
    isLegendary: false,
    attack: 12,
    defense: 7,
    minDamage: 10,
    maxDamage: 14,
    hp: 35,
    speed: 6,
    growth: 3,
    shots: 12,
    cost: { gold: 515 },
    abilities: ['ranged', 'fear_decay'],
    description: 'Feiticeira das marés que dispara raios amaldiçoados.',
  },
  nix: {
    id: 'nix',
    name: 'Nix Guerreiro',
    faction: 'cove',
    tier: 6,
    isLegendary: false,
    attack: 14,
    defense: 17,
    minDamage: 18,
    maxDamage: 22,
    hp: 90,
    speed: 7,
    growth: 2,
    cost: { gold: 1000 },
    abilities: ['magic_resist'],
    description: 'Colosso anfíbio das profundezas com couraça quase impenetrável.',
  },
  sea_serpent: {
    id: 'sea_serpent',
    name: 'Serpente Marinha',
    faction: 'cove',
    tier: 7,
    isLegendary: true,
    attack: 22,
    defense: 16,
    minDamage: 30,
    maxDamage: 55,
    hp: 180,
    speed: 11,
    growth: 1,
    cost: { gold: 2600, sulfur: 1 },
    abilities: ['flying', 'death_stare'],
    description: 'Leviatã escamoso capaz de engolir tropas inteiras de um só bote.',
  },

  // --- CELESTIAL (Cidadela Celestial) ---
  cherub: {
    id: 'cherub',
    name: 'Querubim',
    faction: 'celestial',
    tier: 1,
    isLegendary: false,
    attack: 4,
    defense: 4,
    minDamage: 1,
    maxDamage: 3,
    hp: 6,
    speed: 7,
    growth: 16,
    shots: 12,
    cost: { gold: 60 },
    abilities: ['flying', 'ranged'],
    description: 'Mensageiro alado veloz que dispara flechas de luz dourada.',
  },
  sky_lancer: {
    id: 'sky_lancer',
    name: 'Lanceiro do Céu',
    faction: 'celestial',
    tier: 2,
    isLegendary: false,
    attack: 7,
    defense: 7,
    minDamage: 3,
    maxDamage: 5,
    hp: 16,
    speed: 7,
    growth: 10,
    cost: { gold: 130 },
    abilities: ['jousting'],
    description: 'Cavalaria nobre das nuvens com investida precisa e armadura alva.',
  },
  solar_griffin: {
    id: 'solar_griffin',
    name: 'Grifo Solar',
    faction: 'celestial',
    tier: 3,
    isLegendary: false,
    attack: 10,
    defense: 9,
    minDamage: 4,
    maxDamage: 8,
    hp: 30,
    speed: 8,
    growth: 7,
    cost: { gold: 240 },
    abilities: ['flying', 'unlimited_retaliation'],
    description: 'Guardião alado radiante que revida todos os ataques que sofre.',
  },
  valkyrie_guard: {
    id: 'valkyrie_guard',
    name: 'Guardiã Valquíria',
    faction: 'celestial',
    tier: 4,
    isLegendary: false,
    attack: 12,
    defense: 13,
    minDamage: 7,
    maxDamage: 12,
    hp: 42,
    speed: 6,
    growth: 5,
    cost: { gold: 420 },
    abilities: ['no_retaliation'],
    description: 'Guerreira celestial com escudo solar que perfura defesas inimigas sem retaliação.',
  },
  sun_priest: {
    id: 'sun_priest',
    name: 'Sacerdote Solar',
    faction: 'celestial',
    tier: 5,
    isLegendary: false,
    attack: 13,
    defense: 11,
    minDamage: 12,
    maxDamage: 18,
    hp: 46,
    speed: 6,
    growth: 3,
    shots: 16,
    cost: { gold: 600 },
    abilities: ['ranged', 'magic_resist'],
    description: 'Clérigo elevado que canaliza raios solares puros à distância.',
  },
  radiant_pegasus: {
    id: 'radiant_pegasus',
    name: 'Pégaso Radiante',
    faction: 'celestial',
    tier: 6,
    isLegendary: false,
    attack: 16,
    defense: 15,
    minDamage: 16,
    maxDamage: 26,
    hp: 95,
    speed: 10,
    growth: 2,
    cost: { gold: 1200 },
    abilities: ['flying', 'jousting'],
    description: 'Corcel alado de prata que cruza todo o campo de batalha em um instante.',
  },
  seraphim: {
    id: 'seraphim',
    name: 'Serafim',
    faction: 'celestial',
    tier: 7,
    isLegendary: true,
    attack: 26,
    defense: 26,
    minDamage: 45,
    maxDamage: 55,
    hp: 220,
    speed: 13,
    growth: 1,
    cost: { gold: 3200, crystal: 2 },
    abilities: ['flying', 'double_strike'],
    description: 'Campeão supremo de seis asas douradas com espada flamejante de luz pura.',
  },

  // --- CINDER (Forja Vulcânica) ---
  ember_goblin: {
    id: 'ember_goblin',
    name: 'Goblin de Brasa',
    faction: 'cinder',
    tier: 1,
    isLegendary: false,
    attack: 5,
    defense: 3,
    minDamage: 2,
    maxDamage: 4,
    hp: 6,
    speed: 5,
    growth: 16,
    shots: 8,
    cost: { gold: 55 },
    abilities: ['ranged'],
    description: 'Mineiro ágil equipado com bombas incandescentes e óculos de latão.',
  },
  forge_dwarf: {
    id: 'forge_dwarf',
    name: 'Anão da Forja',
    faction: 'cinder',
    tier: 2,
    isLegendary: false,
    attack: 7,
    defense: 9,
    minDamage: 3,
    maxDamage: 6,
    hp: 20,
    speed: 4,
    growth: 9,
    cost: { gold: 140 },
    abilities: ['magic_resist'],
    description: 'Infantaria pesada com martelo incandescente e resistência natural a feitiços.',
  },
  lava_hound: {
    id: 'lava_hound',
    name: 'Cão de Lava',
    faction: 'cinder',
    tier: 3,
    isLegendary: false,
    attack: 11,
    defense: 7,
    minDamage: 5,
    maxDamage: 8,
    hp: 24,
    speed: 8,
    growth: 7,
    cost: { gold: 250 },
    abilities: ['no_retaliation'],
    description: 'Fera basáltica de crina flamejante que ataca ferozmente sem deixar abertura.',
  },
  iron_automaton: {
    id: 'iron_automaton',
    name: 'Autômato de Ferro',
    faction: 'cinder',
    tier: 4,
    isLegendary: false,
    attack: 12,
    defense: 15,
    minDamage: 8,
    maxDamage: 12,
    hp: 48,
    speed: 5,
    growth: 5,
    cost: { gold: 430 },
    abilities: ['magic_resist'],
    description: 'Constructo mecânico movido a fornalha, imune a medos e com lâmina colossal.',
  },
  magma_golem: {
    id: 'magma_golem',
    name: 'Golem de Magma',
    faction: 'cinder',
    tier: 5,
    isLegendary: false,
    attack: 14,
    defense: 14,
    minDamage: 13,
    maxDamage: 20,
    hp: 75,
    speed: 5,
    growth: 3,
    cost: { gold: 620 },
    abilities: ['fear_decay'],
    description: 'Bruto elemental de obsidiana cortado por veias de lava derretida.',
  },
  ember_drake: {
    id: 'ember_drake',
    name: 'Drake de Brasa',
    faction: 'cinder',
    tier: 6,
    isLegendary: false,
    attack: 17,
    defense: 16,
    minDamage: 20,
    maxDamage: 30,
    hp: 115,
    speed: 10,
    growth: 2,
    cost: { gold: 1350 },
    abilities: ['flying', 'no_retaliation'],
    description: 'Dragão vulcânico ágil que sobrevoa muralhas e exala chamas sulfurosas.',
  },
  colossus_forge: {
    id: 'colossus_forge',
    name: 'Colosso da Forja',
    faction: 'cinder',
    tier: 7,
    isLegendary: true,
    attack: 25,
    defense: 27,
    minDamage: 40,
    maxDamage: 60,
    hp: 250,
    speed: 8,
    growth: 1,
    cost: { gold: 3100, ore: 2 },
    abilities: ['unlimited_retaliation', 'magic_resist'],
    description: 'Titã ancestral de aço enegrecido empunhando um martelo-bigorna em brasa.',
  },
};

export const FACTION_CREATURES: Record<FactionId, string[]> = {
  order: ['pikeman', 'marksman', 'griffin', 'crusader', 'monk', 'cavalier', 'archangel'],
  necropolis: ['skeleton', 'zombie', 'wraith', 'vampire_lord', 'lich', 'dread_knight', 'bone_dragon'],
  arcane: ['gremlin', 'gargoyle', 'iron_golem', 'mage', 'genie', 'naga_queen', 'titan'],
  rampart: ['centaur', 'dwarf', 'wood_elf', 'pegasus', 'dendroid', 'unicorn', 'green_dragon'],
  inferno: ['imp', 'gog', 'hell_hound', 'demon', 'pit_fiend', 'efreet', 'devil'],
  dungeon: ['troglodyte', 'harpy', 'beholder', 'medusa', 'minotaur', 'manticore', 'black_dragon'],
  stronghold: ['goblin', 'wolf_rider', 'orc', 'ogre', 'roc', 'cyclops', 'behemoth'],
  fortress: ['gnoll', 'lizardman', 'serpent_fly', 'basilisk', 'gorgon', 'wyvern', 'hydra'],
  conflux: ['pixie', 'air_elemental', 'water_elemental', 'fire_elemental', 'earth_elemental', 'psychic_elemental', 'phoenix'],
  cove: ['nymph', 'crew_mate', 'pirate', 'stormbird', 'sea_witch', 'nix', 'sea_serpent'],
  celestial: ['cherub', 'sky_lancer', 'solar_griffin', 'valkyrie_guard', 'sun_priest', 'radiant_pegasus', 'seraphim'],
  cinder: ['ember_goblin', 'forge_dwarf', 'lava_hound', 'iron_automaton', 'magma_golem', 'ember_drake', 'colossus_forge'],
};

const DWELLING_NAMES: Record<FactionId, string[]> = {
  order: [
    'Guarda da Torre',
    'Torre dos Arqueiros',
    'Torre dos Grifos',
    'Quartel Real',
    'Monastério',
    'Campo de Justas',
    'Portal Celestial',
  ],
  necropolis: [
    'Terra Amaldiçoada',
    'Cemitério',
    'Tumba das Sombras',
    'Propriedade Vampírica',
    'Mausoléu',
    'Salão das Trevas',
    'Abóbada dos Dragões',
  ],
  arcane: [
    'Oficina',
    'Parapeito',
    'Fábrica de Golems',
    'Torre dos Magos',
    'Altar dos Desejos',
    'Pavilhão Dourado',
    'Templo das Nuvens',
  ],
  rampart: [
    'Estábulo dos Centauros',
    'Forja dos Anões',
    'Alojamento Élfico',
    'Clareira dos Pégasos',
    'Bosque dos Dendróides',
    'Santuário do Unicórnio',
    'Penhasco Esmeralda',
  ],
  inferno: [
    'Fosso dos Diabretes',
    'Salão dos Gogs',
    'Canil Infernal',
    'Portão Demoníaco',
    'Abismo das Chamas',
    'Lago de Fogo',
    'Palácio Abissal',
  ],
  dungeon: [
    'Toca Subterrânea',
    'Península das Harpias',
    'Câmara dos Olhos',
    'Capela das Medusas',
    'Labirinto',
    'Covil da Mantícora',
    'Caverna dos Dragões',
  ],
  stronghold: [
    'Quartel Goblin',
    'Canil dos Lobos',
    'Torre Orc',
    'Forte dos Ogros',
    'Ninho do Roc',
    'Caverna dos Ciclopes',
    'Covil do Behemoth',
  ],
  fortress: [
    'Cabana dos Gnolls',
    'Covil dos Lagartos',
    'Colmeia do Brejo',
    'Fosso do Basilisco',
    'Pântano da Górgona',
    'Torre da Wyvern',
    'Lagoa da Hidra',
  ],
  conflux: [
    'Lanterna das Fadas',
    'Altar do Ar',
    'Altar da Água',
    'Altar do Fogo',
    'Altar da Terra',
    'Monólito Psíquico',
    'Pira da Fênix',
  ],
  cove: [
    'Cascata das Ninfas',
    'Taberna das Docas',
    'Casa dos Corsários',
    'Ninho da Tempestade',
    'Santuário da Maré',
    'Forte dos Nix',
    'Recife da Serpente',
  ],
  celestial: [
    'Nuvem dos Querubins',
    'Justa Celeste',
    'Pináculo Solar',
    'Altar das Valquírias',
    'Catedral da Aurora',
    'Estábulo dos Pégasos',
    'Santuário dos Serafins',
  ],
  cinder: [
    'Túnel de Brasa',
    'Salão da Bigorna',
    'Fosso de Lava',
    'Fundição Mecânica',
    'Câmara do Magma',
    'Cratera do Drake',
    'Fornalha do Colosso',
  ],
};

function cost(
  gold: number,
  wood = 0,
  ore = 0,
  mercury = 0,
  sulfur = 0,
  crystal = 0,
  gems = 0
): Resources {
  return { gold, wood, ore, mercury, sulfur, crystal, gems };
}

export const GUILD_SPELL_QUOTA: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 5,
  2: 4,
  3: 3,
  4: 2,
  5: 1,
};

export function getFactionBuildings(faction: FactionId): Record<BuildingId, BuildingDef> {
  const tierCreatures = FACTION_CREATURES[faction];
  const dNames = DWELLING_NAMES[faction];
  return {
    village_hall: {
      id: 'village_hall',
      name: 'Salão da Vila',
      category: 'civic',
      description: 'Renda base de 500 de Ouro por dia.',
      cost: cost(0),
    },
    town_hall: {
      id: 'town_hall',
      name: 'Prefeitura',
      category: 'civic',
      description: 'Eleva a renda diária da cidade para 1.000 de Ouro.',
      cost: cost(2500),
      requires: ['village_hall', 'tavern'],
    },
    city_hall: {
      id: 'city_hall',
      name: 'Câmara Municipal',
      category: 'civic',
      description: 'Eleva a renda diária da cidade para 2.000 de Ouro.',
      cost: cost(5000),
      requires: ['town_hall', 'mage_guild', 'marketplace'],
    },
    capitol: {
      id: 'capitol',
      name: 'Capitólio',
      category: 'civic',
      description: 'Eleva a renda diária da cidade para 4.000 de Ouro.',
      cost: cost(10000),
      requires: ['city_hall', 'castle'],
    },
    fort: {
      id: 'fort',
      name: 'Forte',
      category: 'defense',
      description: 'Ergue muralhas defensivas e habilita o cerco.',
      cost: cost(5000, 20, 20),
    },
    citadel: {
      id: 'citadel',
      name: 'Cidadela',
      category: 'defense',
      description: 'Aumenta o crescimento semanal de tropas em +50% e fortifica a torre.',
      cost: cost(2500, 0, 5),
      requires: ['fort'],
    },
    castle: {
      id: 'castle',
      name: 'Castelo',
      category: 'defense',
      description: 'Dobra o crescimento semanal de tropas e ergue torres de arqueiros.',
      cost: cost(5000, 10, 10),
      requires: ['citadel'],
    },
    tavern: {
      id: 'tavern',
      name: 'Taverna',
      category: 'utility',
      description: 'Permite contratar novos heróis e aumenta a Moral da guarnição (+1).',
      cost: cost(500, 5),
    },
    marketplace: {
      id: 'marketplace',
      name: 'Mercado',
      category: 'utility',
      description: 'Permite trocar recursos livremente entre si.',
      cost: cost(500, 5),
    },
    blacksmith: {
      id: 'blacksmith',
      name: 'Ferreiro',
      category: 'utility',
      description: 'Forja máquinas de guerra: Balista, Carroça de Munição e Tenda de Cura.',
      cost: cost(1000, 5),
    },
    resource_silo: {
      id: 'resource_silo',
      name: 'Silo de Recursos',
      category: 'utility',
      description: `Produz recursos diários extra (${FACTIONS[faction].siloAmount} ${FACTIONS[faction].siloResource}/dia).`,
      cost: cost(5000, 0, 5),
      requires: ['marketplace'],
    },
    mage_guild: {
      id: 'mage_guild',
      name: 'Guilda dos Magos Nv.1',
      category: 'utility',
      description: 'Sorteia 5 feitiços de Nível 1 para esta cidade e restaura toda a Mana.',
      cost: cost(2000, 5, 5, 2, 2, 2, 2),
    },
    mage_guild_2: {
      id: 'mage_guild_2',
      name: 'Guilda dos Magos Nv.2',
      category: 'utility',
      description: 'Sorteia até 4 feitiços de Nível 2 para esta cidade.',
      cost: cost(1000, 5, 5, 4, 4, 4, 4),
      requires: ['mage_guild'],
    },
    mage_guild_3: {
      id: 'mage_guild_3',
      name: 'Guilda dos Magos Nv.3',
      category: 'utility',
      description: 'Sorteia até 3 feitiços de Nível 3 para esta cidade. Requer Sabedoria Básica.',
      cost: cost(1500, 5, 5, 6, 6, 6, 6),
      requires: ['mage_guild_2'],
    },
    mage_guild_4: {
      id: 'mage_guild_4',
      name: 'Guilda dos Magos Nv.4',
      category: 'utility',
      description: 'Sorteia 2 feitiços de Nível 4 para esta cidade. Requer Sabedoria Avançada.',
      cost: cost(2500, 5, 5, 8, 8, 8, 8),
      requires: ['mage_guild_3'],
    },
    mage_guild_5: {
      id: 'mage_guild_5',
      name: 'Guilda dos Magos Nv.5',
      category: 'utility',
      description: 'Sorteia 1 feitiço supremo de Nível 5 para esta cidade. Requer Sabedoria Mestre.',
      cost: cost(4000, 10, 10, 12, 12, 12, 12),
      requires: ['mage_guild_4'],
    },
    library: {
      id: 'library',
      name: 'Biblioteca',
      category: 'utility',
      description: 'Exclusiva de Tower: adiciona +1 magia extra em cada nível construído da Guilda dos Magos.',
      cost: cost(1500, 5, 5, 2, 2, 2, 2),
      requires: ['mage_guild'],
    },
    dwelling_1: {
      id: 'dwelling_1',
      name: dNames[0],
      category: 'dwelling',
      description: `Recruta ${CREATURES[tierCreatures[0]].name} (${CREATURES[tierCreatures[0]].growth}/sem).`,
      cost: cost(400, 5),
      requires: ['fort'],
      creatureId: tierCreatures[0],
    },
    dwelling_2: {
      id: 'dwelling_2',
      name: dNames[1],
      category: 'dwelling',
      description: `Recruta ${CREATURES[tierCreatures[1]].name} (${CREATURES[tierCreatures[1]].growth}/sem).`,
      cost: cost(1000, 5, 5),
      requires: ['dwelling_1'],
      creatureId: tierCreatures[1],
    },
    dwelling_3: {
      id: 'dwelling_3',
      name: dNames[2],
      category: 'dwelling',
      description: `Recruta ${CREATURES[tierCreatures[2]].name} (${CREATURES[tierCreatures[2]].growth}/sem).`,
      cost: cost(1000, 0, 5, 0, 0, 0, 0),
      requires: ['dwelling_1'],
      creatureId: tierCreatures[2],
    },
    dwelling_4: {
      id: 'dwelling_4',
      name: dNames[3],
      category: 'dwelling',
      description: `Recruta ${CREATURES[tierCreatures[3]].name} (${CREATURES[tierCreatures[3]].growth}/sem).`,
      cost: cost(2000, 5, 5),
      requires: ['dwelling_2'],
      creatureId: tierCreatures[3],
    },
    dwelling_5: {
      id: 'dwelling_5',
      name: dNames[4],
      category: 'dwelling',
      description: `Recruta ${CREATURES[tierCreatures[4]].name} (${CREATURES[tierCreatures[4]].growth}/sem).`,
      cost: cost(3000, 5, 5, 2, 2, 2, 2),
      requires: ['dwelling_3', 'mage_guild'],
      creatureId: tierCreatures[4],
    },
    dwelling_6: {
      id: 'dwelling_6',
      name: dNames[5],
      category: 'dwelling',
      description: `Recruta ${CREATURES[tierCreatures[5]].name} (${CREATURES[tierCreatures[5]].growth}/sem).`,
      cost: cost(5000, 10, 10),
      requires: ['dwelling_4'],
      creatureId: tierCreatures[5],
    },
    dwelling_7: {
      id: 'dwelling_7',
      name: dNames[6],
      category: 'dwelling',
      description: `Recruta ${CREATURES[tierCreatures[6]].name} (${CREATURES[tierCreatures[6]].growth}/sem).`,
      cost: cost(12000, 10, 10, 4, 4, 4, 4),
      requires: ['dwelling_5', 'dwelling_6', 'citadel'],
      creatureId: tierCreatures[6],
    },
  };
}

const MASC_A_WORDS = new Set(['fantasma', 'druida', 'guarda', 'sentinela', 'nômada', 'nomada', 'patriarca', 'monarca', 'profeta', 'alquimista']);

function isLikelyFeminineCreatureName(name: string): boolean {
  const firstWord = name.trim().split(/\s+/)[0]?.toLowerCase() || '';
  if (!firstWord || MASC_A_WORDS.has(firstWord)) return false;
  if (firstWord === 'morte' || firstWord === 'fênix' || firstWord === 'fenix' || firstWord === 'esfinge' || firstWord === 'sirene') {
    return true;
  }
  return firstWord.endsWith('a') || firstWord.endsWith('ã');
}

export function getUpgradedCreatureName(base: CreatureDef): string {
  const fem = isLikelyFeminineCreatureName(base.name);
  const suffixMap: Record<number, string> = {
    1: fem ? 'Veterana' : 'Veterano',
    2: fem ? 'Guardiã' : 'Guardião',
    3: 'Real',
    4: 'de Elite',
    5: fem ? 'Soberana' : 'Soberano',
    6: 'Imperial',
    7: fem ? 'Suprema' : 'Supremo',
  };
  const suffix = suffixMap[base.tier] || (fem ? 'Evoluída' : 'Evoluído');
  return `${base.name} ${suffix}`;
}

export function getCreatureEffectiveDef(creatureId: string, upgraded?: boolean): CreatureDef {
  const base = CREATURES[creatureId];
  if (!base || !upgraded) return base;

  const hpBonus = Math.max(3, Math.round(base.hp * 0.25));
  const minDmgBonus = Math.max(1, Math.round(base.minDamage * 0.25));
  const maxDmgBonus = Math.max(1, Math.round(base.maxDamage * 0.25));
  const atkBonus = base.tier >= 5 ? 3 : 2;
  const defBonus = base.tier >= 5 ? 3 : 2;
  const spdBonus = base.tier >= 7 ? 2 : 1;
  const goldUpgradeDelta = Math.max(15, Math.round(base.cost.gold * 0.3));

  return {
    ...base,
    name: getUpgradedCreatureName(base),
    attack: base.attack + atkBonus,
    defense: base.defense + defBonus,
    minDamage: base.minDamage + minDmgBonus,
    maxDamage: base.maxDamage + maxDmgBonus,
    hp: base.hp + hpBonus,
    speed: base.speed + spdBonus,
    shots: base.shots ? base.shots + (base.shots < 24 ? 4 : 0) : undefined,
    cost: {
      ...base.cost,
      gold: base.cost.gold + goldUpgradeDelta,
    },
  };
}

export function getDwellingUpgradeCost(faction: FactionId, tier: number): Resources {
  const buildingId = `dwelling_${Math.min(7, Math.max(1, tier))}` as BuildingId;
  const baseCost = getFactionBuildings(faction)[buildingId]?.cost || cost(1000, 5, 5);
  const scale = 0.7;
  return {
    gold: Math.max(300, Math.round((baseCost.gold * scale) / 50) * 50),
    wood: baseCost.wood > 0 ? Math.max(2, Math.round(baseCost.wood * 0.6)) : tier >= 2 ? 2 : 0,
    ore: baseCost.ore > 0 ? Math.max(2, Math.round(baseCost.ore * 0.6)) : tier >= 2 ? 2 : 0,
    mercury: baseCost.mercury > 0 ? Math.max(1, Math.round(baseCost.mercury * 0.5)) : tier === 5 ? 2 : 0,
    sulfur: baseCost.sulfur > 0 ? Math.max(1, Math.round(baseCost.sulfur * 0.5)) : tier === 6 ? 2 : 0,
    crystal: baseCost.crystal > 0 ? Math.max(1, Math.round(baseCost.crystal * 0.5)) : tier === 4 ? 2 : 0,
    gems: baseCost.gems > 0 ? Math.max(1, Math.round(baseCost.gems * 0.5)) : tier === 7 ? 3 : 0,
  };
}

export function getCreatureUpgradeCost(creatureId: string, count: number): number {
  const base = CREATURES[creatureId];
  if (!base || count <= 0) return 0;
  const perUnit = Math.max(15, Math.round(base.cost.gold * 0.3));
  return perUnit * count;
}

export function isDwellingTierUpgraded(castle: Castle, tier: number): boolean {
  return Boolean(castle.upgradedDwellings?.includes(tier));
}

export const SPELLS: Record<SpellId, SpellDef> = {
  magic_arrow: {
    id: 'magic_arrow',
    name: 'Seta Mágica',
    level: 1,
    manaCost: 5,
    school: 'damage',
    element: 'terra',
    description: 'Projétil místico certeiro contra uma tropa inimiga.',
    powerMultiplier: 14,
  },
  bless: {
    id: 'bless',
    name: 'Bênção',
    level: 1,
    manaCost: 5,
    school: 'buff',
    element: 'agua',
    description: 'Faz a tropa aliada sempre causar dano máximo (+35%).',
    powerMultiplier: 3,
  },
  curse: {
    id: 'curse',
    name: 'Maldição',
    level: 1,
    manaCost: 5,
    school: 'debuff',
    element: 'fogo',
    description: 'Reduz em 35% o dano causado por uma tropa inimiga.',
    powerMultiplier: 3,
  },
  haste: {
    id: 'haste',
    name: 'Aceleração',
    level: 1,
    manaCost: 6,
    school: 'buff',
    element: 'ar',
    description: 'Aumenta a velocidade da tropa aliada em +3 hexágonos.',
    powerMultiplier: 3,
  },
  shield: {
    id: 'shield',
    name: 'Escudo Arcano',
    level: 1,
    manaCost: 5,
    school: 'buff',
    element: 'terra',
    description: 'Reduz em 30% o dano físico recebido pela tropa aliada.',
    powerMultiplier: 3,
  },
  slow: {
    id: 'slow',
    name: 'Lentidão',
    level: 1,
    manaCost: 6,
    school: 'debuff',
    element: 'terra',
    description: 'Reduz pela metade a velocidade da tropa inimiga.',
    powerMultiplier: 3,
  },
  cure: {
    id: 'cure',
    name: 'Cura',
    level: 1,
    manaCost: 6,
    school: 'heal',
    element: 'agua',
    description: 'Restaura pontos de vida de uma tropa aliada e remove lentidão.',
    powerMultiplier: 22,
  },
  stone_skin: {
    id: 'stone_skin',
    name: 'Pele de Pedra',
    level: 1,
    manaCost: 5,
    school: 'buff',
    element: 'terra',
    description: 'Aumenta drasticamente a resistência física da tropa (+25% defesa extra).',
    powerMultiplier: 3,
  },
  lightning: {
    id: 'lightning',
    name: 'Relâmpago',
    level: 2,
    manaCost: 10,
    school: 'damage',
    element: 'ar',
    description: 'Fulmina uma unidade inimiga com um raio celeste.',
    powerMultiplier: 28,
  },
  fireball: {
    id: 'fireball',
    name: 'Bola de Fogo',
    level: 3,
    manaCost: 15,
    school: 'damage',
    element: 'fogo',
    description: 'Explosão em área que incendeia o hexágono alvo e adjacentes.',
    powerMultiplier: 22,
  },
  chain_lightning: {
    id: 'chain_lightning',
    name: 'Relâmpago em Cadeia',
    level: 4,
    manaCost: 24,
    school: 'damage',
    element: 'ar',
    description: 'Atinge o alvo e salta para até 2 inimigos próximos causando dano decrescente.',
    powerMultiplier: 32,
  },
  resurrection: {
    id: 'resurrection',
    name: 'Ressurreição',
    level: 4,
    manaCost: 20,
    school: 'heal',
    element: 'terra',
    description: 'Revive criaturas caídas de uma tropa aliada durante a batalha.',
    powerMultiplier: 40,
  },
  mass_haste: {
    id: 'mass_haste',
    name: 'Aceleração em Massa',
    level: 4,
    manaCost: 14,
    school: 'buff',
    element: 'ar',
    description: 'Aumenta em +3 a velocidade de todas as tropas aliadas no campo de batalha.',
    powerMultiplier: 3,
  },
  meteor_shower: {
    id: 'meteor_shower',
    name: 'Chuva de Meteoros',
    level: 4,
    manaCost: 18,
    school: 'damage',
    element: 'terra',
    description: 'Meteoros flamejantes atingem o alvo e todas as tropas adjacentes com dano devastador.',
    powerMultiplier: 34,
  },
  implosion: {
    id: 'implosion',
    name: 'Implosão',
    level: 5,
    manaCost: 25,
    school: 'damage',
    element: 'terra',
    description: 'Colapso gravitacional catastrófico que esmaga uma única tropa inimiga.',
    powerMultiplier: 65,
  },
  armageddon: {
    id: 'armageddon',
    name: 'Armagedom',
    level: 4,
    manaCost: 24,
    school: 'damage',
    element: 'fogo',
    description: 'Cataclismo apocalíptico que queima todas as tropas no campo de batalha.',
    powerMultiplier: 30,
  },
};

export interface SpellEffectInfo {
  label: string;
  shortLabel: string;
  tone: 'damage' | 'heal' | 'buff' | 'debuff';
  primaryValue?: number;
  chainValues?: [number, number, number];
}

/**
 * Exact preview of what a spell will deal/heal/apply using the server formula:
 * damage/heal = powerMultiplier * max(1, spellPower).
 */
export function getSpellEffectInfo(spellId: SpellId, spellPower: number): SpellEffectInfo {
  const sp = SPELLS[spellId];
  const power = Math.max(1, spellPower);
  const base = sp.powerMultiplier * power;

  switch (spellId) {
    case 'magic_arrow':
    case 'lightning':
      return {
        label: `Dano: ${base}`,
        shortLabel: `${base} dano`,
        tone: 'damage',
        primaryValue: base,
      };
    case 'fireball':
      return {
        label: `Dano em área: ${base}`,
        shortLabel: `${base} área`,
        tone: 'damage',
        primaryValue: base,
      };
    case 'chain_lightning': {
      const h2 = Math.round(base * 0.6);
      const h3 = Math.round(base * 0.36);
      return {
        label: `Dano: ${base} / ${h2} / ${h3}`,
        shortLabel: `${base}/${h2}/${h3}`,
        tone: 'damage',
        primaryValue: base,
        chainValues: [base, h2, h3],
      };
    }
    case 'cure':
      return {
        label: `Cura: +${base} PV`,
        shortLabel: `+${base} PV`,
        tone: 'heal',
        primaryValue: base,
      };
    case 'resurrection':
      return {
        label: `Revive: +${base} PV`,
        shortLabel: `+${base} PV`,
        tone: 'heal',
        primaryValue: base,
      };
    case 'bless':
      return { label: '+35% Dano (3 turnos)', shortLabel: '+35% dano', tone: 'buff' };
    case 'curse':
      return { label: '−35% Dano (3 turnos)', shortLabel: '−35% dano', tone: 'debuff' };
    case 'haste':
      return { label: '+3 Velocidade (3t)', shortLabel: '+3 vel', tone: 'buff' };
    case 'slow':
      return { label: '−50% Velocidade (3t)', shortLabel: '−50% vel', tone: 'debuff' };
    case 'shield':
      return { label: '−30% Dano físico (3t)', shortLabel: '−30% rec.', tone: 'buff' };
    case 'stone_skin':
      return { label: '+25% Defesa (3t)', shortLabel: '+25% def', tone: 'buff' };
    case 'mass_haste':
      return { label: '+3 Vel. (todos aliados)', shortLabel: 'Todos +3 vel', tone: 'buff' };
    case 'meteor_shower':
      return {
        label: `Dano em área: ${base}`,
        shortLabel: `${base} área`,
        tone: 'damage',
        primaryValue: base,
      };
    case 'implosion':
      return {
        label: `Dano massivo: ${base}`,
        shortLabel: `${base} dano`,
        tone: 'damage',
        primaryValue: base,
      };
    case 'armageddon':
      return {
        label: `Dano global: ${base}`,
        shortLabel: `${base} global`,
        tone: 'damage',
        primaryValue: base,
      };
  }
}

export const ADVENTURE_SPELLS: import('./gameTypes').AdventureSpellDef[] = [
  {
    id: 'view_air',
    name: 'Visão Arcana',
    level: 1,
    manaCost: 4,
    element: 'ar',
    description: 'Revela a névoa de guerra num amplo raio ao redor do herói (raio 12).',
    requiresTarget: 'none',
  },
  {
    id: 'haste_march',
    name: 'Marcha Forçada',
    level: 2,
    manaCost: 6,
    element: 'ar',
    description: 'Concede +6 pontos de movimento imediatos ao herói hoje.',
    requiresTarget: 'none',
  },
  {
    id: 'town_portal',
    name: 'Portal da Cidade',
    level: 4,
    manaCost: 16,
    element: 'terra',
    description: 'Transporta o herói diretamente para a entrada de qualquer castelo seu.',
    requiresTarget: 'castle',
  },
  {
    id: 'fly',
    name: 'Voo',
    level: 5,
    manaCost: 20,
    element: 'ar',
    description: 'Permite voar sobre florestas, montanhas e água para um hexágono visível (até 8).',
    requiresTarget: 'hex',
    maxRange: 8,
  },
  {
    id: 'dimension_door',
    name: 'Teleporte Dimensional',
    level: 5,
    manaCost: 25,
    element: 'ar',
    description: 'Teleporta o herói instantaneamente para um hexágono explorado livre (até 12).',
    requiresTarget: 'hex',
    maxRange: 12,
  },
];

export const DIFFICULTY_META: Record<
  import('./gameTypes').GameDifficulty,
  {
    label: string;
    shortLabel: string;
    description: string;
    aiResourceMult: number;
    aiDailyGoldBonus: number;
    aiDailyRareBonus: number;
    aiMaxHeroes: number;
    aiAggressionRatio: number; // min power ratio (ai / enemy) required to attack
    aiActionsPerHero: number;
    badgeClass: string;
  }
> = {
  easy: {
    label: 'Fácil',
    shortLabel: 'Fácil',
    description: 'IA cautelosa, recursos reduzidos e avanço lento.',
    aiResourceMult: 0.7,
    aiDailyGoldBonus: 0,
    aiDailyRareBonus: 0,
    aiMaxHeroes: 1,
    aiAggressionRatio: 1.45,
    aiActionsPerHero: 1,
    badgeClass: 'bg-emerald-900/80 border-emerald-500/60 text-emerald-200',
  },
  normal: {
    label: 'Médio',
    shortLabel: 'Médio',
    description: 'Equilíbrio justo entre economia, expansão e combate.',
    aiResourceMult: 1.0,
    aiDailyGoldBonus: 0,
    aiDailyRareBonus: 0,
    aiMaxHeroes: 2,
    aiAggressionRatio: 1.1,
    aiActionsPerHero: 2,
    badgeClass: 'bg-sky-900/80 border-sky-500/60 text-sky-200',
  },
  hard: {
    label: 'Difícil',
    shortLabel: 'Difícil',
    description: 'IA agressiva, bônus diário de ouro e múltiplos heróis ativos.',
    aiResourceMult: 1.5,
    aiDailyGoldBonus: 600,
    aiDailyRareBonus: 0,
    aiMaxHeroes: 3,
    aiAggressionRatio: 0.9,
    aiActionsPerHero: 3,
    badgeClass: 'bg-amber-900/85 border-amber-500/60 text-amber-200',
  },
  super_hard: {
    label: 'Super Difícil',
    shortLabel: 'Super Difícil',
    description: 'IA implacável com forte economia, Guilda Nv.5 e ofensivas constantes.',
    aiResourceMult: 2.2,
    aiDailyGoldBonus: 1400,
    aiDailyRareBonus: 1,
    aiMaxHeroes: 5,
    aiAggressionRatio: 0.72,
    aiActionsPerHero: 4,
    badgeClass: 'bg-red-950/90 border-red-500/70 text-red-200',
  },
};

export const WEEK_ANNOUNCEMENTS = [
  'Os astrólogos proclamam a Semana do Esquilo. Todos os nascimentos permanecem normais.',
  'Os astrólogos proclamam a Semana do Grifo. A produção de tropas é fortalecida!',
  'Os astrólogos proclamam a Semana do Ouro. Que as minas do reino prosperem!',
  'Os astrólogos proclamam a Semana da Espada. Heróis marcham com coragem renovada!',
];

const NORMAL_WEEK_NAMES = [
  'do Esquilo',
  'do Grilo',
  'da Libélula',
  'da Coruja',
  'do Coelho',
  'do Besouro',
  'do Vaga-lume',
  'do Pardal',
  'da Raposa',
  'do Gavião',
];

const PLAGUE_WEEK_NAMES = [
  'Peste Cinzenta',
  'Morte Negra',
  'Febre dos Ossos',
  'Névoa Rubra',
  'Sopro Podre',
  'Praga de Deyja',
];

const DOUBLE_POP_WEEK_NAMES = [
  'Abundância',
  'Fecundidade',
  'Colheita Dourada',
  'Ascensão',
  'Maré Viva',
  'Reino Fértil',
];

const PROSPERITY_WEEK_NAMES = [
  'Fortuna Real',
  'Mercadores',
  'Safra de Ouro',
  'Riqueza Antiga',
  'Tributos Plenos',
];

export function rollWeeklyEvent(
  month: number,
  week: number,
  rollSeed: number
): WeeklyEventState {
  const s = Math.abs(Math.floor(rollSeed)) + month * 7919 + week * 104729;
  const pick = <T,>(arr: T[], salt: number): T =>
    arr[(s + salt * 31) % arr.length];
  const roll = s % 100;

  if (roll < 32) {
    const allCreatures = Object.values(CREATURES).filter((c) => c.growth > 0 && c.tier <= 6);
    const chosen = pick(allCreatures, 7);
    return {
      kind: 'creature_double',
      title: `Semana de ${chosen.name}`,
      subtitle: 'Produção Dobrada',
      description: `Os astrólogos proclamam a Semana de ${chosen.name}! Todos os castelos (jogadores e IA) com esse covil produzem o dobro de ${chosen.name} nesta semana.`,
      creatureId: chosen.id,
      creatureName: chosen.name,
      growthMultiplier: 1,
      flavorName: chosen.name,
      week,
      month,
    };
  }

  if (roll < 52) {
    const flavor = pick(DOUBLE_POP_WEEK_NAMES, 13);
    return {
      kind: 'double_population',
      title: `Semana da ${flavor}`,
      subtitle: 'População em Dobro',
      description: `Os astrólogos proclamam a Semana da ${flavor}! Todas as cidades do reino (jogadores e IA) produzem o dobro de todas as tropas nesta semana.`,
      growthMultiplier: 2,
      flavorName: flavor,
      week,
      month,
    };
  }

  if (roll < 67) {
    const flavor = pick(PLAGUE_WEEK_NAMES, 19);
    return {
      kind: 'plague',
      title: `Semana da Praga — ${flavor}`,
      subtitle: 'Praga!',
      description: `Os astrólogos lamentam a Semana da Praga (${flavor})! Toda a produção de exércitos disponível para compra nas cidades (jogadores e IA) é perdida nesta semana.`,
      growthMultiplier: 0,
      flavorName: flavor,
      week,
      month,
    };
  }

  if (roll < 80) {
    const flavor = pick(PROSPERITY_WEEK_NAMES, 29);
    const goldBonus = 1500;
    return {
      kind: 'prosperity',
      title: `Semana da ${flavor}`,
      subtitle: 'Prosperidade Real',
      description: `Os astrólogos proclamam a Semana da ${flavor}! A população cresce normalmente e todos os reinos (jogadores e IA) recebem +${goldBonus.toLocaleString('pt-BR')} Ouro.`,
      growthMultiplier: 1,
      goldBonus,
      flavorName: flavor,
      week,
      month,
    };
  }

  const flavor = pick(NORMAL_WEEK_NAMES, 37);
  return {
    kind: 'normal',
    title: `Semana ${flavor}`,
    subtitle: 'Produção Normal',
    description: `Os astrólogos proclamam a Semana ${flavor}. Todos os nascimentos e recrutamentos permanecem normais neste período.`,
    growthMultiplier: 1,
    flavorName: flavor,
    week,
    month,
  };
}

function createGridTiles(
  width: number,
  height: number,
  painter: (q: number, r: number) => TerrainType
): HexTile[] {
  const tiles: HexTile[] = [];
  for (let r = 0; r < height; r++) {
    for (let q = 0; q < width; q++) {
      tiles.push({ q, r, terrain: painter(q, r) });
    }
  }
  return tiles;
}

// Classic 18×12 maps removed per user request — all scenarios now live in SCENARIO_CATALOG (120×120 to 600×600).
export const BUILT_IN_MAPS: CustomMapDefinition[] = [];

export function createBlankCustomMap(name: string, width: number, height: number): CustomMapDefinition {
  const tiles = createGridTiles(width, height, () => 'grass');
  return {
    id: `custom_${Date.now()}`,
    name,
    description: 'Mapa tático customizado criado no Editor.',
    width,
    height,
    tiles,
    castles: [
      { id: 'c_p1', name: 'Steadwick', faction: 'order', ownerSlot: 0, q: 1, r: Math.floor(height / 2) },
      { id: 'c_p2', name: 'Deyja Keep', faction: 'necropolis', ownerSlot: 1, q: width - 2, r: Math.floor(height / 2) },
    ],
    heroSpawns: [
      { ownerSlot: 0, name: 'Comandante J1', faction: 'order', q: 2, r: Math.floor(height / 2) },
      { ownerSlot: 1, name: 'Comandante J2', faction: 'necropolis', q: width - 3, r: Math.floor(height / 2) },
    ],
    objects: [],
    createdAt: new Date().toISOString(),
  };
}

export type MapSizePresetId = 'small' | 'medium' | 'large' | 'super';

export interface MapSizePreset {
  id: MapSizePresetId;
  label: string;
  width: number;
  height: number;
  description: string;
}

export const MAP_SIZE_PRESETS: MapSizePreset[] = [
  {
    id: 'small',
    label: 'Pequeno',
    width: 120,
    height: 120,
    description: '120×120 · Escaramuça tática com desfiladeiros, rios e rotas sinuosas',
  },
  {
    id: 'medium',
    label: 'Médio',
    width: 250,
    height: 250,
    description: '250×250 · Campanha equilibrada com cordilheiras e cidadelas centrais',
  },
  {
    id: 'large',
    label: 'Grande',
    width: 400,
    height: 400,
    description: '400×400 · Grande reino com múltiplas fronteiras, lagos e fortalezas',
  },
  {
    id: 'super',
    label: 'Super Grande',
    width: 600,
    height: 600,
    description: '600×600 · Continente épico com vastos corredores e barreiras naturais',
  },
];

export type ScenarioTheme =
  | 'mountain_pass'
  | 'swamp_basin'
  | 'desert_oasis'
  | 'twin_rivers'
  | 'forest_maze';

export interface ScenarioCatalogEntry {
  id: string;
  name: string;
  sizeId: MapSizePresetId;
  width: number;
  height: number;
  theme: ScenarioTheme;
  themeLabel: string;
  seed: number;
  castlesCount: number;
  description: string;
}

export const SCENARIO_CATALOG: ScenarioCatalogEntry[] = [
  // PEQUENO (120×120) — 3 Mapas
  {
    id: 'scn_s_muralhas',
    name: 'Passo das Muralhas',
    sizeId: 'small',
    width: 120,
    height: 120,
    theme: 'mountain_pass',
    themeLabel: 'Cordilheiras & Desfiladeiros',
    seed: 1201,
    castlesCount: 4,
    description: 'Cadeias rochosas dividem o vale em desfiladeiros estreitos com passagens guardadas e minas raras.',
  },
  {
    id: 'scn_s_deyja',
    name: 'Pântanos de Deyja',
    sizeId: 'small',
    width: 120,
    height: 120,
    theme: 'swamp_basin',
    themeLabel: 'Brejos & Bosques Densos',
    seed: 1202,
    castlesCount: 4,
    description: 'Terras úmidas repletas de trilhas sinuosas, arbustos densos, pontes de pedra e ruínas antigas.',
  },
  {
    id: 'scn_s_dunas',
    name: 'Dunas de Bracada',
    sizeId: 'small',
    width: 120,
    height: 120,
    theme: 'desert_oasis',
    themeLabel: 'Deserto & Oásis',
    seed: 1203,
    castlesCount: 4,
    description: 'Deserto dourado com oásis centrais cercados por barreiras de pedra, baús e artefatos disputados.',
  },

  // MÉDIO (250×250) — 3 Mapas
  {
    id: 'scn_m_dois_rios',
    name: 'Vale dos Dois Rios',
    sizeId: 'medium',
    width: 250,
    height: 250,
    theme: 'twin_rivers',
    themeLabel: 'Dois Rios & Pontes',
    seed: 2501,
    castlesCount: 6,
    description: 'Dois grandes rios cortam o reino inteiro obrigando cercos táticos em pontes e vaus estratégicos.',
  },
  {
    id: 'scn_m_fronteira',
    name: 'Fronteira Selvagem',
    sizeId: 'medium',
    width: 250,
    height: 250,
    theme: 'forest_maze',
    themeLabel: 'Labirinto Florestal',
    seed: 2502,
    castlesCount: 6,
    description: 'Muralhas vivas de pinheiros criam clareiras conectadas por estradas curvas e guardiões neutros.',
  },
  {
    id: 'scn_m_obeliscos',
    name: 'Sertão dos Obeliscos',
    sizeId: 'medium',
    width: 250,
    height: 250,
    theme: 'desert_oasis',
    themeLabel: 'Cânions & Relíquias',
    seed: 2503,
    castlesCount: 6,
    description: 'Planícies áridas com espinhaços montanhosos, ruínas de mármore e fortalezas neutras nos oásis.',
  },

  // GRANDE (400×400) — 3 Mapas
  {
    id: 'scn_l_imperio',
    name: 'Império Fragmentado',
    sizeId: 'large',
    width: 400,
    height: 400,
    theme: 'mountain_pass',
    themeLabel: 'Províncias Montanhosas',
    seed: 4001,
    castlesCount: 8,
    description: 'Quatro vastas províncias separadas por cordilheiras altas com estradas reais e oito cidadelas.',
  },
  {
    id: 'scn_l_sombras',
    name: 'Bacia das Sombras',
    sizeId: 'large',
    width: 400,
    height: 400,
    theme: 'swamp_basin',
    themeLabel: 'Pântanos & Rios',
    seed: 4002,
    castlesCount: 8,
    description: 'Região pantanosa imensa com meandros de rios, brejos traiçoeiros e rotas secretas para o centro.',
  },
  {
    id: 'scn_l_corredores',
    name: 'Corredores de Erathia',
    sizeId: 'large',
    width: 400,
    height: 400,
    theme: 'forest_maze',
    themeLabel: 'Bosques & Muralhas',
    seed: 4003,
    castlesCount: 8,
    description: 'Grandes corredores naturais de florestas fechadas e rochedos que premiam exploração planejada.',
  },

  // SUPER GRANDE (600×600) — 3 Mapas
  {
    id: 'scn_xl_antagarich',
    name: 'Continente de Antagarich',
    sizeId: 'super',
    width: 600,
    height: 600,
    theme: 'twin_rivers',
    themeLabel: 'Continente Épico',
    seed: 6001,
    castlesCount: 8,
    description: 'Mapa colossal com múltiplos rios, cordilheiras continentais, florestas antigas e vastos tesouros.',
  },
  {
    id: 'scn_xl_esquecidas',
    name: 'Terras Esquecidas',
    sizeId: 'super',
    width: 600,
    height: 600,
    theme: 'desert_oasis',
    themeLabel: 'Império das Dunas',
    seed: 6002,
    castlesCount: 8,
    description: 'Um oceano de dunas, cânions e ruínas perdidas exigindo longas expedições entre oásis fortificados.',
  },
  {
    id: 'scn_xl_trevas',
    name: 'Coração das Trevas',
    sizeId: 'super',
    width: 600,
    height: 600,
    theme: 'swamp_basin',
    themeLabel: 'Fronteira Sombria',
    seed: 6003,
    castlesCount: 8,
    description: 'Fronteira gigantesca de pântanos fechados, florestas densas e passagens guardadas por hordas.',
  },
];

function hash2D(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise(x: number, y: number, scale: number, seed: number): number {
  const sx = x / scale;
  const sy = y / scale;
  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  const fx = sx - x0;
  const fy = sy - y0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2D(x0, y0, seed);
  const b = hash2D(x0 + 1, y0, seed);
  const c = hash2D(x0, y0 + 1, seed);
  const d = hash2D(x0 + 1, y0 + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/**
 * Gera mapas estratégicos de grande porte (120×120 até 600×600) com:
 * - Cordilheiras, rios e bosques no INTERIOR criando barreiras e caminhos que precisam ser contornados
 * - Estradas de pedra contornando os obstáculos naturais e ligando as cidadelas
 * - Minas, recursos, baús, estruturas semanais, relíquias e guardiões distribuídos pelo reino
 */
export function generateStrategicMap(
  sizeId: MapSizePresetId,
  customName?: string,
  seed = 1337,
  theme: ScenarioTheme = 'mountain_pass'
): CustomMapDefinition {
  const preset = MAP_SIZE_PRESETS.find((p) => p.id === sizeId) || MAP_SIZE_PRESETS[0];
  const width = preset.width;
  const height = preset.height;
  const total = width * height;

  const tiles: HexTile[] = new Array(total);
  const invW = 1 / width;
  const invH = 1 / height;

  // Odd-r hex neighbor offsets (must stay synced with hexMath.ts)
  const evenDirs: [number, number][] = [
    [1, 0],
    [0, -1],
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, 1],
  ];
  const oddDirs: [number, number][] = [
    [1, 0],
    [1, -1],
    [0, -1],
    [-1, 0],
    [0, 1],
    [1, 1],
  ];

  // Clamp ridge half-thickness in normalized coordinates so ridges are always solid 2..4 hexes wide
  const tileUnit = Math.min(invW, invH);
  const spineHalfWidth = Math.max(tileUnit * 2.1, Math.min(tileUnit * 3.8, theme === 'mountain_pass' ? 0.025 : 0.019));
  const spurHalfWidth = Math.max(tileUnit * 1.9, Math.min(tileUnit * 3.2, theme === 'mountain_pass' ? 0.022 : 0.017));

  for (let r = 0; r < height; r++) {
    const ny = r * invH;
    const rowOffset = r * width;
    for (let q = 0; q < width; q++) {
      const nx = q * invW;
      let terrain: TerrainType = 'grass';

      // Thin natural ocean rim so interior stays rich and playable
      const edgeDist = Math.min(q, r, width - 1 - q, height - 1 - r);
      const coastNoise = smoothNoise(q, r, 11, seed + 5) * 2.4;
      if (edgeDist < coastNoise) {
        terrain = 'water';
      } else {
        const nMacro = smoothNoise(q, r, 26, seed + 11);
        const nRidge = smoothNoise(q, r, 20, seed + 29);
        const nBelt2 = smoothNoise(q, r, 16, seed + 61);
        const nGrove = smoothNoise(q, r, 11, seed + 73);
        const nDetail = smoothNoise(q, r, 7, seed + 47);

        // Theme-specific dominant biomes
        if (theme === 'desert_oasis') {
          terrain = nMacro > 0.25 ? 'sand' : 'grass';
          if (ny > 0.72 && nDetail > 0.65) terrain = 'swamp';
        } else if (theme === 'swamp_basin') {
          terrain = nMacro > 0.34 ? 'swamp' : 'grass';
          if (ny < 0.22 && nMacro < 0.42) terrain = 'sand';
        } else if (theme === 'forest_maze') {
          terrain = nMacro > 0.76 && nx > 0.42 && nx < 0.85 ? 'sand' : 'grass';
        } else {
          if (ny < 0.34 + (nMacro - 0.5) * 0.22 && nx > 0.4 && nx < 0.88) {
            terrain = 'sand';
          } else if (ny > 0.64 + (nMacro - 0.5) * 0.22 && nx > 0.14 && nx < 0.6) {
            terrain = 'swamp';
          }
        }

        // 1. Curved interior mountain spine dividing West/East with deliberate pass openings
        const spineX = 0.5 + Math.sin(ny * Math.PI * 2.6 + seed * 0.01) * 0.09;
        const distSpine = Math.abs(nx - spineX);
        const isPass =
          Math.abs(ny - 0.24) < 0.04 ||
          Math.abs(ny - 0.5) < 0.046 ||
          Math.abs(ny - 0.78) < 0.04;
        if (!isPass && distSpine < spineHalfWidth + (nDetail - 0.5) * tileUnit * 0.9 && ny > 0.08 && ny < 0.92) {
          terrain = 'mountain';
        }

        // 2. Cohesive diagonal mountain spurs forming natural tactical cordilheiras & chokepoints
        const ridgeBandA = Math.abs((nx - 0.27) * 1.15 + (ny - 0.34) * 0.85 + Math.sin(ny * 10 + seed) * 0.018);
        const ridgeBandB = Math.abs((nx - 0.73) * 1.1 + (ny - 0.66) * 0.9 + Math.cos(ny * 10 + seed) * 0.018);
        const ridgeBandC = Math.abs((nx - 0.72) * 1.0 - (ny - 0.29) * 0.95 + Math.sin(nx * 11 + seed) * 0.016);
        const ridgeBandD = Math.abs((nx - 0.28) * 1.05 - (ny - 0.71) * 0.9 + Math.cos(nx * 11 + seed) * 0.016);
        const gapA = Math.abs(nx - 0.29) < 0.042 && Math.abs(ny - 0.33) < 0.045;
        const gapB = Math.abs(nx - 0.71) < 0.042 && Math.abs(ny - 0.67) < 0.045;
        const gapC = Math.abs(nx - 0.7) < 0.042 && Math.abs(ny - 0.3) < 0.045;
        const gapD = Math.abs(nx - 0.3) < 0.042 && Math.abs(ny - 0.7) < 0.045;
        const spurEdgeWobble = (nDetail - 0.5) * tileUnit * 0.7;

        const onSpurA =
          ridgeBandA < spurHalfWidth + spurEdgeWobble && nx > 0.12 && nx < 0.42 && ny > 0.16 && ny < 0.52 && !gapA;
        const onSpurB =
          ridgeBandB < spurHalfWidth + spurEdgeWobble && nx > 0.58 && nx < 0.88 && ny > 0.48 && ny < 0.84 && !gapB;
        const onSpurC =
          theme !== 'forest_maze' &&
          ridgeBandC < spurHalfWidth * 0.92 + spurEdgeWobble &&
          nx > 0.58 &&
          nx < 0.86 &&
          ny > 0.15 &&
          ny < 0.41 &&
          !gapC;
        const onSpurD =
          theme !== 'forest_maze' &&
          ridgeBandD < spurHalfWidth * 0.92 + spurEdgeWobble &&
          nx > 0.14 &&
          nx < 0.42 &&
          ny > 0.59 &&
          ny < 0.85 &&
          !gapD;

        if (terrain !== 'mountain' && (onSpurA || onSpurB || onSpurC || onSpurD)) {
          terrain = 'mountain';
        }

        // 3. Winding interior river(s) with bridges/fords
        const riverY = 0.52 + Math.sin(nx * Math.PI * 3.1 + seed * 0.02) * 0.16;
        const distRiver = Math.abs(ny - riverY);
        const isBridge =
          Math.abs(nx - 0.25) < 0.026 ||
          Math.abs(nx - 0.5) < 0.029 ||
          Math.abs(nx - 0.75) < 0.026;
        if (
          terrain !== 'mountain' &&
          !isBridge &&
          distRiver < (theme === 'twin_rivers' ? 0.016 : 0.011) + (nDetail - 0.5) * 0.005 &&
          nx > 0.09 &&
          nx < 0.91
        ) {
          terrain = 'water';
        }

        if (theme === 'twin_rivers') {
          const river2X = 0.32 + Math.cos(ny * Math.PI * 2.4 + 0.6) * 0.12;
          const distR2 = Math.abs(nx - river2X);
          const isBridge2 =
            Math.abs(ny - 0.26) < 0.028 ||
            Math.abs(ny - 0.5) < 0.03 ||
            Math.abs(ny - 0.76) < 0.028;
          if (
            terrain !== 'mountain' &&
            !isBridge2 &&
            distR2 < 0.013 &&
            ny > 0.08 &&
            ny < 0.92
          ) {
            terrain = 'water';
          }
        }

        // 4. Dense structured forest walls, cross-groves & woodland massifs to break up open plains
        if (terrain !== 'mountain' && terrain !== 'water') {
          const wobble = (nDetail - 0.5) * 0.032;
          const nCross = smoothNoise(q, r, 13, seed + 137);
          const ridgeDistA = Math.abs(nRidge - 0.5);
          const ridgeDistB = Math.abs(nBelt2 - 0.5);
          const ridgeDistC = Math.abs(nCross - 0.5);
          const beltWidth =
            theme === 'forest_maze'
              ? 0.105
              : theme === 'swamp_basin'
              ? 0.095
              : theme === 'desert_oasis'
              ? 0.058
              : 0.088;

          // Continuous curved woodland barriers that divide plains into corridors & clearings
          const isForestWall =
            (ridgeDistA < beltWidth + wobble ||
              (theme !== 'desert_oasis' && ridgeDistB < beltWidth * 0.78 + wobble * 0.85) ||
              (theme !== 'desert_oasis' && ridgeDistC < beltWidth * 0.56 + wobble * 0.7)) &&
            terrain !== 'sand';

          // Solid regional woodland massifs & biome-authentic oasis/swamp groves
          const isGrassMassif =
            terrain === 'grass' &&
            (nMacro > (theme === 'forest_maze' ? 0.49 : 0.56) || nGrove > 0.62) &&
            nDetail > 0.2;
          const isSwampWall =
            terrain === 'swamp' &&
            (ridgeDistA < beltWidth * 0.92 + wobble || nGrove > 0.58) &&
            nDetail > 0.18;
          const isDesertOasisGrove =
            terrain === 'sand' &&
            (distRiver < 0.068 || (nGrove > 0.72 && nMacro < 0.64) || ridgeDistA < beltWidth * 0.65) &&
            nDetail > 0.28;

          if (isForestWall || isGrassMassif || isSwampWall || isDesertOasisGrove) {
            terrain = 'forest';
          }
        }
      }

      tiles[rowOffset + q] = { q, r, terrain };
    }
  }

  // Helper: fill tiny pinholes inside mountains/forests and prune ANY isolated mountain cluster < minSize
  const fillTerrainPinholes = (target: TerrainType, minNeighbors: number) => {
    const toFill: number[] = [];
    for (let r = 2; r < height - 2; r++) {
      const dirs = (r & 1) === 0 ? evenDirs : oddDirs;
      const rowOffset = r * width;
      for (let q = 2; q < width - 2; q++) {
        const idx = rowOffset + q;
        const curr = tiles[idx].terrain;
        if (curr === target || curr === 'water' || curr === 'road' || curr === 'mountain') continue;
        if (target === 'forest' && curr === 'sand') continue;
        let count = 0;
        for (let d = 0; d < 6; d++) {
          const nt = tiles[(r + dirs[d][1]) * width + (q + dirs[d][0])].terrain;
          if (nt === target) count++;
        }
        if (count >= minNeighbors) toFill.push(idx);
      }
    }
    for (let i = 0; i < toFill.length; i++) {
      tiles[toFill[i]].terrain = target;
    }
  };

  // Helper: anchor mountain ranges with natural foothill forest skirts (mountain -> forest -> plain)
  const addMountainFoothillForests = () => {
    const toForest: number[] = [];
    for (let r = 2; r < height - 2; r++) {
      const dirs = (r & 1) === 0 ? evenDirs : oddDirs;
      const rowOffset = r * width;
      for (let q = 2; q < width - 2; q++) {
        const idx = rowOffset + q;
        const curr = tiles[idx].terrain;
        if (curr !== 'grass' && curr !== 'swamp') continue;
        let mtnAdj = 0;
        for (let d = 0; d < 6; d++) {
          if (tiles[(r + dirs[d][1]) * width + (q + dirs[d][0])].terrain === 'mountain') mtnAdj++;
        }
        if (mtnAdj >= 1 && smoothNoise(q, r, 9, seed + 193) > 0.22) {
          toForest.push(idx);
        }
      }
    }
    for (let i = 0; i < toForest.length; i++) {
      tiles[toForest[i]].terrain = 'forest';
    }
  };

  // Helper: remove ANY isolated or tiny mountain fragments so mountains strictly form real cordilheiras
  const pruneSmallMountainComponents = (minSize: number) => {
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    for (let i = 0; i < total; i++) {
      if (tiles[i].terrain !== 'mountain' || visited[i]) continue;
      let head = 0;
      let tail = 0;
      queue[tail++] = i;
      visited[i] = 1;
      let sandVotes = 0;
      let swampVotes = 0;
      let forestVotes = 0;
      let grassVotes = 0;
      while (head < tail) {
        const cur = queue[head++];
        const cq = cur % width;
        const cr = (cur - cq) / width;
        const dirs = (cr & 1) === 0 ? evenDirs : oddDirs;
        for (let d = 0; d < 6; d++) {
          const nq = cq + dirs[d][0];
          const nr = cr + dirs[d][1];
          if (nq < 0 || nq >= width || nr < 0 || nr >= height) continue;
          const nIdx = nr * width + nq;
          const nt = tiles[nIdx].terrain;
          if (nt === 'mountain') {
            if (!visited[nIdx]) {
              visited[nIdx] = 1;
              queue[tail++] = nIdx;
            }
          } else if (nt === 'sand') sandVotes++;
          else if (nt === 'swamp') swampVotes++;
          else if (nt === 'forest') forestVotes++;
          else if (nt === 'grass') grassVotes++;
        }
      }
      if (tail < minSize) {
        let replacement: TerrainType = 'grass';
        if (sandVotes >= swampVotes && sandVotes >= grassVotes && sandVotes >= forestVotes) replacement = 'sand';
        else if (swampVotes >= grassVotes && swampVotes >= forestVotes) replacement = 'swamp';
        else if (forestVotes >= grassVotes + 2 && forestVotes >= 3) replacement = 'forest';
        for (let k = 0; k < tail; k++) {
          tiles[queue[k]].terrain = replacement;
        }
      }
    }
  };

  fillTerrainPinholes('mountain', 4);
  pruneSmallMountainComponents(6);
  fillTerrainPinholes('forest', 4);
  addMountainFoothillForests();
  fillTerrainPinholes('forest', 4);

  const setTile = (q: number, r: number, terrain: TerrainType) => {
    if (q < 0 || q >= width || r < 0 || r >= height) return;
    tiles[r * width + q].terrain = terrain;
  };

  const clearDisc = (cx: number, cy: number, radius: number, terrain: TerrainType = 'grass') => {
    const r2 = radius * radius;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy <= r2) {
          const tx = cx + dx;
          const ty = cy + dy;
          if (tx >= 2 && tx < width - 2 && ty >= 2 && ty < height - 2) {
            const idx = ty * width + tx;
            if (tiles[idx].terrain !== 'road') {
              tiles[idx].terrain = terrain;
            }
          }
        }
      }
    }
  };

  const areHexNeighbors = (q0: number, r0: number, q1: number, r1: number): boolean => {
    const dirs = (r0 & 1) === 0 ? evenDirs : oddDirs;
    for (let d = 0; d < 6; d++) {
      if (q0 + dirs[d][0] === q1 && r0 + dirs[d][1] === r1) return true;
    }
    return false;
  };

  const carveHexConnector = (q0: number, r0: number, q1: number, r1: number) => {
    let cq = q0;
    let cr = r0;
    let safety = 0;
    while ((cq !== q1 || cr !== r1) && safety++ < 24) {
      if (areHexNeighbors(cq, cr, q1, r1)) {
        setTile(q1, r1, 'road');
        return;
      }
      const dirs = (cr & 1) === 0 ? evenDirs : oddDirs;
      let bestQ = cq;
      let bestR = cr;
      let bestDist = Infinity;
      for (let d = 0; d < 6; d++) {
        const nq = cq + dirs[d][0];
        const nr = cr + dirs[d][1];
        if (nq < 2 || nq >= width - 2 || nr < 2 || nr >= height - 2) continue;
        const dist = (nq - q1) * (nq - q1) + (nr - r1) * (nr - r1);
        if (dist < bestDist) {
          bestDist = dist;
          bestQ = nq;
          bestR = nr;
        }
      }
      if (bestQ === cq && bestR === cr) break;
      cq = bestQ;
      cr = bestR;
      setTile(cq, cr, 'road');
    }
  };

  const carveRoad = (x0: number, y0: number, x1: number, y1: number, bend: number, narrow = false) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.max(1, Math.hypot(dx, dy));
    const px = -dy / len;
    const py = dx / len;
    let prevQ: number | null = null;
    let prevR: number | null = null;
    for (let i = 0; i <= steps; i++) {
      const t = i / Math.max(1, steps);
      const wave = Math.sin(t * Math.PI) * bend + Math.sin(t * Math.PI * 3) * (bend * 0.28);
      const rx = Math.max(2, Math.min(width - 3, Math.round(x0 + dx * t + px * wave)));
      const ry = Math.max(2, Math.min(height - 3, Math.round(y0 + dy * t + py * wave)));
      if (prevQ !== null && prevR !== null && (prevQ !== rx || prevR !== ry) && !areHexNeighbors(prevQ, prevR, rx, ry)) {
        carveHexConnector(prevQ, prevR, rx, ry);
      }
      setTile(rx, ry, 'road');
      prevQ = rx;
      prevR = ry;
      // Only widen slightly on main arterial roads; keep forest trails tight 1-hex corridors!
      if (!narrow && i % 3 === 0) {
        const dirs = (ry & 1) === 0 ? evenDirs : oddDirs;
        const [ox, oy] = dirs[i % 2 === 0 ? 0 : 5];
        const nx = rx + ox;
        const ny = ry + oy;
        if (nx >= 2 && nx < width - 2 && ny >= 2 && ny < height - 2) {
          const cell = tiles[ny * width + nx];
          if (cell.terrain === 'mountain' || cell.terrain === 'water') {
            cell.terrain = theme === 'desert_oasis' ? 'sand' : 'grass';
          }
        }
      }
    }
  };

  const p1X = Math.max(8, Math.round(width * 0.14));
  const p1Y = Math.round(height * 0.5);
  const p2X = Math.min(width - 9, Math.round(width * 0.86));
  const p2Y = Math.round(height * 0.5);
  const midX = Math.round(width * 0.5);
  const midY = Math.round(height * 0.5);
  const northX = Math.round(width * 0.5);
  const northY = Math.max(9, Math.round(height * 0.23));
  const southX = Math.round(width * 0.5);
  const southY = Math.min(height - 10, Math.round(height * 0.77));

  const homeGround: TerrainType = theme === 'desert_oasis' ? 'sand' : 'grass';
  const neutralPool: FactionId[] = [
    'order',
    'necropolis',
    'arcane',
    'rampart',
    'inferno',
    'dungeon',
    'stronghold',
    'fortress',
    'conflux',
    'cove',
    'celestial',
    'cinder',
  ];
  const pickNeutralFaction = (offset: number): FactionId => neutralPool[(seed + offset) % neutralPool.length];

  // Up to 8 starting player positions distributed symmetrically around the realm
  const spawnCoords: { q: number; r: number; hx: number; hy: number }[] = [
    { q: p1X, r: p1Y, hx: 1, hy: 0 }, // Slot 0: West
    { q: p2X, r: p2Y, hx: -1, hy: 0 }, // Slot 1: East
    { q: northX, r: Math.max(9, Math.round(height * 0.14)), hx: 0, hy: 1 }, // Slot 2: North
    { q: southX, r: Math.min(height - 10, Math.round(height * 0.86)), hx: 0, hy: -1 }, // Slot 3: South
    { q: Math.max(9, Math.round(width * 0.2)), r: Math.max(9, Math.round(height * 0.18)), hx: 1, hy: 1 }, // Slot 4: NW
    { q: Math.min(width - 10, Math.round(width * 0.8)), r: Math.min(height - 10, Math.round(height * 0.82)), hx: -1, hy: -1 }, // Slot 5: SE
    { q: Math.min(width - 10, Math.round(width * 0.8)), r: Math.max(9, Math.round(height * 0.18)), hx: -1, hy: 1 }, // Slot 6: NE
    { q: Math.max(9, Math.round(width * 0.2)), r: Math.min(height - 10, Math.round(height * 0.82)), hx: 1, hy: -1 }, // Slot 7: SW
  ];

  for (const sp of spawnCoords) {
    clearDisc(sp.q, sp.r, 6, homeGround);
  }
  clearDisc(midX, midY, 5, 'grass');
  clearDisc(northX, northY, 5, 'sand');
  clearDisc(southX, southY, 5, 'grass');

  const extraCastles: { id: string; name: string; faction: FactionId; q: number; r: number }[] = [];
  if (width >= 250) {
    const fMidN = pickNeutralFaction(4);
    const fMidS = pickNeutralFaction(5);
    extraCastles.push(
      { id: 'c_center_n', name: FACTIONS[fMidN].castleNamePrefix, faction: fMidN, q: Math.round(width * 0.5), r: Math.round(height * 0.36) },
      { id: 'c_center_s', name: FACTIONS[fMidS].castleNamePrefix, faction: fMidS, q: Math.round(width * 0.5), r: Math.round(height * 0.64) }
    );
  }
  if (width >= 400) {
    const fMidW = pickNeutralFaction(6);
    const fMidE = pickNeutralFaction(7);
    extraCastles.push(
      { id: 'c_center_w', name: FACTIONS[fMidW].castleNamePrefix, faction: fMidW, q: Math.round(width * 0.34), r: Math.round(height * 0.5) },
      { id: 'c_center_e', name: FACTIONS[fMidE].castleNamePrefix, faction: fMidE, q: Math.round(width * 0.66), r: Math.round(height * 0.5) }
    );
  }

  for (const ec of extraCastles) {
    clearDisc(ec.q, ec.r, 5, homeGround);
  }

  carveRoad(p1X, p1Y, midX, midY, Math.round(height * 0.08));
  carveRoad(midX, midY, p2X, p2Y, -Math.round(height * 0.08));
  carveRoad(spawnCoords[2].q, spawnCoords[2].r, midX, midY, -Math.round(width * 0.05));
  carveRoad(spawnCoords[3].q, spawnCoords[3].r, midX, midY, Math.round(width * 0.05));
  for (let i = 4; i < spawnCoords.length; i++) {
    const sp = spawnCoords[i];
    carveRoad(sp.q, sp.r, midX, midY, Math.round((i % 2 === 0 ? 1 : -1) * height * 0.05));
  }
  carveRoad(spawnCoords[0].q, spawnCoords[0].r, spawnCoords[4].q, spawnCoords[4].r, Math.round(width * 0.03), true);
  carveRoad(spawnCoords[1].q, spawnCoords[1].r, spawnCoords[5].q, spawnCoords[5].r, -Math.round(width * 0.03), true);
  carveRoad(spawnCoords[4].q, spawnCoords[4].r, spawnCoords[6].q, spawnCoords[6].r, Math.round(height * 0.03), true);
  carveRoad(spawnCoords[5].q, spawnCoords[5].r, spawnCoords[7].q, spawnCoords[7].r, -Math.round(height * 0.03), true);

  // Additional winding alternate forest trails forming outer ring routes & flanking bypasses
  carveRoad(spawnCoords[0].q, spawnCoords[0].r, spawnCoords[7].q, spawnCoords[7].r, -Math.round(width * 0.04), true);
  carveRoad(spawnCoords[7].q, spawnCoords[7].r, spawnCoords[3].q, spawnCoords[3].r, Math.round(height * 0.04), true);
  carveRoad(spawnCoords[3].q, spawnCoords[3].r, spawnCoords[5].q, spawnCoords[5].r, -Math.round(height * 0.04), true);
  carveRoad(spawnCoords[1].q, spawnCoords[1].r, spawnCoords[6].q, spawnCoords[6].r, Math.round(width * 0.04), true);
  carveRoad(spawnCoords[6].q, spawnCoords[6].r, spawnCoords[2].q, spawnCoords[2].r, -Math.round(height * 0.04), true);
  carveRoad(spawnCoords[2].q, spawnCoords[2].r, spawnCoords[4].q, spawnCoords[4].r, Math.round(height * 0.04), true);
  // Secondary interior cross-forest shortcuts bypassing the central plaza
  carveRoad(p1X, p1Y, northX, northY, -Math.round(height * 0.07), true);
  carveRoad(p2X, p2Y, southX, southY, Math.round(height * 0.07), true);

  for (const ec of extraCastles) {
    carveRoad(ec.q, ec.r, midX, midY, Math.round(width * 0.03));
  }

  // Re-prune any small mountain fragments created when roads or clearings sliced through ridges
  pruneSmallMountainComponents(6);

  // Frame carved roads with curved tree hedges (distance 2–3 from road) so forests naturally guide paths
  const allCastleCenters: { q: number; r: number }[] = [
    ...spawnCoords.map((sp) => ({ q: sp.q, r: sp.r })),
    ...extraCastles.map((ec) => ({ q: ec.q, r: ec.r })),
    { q: midX, r: midY },
  ];
  const isNearCastleCenter = (q: number, r: number, minDist: number): boolean => {
    const d2 = minDist * minDist;
    for (let i = 0; i < allCastleCenters.length; i++) {
      const dx = q - allCastleCenters[i].q;
      const dy = r - allCastleCenters[i].r;
      if (dx * dx + dy * dy <= d2) return true;
    }
    return false;
  };

  {
    const roadDist = new Uint8Array(total);
    roadDist.fill(255);
    const qBuf = new Int32Array(total);
    let head = 0;
    let tail = 0;
    for (let i = 0; i < total; i++) {
      if (tiles[i].terrain === 'road') {
        roadDist[i] = 0;
        qBuf[tail++] = i;
      }
    }
    while (head < tail) {
      const cur = qBuf[head++];
      const nextD = roadDist[cur] + 1;
      if (nextD > 3) continue;
      const cq = cur % width;
      const cr = (cur - cq) / width;
      const dirs = (cr & 1) === 0 ? evenDirs : oddDirs;
      for (let d = 0; d < 6; d++) {
        const nq = cq + dirs[d][0];
        const nr = cr + dirs[d][1];
        if (nq < 2 || nq >= width - 2 || nr < 2 || nr >= height - 2) continue;
        const nIdx = nr * width + nq;
        if (roadDist[nIdx] > nextD) {
          roadDist[nIdx] = nextD;
          qBuf[tail++] = nIdx;
        }
      }
    }

    const hedgeCutoff = theme === 'forest_maze' ? 0.3 : theme === 'desert_oasis' ? 0.5 : 0.36;
    for (let r = 3; r < height - 3; r++) {
      const rowOffset = r * width;
      for (let q = 3; q < width - 3; q++) {
        const idx = rowOffset + q;
        const rd = roadDist[idx];
        if (rd !== 1 && rd !== 2 && rd !== 3) continue;
        const t = tiles[idx].terrain;
        if (t !== 'grass' && t !== 'swamp' && !(theme === 'desert_oasis' && t === 'sand')) continue;
        if (isNearCastleCenter(q, r, 6)) continue;
        const hedgeNoise = smoothNoise(q, r, 9, seed + 211);
        const gapNoise = smoothNoise(q, r, 15, seed + 307);
        const cutoff = rd === 1 ? hedgeCutoff + 0.14 : hedgeCutoff;
        if (hedgeNoise > cutoff && gapNoise > 0.16) {
          tiles[idx].terrain = 'forest';
        }
      }
    }

    // Deliberate 1-hex wooded pinch gates along roads & trails to create frequent tactical chokepoints
    const gatePositions: { q: number; r: number }[] = [];
    const minGateDistSq = 36;
    for (let r = 4; r < height - 4; r++) {
      const dirs = (r & 1) === 0 ? evenDirs : oddDirs;
      for (let q = 4; q < width - 4; q++) {
        const idx = r * width + q;
        if (tiles[idx].terrain !== 'road') continue;
        if (isNearCastleCenter(q, r, 7)) continue;
        if (hash2D(q, r, seed + 919) > 0.32) continue;

        let tooCloseGate = false;
        for (let g = 0; g < gatePositions.length; g++) {
          const dq = q - gatePositions[g].q;
          const dr = r - gatePositions[g].r;
          if (dq * dq + dr * dr < minGateDistSq) {
            tooCloseGate = true;
            break;
          }
        }
        if (tooCloseGate) continue;

        // Pick an opposite side pair perpendicular to the road and pinch both flanks with forest
        for (let p = 0; p < 3; p++) {
          const dA = p;
          const dB = p + 3;
          const qA = q + dirs[dA][0];
          const rA = r + dirs[dA][1];
          const qB = q + dirs[dB][0];
          const rB = r + dirs[dB][1];
          if (qA < 2 || qA >= width - 2 || rA < 2 || rA >= height - 2) continue;
          if (qB < 2 || qB >= width - 2 || rB < 2 || rB >= height - 2) continue;
          const tA = tiles[rA * width + qA].terrain;
          const tB = tiles[rB * width + qB].terrain;
          if (tA === 'road' || tB === 'road') continue;
          const canForestA = tA === 'grass' || tA === 'swamp' || (theme === 'desert_oasis' && tA === 'sand');
          const canForestB = tB === 'grass' || tB === 'swamp' || (theme === 'desert_oasis' && tB === 'sand');
          if ((canForestA || tA === 'mountain' || tA === 'forest' || tA === 'water') &&
              (canForestB || tB === 'mountain' || tB === 'forest' || tB === 'water')) {
            if (canForestA) tiles[rA * width + qA].terrain = 'forest';
            if (canForestB) tiles[rB * width + qB].terrain = 'forest';
            // Extend each gate wing 1 extra hex outward into open terrain so players can't sidestep the gate
            const extendWing = (wq: number, wr: number, dirIdx: number) => {
              const wDirs = (wr & 1) === 0 ? evenDirs : oddDirs;
              const nq = wq + wDirs[dirIdx][0];
              const nr = wr + wDirs[dirIdx][1];
              if (nq < 2 || nq >= width - 2 || nr < 2 || nr >= height - 2) return;
              if (isNearCastleCenter(nq, nr, 7)) return;
              const wt = tiles[nr * width + nq].terrain;
              if (wt === 'grass' || wt === 'swamp' || (theme === 'desert_oasis' && wt === 'sand')) {
                tiles[nr * width + nq].terrain = 'forest';
              }
            };
            extendWing(qA, rA, dA);
            extendWing(qB, rB, dB);
            gatePositions.push({ q, r });
            break;
          }
        }
      }
    }

    fillTerrainPinholes('forest', 4);
  }

  const objects: MapObject[] = [];
  const used = new Set<number>();
  const markUsed = (q: number, r: number) => used.add(r * width + q);

  const castles: CustomMapDefinition['castles'] = [
    ...spawnCoords.map((sp, slot) => {
      const f = neutralPool[slot % neutralPool.length];
      return {
        id: `castle_p${slot + 1}`,
        name: FACTIONS[f].castleNamePrefix,
        faction: f,
        ownerSlot: slot,
        q: sp.q,
        r: sp.r,
      };
    }),
    ...extraCastles.map((ec) => ({ ...ec, ownerSlot: null })),
  ];
  for (const c of castles) {
    setTile(c.q, c.r, 'road');
    markUsed(c.q, c.r);
  }

  const heroSpawns: CustomMapDefinition['heroSpawns'] = spawnCoords.map((sp, slot) => {
    const f = neutralPool[slot % neutralPool.length];
    const hq = Math.max(3, Math.min(width - 4, sp.q + sp.hx));
    const hr = Math.max(3, Math.min(height - 4, sp.r + sp.hy));
    setTile(hq, hr, 'road');
    markUsed(hq, hr);
    return {
      ownerSlot: slot,
      name: FACTIONS[f].defaultHeroName,
      faction: f,
      q: hq,
      r: hr,
    };
  });
  const p1HeroQ = heroSpawns[0].q;
  const p1HeroR = heroSpawns[0].r;
  const p2HeroQ = heroSpawns[1].q;
  const p2HeroR = heroSpawns[1].r;
  void p1HeroQ;
  void p1HeroR;
  void p2HeroQ;
  void p2HeroR;

  // Build fast BFS reachability mask from P1 spawn so no mine/treasure/landmark ever spawns sealed off behind forests or mountains
  const reachableMask = new Uint8Array(total);
  const rebuildReachable = () => {
    reachableMask.fill(0);
    const startIdx = p1HeroR * width + p1HeroQ;
    const qBuf = new Int32Array(total);
    let head = 0;
    let tail = 0;
    reachableMask[startIdx] = 1;
    qBuf[tail++] = startIdx;
    while (head < tail) {
      const cur = qBuf[head++];
      const cq = cur % width;
      const cr = (cur - cq) / width;
      const dirs = (cr & 1) === 0 ? evenDirs : oddDirs;
      for (let d = 0; d < 6; d++) {
        const nq = cq + dirs[d][0];
        const nr = cr + dirs[d][1];
        if (nq < 0 || nq >= width || nr < 0 || nr >= height) continue;
        const nIdx = nr * width + nq;
        if (reachableMask[nIdx]) continue;
        const nt = tiles[nIdx].terrain;
        if (nt === 'mountain' || nt === 'water' || nt === 'forest') continue;
        reachableMask[nIdx] = 1;
        qBuf[tail++] = nIdx;
      }
    }
  };
  rebuildReachable();

  // Safety guarantee: if dense forest framing ever isolated any castle or hero spawn, carve a narrow connecting trail
  let repairedConnection = false;
  for (const c of castles) {
    if (!reachableMask[c.r * width + c.q]) {
      carveRoad(c.q, c.r, midX, midY, 0, true);
      carveRoad(midX, midY, p1HeroQ, p1HeroR, 0, true);
      repairedConnection = true;
    }
  }
  for (const h of heroSpawns) {
    if (!reachableMask[h.r * width + h.q]) {
      carveRoad(h.q, h.r, midX, midY, 0, true);
      carveRoad(midX, midY, p1HeroQ, p1HeroR, 0, true);
      repairedConnection = true;
    }
  }
  if (repairedConnection) {
    rebuildReachable();
  }

  const findOpenNear = (cx: number, cy: number, minR: number, maxR: number, attemptSeed: number): { q: number; r: number } | null => {
    for (let i = 0; i < 48; i++) {
      const ang = hash2D(cx + i, cy, attemptSeed) * Math.PI * 2;
      const rad = minR + hash2D(cx, cy + i, attemptSeed + 7) * (maxR - minR);
      const q = Math.max(4, Math.min(width - 5, Math.round(cx + Math.cos(ang) * rad)));
      const r = Math.max(4, Math.min(height - 5, Math.round(cy + Math.sin(ang) * rad)));
      const idx = r * width + q;
      if (used.has(idx) || !reachableMask[idx]) continue;
      const t = tiles[idx].terrain;
      if (t !== 'mountain' && t !== 'water' && t !== 'forest') {
        return { q, r };
      }
    }
    return null;
  };

  let objSeq = 0;
  const addObj = (obj: Omit<MapObject, 'id'>): MapObject | null => {
    const idx = obj.r * width + obj.q;
    if (used.has(idx)) return null;
    if (
      tiles[idx].terrain === 'mountain' ||
      tiles[idx].terrain === 'water' ||
      tiles[idx].terrain === 'forest'
    ) {
      tiles[idx].terrain = homeGround;
    }
    markUsed(obj.q, obj.r);
    const created: MapObject = { ...obj, id: `gen_obj_${++objSeq}` };
    objects.push(created);
    return created;
  };

  /**
   * Places a pure guardian stack on an adjacent entrance hex relative to `target`.
   * For defended mines and artifacts, surrounds the other 5 flanks with natural forest
   * barriers so the player must defeat the guardian mob to gain access.
   */
  const placeGuardNearObject = (
    target: MapObject,
    creatureId: string,
    count: number
  ): boolean => {
    const dirs = (target.r & 1) === 0 ? evenDirs : oddDirs;
    const shouldEnclose =
      target.type.startsWith('mine_') || target.type === 'artifact_relic';

    // Prefer a road-adjacent side first so no road sneaks around the back, then front/south (SW/SE), then sides (E/W), then back (NE/NW)
    const baseOrder = [4, 5, 0, 3, 1, 2];
    const roadDirs: number[] = [];
    const nonRoadDirs: number[] = [];
    for (const d of baseOrder) {
      const nq = target.q + dirs[d][0];
      const nr = target.r + dirs[d][1];
      if (nq < 2 || nq >= width - 2 || nr < 2 || nr >= height - 2) continue;
      if (tiles[nr * width + nq].terrain === 'road') roadDirs.push(d);
      else nonRoadDirs.push(d);
    }
    const orderedDirs = [...roadDirs, ...nonRoadDirs];

    let chosenDir = -1;
    let guardQ = -1;
    let guardR = -1;
    for (const d of orderedDirs) {
      const nq = target.q + dirs[d][0];
      const nr = target.r + dirs[d][1];
      if (!shouldEnclose && nr < target.r) continue;
      const nIdx = nr * width + nq;
      if (used.has(nIdx)) continue;
      const nt = tiles[nIdx].terrain;
      if (nt === 'water') continue;
      if (nt === 'mountain' || nt === 'forest') {
        tiles[nIdx].terrain = homeGround;
      }
      chosenDir = d;
      guardQ = nq;
      guardR = nr;
      break;
    }

    if (chosenDir === -1) return false;

    addObj({
      type: 'resource_pile',
      q: guardQ,
      r: guardR,
      resourceType: 'gold',
      resourceAmount: 0,
      label: '',
      guardsObjectId: target.id,
      guardedBy: [{ creatureId, count }],
    });

    if (shouldEnclose) {
      // Seal all other adjacent flanks with forest so the guardian mob blocks the sole entrance
      for (let d = 0; d < 6; d++) {
        if (d === chosenDir) continue;
        const nq = target.q + dirs[d][0];
        const nr = target.r + dirs[d][1];
        if (nq < 1 || nq >= width - 1 || nr < 1 || nr >= height - 1) continue;
        const nIdx = nr * width + nq;
        if (used.has(nIdx)) continue;
        const nt = tiles[nIdx].terrain;
        if (nt === 'road' || nt === 'water' || nt === 'mountain' || nt === 'forest') continue;
        tiles[nIdx].terrain = 'forest';
      }

      // Guarantee the guardian entrance hex itself connects outward to open terrain
      const gDirs = (guardR & 1) === 0 ? evenDirs : oddDirs;
      let hasOuterExit = false;
      let fallbackOpenQ = -1;
      let fallbackOpenR = -1;
      let bestDistSq = -1;
      for (let d = 0; d < 6; d++) {
        const eq = guardQ + gDirs[d][0];
        const er = guardR + gDirs[d][1];
        if (eq === target.q && er === target.r) continue;
        if (eq < 2 || eq >= width - 2 || er < 2 || er >= height - 2) continue;
        const et = tiles[er * width + eq].terrain;
        if (et !== 'mountain' && et !== 'water' && et !== 'forest') {
          hasOuterExit = true;
          break;
        }
        if (et === 'forest' && !used.has(er * width + eq)) {
          const distSq = (eq - target.q) * (eq - target.q) + (er - target.r) * (er - target.r);
          if (distSq > bestDistSq) {
            bestDistSq = distSq;
            fallbackOpenQ = eq;
            fallbackOpenR = er;
          }
        }
      }
      if (!hasOuterExit && fallbackOpenQ !== -1) {
        tiles[fallbackOpenR * width + fallbackOpenQ].terrain = homeGround;
      }
    }

    return true;
  };

  const starterSpecs: {
    dx: number;
    dy: number;
    guard?: { creatureId: string; count: number };
    spec: Omit<MapObject, 'id' | 'q' | 'r'>;
  }[] = [
    { dx: 3, dy: -1, spec: { type: 'resource_pile', resourceType: 'wood', resourceAmount: 8, label: 'Pilha de Madeira' } },
    { dx: 4, dy: 1, spec: { type: 'resource_pile', resourceType: 'gold', resourceAmount: 1000, label: 'Bolsa de Ouro' } },
    { dx: 2, dy: 2, spec: { type: 'treasure_chest', goldValue: 1500, xpValue: 1000, label: 'Baú do Tesouro' } },
    { dx: 3, dy: -3, spec: { type: 'mine_wood', ownerId: null, label: 'Serraria Real' } },
    { dx: -2, dy: 3, spec: { type: 'mine_ore', ownerId: null, label: 'Pedreira Local' } },
    { dx: 5, dy: -1, spec: { type: 'campfire', goldValue: 600, label: 'Acampamento' } },
    { dx: 6, dy: 1, spec: { type: 'windmill', label: 'Moinho de Vento' } },
    { dx: 4, dy: 3, spec: { type: 'learning_stone', xpValue: 1000, label: 'Pedra do Saber' } },
    { dx: 5, dy: -3, spec: { type: 'resource_pile', resourceType: 'gems', resourceAmount: 5, label: 'Gemas Preciosas' } },
    {
      dx: 7,
      dy: 0,
      guard: { creatureId: 'skeleton', count: 14 },
      spec: {
        type: 'resource_pile',
        resourceType: 'ore',
        resourceAmount: 8,
        label: 'Pilha de Minério',
      },
    },
    { dx: 3, dy: 4, spec: { type: 'arena', label: 'Arena de Treino (+2 ATQ ou DEF)' } },
    { dx: 6, dy: -2, spec: { type: 'fountain_youth', label: 'Fonte da Juventude' } },
    { dx: -4, dy: -2, spec: { type: 'mine_mercury', ownerId: null, label: 'Laboratório de Mercúrio' } },
    {
      dx: 8,
      dy: -3,
      guard: { creatureId: 'pikeman', count: 14 },
      spec: {
        type: 'mine_gold',
        ownerId: null,
        label: 'Mina de Ouro',
      },
    },
    { dx: -3, dy: 5, spec: { type: 'resource_pile', resourceType: 'crystal', resourceAmount: 6, label: 'Cristal Bruto' } },
    { dx: 7, dy: 3, spec: { type: 'resource_pile', resourceType: 'sulfur', resourceAmount: 6, label: 'Monte de Enxofre' } },
  ];

  for (const s of starterSpecs) {
    for (let slot = 0; slot < spawnCoords.length; slot++) {
      const sp = spawnCoords[slot];
      const flipX = sp.q > width / 2 ? -1 : 1;
      const flipY = sp.r > height / 2 ? -1 : 1;
      const q = Math.max(4, Math.min(width - 5, sp.q + s.dx * flipX));
      const r = Math.max(4, Math.min(height - 5, sp.r + s.dy * flipY));
      clearDisc(q, r, 1, homeGround);
      const created = addObj({ ...s.spec, q, r });
      if (created && s.guard) {
        placeGuardNearObject(created, s.guard.creatureId, s.guard.count);
      }
    }
  }
  pruneSmallMountainComponents(6);

  const mineTypes: {
    type: MapObject['type'];
    label: string;
    valueTier: 'basic' | 'rare' | 'precious';
  }[] = [
    { type: 'mine_gold', label: 'Mina de Ouro', valueTier: 'precious' },
    { type: 'mine_wood', label: 'Serraria', valueTier: 'basic' },
    { type: 'mine_ore', label: 'Pedreira', valueTier: 'basic' },
    { type: 'mine_mercury', label: 'Laboratório de Mercúrio', valueTier: 'rare' },
    { type: 'mine_sulfur', label: 'Mina de Enxofre', valueTier: 'rare' },
    { type: 'mine_crystal', label: 'Caverna de Cristal', valueTier: 'rare' },
    { type: 'mine_gems', label: 'Mina de Gemas', valueTier: 'rare' },
  ];

  const resourceTypes: ResourceType[] = ['wood', 'ore', 'gold', 'mercury', 'sulfur', 'crystal', 'gems'];

  // Tiered creature pools built dynamically from ALL 12 factions (tiers 1–7)
  // Using shuffled decks per tier so mobs rarely repeat across the map.
  type GuardTier = 'weak' | 'mid' | 'strong' | 'elite';
  type GuardEntry = { creatureId: string; count: number };

  const sizeBalance: Record<
    MapSizePresetId,
    { countScale: number; eliteShare: number; strongShare: number; safeRadius: number }
  > = {
    small: { countScale: 0.72, eliteShare: 0.08, strongShare: 0.28, safeRadius: 16 },
    medium: { countScale: 0.88, eliteShare: 0.14, strongShare: 0.42, safeRadius: 20 },
    large: { countScale: 1.0, eliteShare: 0.19, strongShare: 0.5, safeRadius: 24 },
    super: { countScale: 1.12, eliteShare: 0.25, strongShare: 0.58, safeRadius: 28 },
  };
  const mapBal = sizeBalance[preset.id] || sizeBalance.small;

  const baseCountForCreature = (c: CreatureDef): number => {
    if (c.tier <= 1) return Math.max(10, Math.round(c.growth * 1.45));
    if (c.tier === 2) return Math.max(7, Math.round(c.growth * 1.35));
    if (c.tier === 3) return Math.max(6, Math.round(c.growth * 1.25));
    if (c.tier === 4) return Math.max(4, Math.round(c.growth * 1.2));
    if (c.tier === 5) return Math.max(3, Math.round(c.growth * 1.15));
    if (c.tier === 6) return Math.max(2, Math.round(c.growth * 1.05));
    return Math.max(1, Math.min(2, Math.round(c.growth * 0.9)));
  };

  const guardPools: Record<GuardTier, GuardEntry[]> = {
    weak: [],
    mid: [],
    strong: [],
    elite: [],
  };

  for (const cre of Object.values(CREATURES)) {
    const entry: GuardEntry = { creatureId: cre.id, count: baseCountForCreature(cre) };
    if (cre.tier <= 2) guardPools.weak.push(entry);
    else if (cre.tier <= 4) guardPools.mid.push(entry);
    else if (cre.tier <= 6) guardPools.strong.push(entry);
    else guardPools.elite.push(entry);
  }

  const guardDeckRounds: Record<GuardTier, number> = { weak: 0, mid: 0, strong: 0, elite: 0 };
  const guardDeckCursors: Record<GuardTier, number> = { weak: 0, mid: 0, strong: 0, elite: 0 };
  const shuffleGuardTier = (tier: GuardTier, round: number): GuardEntry[] => {
    const deck = [...guardPools[tier]];
    const tierOffset = tier === 'weak' ? 11 : tier === 'mid' ? 23 : tier === 'strong' ? 37 : 53;
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(hash2D(i, round + tierOffset, seed + 1709) * (i + 1));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
    return deck;
  };
  const guardDecks: Record<GuardTier, GuardEntry[]> = {
    weak: shuffleGuardTier('weak', 0),
    mid: shuffleGuardTier('mid', 0),
    strong: shuffleGuardTier('strong', 0),
    elite: shuffleGuardTier('elite', 0),
  };

  const drawGuardFromTier = (tier: GuardTier): GuardEntry => {
    if (guardDeckCursors[tier] >= guardDecks[tier].length) {
      guardDeckRounds[tier]++;
      guardDecks[tier] = shuffleGuardTier(tier, guardDeckRounds[tier]);
      guardDeckCursors[tier] = 0;
    }
    return guardDecks[tier][guardDeckCursors[tier]++];
  };

  const minCastleDistance = (q: number, r: number): number => {
    let best = Infinity;
    for (const c of castles) {
      const d = Math.hypot(q - c.q, r - c.r);
      if (d < best) best = d;
    }
    return best;
  };

  const pickMixedGuard = (
    targetTier: GuardTier,
    rollA: number,
    _rollB: number,
    countScale = 1,
    pos?: { q: number; r: number }
  ): GuardEntry => {
    let tier: GuardTier = targetTier;
    // Allow gentle organic mixing while preventing too many high-level mobs
    if (targetTier === 'weak') {
      if (rollA > 0.85) tier = 'mid';
    } else if (targetTier === 'mid') {
      if (rollA < 0.28) tier = 'weak';
      else if (rollA > 0.86) tier = 'strong';
    } else if (targetTier === 'strong') {
      if (rollA < 0.28) tier = 'mid';
      else if (rollA > 1 - mapBal.eliteShare * 0.5) tier = 'elite';
    } else {
      if (rollA < 0.45) tier = 'strong';
    }

    // Keep starting zones near castles fair on every map size
    if (pos) {
      const distHome = minCastleDistance(pos.q, pos.r);
      if (distHome <= mapBal.safeRadius * 0.72) {
        tier = 'weak';
      } else if (distHome <= mapBal.safeRadius && (tier === 'elite' || tier === 'strong')) {
        tier = 'mid';
      }
    }

    // Also tone down elite frequency on small maps
    if (preset.id === 'small' && tier === 'elite' && rollA < 0.65) {
      tier = 'strong';
    }

    const base = drawGuardFromTier(tier);
    return {
      creatureId: base.creatureId,
      count: Math.max(1, Math.round(base.count * countScale * mapBal.countScale)),
    };
  };

  const scoreArtifactValue = (art: ArtifactDef): number => {
    const b = art.bonus;
    return (
      (b.attack ?? 0) * 2.1 +
      (b.defense ?? 0) * 2.0 +
      (b.spellPower ?? 0) * 2.4 +
      (b.knowledge ?? 0) * 2.0 +
      (b.movement ?? 0) * 2.2 +
      (b.morale ?? 0) * 1.8 +
      (b.luck ?? 0) * 1.7
    );
  };

  const artifactIds = Object.keys(ARTIFACTS);
  let artifactDeckRound = 0;
  const shuffleArtifactDeck = (round: number): string[] => {
    const deck = [...artifactIds];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(hash2D(i, round + 17, seed + 1301) * (i + 1));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
    return deck;
  };
  let artifactDeck = shuffleArtifactDeck(artifactDeckRound);
  let artifactCursor = 0;
  const drawUniqueArtifactId = (): string => {
    if (artifactCursor >= artifactDeck.length) {
      artifactDeckRound++;
      artifactDeck = shuffleArtifactDeck(artifactDeckRound);
      artifactCursor = 0;
    }
    return artifactDeck[artifactCursor++];
  };

  const artifactRankById: Record<string, number> = {};
  const sortedArtifactIds = [...artifactIds].sort(
    (a, b) => scoreArtifactValue(ARTIFACTS[b]) - scoreArtifactValue(ARTIFACTS[a])
  );
  sortedArtifactIds.forEach((id, idx) => {
    // Normalized 0 (lowest value) .. 1 (highest value)
    artifactRankById[id] =
      sortedArtifactIds.length <= 1
        ? 1
        : 1 - idx / (sortedArtifactIds.length - 1);
  });

  const getArtifactGuardTier = (artId: string, roll: number): { tier: GuardTier; defendChance: number; countScale: number } => {
    const rank = artifactRankById[artId] ?? 0.5;
    const eliteCutoff = preset.id === 'small' ? 0.9 : preset.id === 'medium' ? 0.84 : 0.78;
    if (rank >= eliteCutoff) {
      return {
        tier: roll > 0.45 ? 'elite' : 'strong',
        defendChance: 0.96,
        countScale: 1.0,
      };
    }
    if (rank >= 0.48) {
      return {
        tier: roll > 0.45 ? 'strong' : 'mid',
        defendChance: 0.9,
        countScale: 0.95,
      };
    }
    return {
      tier: roll > 0.4 ? 'mid' : 'weak',
      defendChance: 0.76,
      countScale: 0.9,
    };
  };

  const scaleFactor = Math.min(4.5, Math.max(1, width / 120));
  const mineCount = Math.round(58 * scaleFactor);
  const landmarkCount = Math.round(72 * scaleFactor);
  const pileCount = Math.round(320 * scaleFactor);
  const guardCount = Math.round(124 * scaleFactor);

  for (let i = 0; i < mineCount; i++) {
    const cx = Math.round(6 + hash2D(i, 1, seed + 101) * (width - 12));
    const cy = Math.round(6 + hash2D(i, 2, seed + 101) * (height - 12));
    const pos = findOpenNear(cx, cy, 0, 10, seed + i * 3);
    if (!pos) continue;
    const m = mineTypes[i % mineTypes.length];
    const defendChance = m.valueTier === 'precious' ? 0.72 : m.valueTier === 'rare' ? 0.55 : 0.42;
    const isDefended = hash2D(i, 9, seed + 511) < defendChance;
    const baseTier: GuardTier =
      m.valueTier === 'precious' ? 'strong' : m.valueTier === 'rare' ? 'mid' : 'weak';
    const countVariance = 0.8 + hash2D(i, 13, seed + 719) * 0.45;
    const createdMine = addObj({
      type: m.type,
      q: pos.q,
      r: pos.r,
      ownerId: null,
      label: m.label,
    });
    if (createdMine && isDefended) {
      const g = pickMixedGuard(
        baseTier,
        hash2D(i, 14, seed + 727),
        hash2D(i, 15, seed + 733),
        countVariance,
        pos
      );
      placeGuardNearObject(createdMine, g.creatureId, g.count);
    }
  }

  for (let i = 0; i < landmarkCount; i++) {
    const cx = Math.round(6 + hash2D(i, 3, seed + 202) * (width - 12));
    const cy = Math.round(6 + hash2D(i, 4, seed + 202) * (height - 12));
    const pos = findOpenNear(cx, cy, 0, 8, seed + i * 5);
    if (!pos) continue;
    const kind = i % 7;
    if (kind === 0) {
      addObj({ type: 'windmill', q: pos.q, r: pos.r, label: 'Moinho de Vento' });
    } else if (kind === 1) {
      addObj({ type: 'water_wheel', q: pos.q, r: pos.r, label: "Roda d'Água (+1.000 Ouro/sem)" });
    } else if (kind === 2) {
      addObj({ type: 'arena', q: pos.q, r: pos.r, label: 'Arena de Treino (+2 ATQ ou DEF)' });
    } else if (kind === 3) {
      addObj({ type: 'fountain_youth', q: pos.q, r: pos.r, label: 'Fonte da Juventude' });
    } else if (kind === 4) {
      addObj({ type: 'learning_stone', q: pos.q, r: pos.r, xpValue: 1200, label: 'Pedra do Saber' });
    } else if (kind === 5) {
      addObj({
        type: 'shrine_power',
        q: pos.q,
        r: pos.r,
        statBonus: { spellPower: 2, knowledge: 1 },
        label: 'Santuário Arcano',
      });
    } else {
      const artId = drawUniqueArtifactId();
      const artPlan = getArtifactGuardTier(artId, hash2D(i, 41, seed + 821));
      const g = pickMixedGuard(
        artPlan.tier,
        hash2D(i, 43, seed + 829),
        hash2D(i, 47, seed + 839),
        artPlan.countScale * (0.85 + hash2D(i, 53, seed + 853) * 0.35),
        pos
      );
      const createdArt = addObj({
        type: 'artifact_relic',
        q: pos.q,
        r: pos.r,
        artifactId: artId,
        statBonus: ARTIFACTS[artId].bonus,
        label: ARTIFACTS[artId].name,
      });
      if (createdArt) {
        placeGuardNearObject(createdArt, g.creatureId, g.count);
      }
    }
  }

  // Additional standalone artifact relics — highest-value artifacts defended by strongest/elite guards
  const extraArtifactCount = Math.round(36 * scaleFactor);
  for (let i = 0; i < extraArtifactCount; i++) {
    const cx = Math.round(6 + hash2D(i, 19, seed + 881) * (width - 12));
    const cy = Math.round(6 + hash2D(i, 23, seed + 881) * (height - 12));
    const pos = findOpenNear(cx, cy, 0, 9, seed + i * 17 + 901);
    if (!pos) continue;
    const artId = drawUniqueArtifactId();
    const artDef = ARTIFACTS[artId];
    const createdArt = addObj({
      type: 'artifact_relic',
      q: pos.q,
      r: pos.r,
      artifactId: artId,
      statBonus: artDef.bonus,
      label: artDef.name,
    });
    if (createdArt) {
      const artPlan = getArtifactGuardTier(artId, hash2D(i, 27, seed + 929));
      const isDefended = hash2D(i, 29, seed + 937) < artPlan.defendChance;
      if (isDefended) {
        const countVariance = 0.85 + hash2D(i, 37, seed + 971) * 0.4;
        const g = pickMixedGuard(
          artPlan.tier,
          hash2D(i, 31, seed + 953),
          hash2D(i, 33, seed + 967),
          artPlan.countScale * countVariance,
          pos
        );
        placeGuardNearObject(createdArt, g.creatureId, g.count);
      }
    }
  }

  const resourceLabels: Record<ResourceType, string> = {
    wood: 'Pilha de Madeira',
    ore: 'Pilha de Minério',
    gold: 'Bolsa de Ouro',
    mercury: 'Frasco de Mercúrio',
    sulfur: 'Monte de Enxofre',
    crystal: 'Cristal Bruto',
    gems: 'Gemas Preciosas',
  };

  for (let i = 0; i < pileCount; i++) {
    const cx = Math.round(5 + hash2D(i, 5, seed + 303) * (width - 10));
    const cy = Math.round(5 + hash2D(i, 6, seed + 303) * (height - 10));
    const pos = findOpenNear(cx, cy, 0, 7, seed + i * 11);
    if (!pos) continue;
    const roll = i % 6;
    if (roll === 0) {
      addObj({
        type: 'treasure_chest',
        q: pos.q,
        r: pos.r,
        goldValue: 1500 + (i % 3) * 500,
        xpValue: 1000 + (i % 3) * 500,
        label: 'Baú do Tesouro',
      });
    } else if (roll === 1) {
      addObj({
        type: 'campfire',
        q: pos.q,
        r: pos.r,
        goldValue: 600 + (i % 3) * 200,
        label: 'Acampamento',
      });
    } else {
      const rType = resourceTypes[i % resourceTypes.length];
      addObj({
        type: 'resource_pile',
        q: pos.q,
        r: pos.r,
        resourceType: rType,
        resourceAmount: rType === 'gold' ? 750 + (i % 5) * 250 : 4 + (i % 7),
        label: resourceLabels[rType],
      });
    }
  }

  // Prioritize narrow passages, mountain/forest corridors, and roads so guards truly block paths
  const chokeCandidates: { q: number; r: number; score: number }[] = [];
  const spawnAnchors = [
    ...castles.map((c) => ({ q: c.q, r: c.r })),
    ...heroSpawns.map((h) => ({ q: h.q, r: h.r })),
  ];

  for (let r = 4; r < height - 4; r++) {
    const dirs = (r & 1) === 0 ? evenDirs : oddDirs;
    for (let q = 4; q < width - 4; q++) {
      const idx = r * width + q;
      if (used.has(idx) || !reachableMask[idx]) continue;
      const t = tiles[idx].terrain;
      if (t === 'mountain' || t === 'water' || t === 'forest') continue;

      let tooCloseToSpawn = false;
      for (let a = 0; a < spawnAnchors.length; a++) {
        const dq = q - spawnAnchors[a].q;
        const dr = r - spawnAnchors[a].r;
        if (dq * dq + dr * dr < 49) {
          tooCloseToSpawn = true;
          break;
        }
      }
      if (tooCloseToSpawn) continue;

      let blockedCount = 0;
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let nearRoad = false;
      for (let d = 0; d < 6; d++) {
        const nq = q + dirs[d][0];
        const nr = r + dirs[d][1];
        let isBlocked = 1;
        if (nq >= 0 && nq < width && nr >= 0 && nr < height) {
          const nt = tiles[nr * width + nq].terrain;
          isBlocked = nt === 'mountain' || nt === 'water' || nt === 'forest' ? 1 : 0;
          if (nt === 'road') nearRoad = true;
        }
        blockedCount += isBlocked;
        if (d === 0) b0 = isBlocked;
        else if (d === 1) b1 = isBlocked;
        else if (d === 2) b2 = isBlocked;
        else if (d === 3) b3 = isBlocked;
        else if (d === 4) b4 = isBlocked;
        else b5 = isBlocked;
      }

      // Skip dead-end pockets (5+ blocked sides)
      if (blockedCount >= 5) continue;

      const pinchPairs = (b0 && b3 ? 1 : 0) + (b1 && b4 ? 1 : 0) + (b2 && b5 ? 1 : 0);
      const onRoad = t === 'road';
      // Require an actual physical bottleneck — never pick an open road with wide-open sides!
      if (pinchPairs === 0 && blockedCount < 3) continue;

      let score = pinchPairs * 26;
      if (blockedCount === 4 && pinchPairs >= 1) score += 32;
      else if (blockedCount === 3 && pinchPairs >= 1) score += 20;
      else if (blockedCount === 3) score += 8;
      if (onRoad && pinchPairs >= 1) score += 38;
      else if (onRoad) score += 16;
      else if (nearRoad && pinchPairs >= 1) score += 14;
      score += hash2D(q, r, seed + 887) * 6;

      chokeCandidates.push({ q, r, score });
    }
  }

  chokeCandidates.sort((a, b) => b.score - a.score);

  const placedGuardPos: { q: number; r: number; score: number }[] = [];
  const tryPickChoke = (minDistSq: number): { q: number; r: number; score: number }[] => {
    const picked: { q: number; r: number; score: number }[] = [];
    for (let i = 0; i < chokeCandidates.length && placedGuardPos.length + picked.length < guardCount; i++) {
      const cand = chokeCandidates[i];
      if (used.has(cand.r * width + cand.q)) continue;
      let tooClose = false;
      for (let j = 0; j < placedGuardPos.length; j++) {
        const dq = cand.q - placedGuardPos[j].q;
        const dr = cand.r - placedGuardPos[j].r;
        if (dq * dq + dr * dr < minDistSq) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        for (let j = 0; j < picked.length; j++) {
          const dq = cand.q - picked[j].q;
          const dr = cand.r - picked[j].r;
          if (dq * dq + dr * dr < minDistSq) {
            tooClose = true;
            break;
          }
        }
      }
      if (!tooClose) picked.push({ q: cand.q, r: cand.r, score: cand.score });
    }
    return picked;
  };

  const spacingWide = Math.max(4, Math.floor(width / 26));
  placedGuardPos.push(...tryPickChoke(spacingWide * spacingWide));
  if (placedGuardPos.length < guardCount) {
    placedGuardPos.push(...tryPickChoke(6));
  }

  const maxChokeIdx = placedGuardPos.length;
  for (let i = 0; i < guardCount; i++) {
    const chokeEntry = placedGuardPos[i] || null;
    let pos: { q: number; r: number } | null = chokeEntry ? { q: chokeEntry.q, r: chokeEntry.r } : null;
    if (!pos) {
      const cx = Math.round(8 + hash2D(i, 7, seed + 404) * (width - 16));
      const cy = Math.round(8 + hash2D(i, 8, seed + 404) * (height - 16));
      pos = findOpenNear(cx, cy, 0, 9, seed + i * 13);
    }
    if (!pos) continue;

    // Place strongest/elite guards in front of tightest passages scaled to map size; mix mid/weak elsewhere
    let guardTier: GuardTier;
    let rewardBonus = 1;
    if (chokeEntry) {
      const rankRatio = maxChokeIdx > 0 ? i / maxChokeIdx : 1;
      if (rankRatio < mapBal.eliteShare && chokeEntry.score >= 38) {
        guardTier = 'elite';
        rewardBonus = 1.6;
      } else if (rankRatio < mapBal.strongShare || chokeEntry.score >= 34) {
        guardTier = 'strong';
        rewardBonus = 1.3;
      } else {
        guardTier = 'mid';
        rewardBonus = 1.0;
      }
    } else {
      guardTier = hash2D(i, 59, seed + 613) > 0.72 ? 'mid' : 'weak';
      rewardBonus = 0.9;
    }

    const countVariance = 0.85 + hash2D(i, 61, seed + 617) * 0.35;
    const g = pickMixedGuard(
      guardTier,
      hash2D(i, 67, seed + 619),
      hash2D(i, 71, seed + 631),
      countVariance,
      pos
    );
    const rType = resourceTypes[(i * 3) % resourceTypes.length];
    const baseAmt = rType === 'gold' ? 1200 + (i % 4) * 300 : 8 + (i % 6);
    const addedGuard = addObj({
      type: 'resource_pile',
      q: pos.q,
      r: pos.r,
      resourceType: rType,
      resourceAmount: Math.round(baseAmt * rewardBonus),
      guardedBy: [{ creatureId: g.creatureId, count: g.count }],
      label: resourceLabels[rType],
    });

    // Physically seal the flanking sides of every chokepoint guard so players cannot sneak around it
    if (addedGuard && chokeEntry) {
      const gDirs = (pos.r & 1) === 0 ? evenDirs : oddDirs;
      const roadNeighbors: number[] = [];
      const openNeighbors: number[] = [];
      for (let d = 0; d < 6; d++) {
        const nq = pos.q + gDirs[d][0];
        const nr = pos.r + gDirs[d][1];
        if (nq < 1 || nq >= width - 1 || nr < 1 || nr >= height - 1) continue;
        const nt = tiles[nr * width + nq].terrain;
        if (nt === 'road') roadNeighbors.push(d);
        else if (nt !== 'mountain' && nt !== 'water' && nt !== 'forest') openNeighbors.push(d);
      }

      // Preserve up to 2 corridor entrance/exit directions (preferring roads or an opposite pair)
      const keepOpen = new Set<number>();
      for (let k = 0; k < Math.min(2, roadNeighbors.length); k++) keepOpen.add(roadNeighbors[k]);
      if (keepOpen.size === 1) {
        const d0 = roadNeighbors[0];
        const opp = (d0 + 3) % 6;
        if (openNeighbors.includes(opp)) keepOpen.add(opp);
        else if (openNeighbors.length > 0) keepOpen.add(openNeighbors[0]);
      } else if (keepOpen.size === 0) {
        let pickedPair = false;
        for (let p = 0; p < 3; p++) {
          if (openNeighbors.includes(p) && openNeighbors.includes(p + 3)) {
            keepOpen.add(p);
            keepOpen.add(p + 3);
            pickedPair = true;
            break;
          }
        }
        if (!pickedPair) {
          for (let k = 0; k < Math.min(2, openNeighbors.length); k++) keepOpen.add(openNeighbors[k]);
        }
      }

      // Seal the other flanking sides and extend each forest wing up to 2 hexes toward nearby barriers
      for (let d = 0; d < 6; d++) {
        if (keepOpen.has(d)) continue;
        let cq = pos.q;
        let cr = pos.r;
        for (let step = 0; step < 3; step++) {
          const stepDirs = (cr & 1) === 0 ? evenDirs : oddDirs;
          const nq = cq + stepDirs[d][0];
          const nr = cr + stepDirs[d][1];
          if (nq < 2 || nq >= width - 2 || nr < 2 || nr >= height - 2) break;
          if (isNearCastleCenter(nq, nr, 7)) break;
          const nIdx = nr * width + nq;
          if (used.has(nIdx)) break;
          const nt = tiles[nIdx].terrain;
          if (nt === 'road' || nt === 'water' || nt === 'mountain' || nt === 'forest') break;
          tiles[nIdx].terrain = 'forest';
          cq = nq;
          cr = nr;
        }
      }
    }
  }

  return {
    id: `gen_${preset.id}_${seed}`,
    name: customName || `Erathia · ${preset.label} (${width}×${height})`,
    description: preset.description,
    width,
    height,
    tiles,
    castles,
    heroSpawns,
    objects,
    createdAt: new Date().toISOString(),
    isBuiltIn: true,
  };
}

export function resolveScenarioById(id: string): CustomMapDefinition | null {
  const entry = SCENARIO_CATALOG.find((s) => s.id === id);
  if (!entry) return null;
  const generated = generateStrategicMap(entry.sizeId, entry.name, entry.seed, entry.theme);
  generated.id = entry.id;
  generated.description = entry.description;
  return generated;
}

export function sanitizeHexKeySet(keys: string[]): Set<string> {
  return new Set(keys);
}

export function getObjectAt(objects: MapObject[], q: number, r: number): MapObject | undefined {
  return objects.find((o) => o.q === q && o.r === r && !o.collected);
}

export function isValidTile(tiles: HexTile[], q: number, r: number): boolean {
  return tiles.some((t) => t.q === q && t.r === r);
}

export { hexKey };

