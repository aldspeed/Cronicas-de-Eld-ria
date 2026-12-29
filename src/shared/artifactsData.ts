import type { ArtifactDef, ArtifactSetDef, ArtifactSlot, Hero } from './gameTypes.ts';

function formatBonusText(bonus: ArtifactDef['bonus']): string {
  const parts: string[] = [];
  if (bonus.attack) parts.push(`+${bonus.attack} Ataque`);
  if (bonus.defense) parts.push(`+${bonus.defense} Defesa`);
  if (bonus.spellPower) parts.push(`+${bonus.spellPower} Poder Mágico`);
  if (bonus.knowledge) parts.push(`+${bonus.knowledge} Conhecimento`);
  if (bonus.movement) parts.push(`+${bonus.movement} Movimento`);
  if (bonus.morale) parts.push(`+${bonus.morale} Moral`);
  if (bonus.luck) parts.push(`+${bonus.luck} Sorte`);
  return parts.join(', ');
}

interface RawSlotSpec {
  id: string;
  name: string;
  bonus: ArtifactDef['bonus'];
  rarity: 'common' | 'rare' | 'relic';
  spriteKey: string;
  tintFilter?: string;
  setId?: string;
}

const TINT = {
  none: undefined,
  ruby: 'hue-rotate(-38deg) saturate(1.35) brightness(1.02)',
  crimson: 'hue-rotate(-55deg) saturate(1.5) brightness(0.95)',
  amber: 'hue-rotate(12deg) saturate(1.4) brightness(1.05)',
  gold: 'sepia(0.55) hue-rotate(8deg) saturate(1.65) brightness(1.08)',
  emerald: 'hue-rotate(92deg) saturate(1.25) brightness(1.0)',
  jade: 'hue-rotate(128deg) saturate(1.18) brightness(1.02)',
  frost: 'hue-rotate(168deg) saturate(1.2) brightness(1.12)',
  sapphire: 'hue-rotate(196deg) saturate(1.45) brightness(1.02)',
  indigo: 'hue-rotate(228deg) saturate(1.35) brightness(0.98)',
  amethyst: 'hue-rotate(265deg) saturate(1.4) brightness(1.03)',
  violet: 'hue-rotate(292deg) saturate(1.35) brightness(1.0)',
  rose: 'hue-rotate(318deg) saturate(1.3) brightness(1.05)',
  obsidian: 'grayscale(0.75) contrast(1.28) brightness(0.82)',
  silver: 'grayscale(0.85) contrast(1.08) brightness(1.16)',
  bronze: 'sepia(0.8) saturate(1.25) brightness(0.9)',
  shadow: 'grayscale(0.6) hue-rotate(250deg) contrast(1.22) brightness(0.78)',
  solar: 'hue-rotate(24deg) saturate(1.65) brightness(1.16)',
  toxic: 'hue-rotate(74deg) saturate(1.55) brightness(1.04)',
  arcane: 'hue-rotate(185deg) saturate(1.5) contrast(1.08)',
} as const;

