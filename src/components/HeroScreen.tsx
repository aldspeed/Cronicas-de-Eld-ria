import React, { useState } from 'react';
import {
  X,
  Shield,
  Swords,
  Sparkles,
  BookOpen,
  Split,
  Crown,
  Wrench,
  Backpack,
  Star,
} from 'lucide-react';
import {
  ARTIFACT_SETS,
  getCreatureEffectiveDef,
  getHeroArtifactSetProgress,
  getSpellEffectInfo,
  SECONDARY_SKILLS,
  SPELLS,
  WAR_MACHINES,
} from '../shared/gameData.ts';
import type { ArtifactDef, ArtifactSlot, Hero, WarMachineId } from '../shared/gameTypes.ts';
import { ArtifactIcon, CreatureArt, HeroPortrait, SpellIcon } from './CreatureArt.tsx';

interface HeroScreenProps {
  hero: Hero;
  canControl: boolean;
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
  // Left column (Hero's RIGHT arm — raised war stance!): Sword on right hand -> Anel / Luva below sword
  { key: 'weapon', acceptedSlots: ['weapon'], slotOrdinal: 0, label: 'Espada', posClass: 'top-[12%] left-[10%]' },
  { key: 'hand_left', acceptedSlots: ['ring', 'gloves'], slotOrdinal: 0, label: 'Anel / Luva', posClass: 'top-[39%] left-[10%]' },
  // Center column: Helmet on head -> Necklace (kept) -> Armor (raised right below Necklace) -> Boots (kept)
  { key: 'helmet', acceptedSlots: ['helmet'], slotOrdinal: 0, label: 'Elmo', posClass: 'top-[7%] left-1/2 -translate-x-1/2' },
  { key: 'necklace', acceptedSlots: ['necklace'], slotOrdinal: 0, label: 'Colar', posClass: 'top-[22%] left-1/2 -translate-x-1/2' },
  { key: 'armor', acceptedSlots: ['armor'], slotOrdinal: 0, label: 'Armadura', posClass: 'top-[38%] left-1/2 -translate-x-1/2' },
  { key: 'boots', acceptedSlots: ['boots'], slotOrdinal: 0, label: 'Bota', posClass: 'top-[74%] left-1/2 -translate-x-1/2' },
  // Right column (Hero's LEFT arm): Anel / Luva above shield -> Shield on left hand -> Cape (kept)
  { key: 'hand_right', acceptedSlots: ['ring', 'gloves'], slotOrdinal: 1, label: 'Anel / Luva', posClass: 'top-[19%] right-[10%]' },
  { key: 'shield', acceptedSlots: ['shield'], slotOrdinal: 0, label: 'Escudo', posClass: 'top-[42%] right-[10%]' },
  { key: 'cape', acceptedSlots: ['cape'], slotOrdinal: 0, label: 'Capa', posClass: 'top-[68%] right-[10%]' },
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

export const HeroScreen: React.FC<HeroScreenProps> = ({
  hero,
  canControl,
  onSwapSlot,
  onSplitSlot,
  onEquipArtifact,
  onUnequipArtifact,
  onClose,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const xpNeeded = hero.level * 1000;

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

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-5xl homm-frame-border homm-panel overflow-hidden flex flex-col max-h-[93vh]">
        {/* Header */}
        <div className="px-5 py-3 bg-[#1A120B] border-b-2 border-[#8C6D2E] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <HeroPortrait portrait={hero.portrait} name={hero.name} sizeClass="w-16 h-16" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-display font-bold text-[#F4D372] leading-tight truncate">
                  {hero.name}
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] bg-[#2D2013] border border-[#8C6D2E] text-[#F5D677]">
                  <Star className="w-3 h-3" />
                  Especialidade: {hero.specialty}
                </span>
              </div>
              <p className="text-xs text-[#CBB58A]">
                Nível {hero.level} · {hero.heroClass} · XP {hero.xp}/{xpNeeded}
              </p>
              <div className="flex flex-wrap items-center gap-4 mt-1.5 text-xs font-mono-nums">
                <span className="text-[#78C7FF]">
                  Mana: {hero.mana}/{hero.maxMana}
                </span>
                <span className="text-[#8CE07A]">
                  Movimento: {hero.movement.toFixed(1)}/{hero.maxMovement}
                </span>
                <span className="text-[#F5DC8E]">
                  Moral: {hero.morale >= 0 ? `+${hero.morale}` : hero.morale}
                </span>
                <span className="text-[#F5DC8E]">
                  Sorte: {hero.luck >= 0 ? `+${hero.luck}` : hero.luck}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="homm-btn px-3 py-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
            Fechar
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Left: Primary Skills + Secondary Skills + War Machines */}
          <div className="space-y-4">
            <div className="homm-inset p-4">
              <div className="text-xs font-display font-semibold text-[#E8C563] mb-3">
                Atributos Primários
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="homm-slot p-2.5">
                  <Swords className="w-4 h-4 text-rose-400 mx-auto mb-1" />
                  <div className="text-[11px] text-[#BFA982]">Ataque</div>
                  <div className="text-lg font-mono-nums font-bold text-[#FFF2CE]">{hero.attack}</div>
                </div>
                <div className="homm-slot p-2.5">
                  <Shield className="w-4 h-4 text-sky-300 mx-auto mb-1" />
                  <div className="text-[11px] text-[#BFA982]">Defesa</div>
                  <div className="text-lg font-mono-nums font-bold text-[#FFF2CE]">{hero.defense}</div>
                </div>
                <div className="homm-slot p-2.5">
                  <Sparkles className="w-4 h-4 text-amber-300 mx-auto mb-1" />
                  <div className="text-[11px] text-[#BFA982]">Poder</div>
                  <div className="text-lg font-mono-nums font-bold text-[#FFF2CE]">{hero.spellPower}</div>
                </div>
                <div className="homm-slot p-2.5">
                  <BookOpen className="w-4 h-4 text-emerald-300 mx-auto mb-1" />
                  <div className="text-[11px] text-[#BFA982]">Conhec.</div>
                  <div className="text-lg font-mono-nums font-bold text-[#FFF2CE]">{hero.knowledge}</div>
                </div>
              </div>
            </div>

            <div className="homm-inset p-4">
              <div className="text-xs font-display font-semibold text-[#E8C563] mb-2.5">
                Habilidades Secundárias
              </div>
              {hero.secondarySkills.length > 0 ? (
                <div className="space-y-2">
                  {hero.secondarySkills.map((sk) => {
                    const def = SECONDARY_SKILLS[sk.id];
                    return (
                      <div key={sk.id} className="homm-slot p-2.5 flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-[#F6E6BE]">
                            {SKILL_LEVEL_LABELS[sk.level]} — {def.name}
                          </div>
                          <div className="text-[11px] text-[#BAA580] mt-0.5">{def.description}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#9C8866]">Nenhuma habilidade aprendida ainda.</p>
              )}
            </div>

            {/* War Machines Slots */}
            <div className="homm-inset p-4">
              <div className="text-xs font-display font-semibold text-[#E8C563] mb-2.5 flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5" />
                Máquinas de Guerra
              </div>
              <div className="grid grid-cols-3 gap-2">
                {WAR_MACHINE_IDS.map((wmId) => {
                  const wm = WAR_MACHINES[wmId];
                  const owned = hero.warMachines.includes(wmId);
                  return (
                    <div
                      key={wmId}
                      title={wm.description}
                      className={`homm-slot p-2 text-center min-h-[60px] flex flex-col justify-center ${
                        owned ? 'border-emerald-600/80 bg-[#142316]' : 'opacity-50'
                      }`}
                    >
                      <div className="text-[10.5px] font-semibold text-[#F5D677] leading-tight">
                        {wm.name}
                      </div>
                      <div className="text-[9.5px] text-[#C8B288] mt-0.5">
                        {owned ? 'Equipada' : 'Não possui'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Equipped Artifacts + Backpack + Spellbook */}
          <div className="space-y-4">
            <div className="homm-inset p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-display font-semibold text-[#E8C563] flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5" />
                  Equipamento & Artefatos
                </span>
                <span className="text-[10px] text-[#A99573]">Clique para guardar na mochila</span>
              </div>

              {/* HoMM3 Wooden Hero Paperdoll (War Stance — 9 slots) */}
              <div className="relative aspect-[3/4] max-w-[355px] w-full mx-auto rounded-xs overflow-hidden border-2 border-[#8C6D2E] shadow-[inset_0_0_24px_rgba(0,0,0,0.75),0_6px_20px_rgba(0,0,0,0.5)] bg-[#2A1B10]">
                <img
                  src="/src/assets/images/hero_paperdoll_wood_war_1798574672497.jpg"
                  alt="Silhueta do herói em posição de guerra em madeira"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-black/35 pointer-events-none" />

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
                      ? 'border-[#F5D677] shadow-[0_0_12px_rgba(245,214,119,0.65)]'
                      : art?.rarity === 'rare'
                      ? 'border-[#60A5FA] shadow-[0_0_10px_rgba(96,165,250,0.5)]'
                      : art
                      ? 'border-[#D4AF37] shadow-[0_2px_8px_rgba(0,0,0,0.65)]'
                      : 'border-[#7E5D30]/80 hover:border-[#C29B48]/90';

                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!canControl || !art}
                      onClick={() => art && artIndex >= 0 && onUnequipArtifact(hero.id, artIndex)}
                      title={art ? formatArtifactTooltip(art, label) : `${label} (Vazio)`}
                      aria-label={art ? art.name : label}
                      className={`absolute ${posClass} w-[56px] h-[56px] sm:w-[62px] sm:h-[62px] rounded-xs border-2 bg-[#160F09]/82 backdrop-blur-[1px] flex flex-col items-center justify-center p-1 transition-transform ${rarityGlow} ${
                        art
                          ? 'hover:scale-105 cursor-pointer'
                          : 'cursor-default opacity-85'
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
                            size={44}
                            className="border-0 bg-transparent shadow-none p-0"
                          />
                          {art.setId && (
                            <span
                              className="w-2 h-2 rounded-full bg-[#F5D677] border border-[#1A120B] absolute -top-1 -right-1 shadow"
                              title="Peça de conjunto"
                            />
                          )}
                        </>
                      ) : (
                        <span className="text-[9px] font-display text-[#C7B083]/90 text-center leading-tight px-0.5">
                          {label}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Active / Partial Artifact Sets */}
              {(() => {
                const setProgress = getHeroArtifactSetProgress(hero);
                if (setProgress.length === 0) return null;
                return (
                  <div className="pt-2 border-t border-[#6E5225]/60 space-y-1.5">
                    <div className="text-[10.5px] font-display font-semibold text-[#F5D677] flex items-center gap-1">
                      <Star className="w-3 h-3 fill-[#F5D677]" />
                      Conjuntos de Artefatos
                    </div>
                    <div className="space-y-1.5">
                      {setProgress.map(({ set, equippedCount, totalCount, active }) => (
                        <div
                          key={set.id}
                          className={`px-2.5 py-1.5 border text-[10.5px] ${
                            active
                              ? 'bg-[#291F0D] border-[#F5D677] text-[#FFE8A3]'
                              : 'bg-[#19120B] border-[#6E5225] text-[#CBB58A]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-display font-semibold">
                            <span className="truncate">{set.name}</span>
                            <span
                              className={`font-mono-nums text-[9.5px] shrink-0 ${
                                active ? 'text-[#86EFAC]' : 'text-[#A99573]'
                              }`}
                            >
                              {equippedCount}/{totalCount} {active ? 'ATIVO!' : ''}
                            </span>
                          </div>
                          <div className="text-[9.5px] text-[#BBA57E] leading-snug mt-0.5">
                            {set.description}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Artifact Backpack */}
            <div className="homm-inset p-4">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-display font-semibold text-[#E8C563] flex items-center gap-1.5">
                  <Backpack className="w-3.5 h-3.5" />
                  Mochila de Artefatos ({hero.artifactBackpack.length})
                </span>
                {hero.artifactBackpack.length > 0 && (
                  <span className="text-[10px] text-[#A99573]">Clique para equipar</span>
                )}
              </div>
              {hero.artifactBackpack.length === 0 ? (
                <p className="text-xs text-[#9C8866]">Nenhum artefato guardado na mochila.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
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
                        aria-label={art.name}
                        className="relative homm-slot p-1 flex items-center justify-center hover:border-[#F5D677] cursor-pointer transition-transform hover:scale-105"
                      >
                        <ArtifactIcon
                          artifactId={art.id}
                          spriteKey={art.spriteKey}
                          tintFilter={art.tintFilter}
                          rarity={art.rarity}
                          name={art.name}
                          size={46}
                        />
                        {art.setId && (
                          <span
                            className="w-2 h-2 rounded-full bg-[#F5D677] border border-[#1A120B] absolute top-0.5 right-0.5 shadow"
                            title="Peça de conjunto"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="homm-inset p-4">
              <div className="text-xs font-display font-semibold text-[#E8C563] mb-2.5">
                Grimório ({hero.spells.length} magias)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-0.5">
                {hero.spells.map((spId) => {
                  const sp = SPELLS[spId];
                  const effect = getSpellEffectInfo(spId, hero.spellPower);
                  const toneClass =
                    effect.tone === 'damage'
                      ? 'bg-[#3D1414] text-[#FFB4A8] border-[#8A3131]'
                      : effect.tone === 'heal'
                      ? 'bg-[#123322] text-[#86EFAC] border-[#2C7A52]'
                      : effect.tone === 'buff'
                      ? 'bg-[#14273D] text-[#93C5FD] border-[#3566A0]'
                      : 'bg-[#2C1838] text-[#D8B4FE] border-[#6B3E8C]';
                  return (
                    <div
                      key={spId}
                      className="homm-slot px-2 py-2.5 flex flex-col items-center text-center"
                      title={sp.description}
                    >
                      <div className="relative mb-1.5">
                        <SpellIcon spellId={spId} name={sp.name} size={48} />
                        <span className="absolute -top-1 -right-2 px-1 py-0.5 leading-none font-mono-nums text-[9px] font-bold bg-[#14233C] text-[#7BC4FF] border border-[#5A86C8] rounded-xs">
                          {sp.manaCost} MP
                        </span>
                      </div>
                      <div className="text-[11px] font-display font-semibold text-[#F4E4B9] leading-tight">
                        {sp.name}
                      </div>
                      <span
                        className={`mt-1 px-1.5 py-0.5 text-[9.5px] font-mono-nums font-bold border rounded-xs leading-none ${toneClass}`}
                      >
                        {effect.label}
                      </span>
                      <div className="text-[9.5px] text-[#B39E7B] truncate max-w-full mt-0.5">
                        Nível {sp.level} · {sp.element}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom 7-slot Army Strip */}
        <div className="px-5 py-3.5 bg-[#1B120B] border-t-2 border-[#8C6D2E] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-semibold text-[#E8C563]">
              Exército do Herói (clique para mover ou unir)
            </span>
            {selectedSlot !== null && canControl && (
              <button
                type="button"
                onClick={() => {
                  onSplitSlot(hero.id, selectedSlot);
                  setSelectedSlot(null);
                }}
                className="homm-btn px-2.5 py-1 text-[11px] flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Split className="w-3 h-3" />
                Dividir Pelotão
              </button>
            )}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {hero.army.map((stack, idx) => {
              const eff = stack ? getCreatureEffectiveDef(stack.creatureId, stack.upgraded) : null;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSlotClick(idx)}
                  className={`relative homm-slot h-20 flex flex-col items-center justify-center p-1 cursor-pointer ${
                    selectedSlot === idx
                      ? 'homm-slot-selected'
                      : stack?.upgraded
                      ? 'border-[#F5D677] shadow-[0_0_8px_rgba(245,214,119,0.4)]'
                      : ''
                  }`}
                  title={stack && eff ? `${eff.name}${stack.upgraded ? ' ★' : ''} (${stack.count})` : 'Espaço vazio'}
                >
                  {stack && eff ? (
                    <>
                      {stack.upgraded && (
                        <Star className="w-3 h-3 text-[#F5D677] fill-[#F5D677] absolute top-1 right-1 drop-shadow" />
                      )}
                      <CreatureArt creatureId={stack.creatureId} size={42} />
                      <span className="text-[11px] font-mono-nums font-bold text-[#F8E7BD] leading-none mt-0.5">
                        {stack.count}
                      </span>
                      <span
                        className={`text-[9px] truncate max-w-full ${
                          stack.upgraded ? 'text-[#FFE28A]' : 'text-[#BBA57E]'
                        }`}
                      >
                        {eff.name}
                      </span>
                    </>
                  ) : (
                    <span className="text-[10px] text-[#5C4B32]">Vazio</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
