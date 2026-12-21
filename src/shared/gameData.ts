import type {
  ArtifactDef,
  BuildingDef,
  BuildingId,
  CreatureDef,
  CustomMapDefinition,
  FactionId,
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
} from './gameTypes.ts';
import { hexKey } from './hexMath.ts';

/**
 * ============================================================================
 * CONFIGURAÇÃO CENTRAL DO JOGO (Fácil de personalizar depois!)
 * ============================================================================
 * Altere nomes de título, facções, heróis, criaturas, magias e artefatos aqui.
 */
export const GAME_BRAND = {
  title: 'Heroes of Might and Magic III',
  subtitle: 'A Restauração de Erathia · Edição Web',
};

export const PLAYER_COLORS = ['#2F6CD6', '#C93434', '#26945A', '#D6951D'];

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

export const ARTIFACTS: Record<string, ArtifactDef> = {
  blade_of_erathia: {
    id: 'blade_of_erathia',
    name: 'Espada do Julgamento',
    slot: 'weapon',
    bonus: { attack: 3, defense: 1 },
    description: '+3 Ataque e +1 Defesa ao portador.',
  },
  shield_of_dwarves: {
    id: 'shield_of_dwarves',
    name: 'Escudo dos Reis Anões',
    slot: 'shield',
    bonus: { defense: 3 },
    description: '+3 Defesa ao herói em combate.',
  },
  helm_of_chaos: {
    id: 'helm_of_chaos',
    name: 'Elmo de Alabastro',
    slot: 'helmet',
    bonus: { knowledge: 3 },
    description: '+3 Conhecimento (+30 Mana máxima).',
  },
  breastplate_brimstone: {
    id: 'breastplate_brimstone',
    name: 'Peitoral de Enxofre',
    slot: 'armor',
    bonus: { spellPower: 3 },
    description: '+3 Poder Mágico em conjurações.',
  },
  boots_speed: {
    id: 'boots_speed',
    name: 'Capa da Velocidade',
    slot: 'cape',
    bonus: { movement: 3, morale: 1 },
    description: '+3 Movimento no mapa e +1 Moral.',
  },
  ring_vitality: {
    id: 'ring_vitality',
    name: 'Anel do Destino',
    slot: 'ring',
    bonus: { luck: 2, attack: 1 },
    description: '+2 Sorte e +1 Ataque.',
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
    defaultPortrait: 'paladin' | 'warlock' | 'necromancer' | 'warden';
    castleNamePrefix: string;
    townBackdrop: string;
    siloResource: ResourceType;
    siloAmount: number;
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
  },
};

export const TAVERN_HERO_ROSTER: Record<
  FactionId,
  {
    name: string;
    heroClass: string;
    specialty: string;
    bio: string;
    portrait: 'paladin' | 'warlock' | 'necromancer' | 'warden';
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
      portrait: 'paladin',
      attack: 3,
      defense: 2,
      spellPower: 1,
      knowledge: 1,
      spells: ['bless', 'magic_arrow'],
      skills: [{ id: 'archery', level: 2 }, { id: 'leadership', level: 1 }],
    },
    {
      name: 'Adela',
      heroClass: 'Clériga',
      specialty: 'Bênção (+2 Duração & Cura)',
      bio: 'Comandante devota conhecida por inspirar legiões em desvantagem.',
      portrait: 'warden',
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
      portrait: 'necromancer',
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
      heroClass: 'Maga',
      specialty: 'Aceleração Arcana',
      bio: 'Estudiosa das academias celestes de Bracada.',
      portrait: 'warden',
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
      portrait: 'warlock',
      attack: 2,
      defense: 3,
      spellPower: 2,
      knowledge: 2,
      spells: ['shield', 'stone_skin', 'slow'],
      skills: [{ id: 'armorer', level: 2 }, { id: 'luck', level: 1 }],
    },
  ],
};

// ============================================================================
// 21 CRIATURAS OFICIAIS (7 Tiers × 3 Facções) + Bosses Neutros Compatíveis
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
};