const WEAPON_SPECS: RawSlotSpec[] = [
  { id: 'blade_of_erathia', name: 'Espada do Julgamento', bonus: { attack: 3, defense: 1 }, rarity: 'rare', spriteKey: 'artifact_blade_of_erathia', setId: 'angelic_alliance' },
  { id: 'weapon_iron_gladius', name: 'Gládio de Ferro', bonus: { attack: 1 }, rarity: 'common', spriteKey: 'artifact_blade_of_erathia', tintFilter: TINT.silver },
  { id: 'weapon_centaur_axe', name: 'Machado do Centauro', bonus: { attack: 2 }, rarity: 'common', spriteKey: 'artifact_alt_axe', tintFilter: TINT.bronze },
  { id: 'weapon_gnoll_flail', name: 'Machado de Guerra Anão', bonus: { attack: 3 }, rarity: 'rare', spriteKey: 'artifact_alt_axe', setId: 'dwarven_bastion' },
  { id: 'weapon_mage_staff', name: 'Cajado do Aprendiz', bonus: { spellPower: 1, knowledge: 1 }, rarity: 'common', spriteKey: 'artifact_alt_staff', tintFilter: TINT.silver },
  { id: 'weapon_crystal_scepter', name: 'Cetro de Cristal', bonus: { spellPower: 2, knowledge: 1 }, rarity: 'common', spriteKey: 'artifact_alt_staff', tintFilter: TINT.frost },
  { id: 'weapon_blackshard', name: 'Lâmina de Obsidiana', bonus: { attack: 3 }, rarity: 'rare', spriteKey: 'artifact_blade_of_erathia', tintFilter: TINT.obsidian },
  { id: 'weapon_dread_blade', name: 'Lâmina do Pavor', bonus: { attack: 3, spellPower: 2 }, rarity: 'relic', spriteKey: 'artifact_blade_of_erathia', tintFilter: TINT.shadow, setId: 'armor_of_the_damned' },
  { id: 'weapon_dragon_sword', name: 'Espada Dracônica', bonus: { attack: 5, defense: 1 }, rarity: 'relic', spriteKey: 'artifact_blade_of_erathia', tintFilter: TINT.ruby, setId: 'power_of_dragon_father' },
  { id: 'weapon_titans_gladius', name: 'Martelo do Titã', bonus: { attack: 6, spellPower: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_axe', tintFilter: TINT.sapphire, setId: 'titans_thunder' },
  { id: 'weapon_red_cleaver', name: 'Cutelo Escarlate', bonus: { attack: 4 }, rarity: 'rare', spriteKey: 'artifact_alt_axe', tintFilter: TINT.crimson },
  { id: 'weapon_emerald_pike', name: 'Lança Élfica Esmeralda', bonus: { attack: 2, movement: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_staff', tintFilter: TINT.emerald },
  { id: 'weapon_solar_halberd', name: 'Alabarda Solar', bonus: { attack: 4, morale: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_staff', tintFilter: TINT.solar },
  { id: 'weapon_frost_blade', name: 'Sabre de Gelo', bonus: { attack: 2, knowledge: 2 }, rarity: 'rare', spriteKey: 'artifact_blade_of_erathia', tintFilter: TINT.frost },
  { id: 'weapon_amethyst_wand', name: 'Bastão de Ametista', bonus: { spellPower: 4 }, rarity: 'rare', spriteKey: 'artifact_alt_staff', tintFilter: TINT.amethyst },
  { id: 'weapon_jade_axe', name: 'Machado de Jade', bonus: { attack: 3, luck: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_axe', tintFilter: TINT.jade },
  { id: 'weapon_bronze_saber', name: 'Espada de Bronze Real', bonus: { attack: 2 }, rarity: 'common', spriteKey: 'artifact_blade_of_erathia', tintFilter: TINT.bronze },
  { id: 'weapon_storm_spear', name: 'Lança da Tempestade', bonus: { attack: 3, spellPower: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_staff', tintFilter: TINT.indigo },
  { id: 'weapon_toxic_fang', name: 'Presa Venenosa', bonus: { attack: 2, spellPower: 1 }, rarity: 'common', spriteKey: 'artifact_blade_of_erathia', tintFilter: TINT.toxic },
  { id: 'weapon_royal_cleaver', name: 'Machado Dourado do Rei', bonus: { attack: 4, morale: 1 }, rarity: 'relic', spriteKey: 'artifact_alt_axe', tintFilter: TINT.gold },
  { id: 'weapon_arcane_pike', name: 'Bastão Arcano Supremo', bonus: { spellPower: 5, knowledge: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_staff', tintFilter: TINT.arcane },
  { id: 'weapon_ember_edge', name: 'Fio das Cinzas', bonus: { attack: 3, spellPower: 1 }, rarity: 'rare', spriteKey: 'artifact_blade_of_erathia', tintFilter: TINT.amber },
  { id: 'weapon_rose_rapier', name: 'Florete Rubro', bonus: { attack: 2, luck: 2 }, rarity: 'rare', spriteKey: 'artifact_blade_of_erathia', tintFilter: TINT.rose },
  { id: 'weapon_violet_scythe', name: 'Cajado Crepuscular', bonus: { spellPower: 3, defense: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_staff', tintFilter: TINT.violet },
  { id: 'weapon_twin_axe', name: 'Bipene dos Gigantes', bonus: { attack: 5 }, rarity: 'relic', spriteKey: 'artifact_alt_axe', tintFilter: TINT.obsidian },
  { id: 'weapon_silver_lance', name: 'Lança Prateada da Guarda', bonus: { attack: 2, defense: 1 }, rarity: 'common', spriteKey: 'artifact_alt_staff', tintFilter: TINT.amber },
  { id: 'weapon_blood_axe', name: 'Machado Sedento', bonus: { attack: 4, luck: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_axe', tintFilter: TINT.ruby },
  { id: 'weapon_paladin_blade', name: 'Montante do Paladino', bonus: { attack: 3, morale: 1 }, rarity: 'rare', spriteKey: 'artifact_blade_of_erathia', tintFilter: TINT.gold },
  { id: 'weapon_necro_rod', name: 'Cajado Sepulcral', bonus: { spellPower: 3, knowledge: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_staff', tintFilter: TINT.shadow },
  { id: 'weapon_dawn_blade', name: 'Espada da Alvorada', bonus: { attack: 4, defense: 2 }, rarity: 'relic', spriteKey: 'artifact_blade_of_erathia', tintFilter: TINT.solar },
];

const SHIELD_SPECS: RawSlotSpec[] = [
  { id: 'shield_of_dwarves', name: 'Escudo dos Reis Anões', bonus: { defense: 3 }, rarity: 'rare', spriteKey: 'artifact_shield_of_dwarves', setId: 'dwarven_bastion' },
  { id: 'shield_wooden_buckler', name: 'Broquel de Carvalho', bonus: { defense: 1 }, rarity: 'common', spriteKey: 'artifact_shield_of_dwarves', tintFilter: TINT.bronze },
  { id: 'shield_iron_guard', name: 'Escudo de Ferro Forjado', bonus: { defense: 2 }, rarity: 'common', spriteKey: 'artifact_shield_of_dwarves', tintFilter: TINT.silver },
  { id: 'shield_dragon_scale', name: 'Escudo Escamado de Dragão', bonus: { defense: 5, attack: 1 }, rarity: 'relic', spriteKey: 'artifact_alt_dragon_shield', setId: 'power_of_dragon_father' },
  { id: 'shield_bone_wall', name: 'Escudo dos Ossos', bonus: { defense: 3, spellPower: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_dragon_shield', tintFilter: TINT.shadow, setId: 'armor_of_the_damned' },
  { id: 'shield_celestial', name: 'Escudo Celestial', bonus: { defense: 5, morale: 1 }, rarity: 'relic', spriteKey: 'artifact_shield_of_dwarves', tintFilter: TINT.solar, setId: 'angelic_alliance' },
  { id: 'shield_thunder_aegis', name: 'Égide do Trovão', bonus: { defense: 4, knowledge: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_dragon_shield', tintFilter: TINT.sapphire, setId: 'titans_thunder' },
  { id: 'shield_lucky_crest', name: 'Escudo da Sorte', bonus: { defense: 2, luck: 2 }, rarity: 'rare', spriteKey: 'artifact_shield_of_dwarves', tintFilter: TINT.emerald, setId: 'ring_of_fortune' },
  { id: 'shield_crimson_tower', name: 'Baluarte Carmesim', bonus: { defense: 4 }, rarity: 'rare', spriteKey: 'artifact_alt_dragon_shield', tintFilter: TINT.crimson },
  { id: 'shield_jade_ward', name: 'Escudo de Jade', bonus: { defense: 2, knowledge: 1 }, rarity: 'common', spriteKey: 'artifact_shield_of_dwarves', tintFilter: TINT.jade },
  { id: 'shield_frost_barrier', name: 'Barreira Glacial', bonus: { defense: 3, knowledge: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_dragon_shield', tintFilter: TINT.frost },
  { id: 'shield_amber_kite', name: 'Escudo de Âmbar', bonus: { defense: 2, morale: 1 }, rarity: 'common', spriteKey: 'artifact_shield_of_dwarves', tintFilter: TINT.amber },
  { id: 'shield_amethyst_ward', name: 'Égide de Ametista', bonus: { defense: 3, spellPower: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_dragon_shield', tintFilter: TINT.amethyst },
  { id: 'shield_golden_lion', name: 'Escudo do Leão Dourado', bonus: { defense: 4, morale: 1 }, rarity: 'relic', spriteKey: 'artifact_shield_of_dwarves', tintFilter: TINT.gold },
  { id: 'shield_obsidian_gate', name: 'Escudo de Obsidiana', bonus: { defense: 4, attack: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_dragon_shield', tintFilter: TINT.obsidian },
  { id: 'shield_emerald_leaf', name: 'Broquel Élfico', bonus: { defense: 2, movement: 1 }, rarity: 'common', spriteKey: 'artifact_shield_of_dwarves', tintFilter: TINT.emerald },
  { id: 'shield_indigo_mirror', name: 'Escudo Espelhado', bonus: { defense: 3, spellPower: 1 }, rarity: 'rare', spriteKey: 'artifact_shield_of_dwarves', tintFilter: TINT.indigo },
  { id: 'shield_toxic_shell', name: 'Carapaça da Hidra', bonus: { defense: 3, attack: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_dragon_shield', tintFilter: TINT.toxic },
  { id: 'shield_rose_buckler', name: 'Escudo da Aurora', bonus: { defense: 2, luck: 1 }, rarity: 'common', spriteKey: 'artifact_shield_of_dwarves', tintFilter: TINT.rose },
  { id: 'shield_violet_rune', name: 'Escudo Rúnico Violeta', bonus: { defense: 3, knowledge: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_dragon_shield', tintFilter: TINT.violet },
  { id: 'shield_citadel_wall', name: 'Escudo da Cidadela', bonus: { defense: 4 }, rarity: 'rare', spriteKey: 'artifact_shield_of_dwarves', tintFilter: TINT.silver },
  { id: 'shield_bronze_sun', name: 'Escudo Solar de Bronze', bonus: { defense: 2, attack: 1 }, rarity: 'common', spriteKey: 'artifact_alt_dragon_shield', tintFilter: TINT.bronze },
  { id: 'shield_arcane_disc', name: 'Disco Arcano', bonus: { defense: 2, spellPower: 2 }, rarity: 'rare', spriteKey: 'artifact_shield_of_dwarves', tintFilter: TINT.arcane },
  { id: 'shield_ruby_crest', name: 'Escudo de Rubi', bonus: { defense: 3, attack: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_dragon_shield', tintFilter: TINT.ruby },
  { id: 'shield_titan_wall', name: 'Muralha de Alabastro', bonus: { defense: 5 }, rarity: 'relic', spriteKey: 'artifact_shield_of_dwarves', tintFilter: TINT.frost },
  { id: 'shield_warden_plate', name: 'Escudo do Guardião', bonus: { defense: 2, morale: 1 }, rarity: 'common', spriteKey: 'artifact_alt_dragon_shield', tintFilter: TINT.emerald },
  { id: 'shield_ember_guard', name: 'Escudo das Brasas', bonus: { defense: 3, spellPower: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_dragon_shield', tintFilter: TINT.amber },
  { id: 'shield_sapphire_kite', name: 'Escudo de Safira', bonus: { defense: 3, knowledge: 1 }, rarity: 'rare', spriteKey: 'artifact_shield_of_dwarves', tintFilter: TINT.sapphire },
  { id: 'shield_shadow_ward', name: 'Égide das Sombras', bonus: { defense: 4, luck: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_dragon_shield', tintFilter: TINT.obsidian },
  { id: 'shield_dawn_aegis', name: 'Bastião da Alvorada', bonus: { defense: 4, morale: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_dragon_shield', tintFilter: TINT.gold },
];

const HELMET_SPECS: RawSlotSpec[] = [
  { id: 'helm_of_chaos', name: 'Elmo de Alabastro', bonus: { knowledge: 3 }, rarity: 'rare', spriteKey: 'artifact_helm_of_chaos' },
  { id: 'helm_winged_angel', name: 'Elmo Alado Celestial', bonus: { knowledge: 3, morale: 2 }, rarity: 'relic', spriteKey: 'artifact_helm_of_chaos', tintFilter: TINT.solar, setId: 'angelic_alliance' },
  { id: 'helm_skull_damned', name: 'Elmo da Caveira', bonus: { knowledge: 3, spellPower: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_horned_helm', tintFilter: TINT.shadow, setId: 'armor_of_the_damned' },
  { id: 'helm_dragon_crest', name: 'Elmo do Dragão', bonus: { attack: 2, knowledge: 3 }, rarity: 'relic', spriteKey: 'artifact_alt_horned_helm', tintFilter: TINT.ruby, setId: 'power_of_dragon_father' },
  { id: 'helm_spectral', name: 'Elmo Espectral', bonus: { knowledge: 4, spellPower: 1 }, rarity: 'relic', spriteKey: 'artifact_alt_horned_helm', tintFilter: TINT.indigo, setId: 'cloak_of_the_undead' },
  { id: 'helm_wisdom_crown', name: 'Coroa da Sabedoria', bonus: { knowledge: 4, spellPower: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_crown', tintFilter: TINT.sapphire, setId: 'admiral_wizard_well' },
  { id: 'helm_storm_crown', name: 'Elmo da Tempestade', bonus: { knowledge: 3, spellPower: 3 }, rarity: 'relic', spriteKey: 'artifact_alt_crown', tintFilter: TINT.arcane, setId: 'titans_thunder' },
  { id: 'helm_dwarven_anvil', name: 'Elmo da Bigorna', bonus: { defense: 3, knowledge: 1 }, rarity: 'rare', spriteKey: 'artifact_helm_of_chaos', tintFilter: TINT.bronze, setId: 'dwarven_bastion' },
  { id: 'helm_iron_cap', name: 'Elmo de Ferro Simples', bonus: { knowledge: 1 }, rarity: 'common', spriteKey: 'artifact_helm_of_chaos', tintFilter: TINT.silver },
  { id: 'helm_golden_crown', name: 'Coroa do Monarca', bonus: { knowledge: 3, morale: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_crown', tintFilter: TINT.gold },
  { id: 'helm_horned_iron', name: 'Elmo do Senhor da Guerra', bonus: { attack: 2, defense: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_horned_helm' },
  { id: 'helm_emerald_circlet', name: 'Coroa Élfica de Esmeralda', bonus: { knowledge: 2, luck: 1 }, rarity: 'common', spriteKey: 'artifact_alt_crown', tintFilter: TINT.emerald },
  { id: 'helm_frost_visor', name: 'Elmo Glacial', bonus: { knowledge: 3, defense: 1 }, rarity: 'rare', spriteKey: 'artifact_helm_of_chaos', tintFilter: TINT.frost },
  { id: 'helm_amethyst_diadem', name: 'Diadema de Ametista', bonus: { spellPower: 2, knowledge: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_crown', tintFilter: TINT.amethyst },
  { id: 'helm_obsidian_horns', name: 'Elmo de Obsidiana', bonus: { attack: 3, defense: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_horned_helm', tintFilter: TINT.obsidian },
  { id: 'helm_ruby_crown', name: 'Coroa de Rubi', bonus: { attack: 2, spellPower: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_crown', tintFilter: TINT.ruby },
  { id: 'helm_jade_mask', name: 'Máscara de Jade', bonus: { knowledge: 2, morale: 1 }, rarity: 'common', spriteKey: 'artifact_helm_of_chaos', tintFilter: TINT.jade },
  { id: 'helm_crimson_crest', name: 'Elmo do Campeão Rubro', bonus: { attack: 2, morale: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_horned_helm', tintFilter: TINT.crimson },
  { id: 'helm_bronze_visor', name: 'Viseira de Bronze', bonus: { defense: 2 }, rarity: 'common', spriteKey: 'artifact_helm_of_chaos', tintFilter: TINT.bronze },
  { id: 'helm_violet_tiara', name: 'Tiara Astral', bonus: { spellPower: 3, knowledge: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_crown', tintFilter: TINT.violet },
  { id: 'helm_amber_wings', name: 'Elmo de Âmbar Alado', bonus: { movement: 1, knowledge: 2 }, rarity: 'rare', spriteKey: 'artifact_helm_of_chaos', tintFilter: TINT.amber },
  { id: 'helm_toxic_crest', name: 'Elmo do Pântano', bonus: { defense: 2, spellPower: 1 }, rarity: 'common', spriteKey: 'artifact_alt_horned_helm', tintFilter: TINT.toxic },
  { id: 'helm_rose_crown', name: 'Coroa da Imperatriz', bonus: { morale: 2, luck: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_crown', tintFilter: TINT.rose },
  { id: 'helm_sapphire_helm', name: 'Elmo de Safira', bonus: { knowledge: 3 }, rarity: 'rare', spriteKey: 'artifact_helm_of_chaos', tintFilter: TINT.sapphire },
  { id: 'helm_silver_crown', name: 'Coroa de Prata', bonus: { knowledge: 2 }, rarity: 'common', spriteKey: 'artifact_alt_crown', tintFilter: TINT.silver },
  { id: 'helm_shadow_hood', name: 'Elmo do Carrasco', bonus: { attack: 3 }, rarity: 'rare', spriteKey: 'artifact_alt_horned_helm', tintFilter: TINT.shadow },
  { id: 'helm_paladin_greathelm', name: 'Grande Elmo Templário', bonus: { defense: 2, morale: 1 }, rarity: 'common', spriteKey: 'artifact_helm_of_chaos', tintFilter: TINT.gold },
  { id: 'helm_archmage_crown', name: 'Coroa do Arquimago', bonus: { knowledge: 5, spellPower: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_crown', tintFilter: TINT.arcane },
  { id: 'helm_ember_horns', name: 'Elmo das Chamas', bonus: { spellPower: 3, attack: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_horned_helm', tintFilter: TINT.amber },
  { id: 'helm_dawn_crown', name: 'Coroa da Alvorada', bonus: { knowledge: 3, luck: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_crown', tintFilter: TINT.solar },
];

const ARMOR_SPECS: RawSlotSpec[] = [
  { id: 'breastplate_brimstone', name: 'Peitoral de Enxofre', bonus: { spellPower: 3 }, rarity: 'rare', spriteKey: 'artifact_breastplate_brimstone' },
  { id: 'armor_elven_emerald', name: 'Couraça Élfica de Esmeralda', bonus: { defense: 2, spellPower: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_emerald_armor' },
  { id: 'armor_cursed_plate', name: 'Peitoral Maldito', bonus: { defense: 3, spellPower: 2 }, rarity: 'relic', spriteKey: 'artifact_breastplate_brimstone', tintFilter: TINT.shadow, setId: 'armor_of_the_damned' },
  { id: 'armor_solar_plate', name: 'Peitoral Solar', bonus: { defense: 4, spellPower: 3, morale: 1 }, rarity: 'relic', spriteKey: 'artifact_alt_emerald_armor', tintFilter: TINT.solar, setId: 'angelic_alliance' },
  { id: 'armor_red_dragon', name: 'Couraça Rubra do Dragão', bonus: { attack: 2, defense: 4, spellPower: 2 }, rarity: 'relic', spriteKey: 'artifact_breastplate_brimstone', tintFilter: TINT.ruby, setId: 'power_of_dragon_father' },
  { id: 'armor_colossus', name: 'Couraça do Colosso', bonus: { defense: 4, spellPower: 4 }, rarity: 'relic', spriteKey: 'artifact_alt_emerald_armor', tintFilter: TINT.sapphire, setId: 'titans_thunder' },
  { id: 'armor_mithril_dwarf', name: 'Peitoral de Mithril', bonus: { defense: 5, attack: 1 }, rarity: 'relic', spriteKey: 'artifact_breastplate_brimstone', tintFilter: TINT.silver, setId: 'dwarven_bastion' },
  { id: 'armor_leather_jerkin', name: 'Peitoral de Couro Reforçado', bonus: { defense: 1 }, rarity: 'common', spriteKey: 'artifact_breastplate_brimstone', tintFilter: TINT.bronze },
  { id: 'armor_chain_mail', name: 'Cota de Malha Élfica', bonus: { defense: 2 }, rarity: 'common', spriteKey: 'artifact_alt_emerald_armor', tintFilter: TINT.silver },
  { id: 'armor_frost_mail', name: 'Armadura Glacial', bonus: { defense: 3, knowledge: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_emerald_armor', tintFilter: TINT.frost },
  { id: 'armor_obsidian_shell', name: 'Armadura de Obsidiana', bonus: { defense: 4, attack: 2 }, rarity: 'relic', spriteKey: 'artifact_breastplate_brimstone', tintFilter: TINT.obsidian },
  { id: 'armor_amethyst_robe', name: 'Couraça de Ametista', bonus: { spellPower: 4 }, rarity: 'rare', spriteKey: 'artifact_alt_emerald_armor', tintFilter: TINT.amethyst },
  { id: 'armor_crimson_guard', name: 'Armadura Escarlate', bonus: { attack: 2, defense: 2 }, rarity: 'rare', spriteKey: 'artifact_breastplate_brimstone', tintFilter: TINT.crimson },
  { id: 'armor_golden_paladin', name: 'Armadura Dourada Real', bonus: { defense: 4, morale: 1 }, rarity: 'relic', spriteKey: 'artifact_breastplate_brimstone', tintFilter: TINT.gold },
  { id: 'armor_jade_plate', name: 'Peitoral de Jade', bonus: { defense: 2, luck: 1 }, rarity: 'common', spriteKey: 'artifact_alt_emerald_armor', tintFilter: TINT.jade },
  { id: 'armor_indigo_plate', name: 'Armadura Noturna', bonus: { spellPower: 2, knowledge: 2 }, rarity: 'rare', spriteKey: 'artifact_breastplate_brimstone', tintFilter: TINT.indigo },
  { id: 'armor_toxic_scale', name: 'Couraça de Basilisco', bonus: { defense: 3, attack: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_emerald_armor', tintFilter: TINT.toxic },
  { id: 'armor_amber_cuirass', name: 'Couraça de Âmbar', bonus: { spellPower: 2, defense: 1 }, rarity: 'common', spriteKey: 'artifact_breastplate_brimstone', tintFilter: TINT.amber },
  { id: 'armor_rose_plate', name: 'Couraça da Fênix', bonus: { spellPower: 3, morale: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_emerald_armor', tintFilter: TINT.rose },
  { id: 'armor_violet_mail', name: 'Armadura Violeta Arcana', bonus: { spellPower: 3, knowledge: 1 }, rarity: 'rare', spriteKey: 'artifact_breastplate_brimstone', tintFilter: TINT.violet },
  { id: 'armor_arcane_plate', name: 'Couraça do Arquimago', bonus: { spellPower: 5, defense: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_emerald_armor', tintFilter: TINT.arcane },
  { id: 'armor_bronze_scale', name: 'Peitoral de Bronze', bonus: { defense: 2 }, rarity: 'common', spriteKey: 'artifact_breastplate_brimstone', tintFilter: TINT.bronze },
  { id: 'armor_ranger_vest', name: 'Colete do Patrulheiro', bonus: { movement: 1, defense: 2 }, rarity: 'common', spriteKey: 'artifact_alt_emerald_armor', tintFilter: TINT.emerald },
  { id: 'armor_sapphire_plate', name: 'Armadura de Safira', bonus: { defense: 3, spellPower: 2 }, rarity: 'rare', spriteKey: 'artifact_breastplate_brimstone', tintFilter: TINT.sapphire },
  { id: 'armor_warlord_plate', name: 'Couraça do Tirano', bonus: { attack: 3, defense: 2 }, rarity: 'rare', spriteKey: 'artifact_breastplate_brimstone', tintFilter: TINT.ruby },
  { id: 'armor_shadow_plate', name: 'Armadura da Meia-Noite', bonus: { defense: 3, knowledge: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_emerald_armor', tintFilter: TINT.shadow },
  { id: 'armor_silver_breast', name: 'Peitoral de Prata', bonus: { defense: 2, morale: 1 }, rarity: 'common', spriteKey: 'artifact_breastplate_brimstone', tintFilter: TINT.silver },
  { id: 'armor_ember_plate', name: 'Couraça Vulcânica', bonus: { spellPower: 4, attack: 1 }, rarity: 'relic', spriteKey: 'artifact_breastplate_brimstone', tintFilter: TINT.amber },
  { id: 'armor_forest_bark', name: 'Armadura de Ent', bonus: { defense: 3, luck: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_emerald_armor', tintFilter: TINT.jade },
  { id: 'armor_celestial_gold', name: 'Couraça de Luz Pura', bonus: { defense: 5, morale: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_emerald_armor', tintFilter: TINT.gold },
];

const CAPE_SPECS: RawSlotSpec[] = [
  { id: 'boots_speed', name: 'Capa da Velocidade', bonus: { movement: 3, morale: 1 }, rarity: 'relic', spriteKey: 'artifact_boots_speed', setId: 'ring_of_fortune' },
  { id: 'cape_undead_king', name: 'Capa Sombria do Rei Morto', bonus: { spellPower: 2, knowledge: 2, movement: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_wizard_cloak', tintFilter: TINT.shadow, setId: 'cloak_of_the_undead' },
  { id: 'cape_fire_dragon', name: 'Capa de Fogo Dracônico', bonus: { spellPower: 3, movement: 2, attack: 1 }, rarity: 'relic', spriteKey: 'artifact_boots_speed', tintFilter: TINT.ruby, setId: 'power_of_dragon_father' },
  { id: 'cape_archmage', name: 'Capa do Arquimago', bonus: { spellPower: 3, knowledge: 3 }, rarity: 'relic', spriteKey: 'artifact_alt_wizard_cloak', setId: 'admiral_wizard_well' },
  { id: 'cape_traveler', name: 'Manto do Viajante', bonus: { movement: 2 }, rarity: 'common', spriteKey: 'artifact_boots_speed', tintFilter: TINT.bronze },
  { id: 'cape_emerald_leaf', name: 'Capa da Floresta', bonus: { movement: 2, luck: 1 }, rarity: 'common', spriteKey: 'artifact_alt_wizard_cloak', tintFilter: TINT.emerald },
  { id: 'cape_frost_wind', name: 'Manto do Vento Glacial', bonus: { movement: 2, knowledge: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_wizard_cloak', tintFilter: TINT.frost },
  { id: 'cape_golden_wings', name: 'Capa das Asas Douradas', bonus: { movement: 3, morale: 2 }, rarity: 'relic', spriteKey: 'artifact_boots_speed', tintFilter: TINT.gold },
  { id: 'cape_crimson_lord', name: 'Manto Escarlate Real', bonus: { morale: 2, attack: 1 }, rarity: 'rare', spriteKey: 'artifact_boots_speed', tintFilter: TINT.crimson },
  { id: 'cape_amethyst_mist', name: 'Manto de Ametista', bonus: { spellPower: 2, movement: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_wizard_cloak', tintFilter: TINT.amethyst },
  { id: 'cape_silver_silk', name: 'Capa de Seda Prateada', bonus: { movement: 1, morale: 1 }, rarity: 'common', spriteKey: 'artifact_boots_speed', tintFilter: TINT.silver },
  { id: 'cape_obsidian_veil', name: 'Véu de Obsidiana', bonus: { defense: 2, movement: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_wizard_cloak', tintFilter: TINT.obsidian },
  { id: 'cape_jade_breeze', name: 'Manto da Brisa de Jade', bonus: { movement: 2, defense: 1 }, rarity: 'common', spriteKey: 'artifact_boots_speed', tintFilter: TINT.jade },
  { id: 'cape_solar_phoenix', name: 'Manto da Fênix Solar', bonus: { movement: 3, spellPower: 2 }, rarity: 'relic', spriteKey: 'artifact_boots_speed', tintFilter: TINT.solar },
  { id: 'cape_sapphire_sky', name: 'Manto dos Céus', bonus: { movement: 3, knowledge: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_wizard_cloak', tintFilter: TINT.sapphire },
  { id: 'cape_indigo_stars', name: 'Manto Estelar', bonus: { knowledge: 3, movement: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_wizard_cloak', tintFilter: TINT.indigo },
  { id: 'cape_amber_sand', name: 'Manto do Deserto', bonus: { movement: 2, luck: 1 }, rarity: 'common', spriteKey: 'artifact_boots_speed', tintFilter: TINT.amber },
  { id: 'cape_toxic_fog', name: 'Manto do Pântano', bonus: { spellPower: 2, defense: 1 }, rarity: 'common', spriteKey: 'artifact_alt_wizard_cloak', tintFilter: TINT.toxic },
  { id: 'cape_rose_velvet', name: 'Capa de Veludo Rosa', bonus: { morale: 2, luck: 1 }, rarity: 'rare', spriteKey: 'artifact_boots_speed', tintFilter: TINT.rose },
  { id: 'cape_violet_dusk', name: 'Manto do Crepúsculo', bonus: { spellPower: 3, movement: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_wizard_cloak', tintFilter: TINT.violet },
  { id: 'cape_arcane_weave', name: 'Capa de Fios Arcanos', bonus: { knowledge: 2, spellPower: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_wizard_cloak', tintFilter: TINT.arcane },
  { id: 'cape_commander', name: 'Capa do Comandante', bonus: { morale: 2, movement: 1 }, rarity: 'rare', spriteKey: 'artifact_boots_speed', tintFilter: TINT.ruby },
  { id: 'cape_scout_green', name: 'Manto do Batedor', bonus: { movement: 3 }, rarity: 'rare', spriteKey: 'artifact_alt_wizard_cloak', tintFilter: TINT.jade },
  { id: 'cape_bronze_march', name: 'Capa da Marcha', bonus: { movement: 2, attack: 1 }, rarity: 'common', spriteKey: 'artifact_boots_speed', tintFilter: TINT.bronze },
  { id: 'cape_ice_queen', name: 'Manto de Neve Eterna', bonus: { movement: 2, spellPower: 2 }, rarity: 'rare', spriteKey: 'artifact_boots_speed', tintFilter: TINT.frost },
  { id: 'cape_shadow_runner', name: 'Capa das Sombras Velozes', bonus: { movement: 4 }, rarity: 'relic', spriteKey: 'artifact_alt_wizard_cloak', tintFilter: TINT.obsidian },
  { id: 'cape_paladin_white', name: 'Manto da Ordem', bonus: { defense: 1, morale: 2 }, rarity: 'rare', spriteKey: 'artifact_boots_speed', tintFilter: TINT.silver },
  { id: 'cape_ember_cloak', name: 'Manto de Cinzas', bonus: { attack: 2, movement: 1 }, rarity: 'rare', spriteKey: 'artifact_boots_speed', tintFilter: TINT.amber },
  { id: 'cape_lucky_wind', name: 'Capa dos Ventos Afortunados', bonus: { movement: 2, luck: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_wizard_cloak', tintFilter: TINT.emerald },
  { id: 'cape_royal_ermine', name: 'Manto Imperial', bonus: { movement: 2, morale: 2, luck: 1 }, rarity: 'relic', spriteKey: 'artifact_boots_speed', tintFilter: TINT.gold },
];

const RING_SPECS: RawSlotSpec[] = [
  { id: 'ring_vitality', name: 'Anel do Destino', bonus: { luck: 2, attack: 1 }, rarity: 'rare', spriteKey: 'artifact_ring_vitality', setId: 'ring_of_fortune' },
  { id: 'ring_necromancy', name: 'Anel da Necromancia', bonus: { spellPower: 2, knowledge: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_sapphire_ring', tintFilter: TINT.shadow, setId: 'cloak_of_the_undead' },
  { id: 'ring_flame_dragon', name: 'Anel da Chama Dracônica', bonus: { attack: 2, spellPower: 3 }, rarity: 'relic', spriteKey: 'artifact_ring_vitality', tintFilter: TINT.ruby, setId: 'power_of_dragon_father' },
  { id: 'ring_arcane_well', name: 'Anel Arcano', bonus: { spellPower: 2, knowledge: 3 }, rarity: 'relic', spriteKey: 'artifact_alt_sapphire_ring', setId: 'admiral_wizard_well' },
  { id: 'ring_copper_luck', name: 'Anel de Cobre da Sorte', bonus: { luck: 1 }, rarity: 'common', spriteKey: 'artifact_ring_vitality', tintFilter: TINT.bronze },
  { id: 'ring_silver_mind', name: 'Anel de Prata Serena', bonus: { knowledge: 1 }, rarity: 'common', spriteKey: 'artifact_alt_sapphire_ring', tintFilter: TINT.silver },
  { id: 'ring_ruby_might', name: 'Anel de Rubi da Fúria', bonus: { attack: 2 }, rarity: 'common', spriteKey: 'artifact_ring_vitality', tintFilter: TINT.crimson },
  { id: 'ring_jade_vigor', name: 'Anel de Jade da Vida', bonus: { defense: 2 }, rarity: 'common', spriteKey: 'artifact_ring_vitality', tintFilter: TINT.jade },
  { id: 'ring_frost_soul', name: 'Anel da Alma Glacial', bonus: { knowledge: 2, spellPower: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_sapphire_ring', tintFilter: TINT.frost },
  { id: 'ring_amethyst_eye', name: 'Anel de Ametista', bonus: { spellPower: 3 }, rarity: 'rare', spriteKey: 'artifact_alt_sapphire_ring', tintFilter: TINT.amethyst },
  { id: 'ring_golden_lion', name: 'Selo Dourado do Leão', bonus: { morale: 2, attack: 1 }, rarity: 'rare', spriteKey: 'artifact_ring_vitality', tintFilter: TINT.gold },
  { id: 'ring_obsidian_seal', name: 'Anel de Obsidiana', bonus: { defense: 2, attack: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_sapphire_ring', tintFilter: TINT.obsidian },
  { id: 'ring_emerald_clover', name: 'Anel do Trevo Real', bonus: { luck: 3 }, rarity: 'relic', spriteKey: 'artifact_ring_vitality', tintFilter: TINT.emerald },
  { id: 'ring_indigo_dream', name: 'Anel do Sonho Profundo', bonus: { knowledge: 3 }, rarity: 'rare', spriteKey: 'artifact_alt_sapphire_ring', tintFilter: TINT.indigo },
  { id: 'ring_solar_dawn', name: 'Anel da Alvorada', bonus: { morale: 2, luck: 2 }, rarity: 'relic', spriteKey: 'artifact_ring_vitality', tintFilter: TINT.solar },
  { id: 'ring_amber_spark', name: 'Anel da Centelha', bonus: { spellPower: 2, movement: 1 }, rarity: 'rare', spriteKey: 'artifact_ring_vitality', tintFilter: TINT.amber },
  { id: 'ring_toxic_viper', name: 'Anel da Víbora', bonus: { attack: 2, luck: 1 }, rarity: 'common', spriteKey: 'artifact_alt_sapphire_ring', tintFilter: TINT.toxic },
  { id: 'ring_rose_charm', name: 'Anel do Encanto', bonus: { luck: 2, morale: 1 }, rarity: 'rare', spriteKey: 'artifact_ring_vitality', tintFilter: TINT.rose },
  { id: 'ring_violet_oracle', name: 'Anel do Oráculo', bonus: { spellPower: 2, knowledge: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_sapphire_ring', tintFilter: TINT.violet },
  { id: 'ring_swift_wind', name: 'Anel do Vento Ligeiro', bonus: { movement: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_sapphire_ring', tintFilter: TINT.emerald },
  { id: 'ring_arcane_sigil', name: 'Sigilo Arcano Supremo', bonus: { spellPower: 4, knowledge: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_sapphire_ring', tintFilter: TINT.arcane },
  { id: 'ring_iron_bastion', name: 'Anel do Bastião', bonus: { defense: 3 }, rarity: 'rare', spriteKey: 'artifact_ring_vitality', tintFilter: TINT.silver },
  { id: 'ring_bronze_oath', name: 'Anel do Juramento', bonus: { morale: 1, defense: 1 }, rarity: 'common', spriteKey: 'artifact_ring_vitality', tintFilter: TINT.bronze },
  { id: 'ring_sapphire_tide', name: 'Anel das Marés', bonus: { knowledge: 2, defense: 1 }, rarity: 'common', spriteKey: 'artifact_alt_sapphire_ring', tintFilter: TINT.sapphire },
  { id: 'ring_crimson_pact', name: 'Anel do Pacto de Sangue', bonus: { attack: 3, spellPower: 1 }, rarity: 'relic', spriteKey: 'artifact_ring_vitality', tintFilter: TINT.crimson },
  { id: 'ring_shadow_eye', name: 'Anel do Olho Sombrio', bonus: { spellPower: 2, luck: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_sapphire_ring', tintFilter: TINT.obsidian },
  { id: 'ring_paladin_grace', name: 'Anel da Graça Divina', bonus: { morale: 2, defense: 1 }, rarity: 'rare', spriteKey: 'artifact_ring_vitality', tintFilter: TINT.solar },
  { id: 'ring_ember_core', name: 'Anel de Brasa Eterna', bonus: { spellPower: 3, attack: 1 }, rarity: 'rare', spriteKey: 'artifact_ring_vitality', tintFilter: TINT.amber },
  { id: 'ring_forest_whisper', name: 'Anel da Floresta Antiga', bonus: { knowledge: 2, luck: 2 }, rarity: 'rare', spriteKey: 'artifact_ring_vitality', tintFilter: TINT.jade },
  { id: 'ring_monarch_seal', name: 'Selo do Imperador', bonus: { attack: 2, defense: 2, morale: 1, luck: 1 }, rarity: 'relic', spriteKey: 'artifact_alt_sapphire_ring', tintFilter: TINT.gold },
];

const BOOTS_SPECS: RawSlotSpec[] = [
  { id: 'boots_winged_speed', name: 'Botas da Velocidade', bonus: { movement: 4 }, rarity: 'relic', spriteKey: 'artifact_alt_boots' },
  { id: 'boots_leather_scout', name: 'Botas do Batedor', bonus: { movement: 1 }, rarity: 'common', spriteKey: 'artifact_alt_boots', tintFilter: TINT.bronze },
  { id: 'boots_iron_march', name: 'Botas de Marcha de Ferro', bonus: { defense: 1, movement: 1 }, rarity: 'common', spriteKey: 'artifact_alt_boots', tintFilter: TINT.silver },
  { id: 'boots_emerald_strider', name: 'Botas do Andarilho Élfico', bonus: { movement: 2, luck: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_boots', tintFilter: TINT.emerald },
  { id: 'boots_ruby_charge', name: 'Botas da Investida Rubra', bonus: { attack: 1, movement: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_boots', tintFilter: TINT.ruby },
  { id: 'boots_frost_walker', name: 'Botas do Caminhante Glacial', bonus: { movement: 2, knowledge: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_boots', tintFilter: TINT.frost },
  { id: 'boots_golden_winged', name: 'Botas Aladas Douradas', bonus: { movement: 3, morale: 1 }, rarity: 'relic', spriteKey: 'artifact_alt_boots', tintFilter: TINT.gold },
  { id: 'boots_shadow_step', name: 'Botas do Passo Sombrio', bonus: { movement: 2, attack: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_boots', tintFilter: TINT.shadow },
  { id: 'boots_jade_path', name: 'Botas de Jade', bonus: { movement: 1, luck: 1 }, rarity: 'common', spriteKey: 'artifact_alt_boots', tintFilter: TINT.jade },
  { id: 'boots_amber_nomad', name: 'Botas do Nômade', bonus: { movement: 2 }, rarity: 'common', spriteKey: 'artifact_alt_boots', tintFilter: TINT.amber },
  { id: 'boots_obsidian_guard', name: 'Botas de Obsidiana', bonus: { defense: 2, movement: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_boots', tintFilter: TINT.obsidian },
  { id: 'boots_sapphire_stride', name: 'Botas de Safira', bonus: { movement: 2, spellPower: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_boots', tintFilter: TINT.sapphire },
  { id: 'boots_crimson_war', name: 'Botas de Guerra Carmesim', bonus: { attack: 2, movement: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_boots', tintFilter: TINT.crimson },
  { id: 'boots_amethyst_blink', name: 'Botas Arcanas de Ametista', bonus: { spellPower: 2, movement: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_boots', tintFilter: TINT.amethyst },
  { id: 'boots_toxic_swamp', name: 'Botas do Pântano', bonus: { movement: 2, defense: 1 }, rarity: 'common', spriteKey: 'artifact_alt_boots', tintFilter: TINT.toxic },
  { id: 'boots_solar_herald', name: 'Botas do Arauto Solar', bonus: { movement: 3, morale: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_boots', tintFilter: TINT.solar },
  { id: 'boots_indigo_wind', name: 'Botas do Vento Índigo', bonus: { movement: 3 }, rarity: 'rare', spriteKey: 'artifact_alt_boots', tintFilter: TINT.indigo },
  { id: 'boots_rose_dancer', name: 'Botas da Aurora', bonus: { movement: 2, luck: 1 }, rarity: 'common', spriteKey: 'artifact_alt_boots', tintFilter: TINT.rose },
  { id: 'boots_violet_mist', name: 'Botas da Névoa Violeta', bonus: { movement: 2, knowledge: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_boots', tintFilter: TINT.violet },
  { id: 'boots_arcane_levitation', name: 'Botas de Levitação', bonus: { movement: 4, spellPower: 1 }, rarity: 'relic', spriteKey: 'artifact_alt_boots', tintFilter: TINT.arcane },
  { id: 'boots_copper_hiker', name: 'Botas de Cobre da Estrada', bonus: { movement: 1 }, rarity: 'common', spriteKey: 'artifact_alt_boots', tintFilter: TINT.bronze },
  { id: 'boots_dwarven_iron', name: 'Botas de Ferro Anão', bonus: { defense: 3 }, rarity: 'rare', spriteKey: 'artifact_alt_boots', tintFilter: TINT.silver },
  { id: 'boots_phoenix_feather', name: 'Botas de Pena de Fênix', bonus: { movement: 3, spellPower: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_boots', tintFilter: TINT.ruby },
  { id: 'boots_ranger_moss', name: 'Botas de Musgo', bonus: { movement: 2 }, rarity: 'common', spriteKey: 'artifact_alt_boots', tintFilter: TINT.emerald },
  { id: 'boots_knight_spurs', name: 'Esporas do Cavaleiro', bonus: { movement: 2, morale: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_boots', tintFilter: TINT.gold },
  { id: 'boots_bone_greaves', name: 'Grevas de Osso', bonus: { defense: 2, knowledge: 1 }, rarity: 'common', spriteKey: 'artifact_alt_boots', tintFilter: TINT.shadow },
  { id: 'boots_titan_steps', name: 'Passos do Titã', bonus: { defense: 2, movement: 3 }, rarity: 'relic', spriteKey: 'artifact_alt_boots', tintFilter: TINT.sapphire },
  { id: 'boots_dragon_hide', name: 'Botas de Couro Dracônico', bonus: { attack: 2, defense: 2, movement: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_boots', tintFilter: TINT.crimson },
  { id: 'boots_mystic_silk', name: 'Botas de Seda Mística', bonus: { knowledge: 2, movement: 1 }, rarity: 'common', spriteKey: 'artifact_alt_boots', tintFilter: TINT.amethyst },
  { id: 'boots_pilgrim_dust', name: 'Botas do Peregrino', bonus: { movement: 1, morale: 1 }, rarity: 'common', spriteKey: 'artifact_alt_boots', tintFilter: TINT.amber },
];

const GLOVES_SPECS: RawSlotSpec[] = [
  { id: 'gloves_sapphire_knight', name: 'Manoplas de Safira', bonus: { attack: 2, defense: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_gloves' },
  { id: 'gloves_equestrian', name: 'Luvas de Montaria', bonus: { movement: 3 }, rarity: 'relic', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.gold },
  { id: 'gloves_leather_grip', name: 'Luvas de Couro Firme', bonus: { attack: 1 }, rarity: 'common', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.bronze },
  { id: 'gloves_iron_gauntlets', name: 'Manoplas de Ferro', bonus: { defense: 1 }, rarity: 'common', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.silver },
  { id: 'gloves_ruby_fury', name: 'Manoplas da Fúria Rubra', bonus: { attack: 3 }, rarity: 'rare', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.ruby },
  { id: 'gloves_emerald_archery', name: 'Luvas do Arqueiro Élfico', bonus: { attack: 2, luck: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.emerald },
  { id: 'gloves_frost_touch', name: 'Luvas do Toque Glacial', bonus: { spellPower: 2, knowledge: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.frost },
  { id: 'gloves_shadow_thief', name: 'Luvas da Sombra', bonus: { attack: 2, luck: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.shadow },
  { id: 'gloves_crimson_warlord', name: 'Manoplas do Senhor da Guerra', bonus: { attack: 4, defense: 1 }, rarity: 'relic', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.crimson },
  { id: 'gloves_amethyst_scribe', name: 'Luvas do Escriba Arcano', bonus: { knowledge: 3 }, rarity: 'rare', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.amethyst },
  { id: 'gloves_solar_champion', name: 'Manoplas do Campeão Solar', bonus: { attack: 3, morale: 1 }, rarity: 'relic', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.solar },
  { id: 'gloves_jade_monk', name: 'Luvas de Jade', bonus: { defense: 2, morale: 1 }, rarity: 'common', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.jade },
  { id: 'gloves_amber_smith', name: 'Luvas do Ferreiro', bonus: { attack: 1, defense: 1 }, rarity: 'common', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.amber },
  { id: 'gloves_obsidian_claw', name: 'Garras de Obsidiana', bonus: { attack: 3, defense: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.obsidian },
  { id: 'gloves_toxic_venom', name: 'Luvas do Alquimista', bonus: { spellPower: 2, attack: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.toxic },
  { id: 'gloves_indigo_storm', name: 'Manoplas da Tempestade', bonus: { spellPower: 3, knowledge: 1 }, rarity: 'relic', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.indigo },
  { id: 'gloves_rose_silk', name: 'Luvas de Seda Rubra', bonus: { luck: 2, morale: 1 }, rarity: 'common', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.rose },
  { id: 'gloves_violet_hex', name: 'Luvas da Feiticeira', bonus: { spellPower: 3 }, rarity: 'rare', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.violet },
  { id: 'gloves_arcane_channel', name: 'Luvas de Canalização', bonus: { spellPower: 4, knowledge: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.arcane },
  { id: 'gloves_bronze_brawler', name: 'Manoplas de Bronze', bonus: { attack: 2 }, rarity: 'common', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.bronze },
  { id: 'gloves_silver_duelist', name: 'Luvas do Duelista', bonus: { attack: 2, defense: 1 }, rarity: 'common', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.silver },
  { id: 'gloves_dwarven_forge', name: 'Manoplas da Forja Anã', bonus: { defense: 3, attack: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.amber },
  { id: 'gloves_dragon_grip', name: 'Manoplas Dracônicas', bonus: { attack: 4, defense: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.ruby },
  { id: 'gloves_paladin_vow', name: 'Manoplas do Juramento', bonus: { defense: 2, morale: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.gold },
  { id: 'gloves_celestial_hand', name: 'Luvas Celestiais', bonus: { attack: 3, spellPower: 2, morale: 1 }, rarity: 'relic', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.solar },
  { id: 'gloves_scout_wool', name: 'Luvas de Patrulha', bonus: { movement: 1, luck: 1 }, rarity: 'common', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.emerald },
  { id: 'gloves_necro_bone', name: 'Luvas Sepulcrais', bonus: { spellPower: 2, knowledge: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.shadow },
  { id: 'gloves_sapphire_guard', name: 'Manoplas Reais', bonus: { defense: 3 }, rarity: 'rare', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.sapphire },
  { id: 'gloves_nomad_ride', name: 'Luvas da Cavalaria', bonus: { movement: 2, attack: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.amber },
  { id: 'gloves_mystic_weave', name: 'Luvas de Fio Místico', bonus: { knowledge: 2 }, rarity: 'common', spriteKey: 'artifact_alt_gloves', tintFilter: TINT.frost },
];

const NECKLACE_SPECS: RawSlotSpec[] = [
  { id: 'necklace_ruby_pendant', name: 'Colar do Rubi Real', bonus: { spellPower: 2, morale: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_ruby_necklace' },
  { id: 'necklace_emerald_compass', name: 'Amuleto do Explorador', bonus: { movement: 2, luck: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_emerald_amulet' },
  { id: 'necklace_copper_charm', name: 'Pingente de Cobre', bonus: { luck: 1 }, rarity: 'common', spriteKey: 'artifact_alt_ruby_necklace', tintFilter: TINT.bronze },
  { id: 'necklace_silver_cross', name: 'Medalhão Prateado', bonus: { morale: 1 }, rarity: 'common', spriteKey: 'artifact_alt_emerald_amulet', tintFilter: TINT.silver },
  { id: 'necklace_dragonteeth', name: 'Colar de Dentes de Dragão', bonus: { attack: 3, spellPower: 3 }, rarity: 'relic', spriteKey: 'artifact_alt_ruby_necklace', tintFilter: TINT.crimson },
  { id: 'necklace_celestial_bliss', name: 'Colar da Bênção Celeste', bonus: { morale: 2, luck: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_emerald_amulet', tintFilter: TINT.solar },
  { id: 'necklace_frost_crystal', name: 'Pingente de Cristal Glacial', bonus: { knowledge: 3 }, rarity: 'rare', spriteKey: 'artifact_alt_ruby_necklace', tintFilter: TINT.frost },
  { id: 'necklace_amethyst_eye', name: 'Olho de Ametista', bonus: { spellPower: 3, knowledge: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_emerald_amulet', tintFilter: TINT.amethyst },
  { id: 'necklace_obsidian_skull', name: 'Amuleto do Coveiro', bonus: { spellPower: 2, knowledge: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_ruby_necklace', tintFilter: TINT.shadow },
  { id: 'necklace_sapphire_heart', name: 'Coração de Safira', bonus: { knowledge: 4 }, rarity: 'relic', spriteKey: 'artifact_alt_emerald_amulet', tintFilter: TINT.sapphire },
  { id: 'necklace_golden_sun', name: 'Medalhão do Sol Dourado', bonus: { attack: 2, morale: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_ruby_necklace', tintFilter: TINT.gold },
  { id: 'necklace_jade_lotus', name: 'Colar de Lótus de Jade', bonus: { defense: 2, luck: 1 }, rarity: 'common', spriteKey: 'artifact_alt_emerald_amulet', tintFilter: TINT.jade },
  { id: 'necklace_amber_ward', name: 'Amuleto de Âmbar', bonus: { defense: 2 }, rarity: 'common', spriteKey: 'artifact_alt_ruby_necklace', tintFilter: TINT.amber },
  { id: 'necklace_toxic_serpent', name: 'Presa da Serpente', bonus: { attack: 2, spellPower: 1 }, rarity: 'common', spriteKey: 'artifact_alt_emerald_amulet', tintFilter: TINT.toxic },
  { id: 'necklace_indigo_moon', name: 'Pingente da Lua Índigo', bonus: { spellPower: 3, movement: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_ruby_necklace', tintFilter: TINT.indigo },
  { id: 'necklace_rose_dawn', name: 'Colar da Aurora Rubra', bonus: { morale: 2, attack: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_emerald_amulet', tintFilter: TINT.rose },
  { id: 'necklace_violet_oracle', name: 'Amuleto do Oráculo', bonus: { knowledge: 3, spellPower: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_ruby_necklace', tintFilter: TINT.violet },
  { id: 'necklace_arcane_nexus', name: 'Nexo Arcano', bonus: { spellPower: 4, knowledge: 3 }, rarity: 'relic', spriteKey: 'artifact_alt_emerald_amulet', tintFilter: TINT.arcane },
  { id: 'necklace_iron_oath', name: 'Medalhão do Juramento', bonus: { defense: 2, morale: 1 }, rarity: 'common', spriteKey: 'artifact_alt_ruby_necklace', tintFilter: TINT.obsidian },
  { id: 'necklace_emerald_leaf', name: 'Colar da Floresta', bonus: { movement: 1, luck: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_emerald_amulet', tintFilter: TINT.emerald },
  { id: 'necklace_crimson_blood', name: 'Gota de Sangue Real', bonus: { attack: 3, defense: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_ruby_necklace', tintFilter: TINT.ruby },
  { id: 'necklace_merchant_gold', name: 'Colar do Mercador', bonus: { luck: 2, knowledge: 1 }, rarity: 'common', spriteKey: 'artifact_alt_emerald_amulet', tintFilter: TINT.gold },
  { id: 'necklace_titan_core', name: 'Núcleo do Titã', bonus: { attack: 2, defense: 2, spellPower: 2 }, rarity: 'relic', spriteKey: 'artifact_alt_ruby_necklace', tintFilter: TINT.sapphire },
  { id: 'necklace_spirit_chain', name: 'Corrente Espiritual', bonus: { knowledge: 2, morale: 1 }, rarity: 'common', spriteKey: 'artifact_alt_emerald_amulet', tintFilter: TINT.frost },
  { id: 'necklace_war_crest', name: 'Insígnia da Guerra', bonus: { attack: 3, morale: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_ruby_necklace', tintFilter: TINT.amber },
  { id: 'necklace_dusk_talisman', name: 'Talismã do Crepúsculo', bonus: { spellPower: 2, defense: 2 }, rarity: 'rare', spriteKey: 'artifact_alt_emerald_amulet', tintFilter: TINT.shadow },
  { id: 'necklace_silver_star', name: 'Estrela de Prata', bonus: { luck: 2, morale: 1 }, rarity: 'common', spriteKey: 'artifact_alt_ruby_necklace', tintFilter: TINT.silver },
  { id: 'necklace_royal_signet', name: 'Insígnia Real', bonus: { attack: 2, defense: 2, morale: 1 }, rarity: 'relic', spriteKey: 'artifact_alt_emerald_amulet', tintFilter: TINT.crimson },
  { id: 'necklace_storm_eye', name: 'Olho do Furacão', bonus: { spellPower: 3, attack: 1 }, rarity: 'rare', spriteKey: 'artifact_alt_ruby_necklace', tintFilter: TINT.indigo },
  { id: 'necklace_wise_owl', name: 'Amuleto da Coruja Sábia', bonus: { knowledge: 2, defense: 1 }, rarity: 'common', spriteKey: 'artifact_alt_emerald_amulet', tintFilter: TINT.bronze },
];

function materializeSlot(slot: ArtifactSlot, specs: RawSlotSpec[]): Record<string, ArtifactDef> {
  const out: Record<string, ArtifactDef> = {};
  for (const s of specs) {
    out[s.id] = {
      id: s.id,
      name: s.name,
      slot,
      bonus: s.bonus,
      description: formatBonusText(s.bonus),
      rarity: s.rarity,
      spriteKey: s.spriteKey,
      tintFilter: s.tintFilter,
      setId: s.setId,
    };
  }
  return out;
}

export const ARTIFACTS: Record<string, ArtifactDef> = {
  ...materializeSlot('weapon', WEAPON_SPECS),
  ...materializeSlot('shield', SHIELD_SPECS),
  ...materializeSlot('helmet', HELMET_SPECS),
  ...materializeSlot('armor', ARMOR_SPECS),
  ...materializeSlot('cape', CAPE_SPECS),
  ...materializeSlot('ring', RING_SPECS),
  ...materializeSlot('boots', BOOTS_SPECS),
  ...materializeSlot('gloves', GLOVES_SPECS),
  ...materializeSlot('necklace', NECKLACE_SPECS),
};

export const ARTIFACT_SETS: Record<string, ArtifactSetDef> = {
  angelic_alliance: {
    id: 'angelic_alliance',
    name: 'Aliança Angélica',
    description: 'Conjunto sagrado dos céus: +6 ATQ, +6 DEF, +4 PM, +4 CON e +2 Moral.',
    pieceIds: ['blade_of_erathia', 'shield_celestial', 'helm_winged_angel', 'armor_solar_plate'],
    bonus: { attack: 6, defense: 6, spellPower: 4, knowledge: 4, morale: 2 },
  },
  armor_of_the_damned: {
    id: 'armor_of_the_damned',
    name: 'Armadura dos Amaldiçoados',
    description: 'Conjunto sombrio das criptas: +4 ATQ, +4 DEF, +3 PM, +3 CON e +1 Moral.',
    pieceIds: ['weapon_dread_blade', 'shield_bone_wall', 'helm_skull_damned', 'armor_cursed_plate'],
    bonus: { attack: 4, defense: 4, spellPower: 3, knowledge: 3, morale: 1 },
  },
  cloak_of_the_undead: {
    id: 'cloak_of_the_undead',
    name: 'Manto do Rei Morto-Vivo',
    description: 'Conjunto necromântico: +3 PM, +4 CON, +2 Mov. e +2 Sorte.',
    pieceIds: ['cape_undead_king', 'ring_necromancy', 'helm_spectral'],
    bonus: { spellPower: 3, knowledge: 4, movement: 2, luck: 2 },
  },
  power_of_dragon_father: {
    id: 'power_of_dragon_father',
    name: 'Poder do Pai Dragão',
    description: 'Relíquia suprema dracônica: +8 ATQ, +8 DEF, +6 PM, +6 CON, +2 Moral e +2 Sorte.',
    pieceIds: [
      'weapon_dragon_sword',
      'shield_dragon_scale',
      'helm_dragon_crest',
      'armor_red_dragon',
      'cape_fire_dragon',
      'ring_flame_dragon',
    ],
    bonus: { attack: 8, defense: 8, spellPower: 6, knowledge: 6, morale: 2, luck: 2 },
  },
  admiral_wizard_well: {
    id: 'admiral_wizard_well',
    name: 'Fonte do Arquimago',
    description: 'Conjunto arcano supremo: +5 PM, +5 CON e +2 Mov.',
    pieceIds: ['cape_archmage', 'ring_arcane_well', 'helm_wisdom_crown'],
    bonus: { spellPower: 5, knowledge: 5, movement: 2 },
  },
  titans_thunder: {
    id: 'titans_thunder',
    name: 'Trovão do Titã',
    description: 'Conjunto elemental celeste: +6 ATQ, +5 DEF, +5 PM e +3 CON.',
    pieceIds: ['weapon_titans_gladius', 'shield_thunder_aegis', 'helm_storm_crown', 'armor_colossus'],
    bonus: { attack: 6, defense: 5, spellPower: 5, knowledge: 3 },
  },
  ring_of_fortune: {
    id: 'ring_of_fortune',
    name: 'Selo da Fortuna',
    description: 'Conjunto dos viajantes afortunados: +2 ATQ, +3 Mov., +2 Moral e +3 Sorte.',
    pieceIds: ['ring_vitality', 'boots_speed', 'shield_lucky_crest'],
    bonus: { attack: 2, movement: 3, morale: 2, luck: 3 },
  },
  dwarven_bastion: {
    id: 'dwarven_bastion',
    name: 'Bastião dos Anões',
    description: 'Conjunto impenetrável das montanhas: +4 ATQ, +7 DEF e +2 Moral.',
    pieceIds: ['weapon_gnoll_flail', 'shield_of_dwarves', 'helm_dwarven_anvil', 'armor_mithril_dwarf'],
    bonus: { attack: 4, defense: 7, morale: 2 },
  },
};

export interface ArtifactSetProgress {
  set: ArtifactSetDef;
  equippedCount: number;
  totalCount: number;
  active: boolean;
}

export function getHeroArtifactSetProgress(hero: Hero): ArtifactSetProgress[] {
  const equippedIds = new Set(hero.artifacts.map((a) => a.id));
  const out: ArtifactSetProgress[] = [];
  for (const set of Object.values(ARTIFACT_SETS)) {
    let equippedCount = 0;
    for (const pid of set.pieceIds) {
      if (equippedIds.has(pid)) equippedCount++;
    }
    if (equippedCount > 0) {
      out.push({
        set,
        equippedCount,
        totalCount: set.pieceIds.length,
        active: equippedCount === set.pieceIds.length,
      });
    }
  }
  return out.sort((a, b) => Number(b.active) - Number(a.active) || b.equippedCount - a.equippedCount);
}
