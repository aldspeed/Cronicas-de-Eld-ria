import React, { useMemo, useState } from 'react';
import {
  Backpack,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ScrollText,
  Split,
  Star,
  X,
} from 'lucide-react';
import {
  ADVENTURE_SPELLS,
  ARTIFACT_SETS,
  getCreatureEffectiveDef,
  getHeroArtifactSetProgress,
  getSpellEffectInfo,
  SECONDARY_SKILLS,
  SPELLS,
  WAR_MACHINES,
} from '../shared/gameData.ts';
import type { ArtifactDef, ArtifactSlot, Hero, WarMachineId } from '../shared/gameTypes.ts';
import { AncientSpellbookShell } from './AncientSpellbook.tsx';
import { ArtifactIcon, CreatureArt, HeroPortrait, HeroUiIcon, SpellIcon } from './CreatureArt.tsx';

const HERO_LEATHER_BG = '/src/assets/images/hero_leather_bg_1798641175655.jpg';

interface HeroScreenProps {
  hero: Hero;
  ownerHeroes?: Hero[];
  playerColor?: string;
  canControl: boolean;
  onSelectHero?: (heroId: string) => void;
  onSwapSlot: (heroId: string, fromSlot: number, toSlot: number) => void;
  onSplitSlot: (heroId: string, slot: number) => void;
  onEquipArtifact: (heroId: string, backpackIndex: number) => void;
  onUnequipArtifact: (heroId: string, equippedIndex: number) => void;
  onClose: () => void;
}

const PAPERDOLL_SLOTS: {
  key: string;
  acceptedSlots: ArtifactSlot[];
  slotOrdinal: number;
  label: string;
  posClass: string;
}[] = [
  // Left side (Hero's raised RIGHT arm — war stance!): Sword on raised right hand -> Anel / Luva below sword
  { key: 'weapon', acceptedSlots: ['weapon'], slotOrdinal: 0, label: 'Espada', posClass: 'top-[13%] left-[5%]' },
  { key: 'hand_left', acceptedSlots: ['ring', 'gloves'], slotOrdinal: 0, label: 'Anel / Luva', posClass: 'top-[40%] left-[6%]' },
  // Center column: Helmet -> Necklace -> Armor (right below Necklace) -> Boots
  { key: 'helmet', acceptedSlots: ['helmet'], slotOrdinal: 0, label: 'Elmo', posClass: 'top-[4%] left-[44%] -translate-x-1/2' },
  { key: 'necklace', acceptedSlots: ['necklace'], slotOrdinal: 0, label: 'Colar', posClass: 'top-[22%] left-[44%] -translate-x-1/2' },
  { key: 'armor', acceptedSlots: ['armor'], slotOrdinal: 0, label: 'Armadura', posClass: 'top-[40%] left-[44%] -translate-x-1/2' },
  { key: 'boots', acceptedSlots: ['boots'], slotOrdinal: 0, label: 'Bota', posClass: 'bottom-[5%] left-[44%] -translate-x-1/2' },
  // Right of body: Anel / Luva above shield -> Shield on left hand -> Cape below shield
  { key: 'hand_right', acceptedSlots: ['ring', 'gloves'], slotOrdinal: 1, label: 'Anel / Luva', posClass: 'top-[20%] right-[20%]' },
  { key: 'shield', acceptedSlots: ['shield'], slotOrdinal: 0, label: 'Escudo', posClass: 'top-[41%] right-[19%]' },
  { key: 'cape', acceptedSlots: ['cape'], slotOrdinal: 0, label: 'Capa', posClass: 'bottom-[15%] right-[20%]' },
];

const RARITY_LABELS: Record<'common' | 'rare' | 'relic', string> = {
  common: 'Comum',
  rare: 'Raro',
  relic: 'Relíquia',
};

function formatArtifactTooltip(art: ArtifactDef, slotLabel: string): string {
  const rarityLabel = RARITY_LABELS[art.rarity || 'common'];
  const setLabel =
    art.setId && ARTIFACT_SETS[art.setId]
      ? `\nConjunto: ${ARTIFACT_SETS[art.setId].name}`
      : '';
  return `${art.name} (${slotLabel} · ${rarityLabel})\n${art.description}${setLabel}`;
}

const WAR_MACHINE_IDS: WarMachineId[] = ['ballista', 'ammo_cart', 'first_aid_tent'];

const SKILL_LEVEL_LABELS: Record<number, string> = {
  1: 'Básico',
  2: 'Avançado',
  3: 'Mestre',
};

const BACKPACK_VISIBLE_COUNT = 5;
const MAX_SECONDARY_SLOTS = 8;
const MAX_SIDEBAR_HEROES = 8;

/** Darken a hex color cleanly for classic leather shading matching player's banner color. */
function darkenHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#5E0C0A';
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