export const FACTION_CREATURES: Record<FactionId, string[]> = {
  order: ['pikeman', 'marksman', 'griffin', 'crusader', 'monk', 'cavalier', 'archangel'],
  necropolis: ['skeleton', 'zombie', 'wraith', 'vampire_lord', 'lich', 'dread_knight', 'bone_dragon'],
  arcane: ['gremlin', 'gargoyle', 'iron_golem', 'mage', 'genie', 'naga_queen', 'titan'],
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
      description: 'Ensina feitiços de Nível 1 aos heróis visitantes e restaura toda a Mana.',
      cost: cost(2000, 5, 5, 2, 2, 2, 2),
    },
    mage_guild_2: {
      id: 'mage_guild_2',
      name: 'Guilda dos Magos Nv.2',
      category: 'utility',
      description: 'Ensina feitiços de Nível 2 (Relâmpago, Pele de Pedra) aos heróis visitantes.',
      cost: cost(1000, 5, 5, 4, 4, 4, 4),
      requires: ['mage_guild'],
    },
    mage_guild_3: {
      id: 'mage_guild_3',
      name: 'Guilda dos Magos Nv.3',
      category: 'utility',
      description: 'Ensina feitiços de Nível 3 (Bola de Fogo, Relâmpago em Cadeia, Ressurreição).',
      cost: cost(1500, 5, 5, 6, 6, 6, 6),
      requires: ['mage_guild_2'],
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
    level: 2,
    manaCost: 6,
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
    level: 3,
    manaCost: 20,
    school: 'damage',
    element: 'ar',
    description: 'Atinge o alvo e salta para até 2 inimigos próximos causando dano decrescente.',
    powerMultiplier: 32,
  },
  resurrection: {
    id: 'resurrection',
    name: 'Ressurreição',
    level: 3,
    manaCost: 18,
    school: 'heal',
    element: 'terra',
    description: 'Revive criaturas caídas de uma tropa aliada durante a batalha.',
    powerMultiplier: 40,
  },
};

export const WEEK_ANNOUNCEMENTS = [
  'Os astrólogos proclamam a Semana do Esquilo. Todos os nascimentos permanecem normais.',
  'Os astrólogos proclamam a Semana do Grifo. A produção de tropas é fortalecida!',
  'Os astrólogos proclamam a Semana do Ouro. Que as minas do reino prosperem!',
  'Os astrólogos proclamam a Semana da Espada. Heróis marcham com coragem renovada!',
];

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

// Built-in Map 1: Restauração de Erathia (18x12)
const valleyTiles = createGridTiles(18, 12, (q, r) => {
  if ((q === 8 || q === 9) && (r <= 1 || r >= 10)) return 'mountain';
  if ((q === 8 || q === 9) && (r === 4 || r === 7)) return 'water';
  if (r === 5 && q >= 2 && q <= 15) return 'road';
  if (r === 6 && q >= 2 && q <= 15) return 'road';
  if ((q >= 4 && q <= 6 && r >= 2 && r <= 3) || (q >= 11 && q <= 13 && r >= 8 && r <= 9)) {
    return 'forest';
  }
  if (q >= 7 && q <= 10 && (r === 3 || r === 8)) return 'swamp';
  if ((q === 1 || q === 16) && (r === 1 || r === 10)) return 'mountain';
  if (q >= 12 && r <= 3) return 'sand';
  if (q <= 3 && r >= 9) return 'forest';
  return 'grass';
});

