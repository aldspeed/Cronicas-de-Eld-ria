import { useEffect, useState } from 'react';

const SHEET_CASTLE = '/src/assets/images/sheet_castle_units_1797863018828.jpg';
const SHEET_NECRO = '/src/assets/images/sheet_necro_units_1797863019639.jpg';
const SHEET_TOWER = '/src/assets/images/sheet_tower_units_1797863020914.jpg';
const SHEET_CASTLES = '/src/assets/images/sheet_map_castles_1797863022880.jpg';
const SHEET_PROPS = '/src/assets/images/sheet_map_props_1797863022654.jpg';
const SHEET_EXTRAS = '/src/assets/images/sheet_neutral_extras_1797863022449.jpg';
const SHEET_RESOURCES_A = '/src/assets/images/sheet_map_resources_a_1797863770685.jpg';
const SHEET_LANDMARKS_B = '/src/assets/images/sheet_map_landmarks_b_1797863771042.jpg';
const SHEET_RESOURCES_C = '/src/assets/images/sheet_map_resources_c_1797863771768.jpg';
const SHEET_MICRO_PROPS = '/src/assets/images/sheet_map_micro_props_1797972911006.jpg';
const SHEET_SPELLS_A = '/src/assets/images/sheet_spells_a_1798130492046.jpg';
const SHEET_SPELLS_B = '/src/assets/images/sheet_spells_b_1798130495495.jpg';
const SHEET_SPELLS_C = '/src/assets/images/sheet_spells_c_1798130492166.jpg';
const SHEET_CASTLES_EXTRA = '/src/assets/images/sheet_castles_extra_1798292573598.jpg';
const SHEET_PORTRAITS_EXTRA = '/src/assets/images/sheet_portraits_extra_1798292575342.jpg';
const SHEET_RAMPART = '/src/assets/images/sheet_rampart_units_1798292576548.jpg';
const SHEET_INFERNO = '/src/assets/images/sheet_inferno_units_1798292576667.jpg';
const SHEET_DUNGEON = '/src/assets/images/sheet_dungeon_units_1798292577332.jpg';
const SHEET_STRONGHOLD = '/src/assets/images/sheet_stronghold_units_1798292577892.jpg';
const SHEET_FORTRESS = '/src/assets/images/sheet_fortress_units_1798293589087.jpg';
const SHEET_CONFLUX = '/src/assets/images/sheet_conflux_units_1798293589357.jpg';
const SHEET_COVE = '/src/assets/images/sheet_cove_units_1798293590728.jpg';
const SHEET_KNIGHTS_A = '/src/assets/images/sheet_knights_pack_a_1798293593529.jpg';
const SHEET_KNIGHTS_B = '/src/assets/images/sheet_knights_pack_b_1798293595282.jpg';
const SHEET_PORTRAITS_KNIGHTS = '/src/assets/images/sheet_portraits_knights_1798293595285.jpg';
const SHEET_CELESTIAL = '/src/assets/images/sheet_celestial_units_1798293942772.jpg';
const SHEET_CINDER = '/src/assets/images/sheet_cinder_units_clean_1798293958841.jpg';
const SHEET_CASTLES_NEW = '/src/assets/images/sheet_castles_new_pair_1798293944988.jpg';
const SHEET_PORTRAITS_NEW = '/src/assets/images/sheet_portraits_new_factions_1798293944271.jpg';
const SHEET_TREES_GROUNDED_A = '/src/assets/images/trees_grounded_a_1798730595358.jpg';
const SHEET_TREES_GROUNDED_B = '/src/assets/images/trees_grounded_b_1798730596562.jpg';
const SHEET_TREES_GROUNDED_D = '/src/assets/images/trees_grounded_d_1798730597342.jpg';
const SHEET_MOUNTAINS_VARIED = '/src/assets/images/mountains_flat_a_1798730598117.jpg';
const SHEET_DECOR_NATURE = '/src/assets/images/sheet_decor_nature_1798295586166.jpg';
const SHEET_DECOR_LANDMARKS = '/src/assets/images/sheet_decor_landmarks_1798295586301.jpg';
const SHEET_MOUNTAINS_EXTRA = '/src/assets/images/mountains_flat_b_1798730598229.jpg';
const SHEET_ARTIFACTS_A = '/src/assets/images/artifacts_sheet_a_1798571126610.jpg';
const SHEET_ARTIFACTS_B = '/src/assets/images/artifacts_sheet_b_1798571127264.jpg';
const SHEET_ARTIFACTS_C = '/src/assets/images/artifacts_sheet_c_1798572778544.jpg';
const SHEET_ARTIFACTS_D = '/src/assets/images/artifacts_sheet_d_1798572778537.jpg';
const SHEET_ARTIFACTS_E = '/src/assets/images/artifacts_sheet_e_1798573975697.jpg';
const SHEET_HERO_STATS = '/src/assets/images/hero_stats_sheet_1798641174701.jpg';
const SHEET_HERO_INFO = '/src/assets/images/hero_info_sheet_1798641175014.jpg';
const SHEET_HERO_WM = '/src/assets/images/hero_warmachines_sheet_1798641176079.jpg';
const SHEET_HERO_SKILLS = '/src/assets/images/hero_skills_sheet_1798641179914.jpg';
const IMG_HERO_SPELLBOOK = '/src/assets/images/hero_spellbook_icon_1798641178417.jpg';

export type SpriteSpec = {
  sheet: string;
  cols: number;
  rows: number;
  col: number;
  row: number;
  /** Optional fractional cell padding tweaks (positive expands inward, negative bleeds out) */
  padX?: number;
  padY?: number;
  /** Bottom alignment inside output square canvas (0 = fill/center, 1 = grounded bottom) */
  ground?: boolean;
  /** Tight-crop painted icon on dark obsidian background without erasing internal shadows */
  darkCrop?: boolean;
  /** Fill edge-to-edge when the icon itself is a full square painting */
  darkBleed?: boolean;
  /** Crop rectangular portrait cell cleanly inside its dividing lines into a crisp square */
  portraitCrop?: boolean;
  /** Optional CSS canvas filter baked into the extracted PNG (for color-shifted faction variants) */
  filter?: string;
  /** Remove enclosed white pockets, strip outer fringe halos, and soften dark cartoon contours so foliage blends seamlessly into the map floor */
  cleanFoliage?: boolean;
  /** Optional minimum channel threshold for erasing interior neutral white gaps (higher protects snow/white bark/blossoms) */
  interiorWhiteTol?: number;
  /** Softly feather the bottom skirt/edge alpha so mountains melt organically into the map terrain */
  softGroundBase?: boolean;
};