export const HeroScreen: React.FC<HeroScreenProps> = ({
  hero,
  ownerHeroes,
  playerColor = '#B91C1C',
  canControl,
  onSelectHero,
  onSwapSlot,
  onSplitSlot,
  onEquipArtifact,
  onUnequipArtifact,
  onClose,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [backpackOffset, setBackpackOffset] = useState(0);
  const [panelOverlay, setPanelOverlay] = useState<'none' | 'spells' | 'backpack' | 'sets'>('none');
  const [spellSpread, setSpellSpread] = useState(0);

  const xpNeeded = hero.level * 1000;
  const setProgress = useMemo(() => getHeroArtifactSetProgress(hero), [hero]);
  const sidebarHeroes = ownerHeroes && ownerHeroes.length > 0 ? ownerHeroes : [hero];

  const maxBackpackOffset = Math.max(0, hero.artifactBackpack.length - BACKPACK_VISIBLE_COUNT);
  const safeOffset = Math.min(backpackOffset, maxBackpackOffset);
  const visibleBackpack = Array.from({ length: BACKPACK_VISIBLE_COUNT }).map((_, i) => {
    const idx = safeOffset + i;
    return idx < hero.artifactBackpack.length ? { art: hero.artifactBackpack[idx], idx } : null;
  });

  const bannerDark = darkenHex(playerColor, 0.56);
  const bannerDeep = darkenHex(playerColor, 0.34);
  const silhouetteFill = darkenHex(playerColor, 0.72);
  const silhouetteShade = darkenHex(playerColor, 0.42);

  const handleSlotClick = (slotIdx: number) => {
    if (!canControl) return;
    if (selectedSlot === null) {
      if (hero.army[slotIdx]) setSelectedSlot(slotIdx);
      return;
    }
    if (selectedSlot === slotIdx) {
      setSelectedSlot(null);
      return;
    }
    onSwapSlot(hero.id, selectedSlot, slotIdx);
    setSelectedSlot(null);
  };

  const toggleOverlay = (mode: 'spells' | 'backpack' | 'sets') => {
    setPanelOverlay((prev) => (prev === mode ? 'none' : mode));
  };

  const leatherBoxClass =
    'bg-[#1B0F08]/68 border border-[#967035]/90 shadow-[inset_0_1px_0_rgba(245,214,119,0.2),inset_0_0_12px_rgba(0,0,0,0.65)]';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/84 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4 select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Classic HoMM3 Gilded Outer Frame over Antique Worn Brown Leather */}
      <div
        className="relative w-full max-w-[900px] max-h-[95vh] flex overflow-hidden rounded-[3px] border-[3px] border-[#C9A045] shadow-[0_28px_72px_rgba(0,0,0,0.92),inset_0_0_0_1px_#4D3516] bg-[#24150B]"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(28,15,8,0.34) 0%, rgba(18,9,5,0.48) 100%), url('${HERO_LEATHER_BG}')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        {/* MAIN CONTENT (Left Stats + Right Paperdoll + Bottom Player-Colored Army Strip) */}
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          {/* UPPER TWO-COLUMN AREA */}
          <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 md:grid-cols-[44%_56%] border-b-2 border-[#C9A045]">
            {/* ================= LEFT COLUMN: Portrait, Name, Primary, Info, Secondary Skills ================= */}
            <div className="p-2.5 sm:p-3 flex flex-col gap-2 md:border-r-2 border-[#9B7732]/85">
              {/* Top Header: Gold-framed Portrait + Centered Name / Level Class */}
              <div className="flex items-stretch gap-2">
                <div className="shrink-0 p-[2px] border-2 border-[#C9A045] bg-[#160D07] shadow-md">
                  <HeroPortrait portrait={hero.portrait} name={hero.name} sizeClass="w-[62px] h-[62px]" />
                </div>
                <div
                  className={`flex-1 min-w-0 px-2.5 py-1.5 flex flex-col items-center justify-center text-center ${leatherBoxClass}`}
                >
                  <h2 className="text-lg sm:text-[21px] font-display font-bold text-[#F8D978] leading-tight truncate max-w-full drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)]">
                    {hero.name}
                  </h2>
                  <p className="text-[11.5px] font-display font-semibold text-[#F4E6C4] mt-0.5 truncate max-w-full drop-shadow">
                    Nível {hero.level} · {hero.heroClass}
                  </p>
                </div>
              </div>

              {/* 4 Primary Attributes Row (Painted HoMM3 Icon Tiles) */}
              <div className="grid grid-cols-4 gap-1.5 text-center">
                {[
                  { label: 'Ataque', value: hero.attack, spriteKey: 'ui_stat_attack' },
                  { label: 'Defesa', value: hero.defense, spriteKey: 'ui_stat_defense' },
                  { label: 'Poder', value: hero.spellPower, spriteKey: 'ui_stat_power' },
                  { label: 'Conhec.', value: hero.knowledge, spriteKey: 'ui_stat_knowledge' },
                ].map((stat) => (
                  <div key={stat.label} className="flex flex-col items-center gap-0.5">
                    <span className="text-[10.5px] font-display font-semibold text-[#F2E0B6] leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      {stat.label}
                    </span>
                    <div className="w-full aspect-square overflow-hidden border-2 border-[#B3893C] bg-[#140B06] shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
                      <HeroUiIcon spriteKey={stat.spriteKey} alt={stat.label} />
                    </div>
                    <span className="text-[13px] font-mono-nums font-bold text-[#FFF2CF] leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      {stat.value}
                    </span>
                  </div>
                ))}
              </div>

              {/* Specialty + Morale / Luck (Painted Images) */}
              <div className="grid grid-cols-[56%_44%] gap-1.5">
                <div className={`p-1.5 flex items-center gap-2 min-w-0 ${leatherBoxClass}`}>
                  <div className="w-10 h-10 shrink-0 overflow-hidden bg-[#1B1008] border border-[#C29742] shadow-inner">
                    <HeroUiIcon spriteKey="ui_specialty" alt="Especialidade" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[9.5px] font-display font-semibold text-[#E8C872] leading-tight">
                      Especialidade
                    </div>
                    <div className="text-[11px] text-[#F5E7C8] font-semibold leading-tight truncate">
                      {hero.specialty}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <div
                    title={`Moral: ${hero.morale >= 0 ? `+${hero.morale}` : hero.morale}`}
                    className={`p-1 flex flex-col items-center justify-center relative ${leatherBoxClass}`}
                  >
                    <div className="w-9 h-9 overflow-hidden border border-[#B3893C] bg-[#140B06] shadow">
                      <HeroUiIcon spriteKey="ui_morale" alt="Moral" />
                    </div>
                    <span className="text-[9.5px] font-mono-nums font-bold text-[#FFF2CF] leading-none mt-0.5 drop-shadow">
                      {hero.morale >= 0 ? `+${hero.morale}` : hero.morale}
                    </span>
                  </div>
                  <div
                    title={`Sorte: ${hero.luck >= 0 ? `+${hero.luck}` : hero.luck}`}
                    className={`p-1 flex flex-col items-center justify-center relative ${leatherBoxClass}`}
                  >
                    <div className="w-9 h-9 overflow-hidden border border-[#B3893C] bg-[#140B06] shadow">
                      <HeroUiIcon spriteKey="ui_luck" alt="Sorte" />
                    </div>
                    <span className="text-[9.5px] font-mono-nums font-bold text-[#FFF2CF] leading-none mt-0.5 drop-shadow">
                      {hero.luck >= 0 ? `+${hero.luck}` : hero.luck}
                    </span>
                  </div>
                </div>
              </div>

              {/* Experience + Spell Points (Painted Medal & Arcane Scroll) */}
              <div className="grid grid-cols-2 gap-1.5">
                <div className={`p-1.5 flex items-center gap-2 min-w-0 ${leatherBoxClass}`}>
                  <div className="w-10 h-10 shrink-0 overflow-hidden bg-[#1B1008] border border-[#C29742] shadow-inner">
                    <HeroUiIcon spriteKey="ui_experience" alt="Experiência" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[9.5px] font-display font-semibold text-[#E8C872] leading-tight">
                      Experiência
                    </div>
                    <div className="text-[11px] font-mono-nums font-bold text-[#FFF2CF] leading-tight truncate">
                      {hero.xp}/{xpNeeded}
                    </div>
                  </div>
                </div>
                <div className={`p-1.5 flex items-center gap-2 min-w-0 ${leatherBoxClass}`}>
                  <div className="w-10 h-10 shrink-0 overflow-hidden bg-[#101C2C] border border-[#6C96CB] shadow-inner">
                    <HeroUiIcon spriteKey="ui_spell_points" alt="Pontos de Magia" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[9.5px] font-display font-semibold text-[#93C5FD] leading-tight">
                      Pontos de Magia
                    </div>
                    <div className="text-[11px] font-mono-nums font-bold text-[#E0F2FE] leading-tight truncate">
                      {hero.mana}/{hero.maxMana}
                    </div>
                  </div>
                </div>
              </div>

              {/* Secondary Skills — 8 Fixed Classic Leather Slots (4x2) with Painted Skill Art */}
              <div className="grid grid-cols-2 gap-1.5 flex-1 content-start">
                {Array.from({ length: MAX_SECONDARY_SLOTS }).map((_, i) => {
                  const sk = hero.secondarySkills[i];
                  if (!sk) {
                    return (
                      <div
                        key={`empty_sk_${i}`}
                        className="h-[46px] bg-[#140B06]/55 border border-[#6B4D25]/70 shadow-[inset_0_2px_7px_rgba(0,0,0,0.7)]"
                      />
                    );
                  }
                  const def = SECONDARY_SKILLS[sk.id];
                  return (
                    <div
                      key={sk.id}
                      title={def.description}
                      className={`h-[46px] px-1.5 py-1 flex items-center gap-1.5 min-w-0 ${leatherBoxClass}`}
                    >
                      <div className="w-9 h-9 shrink-0 overflow-hidden bg-[#180E07] border border-[#C29742] shadow">
                        <HeroUiIcon spriteKey={`skill_${sk.id}`} alt={def.name} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-display text-[#E6C56A] leading-tight">
                          {SKILL_LEVEL_LABELS[sk.level]}
                        </div>
                        <div className="text-[10.5px] font-semibold text-[#FFF2CF] leading-tight truncate">
                          {def.name}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ================= RIGHT COLUMN: Silhouette Paperdoll + Backpack Carousel + 3 Action Buttons ================= */}
            <div className="p-2.5 sm:p-3 flex flex-col gap-2 min-w-0">
              {/* Hero Silhouette Paperdoll Stage (or inline Spellbook / Full Backpack / Sets overlay) */}
              <div
                className="relative h-[305px] sm:h-[332px] rounded-[2px] border border-[#8E6A32]/85 overflow-hidden shadow-[inset_0_0_24px_rgba(0,0,0,0.72)]"
                style={{
                  backgroundImage: `radial-gradient(ellipse at 44% 46%, rgba(84,48,22,0.22), rgba(14,8,4,0.68) 85%), url('${HERO_LEATHER_BG}')`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              >
                {/* Classic HoMM3 War-Stance Hero Silhouette with Gold Outline (right arm raised) */}
                <svg
                  viewBox="0 0 360 320"
                  className="pointer-events-none absolute inset-0 w-full h-full"
                  preserveAspectRatio="xMidYMid meet"
                >
                  <defs>
                    <linearGradient id="heroPaperdollFill" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor={silhouetteFill} />
                      <stop offset="65%" stopColor={bannerDark} />
                      <stop offset="100%" stopColor={silhouetteShade} />
                    </linearGradient>
                  </defs>
                  {/* Full cape + war-stance body raising right arm (viewer's LEFT) */}
                  <path
                    d="M158 22 C148 22 140 31 140 44 C140 56 144 65 142 74 C132 76 112 72 95 66 C78 60 66 56 54 54 C46 53 40 58 40 65 C40 73 48 79 58 81 C72 84 94 92 114 96 C116 106 112 124 106 148 C98 178 90 212 84 238 C98 244 114 246 124 242 C126 254 128 268 124 276 C114 280 100 286 100 293 C100 298 112 300 128 298 C139 296 144 288 148 278 C154 278 164 278 170 278 C170 289 170 298 176 303 C182 307 194 307 198 302 C202 296 198 286 194 278 C196 266 202 252 206 244 C222 246 244 242 260 232 C252 206 240 180 226 154 C228 144 234 126 230 112 C226 98 216 86 202 78 C196 74 186 72 178 72 C178 64 180 54 180 44 C180 31 171 22 158 22 Z"
                    fill="url(#heroPaperdollFill)"
                    stroke="#E6C35A"
                    strokeWidth="2.1"
                    strokeLinejoin="round"
                  />
                  {/* Subtle inner torso + belt + cape drapery lines */}
                  <path
                    d="M140 74 C146 92 174 92 180 72 M122 114 C124 148 120 190 122 238 M198 112 C200 144 202 182 204 228 M125 162 Q160 174 198 162"
                    fill="none"
                    stroke="#E6C35A"
                    strokeOpacity="0.45"
                    strokeWidth="1.2"
                  />
                  {/* Raised right fist highlight */}
                  <circle cx="52" cy="67" r="11" fill="none" stroke="#E6C35A" strokeOpacity="0.6" strokeWidth="1.1" />
                </svg>

                {/* All 9 Equipment Slots (exact war-stance placement with crisp artifact art) */}
                {PAPERDOLL_SLOTS.map(({ key, acceptedSlots, slotOrdinal, label, posClass }) => {
                  const matches: { art: ArtifactDef; idx: number }[] = [];
                  hero.artifacts.forEach((a, idx) => {
                    if (acceptedSlots.includes(a.slot)) matches.push({ art: a, idx });
                  });
                  const entry = matches[slotOrdinal];
                  const art = entry?.art;
                  const artIndex = entry?.idx ?? -1;
                  const rarityGlow =
                    art?.rarity === 'relic'
                      ? 'border-[#F8D978] shadow-[0_0_12px_rgba(248,217,120,0.72),inset_0_0_10px_rgba(248,217,120,0.16)]'
                      : art?.rarity === 'rare'
                      ? 'border-[#60A5FA] shadow-[0_0_10px_rgba(96,165,250,0.55),inset_0_0_8px_rgba(96,165,250,0.12)]'
                      : art
                      ? 'border-[#D4AF37] shadow-[0_2px_8px_rgba(0,0,0,0.8)]'
                      : 'border-[#9B7538]/75 hover:border-[#D4AF37]';

                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!canControl || !art}
                      onClick={() => art && artIndex >= 0 && onUnequipArtifact(hero.id, artIndex)}
                      title={art ? formatArtifactTooltip(art, label) : `${label} (Vazio)`}
                      aria-label={art ? art.name : label}
                      className={`absolute ${posClass} w-[54px] h-[54px] sm:w-[58px] sm:h-[58px] border-2 bg-[#160C06]/68 flex items-center justify-center p-0.5 transition-transform shadow-[inset_0_2px_8px_rgba(0,0,0,0.7)] ${rarityGlow} ${
                        art ? 'hover:scale-105 cursor-pointer bg-[#211309]/88' : 'cursor-default opacity-80'
                      }`}
                    >
                      {art ? (
                        <>
                          <ArtifactIcon
                            artifactId={art.id}
                            spriteKey={art.spriteKey}
                            tintFilter={art.tintFilter}
                            rarity={art.rarity}
                            name={art.name}
                            size={50}
                            className="border-0 bg-transparent shadow-none p-0"
                          />
                          {art.setId && (
                            <span
                              className="w-2.5 h-2.5 rounded-full bg-[#F5D677] border border-[#1A120B] absolute -top-1 -right-1 shadow"
                              title="Peça de conjunto"
                            />
                          )}
                        </>
                      ) : (
                        <span className="text-[8.5px] font-display text-[#CBB58A]/75 text-center leading-tight px-0.5 drop-shadow">
                          {label}
                        </span>
                      )}
                    </button>
                  );
                })}

                {/* Outer Right Column: Painted War Machines (Ballista, Ammo Cart, First Aid Tent) */}
                <div className="absolute right-2 top-[11%] flex flex-col gap-1.5">
                  {WAR_MACHINE_IDS.map((wmId) => {
                    const wm = WAR_MACHINES[wmId];
                    const owned = hero.warMachines.includes(wmId);
                    return (
                      <div
                        key={wmId}
                        title={`${wm.name} — ${owned ? 'Equipada' : 'Não possui'}\n${wm.description}`}
                        className={`w-[48px] h-[48px] border-2 overflow-hidden relative bg-[#160C06] ${
                          owned
                            ? 'border-[#E0B954] shadow-[0_0_8px_rgba(224,185,84,0.45)]'
                            : 'border-[#6E4D24]/70 opacity-45 grayscale'
                        }`}
                      >
                        <HeroUiIcon spriteKey={`wm_${wmId}`} alt={wm.name} />
                      </div>
                    );
                  })}
                </div>

                {/* Classic Painted Spellbook Tome in Bottom-Right Corner of Paperdoll */}
                <button
                  type="button"
                  onClick={() => toggleOverlay('spells')}
                  title={`Abrir Grimório (${hero.spells.length} magias)`}
                  aria-label="Abrir Grimório"
                  className="absolute right-2 bottom-2 w-[52px] h-[52px] border-2 border-[#D4AA4A] bg-[#190D07] overflow-hidden shadow-[0_3px_12px_rgba(0,0,0,0.9)] hover:scale-105 transition-transform cursor-pointer"
                >
                  <HeroUiIcon spriteKey="ui_spellbook" alt="Livro de Magias" />
                  <span className="absolute bottom-0.5 right-0.5 px-1 text-[8.5px] font-mono-nums font-bold bg-black/80 text-[#FFE8A3] border border-[#C9A045]/70 leading-[12px]">
                    {hero.spells.length}
                  </span>
                </button>

                {/* Inline Overlays (Full Backpack / Active Artifact Sets) */}
                {(panelOverlay === 'backpack' || panelOverlay === 'sets') && (
                  <div className="absolute inset-0 z-20 bg-[#1B1008]/96 p-3 flex flex-col border border-[#C9A045]">
                    <div className="flex items-center justify-between border-b border-[#8C6830]/70 pb-1.5 mb-2 shrink-0">
                      <span className="text-xs font-display font-bold text-[#F5D677] flex items-center gap-1.5">
                        {panelOverlay === 'backpack' && (
                          <>
                            <Backpack className="w-3.5 h-3.5" />
                            Mochila Completa ({hero.artifactBackpack.length})
                          </>
                        )}
                        {panelOverlay === 'sets' && (
                          <>
                            <ScrollText className="w-3.5 h-3.5" />
                            Conjuntos & Movimento
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPanelOverlay('none')}
                        className="homm-btn px-1.5 py-0.5 text-[10px] flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                        Voltar
                      </button>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto">

                      {panelOverlay === 'backpack' &&
                        (hero.artifactBackpack.length === 0 ? (
                          <div className="h-full flex items-center justify-center text-xs text-[#A99573]">
                            Nenhum artefato na mochila.
                          </div>
                        ) : (
                          <div className="grid grid-cols-4 gap-2">
                            {hero.artifactBackpack.map((art, idx) => {
                              const slotLabel =
                                PAPERDOLL_SLOTS.find((s) => s.acceptedSlots.includes(art.slot))?.label || art.slot;
                              return (
                                <button
                                  key={`${art.id}_${idx}`}
                                  type="button"
                                  disabled={!canControl}
                                  onClick={() => onEquipArtifact(hero.id, idx)}
                                  title={formatArtifactTooltip(art, slotLabel)}
                                  className="relative p-1.5 border border-[#8C6830] bg-[#24150B] hover:border-[#F5D677] flex items-center justify-center cursor-pointer"
                                >
                                  <ArtifactIcon
                                    artifactId={art.id}
                                    spriteKey={art.spriteKey}
                                    tintFilter={art.tintFilter}
                                    rarity={art.rarity}
                                    name={art.name}
                                    size={46}
                                  />
                                </button>
                              );
                            })}
                          </div>
                        ))}

                      {panelOverlay === 'sets' && (
                        <div className="space-y-2 text-[11px]">
                          <div className={`p-2 flex items-center justify-between ${leatherBoxClass}`}>
                            <span className="text-[#E8C872] font-display">Movimento</span>
                            <span className="font-mono-nums font-bold text-[#8CE07A]">
                              {hero.movement.toFixed(1)}/{hero.maxMovement}
                            </span>
                          </div>
                          {setProgress.length === 0 ? (
                            <p className="text-[#A99573] text-center py-6">
                              Nenhum conjunto de artefatos equipado ainda.
                            </p>
                          ) : (
                            setProgress.map(({ set, equippedCount, totalCount, active }) => (
                              <div
                                key={set.id}
                                className={`p-2 border ${
                                  active
                                    ? 'bg-[#2C1F0A] border-[#F5D677] text-[#FFE8A3]'
                                    : 'bg-[#1F120A] border-[#6E5225] text-[#CBB58A]'
                                }`}
                              >
                                <div className="flex items-center justify-between font-display font-semibold">
                                  <span>{set.name}</span>
                                  <span className={`font-mono-nums text-[10px] ${active ? 'text-[#86EFAC]' : ''}`}>
                                    {equippedCount}/{totalCount} {active ? 'ATIVO!' : ''}
                                  </span>
                                </div>
                                <div className="text-[10px] text-[#BBA57E] mt-0.5">{set.description}</div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Horizontal Backpack Strip (< | 5 leather slots | >) */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safeOffset === 0}
                  onClick={() => setBackpackOffset((o) => Math.max(0, o - 1))}
                  className="homm-btn w-6 h-[52px] flex items-center justify-center cursor-pointer disabled:opacity-35 shrink-0"
                  aria-label="Anterior na mochila"
                >
                  <ChevronLeft className="w-4 h-4 text-[#E6C56A]" />
                </button>
                <div className="flex-1 grid grid-cols-5 gap-1">
                  {visibleBackpack.map((entry, slotI) => {
                    if (!entry) {
                      return (
                        <div
                          key={`bp_empty_${slotI}`}
                          className="h-[52px] bg-[#140B06]/60 border border-[#7A582A]/80 shadow-[inset_0_2px_7px_rgba(0,0,0,0.75)]"
                        />
                      );
                    }
                    const slotLabel =
                      PAPERDOLL_SLOTS.find((s) => s.acceptedSlots.includes(entry.art.slot))?.label ||
                      entry.art.slot;
                    return (
                      <button
                        key={`${entry.art.id}_${entry.idx}`}
                        type="button"
                        disabled={!canControl}
                        onClick={() => onEquipArtifact(hero.id, entry.idx)}
                        title={formatArtifactTooltip(entry.art, slotLabel)}
                        className="relative h-[52px] bg-[#1F120A]/90 border border-[#B68D3E] hover:border-[#F8D978] flex items-center justify-center cursor-pointer shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)]"
                      >
                        <ArtifactIcon
                          artifactId={entry.art.id}
                          spriteKey={entry.art.spriteKey}
                          tintFilter={entry.art.tintFilter}
                          rarity={entry.art.rarity}
                          name={entry.art.name}
                          size={44}
                          className="border-0 bg-transparent shadow-none p-0"
                        />
                        {entry.art.setId && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-[#F5D677] absolute top-0.5 right-0.5"
                            title="Peça de conjunto"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={safeOffset >= maxBackpackOffset}
                  onClick={() => setBackpackOffset((o) => Math.min(maxBackpackOffset, o + 1))}
                  className="homm-btn w-6 h-[52px] flex items-center justify-center cursor-pointer disabled:opacity-35 shrink-0"
                  aria-label="Próximo na mochila"
                >
                  <ChevronRight className="w-4 h-4 text-[#E6C56A]" />
                </button>
              </div>

              {/* 3 Classic Action Buttons Under Backpack (Sets/Scroll, Full Backpack, Spellbook) */}
              <div className="grid grid-cols-3 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => toggleOverlay('sets')}
                  title="Conjuntos de Artefatos e Movimento"
                  className={`homm-btn h-9 flex items-center justify-center gap-1.5 text-[10.5px] font-display cursor-pointer ${
                    panelOverlay === 'sets' ? 'border-[#F8D978] ring-1 ring-[#F8D978]/70' : ''
                  }`}
                >
                  <ScrollText className="w-4 h-4 text-[#F5D677]" />
                  <span>Conjuntos</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleOverlay('backpack')}
                  title={`Abrir mochila completa (${hero.artifactBackpack.length})`}
                  className={`homm-btn h-9 flex items-center justify-center gap-1.5 text-[10.5px] font-display cursor-pointer ${
                    panelOverlay === 'backpack' ? 'border-[#F8D978] ring-1 ring-[#F8D978]/70' : ''
                  }`}
                >
                  <Backpack className="w-4 h-4 text-[#F5D677]" />
                  <span>Mochila</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleOverlay('spells')}
                  title={`Abrir Grimório (${hero.spells.length} magias)`}
                  className={`homm-btn h-9 flex items-center justify-center gap-1.5 text-[10.5px] font-display cursor-pointer ${
                    panelOverlay === 'spells' ? 'border-[#F8D978] ring-1 ring-[#F8D978]/70' : ''
                  }`}
                >
                  <span className="w-5 h-5 shrink-0 overflow-hidden border border-[#C9A045]/80">
                    <HeroUiIcon spriteKey="ui_spellbook" alt="" />
                  </span>
                  <span>Magias</span>
                </button>
              </div>
            </div>
          </div>

          {/* ================= BOTTOM FULL-WIDTH PLAYER-COLORED ARMY STRIP ================= */}
          <div
            className="px-2.5 py-2 flex items-stretch gap-2"
            style={{
              background: `linear-gradient(180deg, ${bannerDark} 0%, ${bannerDeep} 100%)`,
            }}
          >
            <div className="flex-1 grid grid-cols-7 gap-1.5">
              {hero.army.map((stack, idx) => {
                const eff = stack ? getCreatureEffectiveDef(stack.creatureId, stack.upgraded) : null;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSlotClick(idx)}
                    title={stack && eff ? `${eff.name}${stack.upgraded ? ' ★' : ''} (${stack.count})` : 'Espaço vazio'}
                    className={`relative h-[62px] border-2 flex items-center justify-center p-0.5 cursor-pointer transition-all ${
                      selectedSlot === idx
                        ? 'border-[#FFF3B0] ring-2 ring-[#F8D978] bg-[#2D190C]/90'
                        : stack?.upgraded
                        ? 'border-[#F5D677] bg-black/28'
                        : 'border-[#C9A045]/80 bg-black/28 hover:border-[#F8D978]'
                    }`}
                  >
                    {stack && eff ? (
                      <>
                        {stack.upgraded && (
                          <Star className="w-2.5 h-2.5 text-[#F5D677] fill-[#F5D677] absolute top-0.5 left-0.5 drop-shadow" />
                        )}
                        <CreatureArt creatureId={stack.creatureId} size={46} />
                        <span className="absolute bottom-0.5 right-1 text-[11px] font-mono-nums font-bold text-[#FFF4D2] drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
                          {stack.count}
                        </span>
                      </>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Classic 2x2 Utility Grid beside the 7 army slots (mirrors screenshot) */}
            <div className="w-[82px] shrink-0 grid grid-cols-2 grid-rows-2 gap-1">
              <button
                type="button"
                disabled={!canControl || selectedSlot === null}
                onClick={() => {
                  if (selectedSlot !== null) {
                    onSplitSlot(hero.id, selectedSlot);
                    setSelectedSlot(null);
                  }
                }}
                title="Dividir pelotão selecionado"
                className="homm-btn flex items-center justify-center cursor-pointer disabled:opacity-40"
              >
                <Split className="w-3.5 h-3.5 text-[#F5D677]" />
              </button>
              <div className="border border-[#7E5D30]/55 bg-black/25" aria-hidden="true" />
              <div className="border border-[#7E5D30]/55 bg-black/25" aria-hidden="true" />
              <div className="border border-[#7E5D30]/55 bg-black/25" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* ================= FAR-RIGHT VERTICAL SIDEBAR: Banner Flag + Heroes List + Checkmark Close ================= */}
        <div
          className="hidden sm:flex w-[62px] shrink-0 flex-col items-center justify-between py-2 px-1.5 border-l-2 border-[#C9A045]"
          style={{
            background: `linear-gradient(180deg, ${bannerDark} 0%, ${bannerDeep} 100%)`,
          }}
        >
          {/* Heraldic Banner Flag */}
          <div
            className="w-[40px] h-[48px] mb-1.5 relative border border-[#E6C35A] shadow-md overflow-hidden"
            style={{
              background: `linear-gradient(135deg, ${playerColor} 0%, ${bannerDeep} 100%)`,
            }}
          >
            <svg viewBox="0 0 40 48" className="w-full h-full">
              <path d="M0 12 L20 26 L40 12 M0 24 L20 38 L40 24" fill="none" stroke="#F8D978" strokeWidth="3.2" />
              <circle cx="20" cy="11" r="3" fill="#F8D978" />
            </svg>
          </div>

          {/* 8 Vertical Hero Slots */}
          <div className="flex-1 flex flex-col gap-1 w-full items-center justify-start overflow-y-auto">
            {Array.from({ length: MAX_SIDEBAR_HEROES }).map((_, idx) => {
              const h = sidebarHeroes[idx];
              if (!h) {
                return (
                  <div
                    key={`side_empty_${idx}`}
                    className="w-[44px] h-[42px] shrink-0 bg-[#1B0F08]/75 border border-[#7E5D30]/80 shadow-[inset_0_1px_5px_rgba(0,0,0,0.65)]"
                  />
                );
              }
              const isCurrent = h.id === hero.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onSelectHero?.(h.id)}
                  title={`${h.name} (Nv.${h.level})`}
                  className={`w-[44px] h-[42px] shrink-0 p-0.5 border-2 bg-[#1A0E07] overflow-hidden cursor-pointer ${
                    isCurrent
                      ? 'border-[#FFE68A] shadow-[0_0_8px_rgba(255,230,138,0.75)]'
                      : 'border-[#8E6A32] hover:border-[#F8D978]'
                  }`}
                >
                  <HeroPortrait portrait={h.portrait} name={h.name} sizeClass="w-full h-full" />
                </button>
              );
            })}
          </div>

          {/* Bottom Gilded Checkmark Close Button */}
          <button
            type="button"
            onClick={onClose}
            title="Fechar (Concluir)"
            aria-label="Fechar ficha do herói"
            className="mt-2 w-[48px] h-[44px] shrink-0 border-2 border-[#D8B258] bg-gradient-to-b from-[#5A3D1B] to-[#2B1B0A] hover:from-[#704C22] hover:to-[#3A240E] shadow-[inset_0_1px_0_rgba(255,240,180,0.35),0_2px_8px_rgba(0,0,0,0.8)] flex items-center justify-center cursor-pointer"
          >
            <Check className="w-6 h-6 text-[#FDE047] stroke-[3]" />
          </button>
        </div>

        {/* Mobile Close Fallback */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="sm:hidden absolute top-2 right-2 z-30 homm-btn w-8 h-8 flex items-center justify-center"
        >
          <Check className="w-5 h-5 text-[#FDE047]" />
        </button>
      </div>

      {/* Unified Large Front-Facing Ancient Spellbook Modal */}
      {panelOverlay === 'spells' && (() => {
        const knownAdventure = ADVENTURE_SPELLS.filter((sp) =>
          (hero.adventureSpells || []).includes(sp.id)
        );
        const renderSpellCard = (spId: (typeof hero.spells)[number]) => {
          const sp = SPELLS[spId];
          const effect = getSpellEffectInfo(spId, hero.spellPower);
          const toneClass =
            effect.tone === 'damage'
              ? 'bg-[#7F1D1D] text-[#FEE2E2] border-[#991B1B]'
              : effect.tone === 'heal'
              ? 'bg-[#14532D] text-[#DCFCE7] border-[#166534]'
              : effect.tone === 'buff'
              ? 'bg-[#1E3A8A] text-[#DBEAFE] border-[#1D4ED8]'
              : 'bg-[#581C87] text-[#F3E8FF] border-[#6B21A8]';
          return (
            <div
              key={spId}
              title={sp.description}
              className="p-2 border border-[#8C642D]/80 bg-[#F8EBD0]/78 flex flex-col items-center text-center rounded-xs shadow-[0_2px_5px_rgba(40,22,8,0.16)]"
            >
              <div className="relative mb-1">
                <SpellIcon spellId={spId} name={sp.name} size={46} className="shadow-md" />
                <span className="absolute -top-1.5 -right-2 px-1 py-0.5 leading-none font-mono-nums text-[9px] font-bold bg-[#14233C] text-[#9ED4FF] border border-[#5A86C8] rounded-xs">
                  {sp.manaCost} MP
                </span>
              </div>
              <div className="text-[10.5px] font-display font-bold text-[#2D1A0B] leading-tight line-clamp-1">
                {sp.name}
              </div>
              <span className={`mt-0.5 px-1.5 py-0.5 text-[9px] font-mono-nums font-bold border rounded-xs leading-none ${toneClass}`}>
                {effect.label}
              </span>
              <div className="text-[8.5px] text-[#6B4A23] mt-0.5">
                Nv.{sp.level} · {sp.element}
              </div>
            </div>
          );
        };

        const COMBAT_PER_PAGE = 6;
        const ADV_PER_PAGE = 3;
        type BookPage = { title: string; footerLabel: string; node: React.ReactNode };
        const bookPages: BookPage[] = [];

        for (let i = 0; i < hero.spells.length; i += COMBAT_PER_PAGE) {
          const chunk = hero.spells.slice(i, i + COMBAT_PER_PAGE);
          bookPages.push({
            title: `Magias de Combate`,
            footerLabel: 'Combate',
            node: (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 content-start">
                {chunk.map(renderSpellCard)}
              </div>
            ),
          });
        }
        if (hero.spells.length === 0) {
          bookPages.push({
            title: 'Magias de Combate',
            footerLabel: 'Combate',
            node: (
              <div className="h-full flex items-center justify-center text-xs italic text-[#5B3B1A] text-center px-3">
                Nenhuma magia de combate registrada neste tomo.
              </div>
            ),
          });
        }
        for (let i = 0; i < knownAdventure.length; i += ADV_PER_PAGE) {
          const chunk = knownAdventure.slice(i, i + ADV_PER_PAGE);
          bookPages.push({
            title: 'Magias de Aventura',
            footerLabel: 'Aventura',
            node: (
              <div className="space-y-2">
                {chunk.map((adv) => (
                  <div
                    key={adv.id}
                    className="p-2.5 border border-[#4E74A6]/75 bg-[#DCE9F5]/82 rounded-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-xs text-[#153154]">
                        {adv.name}
                      </span>
                      <span className="text-[9.5px] font-mono-nums font-bold px-1.5 py-0.5 bg-[#163052] text-[#9ED4FF]">
                        Nv.{adv.level} · {adv.manaCost} MP
                      </span>
                    </div>
                    <p className="text-[10.5px] text-[#284263] mt-1 leading-snug">
                      {adv.description}
                    </p>
                  </div>
                ))}
              </div>
            ),
          });
        }

        const totalSpreads = Math.max(1, Math.ceil(bookPages.length / 2));
        const safeSpread = Math.min(spellSpread, totalSpreads - 1);
        const leftIdx = safeSpread * 2;
        const rightIdx = safeSpread * 2 + 1;
        const leftPage = bookPages[leftIdx];
        const rightPage = bookPages[rightIdx];

        return (
          <AncientSpellbookShell
            isModal
            zIndexClass="z-[60]"
            onClose={() => {
              setPanelOverlay('none');
              setSpellSpread(0);
            }}
            leftTitle={`Grimório de ${hero.name}`}
            leftMeta={`Mana: ${hero.mana}/${hero.maxMana}`}
            rightTitle={rightPage ? rightPage.title : `${hero.spells.length} magias aprendidas`}
            leftPageFooter={`Página ${leftIdx + 1} · ${leftPage.footerLabel}`}
            rightPageFooter={rightPage ? `Página ${rightIdx + 1} · ${rightPage.footerLabel}` : `Página ${rightIdx + 1}`}
            onPrevPage={() => setSpellSpread((s) => Math.max(0, s - 1))}
            onNextPage={() => setSpellSpread((s) => Math.min(totalSpreads - 1, s + 1))}
            canPrevPage={safeSpread > 0}
            canNextPage={safeSpread < totalSpreads - 1}
            spreadLabel={`Folha ${safeSpread + 1}/${totalSpreads}`}
            leftContent={leftPage.node}
            rightContent={rightPage ? rightPage.node : <div className="h-full" aria-hidden="true" />}
          />
        );
      })()}
    </div>
  );
};