const valleyObjects: MapObject[] = [
  { id: 'obj_w1', type: 'mine_wood', q: 3, r: 2, ownerId: null, label: 'Serraria Real' },
  { id: 'obj_o1', type: 'mine_ore', q: 2, r: 8, ownerId: null, label: 'Pedreira do Oeste' },
  { id: 'obj_mer1', type: 'mine_mercury', q: 4, r: 9, ownerId: null, guardedBy: [{ creatureId: 'skeleton', count: 14 }], label: 'Laboratório de Mercúrio' },
  { id: 'obj_c1', type: 'mine_crystal', q: 6, r: 9, ownerId: null, guardedBy: [{ creatureId: 'gargoyle', count: 8 }], label: 'Caverna de Cristal' },
  { id: 'obj_g_mid', type: 'mine_gold', q: 8, r: 5, ownerId: null, guardedBy: [{ creatureId: 'crusader', count: 5 }], label: 'Mina de Ouro Central' },
  { id: 'obj_sul1', type: 'mine_sulfur', q: 11, r: 4, ownerId: null, guardedBy: [{ creatureId: 'zombie', count: 12 }], label: 'Duna de Enxofre' },
  { id: 'obj_gem1', type: 'mine_gems', q: 6, r: 2, ownerId: null, guardedBy: [{ creatureId: 'marksman', count: 10 }], label: 'Lagoa de Gemas' },
  { id: 'obj_w2', type: 'mine_wood', q: 14, r: 9, ownerId: null, label: 'Serraria Oriental' },
  { id: 'obj_o2', type: 'mine_ore', q: 15, r: 3, ownerId: null, label: 'Pedreira do Sul' },
  { id: 'obj_c2', type: 'mine_crystal', q: 11, r: 2, ownerId: null, guardedBy: [{ creatureId: 'wraith', count: 7 }], label: 'Caverna de Cristal Leste' },
  { id: 'obj_chest_1', type: 'treasure_chest', q: 4, r: 5, goldValue: 1500, xpValue: 1000, label: 'Baú do Tesouro' },
  { id: 'obj_chest_2', type: 'treasure_chest', q: 13, r: 6, goldValue: 1500, xpValue: 1000, label: 'Baú Antigo' },
  { id: 'obj_chest_3', type: 'treasure_chest', q: 9, r: 6, goldValue: 2000, xpValue: 1500, guardedBy: [{ creatureId: 'griffin', count: 7 }], label: 'Baú do Vale' },
  { id: 'obj_camp_1', type: 'campfire', q: 5, r: 6, goldValue: 600, label: 'Acampamento' },
  { id: 'obj_stone_1', type: 'learning_stone', q: 3, r: 7, xpValue: 1000, label: 'Pedra do Saber' },
  { id: 'obj_shrine_1', type: 'shrine_power', q: 5, r: 8, statBonus: { spellPower: 2, knowledge: 1 }, label: 'Santuário Arcano' },
  { id: 'obj_art_1', type: 'artifact_relic', q: 12, r: 3, artifactId: 'blade_of_erathia', statBonus: { attack: 3, defense: 1 }, guardedBy: [{ creatureId: 'iron_golem', count: 6 }], label: 'Espada do Julgamento' },
  { id: 'obj_art_2', type: 'artifact_relic', q: 7, r: 9, artifactId: 'boots_speed', statBonus: { attack: 0 }, guardedBy: [{ creatureId: 'vampire_lord', count: 4 }], label: 'Capa da Velocidade' },
  { id: 'obj_mill_1', type: 'windmill', q: 4, r: 4, label: 'Moinho de Vento (Semanal)' },
  { id: 'obj_wheel_1', type: 'water_wheel', q: 10, r: 7, label: 'Roda d\'Água (+1.000 Ouro/sem)' },
  { id: 'obj_arena_1', type: 'arena', q: 7, r: 6, label: 'Arena de Treino (+2 ATQ ou DEF)' },
  { id: 'obj_fount_1', type: 'fountain_youth', q: 6, r: 5, label: 'Fonte da Juventude (+Moral/+Mov)' },
  { id: 'obj_pile_wood', type: 'resource_pile', q: 1, r: 4, resourceType: 'wood', resourceAmount: 8, label: 'Pilha de Madeira' },
  { id: 'obj_pile_ore', type: 'resource_pile', q: 2, r: 6, resourceType: 'ore', resourceAmount: 8, label: 'Pilha de Minério' },
  { id: 'obj_pile_gems', type: 'resource_pile', q: 7, r: 4, resourceType: 'gems', resourceAmount: 5, label: 'Gemas Preciosas' },
  { id: 'obj_pile_gold', type: 'resource_pile', q: 14, r: 5, resourceType: 'gold', resourceAmount: 1000, label: 'Bolsa de Ouro' },
];

// Built-in Map 2: Arquipélago das Runas (18x12)
const archipelagoTiles = createGridTiles(18, 12, (q, r) => {
  if (r === 5 && (q === 6 || q === 7 || q === 10 || q === 11)) return 'road';
  if ((q === 6 || q === 11) && r !== 5 && r !== 6) return 'water';
  if (r === 6 && (q === 6 || q === 11)) return 'road';
  if (q >= 7 && q <= 10 && (r === 0 || r === 11)) return 'water';
  if (q >= 7 && q <= 10 && r >= 2 && r <= 9) return 'sand';
  if ((q <= 3 && r >= 8) || (q >= 14 && r <= 3)) return 'forest';
  if ((q === 4 && r === 2) || (q === 13 && r === 9)) return 'mountain';
  return 'grass';
});