export const SPRITE_REGISTRY: Record<string, SpriteSpec> = {
  // Castle (Order) Units + Mounted Hero
  pikeman: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  marksman: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  griffin: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  crusader: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  monk: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  cavalier: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  archangel: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  hero_order: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 3, row: 1, ground: true },

  // Necropolis Units + Mounted Hero
  skeleton: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  zombie: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  wraith: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  vampire_lord: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  lich: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  dread_knight: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  bone_dragon: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  hero_necropolis: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 3, row: 1, ground: true },

  // Tower (Arcane) Units + Mounted Hero
  gremlin: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  gargoyle: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  iron_golem: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  mage: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  genie: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  naga_queen: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  titan: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  hero_arcane: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 3, row: 1, ground: true },

  // Neutral Creatures + Map Landmarks
  minotaur_king: { sheet: SHEET_EXTRAS, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  ruby_dragon: { sheet: SHEET_EXTRAS, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  prop_arena: { sheet: SHEET_EXTRAS, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  prop_fountain: { sheet: SHEET_EXTRAS, cols: 2, rows: 2, col: 1, row: 1, ground: true },

  // Castles & Windmill
  castle_order: { sheet: SHEET_CASTLES, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  castle_necropolis: { sheet: SHEET_CASTLES, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  castle_arcane: { sheet: SHEET_CASTLES, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  prop_windmill: { sheet: SHEET_CASTLES, cols: 2, rows: 2, col: 1, row: 1, ground: true },

  // Forests, Mountains, Mines & Chest
  prop_forest: { sheet: SHEET_TREES_GROUNDED_A, cols: 2, rows: 2, col: 0, row: 0, ground: true, cleanFoliage: true, interiorWhiteTol: 244, softGroundBase: true },
  prop_mountain: { sheet: SHEET_MOUNTAINS_VARIED, cols: 2, rows: 2, col: 1, row: 1, ground: true, cleanFoliage: true, interiorWhiteTol: 248, softGroundBase: true },
  prop_mine: { sheet: SHEET_PROPS, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  prop_chest: { sheet: SHEET_PROPS, cols: 2, rows: 2, col: 1, row: 1, ground: true },

  // Painted Resource Pickups (Sheet A & C)
  prop_gold_pile: { sheet: SHEET_RESOURCES_A, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  prop_wood_pile: { sheet: SHEET_RESOURCES_A, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  prop_ore_pile: { sheet: SHEET_RESOURCES_A, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  prop_gems_pile: { sheet: SHEET_RESOURCES_A, cols: 2, rows: 2, col: 1, row: 1, ground: true },
  prop_mercury_pile: { sheet: SHEET_RESOURCES_C, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  prop_sulfur_pile: { sheet: SHEET_RESOURCES_C, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  prop_crystal_pile: { sheet: SHEET_RESOURCES_C, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  prop_artifact_relic: { sheet: SHEET_RESOURCES_C, cols: 2, rows: 2, col: 1, row: 1, ground: true },

  // Painted Artifact Icons (2x2 sheets on solid white)
  artifact_blade_of_erathia: { sheet: SHEET_ARTIFACTS_A, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  artifact_shield_of_dwarves: { sheet: SHEET_ARTIFACTS_A, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  artifact_helm_of_chaos: { sheet: SHEET_ARTIFACTS_A, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  artifact_breastplate_brimstone: { sheet: SHEET_ARTIFACTS_A, cols: 2, rows: 2, col: 1, row: 1, ground: true },
  artifact_boots_speed: { sheet: SHEET_ARTIFACTS_B, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  artifact_ring_vitality: { sheet: SHEET_ARTIFACTS_B, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  artifact_alt_axe: { sheet: SHEET_ARTIFACTS_C, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  artifact_alt_crown: { sheet: SHEET_ARTIFACTS_C, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  artifact_alt_dragon_shield: { sheet: SHEET_ARTIFACTS_C, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  artifact_alt_wizard_cloak: { sheet: SHEET_ARTIFACTS_C, cols: 2, rows: 2, col: 1, row: 1, ground: true },
  artifact_alt_staff: { sheet: SHEET_ARTIFACTS_D, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  artifact_alt_horned_helm: { sheet: SHEET_ARTIFACTS_D, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  artifact_alt_sapphire_ring: { sheet: SHEET_ARTIFACTS_D, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  artifact_alt_emerald_armor: { sheet: SHEET_ARTIFACTS_D, cols: 2, rows: 2, col: 1, row: 1, ground: true },
  artifact_alt_boots: { sheet: SHEET_ARTIFACTS_E, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  artifact_alt_gloves: { sheet: SHEET_ARTIFACTS_E, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  artifact_alt_ruby_necklace: { sheet: SHEET_ARTIFACTS_E, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  artifact_alt_emerald_amulet: { sheet: SHEET_ARTIFACTS_E, cols: 2, rows: 2, col: 1, row: 1, ground: true },

  // Painted Landmarks (Sheet B)
  prop_waterwheel: { sheet: SHEET_LANDMARKS_B, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  prop_campfire: { sheet: SHEET_LANDMARKS_B, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  prop_learning_stone: { sheet: SHEET_LANDMARKS_B, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  prop_shrine: { sheet: SHEET_LANDMARKS_B, cols: 2, rows: 2, col: 1, row: 1, ground: true },

  // Small (50% scale) Decorative Terrain Props (Micro Props Sheet)
  prop_boulder_cluster: { sheet: SHEET_MICRO_PROPS, cols: 2, rows: 2, col: 0, row: 0, ground: true, softGroundBase: true },
  prop_ruin_pillars: { sheet: SHEET_MICRO_PROPS, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  prop_thicket: { sheet: SHEET_TREES_GROUNDED_B, cols: 2, rows: 2, col: 1, row: 1, ground: true, cleanFoliage: true, interiorWhiteTol: 244, softGroundBase: true },
  prop_fallen_log: { sheet: SHEET_MICRO_PROPS, cols: 2, rows: 2, col: 1, row: 1, ground: true, cleanFoliage: true, softGroundBase: true },

  // Painted Spell Icons (12 Spells on dark obsidian sheets)
  spell_magic_arrow: { sheet: SHEET_SPELLS_A, cols: 2, rows: 2, col: 0, row: 0, darkCrop: true, darkBleed: true },
  spell_bless: { sheet: SHEET_SPELLS_A, cols: 2, rows: 2, col: 1, row: 0, darkCrop: true, darkBleed: true },
  spell_curse: { sheet: SHEET_SPELLS_A, cols: 2, rows: 2, col: 0, row: 1, darkCrop: true, darkBleed: true },
  spell_haste: { sheet: SHEET_SPELLS_A, cols: 2, rows: 2, col: 1, row: 1, darkCrop: true, darkBleed: true },

  spell_shield: { sheet: SHEET_SPELLS_B, cols: 2, rows: 2, col: 0, row: 0, darkCrop: true },
  spell_slow: { sheet: SHEET_SPELLS_B, cols: 2, rows: 2, col: 1, row: 0, darkCrop: true },
  spell_cure: { sheet: SHEET_SPELLS_B, cols: 2, rows: 2, col: 0, row: 1, darkCrop: true },
  spell_stone_skin: { sheet: SHEET_SPELLS_B, cols: 2, rows: 2, col: 1, row: 1, darkCrop: true },

  spell_lightning: { sheet: SHEET_SPELLS_C, cols: 2, rows: 2, col: 0, row: 0, darkCrop: true },
  spell_fireball: { sheet: SHEET_SPELLS_C, cols: 2, rows: 2, col: 1, row: 0, darkCrop: true },
  spell_chain_lightning: { sheet: SHEET_SPELLS_C, cols: 2, rows: 2, col: 0, row: 1, darkCrop: true },
  spell_resurrection: { sheet: SHEET_SPELLS_C, cols: 2, rows: 2, col: 1, row: 1, darkCrop: true },

  // Hero UI Primary Stats (2x2 painted sheet)
  ui_stat_attack: { sheet: SHEET_HERO_STATS, cols: 2, rows: 2, col: 0, row: 0, padX: 0.048, padY: 0.048, portraitCrop: true },
  ui_stat_defense: { sheet: SHEET_HERO_STATS, cols: 2, rows: 2, col: 1, row: 0, padX: 0.048, padY: 0.048, portraitCrop: true },
  ui_stat_power: { sheet: SHEET_HERO_STATS, cols: 2, rows: 2, col: 0, row: 1, padX: 0.048, padY: 0.048, portraitCrop: true },
  ui_stat_knowledge: { sheet: SHEET_HERO_STATS, cols: 2, rows: 2, col: 1, row: 1, padX: 0.048, padY: 0.048, portraitCrop: true },

  // Hero UI Info / Experience / Spell Points / Morale / Luck (2x2 painted sheet)
  ui_experience: { sheet: SHEET_HERO_INFO, cols: 2, rows: 2, col: 0, row: 0, padX: 0.035, padY: 0.035, portraitCrop: true },
  ui_spell_points: { sheet: SHEET_HERO_INFO, cols: 2, rows: 2, col: 1, row: 0, padX: 0.035, padY: 0.035, portraitCrop: true },
  ui_morale: { sheet: SHEET_HERO_INFO, cols: 2, rows: 2, col: 0, row: 1, padX: 0.035, padY: 0.035, portraitCrop: true },
  ui_luck: { sheet: SHEET_HERO_INFO, cols: 2, rows: 2, col: 1, row: 1, padX: 0.035, padY: 0.035, portraitCrop: true },

  // Hero UI War Machines & Specialty (2x2 painted sheet)
  wm_ballista: { sheet: SHEET_HERO_WM, cols: 2, rows: 2, col: 0, row: 0, padX: 0.04, padY: 0.04, portraitCrop: true },
  wm_ammo_cart: { sheet: SHEET_HERO_WM, cols: 2, rows: 2, col: 1, row: 0, padX: 0.04, padY: 0.04, portraitCrop: true },
  wm_first_aid_tent: { sheet: SHEET_HERO_WM, cols: 2, rows: 2, col: 0, row: 1, padX: 0.04, padY: 0.04, portraitCrop: true },
  ui_specialty: { sheet: SHEET_HERO_WM, cols: 2, rows: 2, col: 1, row: 1, padX: 0.04, padY: 0.04, portraitCrop: true },

  // Hero UI Spellbook Tome (single painted icon)
  ui_spellbook: { sheet: IMG_HERO_SPELLBOOK, cols: 1, rows: 1, col: 0, row: 0, padX: 0.01, padY: 0.01, portraitCrop: true },

  // Secondary Skills (3x3 painted sheet)
  skill_logistics: { sheet: SHEET_HERO_SKILLS, cols: 3, rows: 3, col: 0, row: 0, padX: 0.062, padY: 0.062, portraitCrop: true },
  skill_offense: { sheet: SHEET_HERO_SKILLS, cols: 3, rows: 3, col: 1, row: 0, padX: 0.062, padY: 0.062, portraitCrop: true },
  skill_armorer: { sheet: SHEET_HERO_SKILLS, cols: 3, rows: 3, col: 2, row: 0, padX: 0.062, padY: 0.062, portraitCrop: true },
  skill_archery: { sheet: SHEET_HERO_SKILLS, cols: 3, rows: 3, col: 0, row: 1, padX: 0.062, padY: 0.062, portraitCrop: true },
  skill_wisdom: { sheet: SHEET_HERO_SKILLS, cols: 3, rows: 3, col: 1, row: 1, padX: 0.062, padY: 0.062, portraitCrop: true },
  skill_mysticism: { sheet: SHEET_HERO_SKILLS, cols: 3, rows: 3, col: 2, row: 1, padX: 0.062, padY: 0.062, portraitCrop: true },
  skill_leadership: { sheet: SHEET_HERO_SKILLS, cols: 3, rows: 3, col: 0, row: 2, padX: 0.062, padY: 0.062, portraitCrop: true },
  skill_luck: { sheet: SHEET_HERO_SKILLS, cols: 3, rows: 3, col: 1, row: 2, padX: 0.062, padY: 0.062, portraitCrop: true },
  skill_necromancy: { sheet: SHEET_HERO_SKILLS, cols: 3, rows: 3, col: 2, row: 2, padX: 0.062, padY: 0.062, portraitCrop: true },

  // 7 New Map Castles + Neutral Watchtower
  castle_rampart: { sheet: SHEET_CASTLES_EXTRA, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  castle_inferno: { sheet: SHEET_CASTLES_EXTRA, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  castle_dungeon: { sheet: SHEET_CASTLES_EXTRA, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  castle_stronghold: { sheet: SHEET_CASTLES_EXTRA, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  castle_fortress: { sheet: SHEET_CASTLES_EXTRA, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  castle_conflux: { sheet: SHEET_CASTLES_EXTRA, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  castle_cove: { sheet: SHEET_CASTLES_EXTRA, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  castle_neutral: { sheet: SHEET_CASTLES_EXTRA, cols: 4, rows: 2, col: 3, row: 1, ground: true },
  castle_celestial: { sheet: SHEET_CASTLES_NEW, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  castle_cinder: { sheet: SHEET_CASTLES_NEW, cols: 2, rows: 2, col: 1, row: 0, ground: true },

  // 8 New Hero Portraits (4x2 sheet)
  portrait_ranger: { sheet: SHEET_PORTRAITS_EXTRA, cols: 4, rows: 2, col: 0, row: 0, portraitCrop: true },
  portrait_demoniac: { sheet: SHEET_PORTRAITS_EXTRA, cols: 4, rows: 2, col: 1, row: 0, portraitCrop: true },
  portrait_overlord: { sheet: SHEET_PORTRAITS_EXTRA, cols: 4, rows: 2, col: 2, row: 0, portraitCrop: true },
  portrait_barbarian: { sheet: SHEET_PORTRAITS_EXTRA, cols: 4, rows: 2, col: 3, row: 0, portraitCrop: true },
  portrait_witch: { sheet: SHEET_PORTRAITS_EXTRA, cols: 4, rows: 2, col: 0, row: 1, portraitCrop: true },
  portrait_elementalist: { sheet: SHEET_PORTRAITS_EXTRA, cols: 4, rows: 2, col: 1, row: 1, portraitCrop: true },
  portrait_captain: { sheet: SHEET_PORTRAITS_EXTRA, cols: 4, rows: 2, col: 2, row: 1, portraitCrop: true },
  portrait_dragon_knight: { sheet: SHEET_PORTRAITS_EXTRA, cols: 4, rows: 2, col: 3, row: 1, portraitCrop: true },

  // 8 New Knight Hero Portraits (4x2 sheet)
  portrait_paladin_lady: { sheet: SHEET_PORTRAITS_KNIGHTS, cols: 4, rows: 2, col: 0, row: 0, portraitCrop: true },
  portrait_crimson_templar: { sheet: SHEET_PORTRAITS_KNIGHTS, cols: 4, rows: 2, col: 1, row: 0, portraitCrop: true },
  portrait_sun_prince: { sheet: SHEET_PORTRAITS_KNIGHTS, cols: 4, rows: 2, col: 2, row: 0, portraitCrop: true },
  portrait_emerald_archer: { sheet: SHEET_PORTRAITS_KNIGHTS, cols: 4, rows: 2, col: 3, row: 0, portraitCrop: true },
  portrait_frost_mage: { sheet: SHEET_PORTRAITS_KNIGHTS, cols: 4, rows: 2, col: 0, row: 1, portraitCrop: true },
  portrait_death_commander: { sheet: SHEET_PORTRAITS_KNIGHTS, cols: 4, rows: 2, col: 1, row: 1, portraitCrop: true },
  portrait_pirate_commodore: { sheet: SHEET_PORTRAITS_KNIGHTS, cols: 4, rows: 2, col: 2, row: 1, portraitCrop: true },
  portrait_inferno_warlord: { sheet: SHEET_PORTRAITS_KNIGHTS, cols: 4, rows: 2, col: 3, row: 1, portraitCrop: true },

  // 4 New Hero Portraits (Celestial & Volcanic Forge 2x2 sheet)
  portrait_seraph_knight: { sheet: SHEET_PORTRAITS_NEW, cols: 2, rows: 2, col: 0, row: 0, portraitCrop: true },
  portrait_solar_oracle: { sheet: SHEET_PORTRAITS_NEW, cols: 2, rows: 2, col: 1, row: 0, portraitCrop: true },
  portrait_forge_thane: { sheet: SHEET_PORTRAITS_NEW, cols: 2, rows: 2, col: 0, row: 1, portraitCrop: true },
  portrait_pyro_smith: { sheet: SHEET_PORTRAITS_NEW, cols: 2, rows: 2, col: 1, row: 1, portraitCrop: true },

  // Rampart (Bastião Élfico) — Bespoke Sheet
  centaur: { sheet: SHEET_RAMPART, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  dwarf: { sheet: SHEET_RAMPART, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  wood_elf: { sheet: SHEET_RAMPART, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  pegasus: { sheet: SHEET_RAMPART, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  dendroid: { sheet: SHEET_RAMPART, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  unicorn: { sheet: SHEET_RAMPART, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  green_dragon: { sheet: SHEET_RAMPART, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  hero_rampart: { sheet: SHEET_RAMPART, cols: 4, rows: 2, col: 3, row: 1, ground: true },

  // Inferno — Bespoke Sheet
  imp: { sheet: SHEET_INFERNO, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  gog: { sheet: SHEET_INFERNO, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  hell_hound: { sheet: SHEET_INFERNO, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  demon: { sheet: SHEET_INFERNO, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  pit_fiend: { sheet: SHEET_INFERNO, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  efreet: { sheet: SHEET_INFERNO, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  devil: { sheet: SHEET_INFERNO, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  hero_inferno: { sheet: SHEET_INFERNO, cols: 4, rows: 2, col: 3, row: 1, ground: true },

  // Dungeon (Masmorra) — Bespoke Sheet
  troglodyte: { sheet: SHEET_DUNGEON, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  harpy: { sheet: SHEET_DUNGEON, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  beholder: { sheet: SHEET_DUNGEON, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  medusa: { sheet: SHEET_DUNGEON, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  minotaur: { sheet: SHEET_DUNGEON, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  manticore: { sheet: SHEET_DUNGEON, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  black_dragon: { sheet: SHEET_DUNGEON, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  hero_dungeon: { sheet: SHEET_DUNGEON, cols: 4, rows: 2, col: 3, row: 1, ground: true },

  // Stronghold (Fortaleza Bárbara) — Bespoke Sheet
  goblin: { sheet: SHEET_STRONGHOLD, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  wolf_rider: { sheet: SHEET_STRONGHOLD, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  orc: { sheet: SHEET_STRONGHOLD, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  ogre: { sheet: SHEET_STRONGHOLD, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  roc: { sheet: SHEET_STRONGHOLD, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  cyclops: { sheet: SHEET_STRONGHOLD, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  behemoth: { sheet: SHEET_STRONGHOLD, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  hero_stronghold: { sheet: SHEET_STRONGHOLD, cols: 4, rows: 2, col: 3, row: 1, ground: true },

  // Fortress (Pântano Selvagem) — Bespoke Sheet
  gnoll: { sheet: SHEET_FORTRESS, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  lizardman: { sheet: SHEET_FORTRESS, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  serpent_fly: { sheet: SHEET_FORTRESS, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  basilisk: { sheet: SHEET_FORTRESS, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  gorgon: { sheet: SHEET_FORTRESS, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  wyvern: { sheet: SHEET_FORTRESS, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  hydra: { sheet: SHEET_FORTRESS, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  hero_fortress: { sheet: SHEET_FORTRESS, cols: 4, rows: 2, col: 3, row: 1, ground: true },

  // Conflux (Confluência) — Bespoke Sheet
  pixie: { sheet: SHEET_CONFLUX, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  air_elemental: { sheet: SHEET_CONFLUX, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  water_elemental: { sheet: SHEET_CONFLUX, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  fire_elemental: { sheet: SHEET_CONFLUX, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  earth_elemental: { sheet: SHEET_CONFLUX, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  psychic_elemental: { sheet: SHEET_CONFLUX, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  phoenix: { sheet: SHEET_CONFLUX, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  hero_conflux: { sheet: SHEET_CONFLUX, cols: 4, rows: 2, col: 3, row: 1, ground: true },

  // Cove (Enseada Pirata) — Bespoke Sheet
  nymph: { sheet: SHEET_COVE, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  crew_mate: { sheet: SHEET_COVE, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  pirate: { sheet: SHEET_COVE, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  stormbird: { sheet: SHEET_COVE, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  sea_witch: { sheet: SHEET_COVE, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  nix: { sheet: SHEET_COVE, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  sea_serpent: { sheet: SHEET_COVE, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  hero_cove: { sheet: SHEET_COVE, cols: 4, rows: 2, col: 3, row: 1, ground: true },

  // Varied Mounted Knight Options — Pack A (Classic & Noble Riders)
  knight_royal_paladin: { sheet: SHEET_KNIGHTS_A, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  knight_crimson_templar: { sheet: SHEET_KNIGHTS_A, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  knight_sun_cavalier: { sheet: SHEET_KNIGHTS_A, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  knight_emerald_warden: { sheet: SHEET_KNIGHTS_A, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  knight_frost_arcane: { sheet: SHEET_KNIGHTS_A, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  knight_obsidian_black: { sheet: SHEET_KNIGHTS_A, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  knight_valkyrie: { sheet: SHEET_KNIGHTS_A, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  knight_desert_nomad: { sheet: SHEET_KNIGHTS_A, cols: 4, rows: 2, col: 3, row: 1, ground: true },

  // Varied Mounted Knight Options — Pack B (Mythic & Beast Riders)
  knight_hellknight: { sheet: SHEET_KNIGHTS_B, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  knight_death_rider: { sheet: SHEET_KNIGHTS_B, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  knight_wolf_warchief: { sheet: SHEET_KNIGHTS_B, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  knight_sky_pegasus: { sheet: SHEET_KNIGHTS_B, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  knight_unicorn_ranger: { sheet: SHEET_KNIGHTS_B, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  knight_drake_overlord: { sheet: SHEET_KNIGHTS_B, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  knight_boar_dwarf: { sheet: SHEET_KNIGHTS_B, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  knight_shadow_wyvern: { sheet: SHEET_KNIGHTS_B, cols: 4, rows: 2, col: 3, row: 1, ground: true },

  // Celestial (Cidadela Celestial) — Bespoke Sheet
  cherub: { sheet: SHEET_CELESTIAL, cols: 4, rows: 2, col: 0, row: 0, padX: 0.02, padY: 0.03, ground: true },
  sky_lancer: { sheet: SHEET_CELESTIAL, cols: 4, rows: 2, col: 1, row: 0, padX: 0.02, padY: 0.03, ground: true },
  solar_griffin: { sheet: SHEET_CELESTIAL, cols: 4, rows: 2, col: 2, row: 0, padX: 0.02, padY: 0.03, ground: true },
  valkyrie_guard: { sheet: SHEET_CELESTIAL, cols: 4, rows: 2, col: 3, row: 0, padX: 0.02, padY: 0.03, ground: true },
  sun_priest: { sheet: SHEET_CELESTIAL, cols: 4, rows: 2, col: 0, row: 1, padX: 0.02, padY: 0.03, ground: true },
  radiant_pegasus: { sheet: SHEET_CELESTIAL, cols: 4, rows: 2, col: 1, row: 1, padX: 0.02, padY: 0.03, ground: true },
  seraphim: { sheet: SHEET_CELESTIAL, cols: 4, rows: 2, col: 2, row: 1, padX: 0.02, padY: 0.03, ground: true },
  hero_celestial: { sheet: SHEET_CELESTIAL, cols: 4, rows: 2, col: 3, row: 1, padX: 0.02, padY: 0.03, ground: true },

  // Cinder (Forja Vulcânica) — Bespoke Clean Sheet
  ember_goblin: { sheet: SHEET_CINDER, cols: 4, rows: 2, col: 0, row: 0, padX: 0.02, padY: 0.03, ground: true },
  forge_dwarf: { sheet: SHEET_CINDER, cols: 4, rows: 2, col: 1, row: 0, padX: 0.02, padY: 0.03, ground: true },
  lava_hound: { sheet: SHEET_CINDER, cols: 4, rows: 2, col: 2, row: 0, padX: 0.02, padY: 0.03, ground: true },
  iron_automaton: { sheet: SHEET_CINDER, cols: 4, rows: 2, col: 3, row: 0, padX: 0.02, padY: 0.03, ground: true },
  magma_golem: { sheet: SHEET_CINDER, cols: 4, rows: 2, col: 0, row: 1, padX: 0.02, padY: 0.03, ground: true },
  ember_drake: { sheet: SHEET_CINDER, cols: 4, rows: 2, col: 1, row: 1, padX: 0.02, padY: 0.03, ground: true },
  colossus_forge: { sheet: SHEET_CINDER, cols: 4, rows: 2, col: 2, row: 1, padX: 0.02, padY: 0.03, ground: true },
  hero_cinder: { sheet: SHEET_CINDER, cols: 4, rows: 2, col: 3, row: 1, padX: 0.02, padY: 0.03, ground: true },

  // Varied Natural Forests (all replaced with borderless grounded painterly groves — zero floating roots or ink outlines)
  forest_oak: { sheet: SHEET_TREES_GROUNDED_A, cols: 2, rows: 2, col: 0, row: 0, ground: true, cleanFoliage: true, interiorWhiteTol: 244, softGroundBase: true },
  forest_autumn: { sheet: SHEET_TREES_GROUNDED_A, cols: 2, rows: 2, col: 0, row: 1, ground: true, cleanFoliage: true, interiorWhiteTol: 244, softGroundBase: true },
  forest_willow: { sheet: SHEET_TREES_GROUNDED_D, cols: 2, rows: 2, col: 0, row: 1, ground: true, cleanFoliage: true, interiorWhiteTol: 244, softGroundBase: true, filter: 'brightness(1.06) saturate(1.1) hue-rotate(8deg)' },
  forest_pine: { sheet: SHEET_TREES_GROUNDED_A, cols: 2, rows: 2, col: 1, row: 0, ground: true, cleanFoliage: true, interiorWhiteTol: 244, softGroundBase: true },
  forest_blossom: { sheet: SHEET_TREES_GROUNDED_B, cols: 2, rows: 2, col: 1, row: 0, ground: true, cleanFoliage: true, interiorWhiteTol: 248, softGroundBase: true },
  forest_dead: { sheet: SHEET_TREES_GROUNDED_A, cols: 2, rows: 2, col: 1, row: 1, ground: true, cleanFoliage: true, interiorWhiteTol: 244, softGroundBase: true, filter: 'brightness(0.76) saturate(0.28) contrast(1.08)' },
  forest_palm: { sheet: SHEET_TREES_GROUNDED_D, cols: 2, rows: 2, col: 1, row: 1, ground: true, cleanFoliage: true, interiorWhiteTol: 244, softGroundBase: true },
  forest_redwood: { sheet: SHEET_TREES_GROUNDED_A, cols: 2, rows: 2, col: 1, row: 0, ground: true, cleanFoliage: true, interiorWhiteTol: 244, softGroundBase: true, filter: 'brightness(0.9) saturate(1.14) hue-rotate(-10deg)' },

  // Extra Biome & Scale-Varied Forests (all grounded on feathered mossy/sandy/marsh turf)
  forest_cypress: { sheet: SHEET_TREES_GROUNDED_B, cols: 2, rows: 2, col: 0, row: 0, ground: true, cleanFoliage: true, interiorWhiteTol: 244, softGroundBase: true },
  forest_saplings: { sheet: SHEET_TREES_GROUNDED_B, cols: 2, rows: 2, col: 1, row: 1, ground: true, cleanFoliage: true, interiorWhiteTol: 244, softGroundBase: true },
  forest_elder_oak: { sheet: SHEET_TREES_GROUNDED_A, cols: 2, rows: 2, col: 1, row: 1, ground: true, cleanFoliage: true, interiorWhiteTol: 244, softGroundBase: true },
  forest_taiga: { sheet: SHEET_TREES_GROUNDED_A, cols: 2, rows: 2, col: 1, row: 0, ground: true, cleanFoliage: true, interiorWhiteTol: 246, softGroundBase: true, filter: 'brightness(1.06) saturate(0.72) hue-rotate(14deg)' },
  forest_oasis: { sheet: SHEET_TREES_GROUNDED_D, cols: 2, rows: 2, col: 0, row: 0, ground: true, cleanFoliage: true, interiorWhiteTol: 244, softGroundBase: true },
  forest_mangrove: { sheet: SHEET_TREES_GROUNDED_D, cols: 2, rows: 2, col: 0, row: 1, ground: true, cleanFoliage: true, interiorWhiteTol: 244, softGroundBase: true },
  forest_acacia: { sheet: SHEET_TREES_GROUNDED_D, cols: 2, rows: 2, col: 1, row: 0, ground: true, cleanFoliage: true, interiorWhiteTol: 244, softGroundBase: true },
  forest_birch: { sheet: SHEET_TREES_GROUNDED_B, cols: 2, rows: 2, col: 0, row: 1, ground: true, cleanFoliage: true, interiorWhiteTol: 248, softGroundBase: true },

  // Varied Mountain Formations (8 ranges — flat-bottomed painterly foothills melting seamlessly into terrain)
  mountain_snow: { sheet: SHEET_MOUNTAINS_VARIED, cols: 2, rows: 2, col: 0, row: 0, ground: true, cleanFoliage: true, interiorWhiteTol: 249, softGroundBase: true },
  mountain_highland: { sheet: SHEET_MOUNTAINS_VARIED, cols: 2, rows: 2, col: 1, row: 0, ground: true, cleanFoliage: true, interiorWhiteTol: 248, softGroundBase: true },
  mountain_mesa: { sheet: SHEET_MOUNTAINS_EXTRA, cols: 2, rows: 2, col: 0, row: 0, ground: true, cleanFoliage: true, interiorWhiteTol: 248, softGroundBase: true },
  mountain_volcanic: { sheet: SHEET_MOUNTAINS_EXTRA, cols: 2, rows: 2, col: 0, row: 1, ground: true, cleanFoliage: true, interiorWhiteTol: 248, softGroundBase: true },
  mountain_icy_spire: { sheet: SHEET_MOUNTAINS_VARIED, cols: 2, rows: 2, col: 0, row: 0, ground: true, cleanFoliage: true, interiorWhiteTol: 249, softGroundBase: true, filter: 'brightness(1.06) saturate(0.84) hue-rotate(12deg)' },
  mountain_foothills: { sheet: SHEET_MOUNTAINS_VARIED, cols: 2, rows: 2, col: 0, row: 1, ground: true, cleanFoliage: true, interiorWhiteTol: 248, softGroundBase: true },
  mountain_spires: { sheet: SHEET_MOUNTAINS_EXTRA, cols: 2, rows: 2, col: 1, row: 0, ground: true, cleanFoliage: true, interiorWhiteTol: 248, softGroundBase: true },
  mountain_volcano_crater: { sheet: SHEET_MOUNTAINS_EXTRA, cols: 2, rows: 2, col: 1, row: 1, ground: true, cleanFoliage: true, interiorWhiteTol: 249, softGroundBase: true },

  // Varied Nature Ground Props (8 props)
  decor_flowers: { sheet: SHEET_DECOR_NATURE, cols: 4, rows: 2, col: 0, row: 0, padX: 0.01, padY: 0.01, ground: true, cleanFoliage: true, interiorWhiteTol: 242 },
  decor_mushrooms: { sheet: SHEET_DECOR_NATURE, cols: 4, rows: 2, col: 1, row: 0, padX: 0.01, padY: 0.01, ground: true, cleanFoliage: true },
  decor_stones: { sheet: SHEET_DECOR_NATURE, cols: 4, rows: 2, col: 2, row: 0, padX: 0.01, padY: 0.01, ground: true, cleanFoliage: true },
  decor_reeds: { sheet: SHEET_DECOR_NATURE, cols: 4, rows: 2, col: 3, row: 0, padX: 0.01, padY: 0.01, ground: true, cleanFoliage: true },
  decor_cactus: { sheet: SHEET_DECOR_NATURE, cols: 4, rows: 2, col: 0, row: 1, padX: 0.01, padY: 0.01, ground: true, cleanFoliage: true },
  decor_crystals: { sheet: SHEET_DECOR_NATURE, cols: 4, rows: 2, col: 1, row: 1, padX: 0.01, padY: 0.01, ground: true },
  decor_hillock: { sheet: SHEET_DECOR_NATURE, cols: 4, rows: 2, col: 2, row: 1, padX: 0.01, padY: 0.01, ground: true, cleanFoliage: true },
  decor_sand_rocks: { sheet: SHEET_DECOR_NATURE, cols: 4, rows: 2, col: 3, row: 1, padX: 0.01, padY: 0.01, ground: true, cleanFoliage: true },

  // Varied Medieval Landmark Ground Props (8 props)
  decor_signpost: { sheet: SHEET_DECOR_LANDMARKS, cols: 4, rows: 2, col: 0, row: 0, padX: 0.01, padY: 0.01, ground: true },
  decor_well: { sheet: SHEET_DECOR_LANDMARKS, cols: 4, rows: 2, col: 1, row: 0, padX: 0.01, padY: 0.01, ground: true },
  decor_statue: { sheet: SHEET_DECOR_LANDMARKS, cols: 4, rows: 2, col: 2, row: 0, padX: 0.01, padY: 0.01, ground: true },
  decor_obelisk: { sheet: SHEET_DECOR_LANDMARKS, cols: 4, rows: 2, col: 3, row: 0, padX: 0.01, padY: 0.01, ground: true },
  decor_wagon: { sheet: SHEET_DECOR_LANDMARKS, cols: 4, rows: 2, col: 0, row: 1, padX: 0.01, padY: 0.01, ground: true },
  decor_cairn: { sheet: SHEET_DECOR_LANDMARKS, cols: 4, rows: 2, col: 1, row: 1, padX: 0.01, padY: 0.01, ground: true },
  decor_hay: { sheet: SHEET_DECOR_LANDMARKS, cols: 4, rows: 2, col: 2, row: 1, padX: 0.01, padY: 0.01, ground: true },
  decor_ivy_wall: { sheet: SHEET_DECOR_LANDMARKS, cols: 4, rows: 2, col: 3, row: 1, padX: 0.01, padY: 0.01, ground: true },
};

const sheetImageCache = new Map<string, Promise<HTMLImageElement>>();
const spriteUrlCache = new Map<string, string>();
const spritePromiseCache = new Map<string, Promise<string | null>>();

function loadSheet(url: string): Promise<HTMLImageElement> {
  const existing = sheetImageCache.get(url);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
  sheetImageCache.set(url, p);
  return p;
}

function isBgWhite(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  // Crisp tolerance for pure flat white #FFFFFF JPEGs
  return min >= 224 && max - min <= 26;
}

function isSoftFringeWhite(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return min >= 186 && max - min <= 34;
}

function extractTransparentSprite(img: HTMLImageElement, spec: SpriteSpec): string | null {
  try {
    const cellW = img.naturalWidth / spec.cols;
    const cellH = img.naturalHeight / spec.rows;
    const sx = Math.max(0, Math.floor(spec.col * cellW + (spec.padX || 0) * cellW));
    const sy = Math.max(0, Math.floor(spec.row * cellH + (spec.padY || 0) * cellH));
    const sw = Math.min(img.naturalWidth - sx, Math.floor(cellW - (spec.padX || 0) * cellW * 2));
    const sh = Math.min(img.naturalHeight - sy, Math.floor(cellH - (spec.padY || 0) * cellH * 2));
    if (sw <= 4 || sh <= 4) return null;

    if (spec.portraitCrop) {
      const insetX = sw * 0.025;
      const insetY = sh * 0.025;
      const pw = Math.max(4, sw - insetX * 2);
      const ph = Math.max(4, sh - insetY * 2);
      const side = Math.min(pw, ph);
      const px = sx + insetX + (pw - side) / 2;
      const py = sy + insetY + (ph - side) * 0.15;
      const outSize = 256;
      const out = document.createElement('canvas');
      out.width = outSize;
      out.height = outSize;
      const octx = out.getContext('2d');
      if (!octx) return null;
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';
      if (spec.filter) octx.filter = spec.filter;
      octx.drawImage(img, px, py, side, side, 0, 0, outSize, outSize);
      return out.toDataURL('image/png');
    }

    const work = document.createElement('canvas');
    work.width = sw;
    work.height = sh;
    const wctx = work.getContext('2d', { willReadFrequently: true });
    if (!wctx) return null;
    wctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

    const imgData = wctx.getImageData(0, 0, sw, sh);
    const data = imgData.data;

    if (spec.darkCrop) {
      // Sample average obsidian background from the 4 corners of the quadrant
      const corners = [
        0,
        (sw - 1) * 4,
        (sh - 1) * sw * 4,
        ((sh - 1) * sw + (sw - 1)) * 4,
      ];
      let bgR = 0;
      let bgG = 0;
      let bgB = 0;
      for (const cOff of corners) {
        bgR += data[cOff];
        bgG += data[cOff + 1];
        bgB += data[cOff + 2];
      }
      bgR /= 4;
      bgG /= 4;
      bgB /= 4;

      const diffThresh = spec.darkBleed ? 22 : 24;
      let minX = sw;
      let minY = sh;
      let maxX = -1;
      let maxY = -1;

      for (let y = 0; y < sh; y++) {
        let rowCount = 0;
        let rowMinX = sw;
        let rowMaxX = -1;
        for (let x = 0; x < sw; x++) {
          const off = (y * sw + x) * 4;
          const dist = Math.max(
            Math.abs(data[off] - bgR),
            Math.abs(data[off + 1] - bgG),
            Math.abs(data[off + 2] - bgB)
          );
          if (dist > diffThresh) {
            rowCount++;
            if (x < rowMinX) rowMinX = x;
            if (x > rowMaxX) rowMaxX = x;
          }
        }
        if (rowCount >= 4) {
          if (rowMinX < minX) minX = rowMinX;
          if (rowMaxX > maxX) maxX = rowMaxX;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }

      if (maxX <= minX || maxY <= minY) return null;

      // Trim 2px inward for full-bleed painted squares so zero dark outer rim leaks in
      const inset = spec.darkBleed ? 2 : 0;
      const sx2 = Math.min(maxX, minX + inset);
      const sy2 = Math.min(maxY, minY + inset);
      const cropW = Math.max(4, maxX - minX + 1 - inset * 2);
      const cropH = Math.max(4, maxY - minY + 1 - inset * 2);

      const outSize = 256;
      const out = document.createElement('canvas');
      out.width = outSize;
      out.height = outSize;
      const octx = out.getContext('2d');
      if (!octx) return null;

      octx.fillStyle = `rgb(${Math.round(bgR)}, ${Math.round(bgG)}, ${Math.round(bgB)})`;
      octx.fillRect(0, 0, outSize, outSize);
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';

      if (spec.darkBleed) {
        const scale = Math.max(outSize / cropW, outSize / cropH);
        const dw = cropW * scale;
        const dh = cropH * scale;
        octx.drawImage(work, sx2, sy2, cropW, cropH, (outSize - dw) / 2, (outSize - dh) / 2, dw, dh);
      } else {
        const maxDraw = outSize * 0.9;
        const scale = Math.min(maxDraw / cropW, maxDraw / cropH);
        const dw = cropW * scale;
        const dh = cropH * scale;
        octx.drawImage(work, sx2, sy2, cropW, cropH, (outSize - dw) / 2, (outSize - dh) / 2, dw, dh);
      }

      return out.toDataURL('image/png');
    }

    const total = sw * sh;
    const visited = new Uint8Array(total);
    const stack = new Int32Array(total);
    let sp = 0;

    const pushIfBg = (x: number, y: number) => {
      const idx = y * sw + x;
      if (visited[idx]) return;
      const off = idx * 4;
      if (isBgWhite(data[off], data[off + 1], data[off + 2])) {
        visited[idx] = 1;
        stack[sp++] = idx;
      }
    };

    // Seed flood fill from all 4 outer edges of the cell
    for (let x = 0; x < sw; x++) {
      pushIfBg(x, 0);
      pushIfBg(x, sh - 1);
    }
    for (let y = 0; y < sh; y++) {
      pushIfBg(0, y);
      pushIfBg(sw - 1, y);
    }

    // BFS remove exterior white background
    while (sp > 0) {
      const idx = stack[--sp];
      const off = idx * 4;
      data[off + 3] = 0;
      const x = idx % sw;
      const y = (idx - x) / sw;
      if (x > 0) pushIfBg(x - 1, y);
      if (x < sw - 1) pushIfBg(x + 1, y);
      if (y > 0) pushIfBg(x, y - 1);
      if (y < sh - 1) pushIfBg(x, y + 1);
    }

    // For forests, decorative trees & nature props:
    // 1) Erase trapped flat white gaps inside trunks/branches/roots/fronds
    if (spec.cleanFoliage) {
      const whiteMinTol = spec.interiorWhiteTol ?? 226;
      const whiteSatTol = spec.interiorWhiteTol ? 12 : 22;
      for (let i = 0; i < total; i++) {
        const off = i * 4;
        if (data[off + 3] === 0) continue;
        const r = data[off];
        const g = data[off + 1];
        const b = data[off + 2];
        const minC = Math.min(r, g, b);
        const maxC = Math.max(r, g, b);
        if (minC >= whiteMinTol && maxC - minC <= whiteSatTol) {
          data[off + 3] = 0;
        }
      }
    }

    // 2) Fringe de-halo along transparent boundaries (2 passes for cleanFoliage to wipe all white/gray rims)
    const fringePasses = spec.cleanFoliage ? 2 : 1;
    const alphaCopy = new Uint8Array(total);
    for (let pass = 0; pass < fringePasses; pass++) {
      for (let i = 0; i < total; i++) alphaCopy[i] = data[i * 4 + 3];
      for (let y = 1; y < sh - 1; y++) {
        for (let x = 1; x < sw - 1; x++) {
          const idx = y * sw + x;
          if (alphaCopy[idx] === 0) continue;
          const nearZero =
            alphaCopy[idx - 1] === 0 ||
            alphaCopy[idx + 1] === 0 ||
            alphaCopy[idx - sw] === 0 ||
            alphaCopy[idx + sw] === 0;
          if (!nearZero) continue;
          const off = idx * 4;
          const r = data[off];
          const g = data[off + 1];
          const b = data[off + 2];
          if (spec.cleanFoliage) {
            const minC = Math.min(r, g, b);
            const maxC = Math.max(r, g, b);
            if (minC >= 165 && maxC - minC <= 40) {
              data[off + 3] = 0;
              continue;
            }
            if (minC >= 132 && maxC - minC <= 44) {
              data[off + 3] = Math.round(data[off + 3] * 0.22);
              continue;
            }
          } else if (isSoftFringeWhite(r, g, b)) {
            data[off + 3] = Math.round(data[off + 3] * 0.25);
          }
        }
      }
    }

    // 3) Soften harsh outer black cartoon ink contours on foliage/trees so they blend seamlessly into the map floor
    if (spec.cleanFoliage) {
      for (let i = 0; i < total; i++) alphaCopy[i] = data[i * 4 + 3];
      const srcCopy = new Uint8ClampedArray(data);
      const isNearTransparent = (x: number, y: number, radius: number) => {
        for (let dy = -radius; dy <= radius; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= sh) return true;
          for (let dx = -radius; dx <= radius; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= sw) return true;
            if (alphaCopy[ny * sw + nx] < 64) return true;
          }
        }
        return false;
      };

      for (let y = 2; y < sh - 2; y++) {
        for (let x = 2; x < sw - 2; x++) {
          const idx = y * sw + x;
          const a = alphaCopy[idx];
          if (a === 0) continue;
          const off = idx * 4;
          const r = srcCopy[off];
          const g = srcCopy[off + 1];
          const b = srcCopy[off + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const near1 = isNearTransparent(x, y, 1);
          const near2 = near1 || isNearTransparent(x, y, 2);
          if (!near2 || lum > 68) continue;

          // Sample nearby non-ink interior foliage/bark pixels to replace dark sticker outline
          let sr = 0;
          let sg = 0;
          let sb = 0;
          let sc = 0;
          for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
              const ni = (y + dy) * sw + (x + dx);
              if (alphaCopy[ni] < 180) continue;
              const no = ni * 4;
              const nr = srcCopy[no];
              const ng = srcCopy[no + 1];
              const nb = srcCopy[no + 2];
              const nlum = 0.299 * nr + 0.587 * ng + 0.114 * nb;
              if (nlum > 52) {
                sr += nr;
                sg += ng;
                sb += nb;
                sc++;
              }
            }
          }
          if (sc > 0) {
            const blend = near1 ? 0.78 : 0.45;
            data[off] = Math.round(r * (1 - blend) + (sr / sc) * blend);
            data[off + 1] = Math.round(g * (1 - blend) + (sg / sc) * blend);
            data[off + 2] = Math.round(b * (1 - blend) + (sb / sc) * blend);
          }
          if (near1) {
            data[off + 3] = Math.round(a * (lum < 34 ? 0.35 : 0.68));
          } else if (lum < 34) {
            data[off + 3] = Math.round(a * 0.72);
          }
        }
      }
    }

    // 4) Smoothly feather the lower soil/scree skirt of grounded trees & mountains so bases melt seamlessly into the map floor
    if (spec.softGroundBase) {
      for (let i = 0; i < total; i++) alphaCopy[i] = data[i * 4 + 3];
      const maxDistY = 16;
      const maxDistX = 10;
      for (let y = 0; y < sh; y++) {
        // Apply full base blending on the bottom ~46% of the sprite (the ground apron)
        if (y < sh * 0.44) continue;
        const skirtWeight = Math.min(1, (y - sh * 0.44) / (sh * 0.2));
        for (let x = 0; x < sw; x++) {
          const idx = y * sw + x;
          const a = alphaCopy[idx];
          if (a === 0) continue;

          // Measure vertical distance down to nearest transparent pixel
          let distBelow = maxDistY + 1;
          for (let dy = 1; dy <= maxDistY; dy++) {
            const ny = y + dy;
            if (ny >= sh || alphaCopy[ny * sw + x] < 48) {
              distBelow = dy;
              break;
            }
          }
          // Measure horizontal distance to nearest transparent pixel on either side
          let distSide = maxDistX + 1;
          for (let dx = 1; dx <= maxDistX; dx++) {
            const lx = x - dx;
            const rx = x + dx;
            if (lx < 0 || alphaCopy[y * sw + lx] < 48 || rx >= sw || alphaCopy[y * sw + rx] < 48) {
              distSide = dx;
              break;
            }
          }
          const belowFactor = distBelow <= maxDistY ? Math.pow(distBelow / maxDistY, 1.35) : 1;
          const sideFactor = distSide <= maxDistX ? Math.pow(distSide / maxDistX, 1.25) : 1;
          const rawFade = Math.min(belowFactor, sideFactor);
          if (rawFade < 1) {
            const fade = 1 - (1 - rawFade) * skirtWeight;
            const off = idx * 4;
            data[off + 3] = Math.round(a * fade);
            // Slightly darken light JPEG white-mixed fringe pixels on the feathered ground skirt so there is zero floating halo
            const lum = 0.299 * data[off] + 0.587 * data[off + 1] + 0.114 * data[off + 2];
            if (lum > 145 && fade < 0.72) {
              const dim = 0.72 + fade * 0.28;
              data[off] = Math.round(data[off] * dim);
              data[off + 1] = Math.round(data[off + 1] * dim);
              data[off + 2] = Math.round(data[off + 2] * dim);
            }
          }
        }
      }
    }

    wctx.putImageData(imgData, 0, 0);

    // Find tight bounding box of real non-transparent pixels (skip isolated 1px JPEG specks)
    let minX = sw;
    let minY = sh;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < sh; y++) {
      let rowOpaqueCount = 0;
      let rowStrongCount = 0;
      let rowMinX = sw;
      let rowMaxX = -1;
      for (let x = 0; x < sw; x++) {
        const a = data[(y * sw + x) * 4 + 3];
        if (a > 42) {
          rowOpaqueCount++;
          if (a > 140) rowStrongCount++;
          if (x < rowMinX) rowMinX = x;
          if (x > rowMaxX) rowMaxX = x;
        }
      }
      if (rowOpaqueCount >= 2 || rowStrongCount >= 1) {
        if (rowMinX < minX) minX = rowMinX;
        if (rowMaxX > maxX) maxX = rowMaxX;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }

    if (maxX <= minX || maxY <= minY) return null;

    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;

    // Output crisp normalized transparent sprite canvas (384x384 for sharp 2x-3x zoom)
    const outSize = 384;
    const out = document.createElement('canvas');
    out.width = outSize;
    out.height = outSize;
    const octx = out.getContext('2d');
    if (!octx) return null;

    const maxDraw = outSize * (spec.ground ? 0.95 : 0.92);
    const scale = Math.min(maxDraw / cropW, maxDraw / cropH);
    const dw = cropW * scale;
    const dh = cropH * scale;
    const dx = (outSize - dw) / 2;
    const dy = spec.ground ? outSize - dh : (outSize - dh) / 2;

    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    if (spec.filter) octx.filter = spec.filter;
    octx.drawImage(work, minX, minY, cropW, cropH, dx, dy, dw, dh);

    return out.toDataURL('image/png');
  } catch {
    return null;
  }
}

export function getCachedSpriteUrl(key: string): string | null {
  return spriteUrlCache.get(key) || null;
}

export function loadSpriteUrl(key: string): Promise<string | null> {
  const cached = spriteUrlCache.get(key);
  if (cached) return Promise.resolve(cached);
  const existing = spritePromiseCache.get(key);
  if (existing) return existing;
  const spec = SPRITE_REGISTRY[key];
  if (!spec) return Promise.resolve(null);

  const p = loadSheet(spec.sheet)
    .then((img) => {
      const url = extractTransparentSprite(img, spec);
      if (url) spriteUrlCache.set(key, url);
      return url;
    })
    .catch(() => null);

  spritePromiseCache.set(key, p);
  return p;
}

export function preloadAllSprites(): void {
  Object.keys(SPRITE_REGISTRY).forEach((k) => {
    void loadSpriteUrl(k);
  });
}

export function useSpriteUrl(key: string): string | null {
  const [url, setUrl] = useState<string | null>(() => getCachedSpriteUrl(key));

  useEffect(() => {
    const cached = getCachedSpriteUrl(key);
    if (cached) {
      setUrl(cached);
      return;
    }
    let cancelled = false;
    loadSpriteUrl(key).then((result) => {
      if (!cancelled && result) setUrl(result);
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return url;
}