const archipelagoObjects: MapObject[] = [
  { id: 'a_w1', type: 'mine_wood', q: 2, r: 3, ownerId: null, label: 'Serraria da Costa' },
  { id: 'a_o1', type: 'mine_ore', q: 3, r: 9, ownerId: null, label: 'Pedreira da Ilha' },
  { id: 'a_gem', type: 'mine_gems', q: 1, r: 6, ownerId: null, label: 'Mina de Gemas' },
  { id: 'a_w2', type: 'mine_wood', q: 15, r: 8, ownerId: null, label: 'Serraria Oriental' },
  { id: 'a_o2', type: 'mine_ore', q: 14, r: 2, ownerId: null, label: 'Pedreira do Rochedo' },
  { id: 'a_g1', type: 'mine_gold', q: 8, r: 3, ownerId: null, guardedBy: [{ creatureId: 'minotaur_king', count: 5 }], label: 'Cofre das Runas' },
  { id: 'a_c1', type: 'mine_crystal', q: 9, r: 8, ownerId: null, guardedBy: [{ creatureId: 'vampire_lord', count: 4 }], label: 'Cristal Abissal' },
  { id: 'a_ch1', type: 'treasure_chest', q: 5, r: 5, goldValue: 1800, xpValue: 1200, label: 'Baú da Ponte' },
  { id: 'a_ch2', type: 'treasure_chest', q: 12, r: 6, goldValue: 1800, xpValue: 1200, label: 'Baú do Farol' },
  { id: 'a_art', type: 'artifact_relic', q: 8, r: 6, artifactId: 'helm_of_chaos', statBonus: { knowledge: 3 }, guardedBy: [{ creatureId: 'ruby_dragon', count: 1 }], label: 'Elmo de Alabastro' },
  { id: 'a_arena', type: 'arena', q: 4, r: 5, label: 'Arena de Treino (+2 ATQ ou DEF)' },
  { id: 'a_mill', type: 'windmill', q: 3, r: 4, label: 'Moinho da Costa' },
  { id: 'a_fount', type: 'fountain_youth', q: 10, r: 5, label: 'Fonte da Juventude' },
  { id: 'a_pile_s', type: 'resource_pile', q: 4, r: 6, resourceType: 'sulfur', resourceAmount: 6, label: 'Enxofre' },
];

export const BUILT_IN_MAPS: CustomMapDefinition[] = [
  {
    id: 'map_valley_thrones',
    name: 'Restauração de Erathia',
    description: 'Cenário clássico de dois reinos com 7 recursos, artefatos guardados, minas estratégicas e uma cidade Tower neutra ao norte.',
    width: 18,
    height: 12,
    tiles: valleyTiles,
    castles: [
      { id: 'castle_p1', name: 'Steadwick', faction: 'order', ownerSlot: 0, q: 2, r: 5 },
      { id: 'castle_p2', name: 'Deyja Keep', faction: 'necropolis', ownerSlot: 1, q: 15, r: 6 },
      { id: 'castle_neutral', name: 'Bracada', faction: 'arcane', ownerSlot: null, q: 8, r: 2 },
    ],
    heroSpawns: [
      { ownerSlot: 0, name: 'Christian', faction: 'order', q: 3, r: 5 },
      { ownerSlot: 1, name: 'Sandro', faction: 'necropolis', q: 14, r: 6 },
    ],
    objects: valleyObjects,
    createdAt: '2026-01-01T00:00:00.000Z',
    isBuiltIn: true,
  },
  {
    id: 'map_rune_archipelago',
    name: 'Arquipélago das Runas',
    description: 'Duas ilhas ligadas por pontes levando ao santuário do Dragão Negro e ao Elmo de Alabastro.',
    width: 18,
    height: 12,
    tiles: archipelagoTiles,
    castles: [
      { id: 'castle_arch_1', name: 'Steadwick', faction: 'order', ownerSlot: 0, q: 2, r: 5 },
      { id: 'castle_arch_2', name: 'Bracada', faction: 'arcane', ownerSlot: 1, q: 15, r: 6 },
    ],
    heroSpawns: [
      { ownerSlot: 0, name: 'Christian', faction: 'order', q: 3, r: 5 },
      { ownerSlot: 1, name: 'Solmyr', faction: 'arcane', q: 14, r: 6 },
    ],
    objects: archipelagoObjects,
    createdAt: '2026-01-01T00:00:00.000Z',
    isBuiltIn: true,
  },
];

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
