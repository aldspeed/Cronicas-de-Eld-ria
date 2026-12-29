import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Backpack,
  BookOpen,
  Lock,
  Sparkles,
  Split,
  Star,
  Swords,
  X,
} from 'lucide-react';
import { ARTIFACT_SETS, getCreatureEffectiveDef, getSpellEffectInfo, SPELLS } from '../shared/gameData.ts';
import { getHeroMaxLearnableSpellLevel } from '../shared/gameEngine.ts';
import type { ArtifactDef, ArtifactSlot, Hero, SpellId } from '../shared/gameTypes.ts';
import { ArtifactIcon, CreatureArt, HeroPortrait, SpellIcon } from './CreatureArt.tsx';

type ExchangeTab = 'army' | 'artifacts' | 'spells';

interface HeroExchangeModalProps {
  heroA: Hero;
  heroB: Hero;
  canControl: boolean;
  onExchangeArmy: (
    fromSide: 'a' | 'b',
    fromSlot: number,
    toSide: 'a' | 'b',
    toSlot: number
  ) => void;
  onSplitSlot: (heroId: string, slot: number) => void;
  onExchangeArtifact: (
    fromSide: 'a' | 'b',
    source: 'equipped' | 'backpack',
    index: number,
    toSide: 'a' | 'b'
  ) => void;
  onEquipArtifact: (heroId: string, backpackIndex: number) => void;
  onUnequipArtifact: (heroId: string, equippedIndex: number) => void;
  onTeachSpell: (teacherHeroId: string, learnerHeroId: string, spellId: SpellId) => void;
  onSelectHero?: (heroId: string) => void;
  onClose: () => void;
}

const SLOT_LABEL: Record<ArtifactSlot, string> = {
  helmet: 'Elmo',
  necklace: 'Colar',
  weapon: 'Espada',
  shield: 'Escudo',
  armor: 'Armadura',
  cape: 'Capa',
  ring: 'Anel / Luva',
  gloves: 'Anel / Luva',
  boots: 'Bota',
};

function formatArtifactBonus(art: ArtifactDef): string {
  const parts: string[] = [];
  if (art.bonus.attack) parts.push(`+${art.bonus.attack} ATQ`);
  if (art.bonus.defense) parts.push(`+${art.bonus.defense} DEF`);
  if (art.bonus.spellPower) parts.push(`+${art.bonus.spellPower} POD`);
  if (art.bonus.knowledge) parts.push(`+${art.bonus.knowledge} CON`);
  if (art.bonus.morale) parts.push(`+${art.bonus.morale} Moral`);
  if (art.bonus.luck) parts.push(`+${art.bonus.luck} Sorte`);
  if (art.bonus.movement) parts.push(`+${art.bonus.movement} Mov`);
  return parts.join(' · ') || 'Relíquia';
}

function spellReqLabel(level: number): string {
  if (level <= 1) return 'Nv.1+';
  if (level === 2) return 'Nv.2+ ou Sabedoria I';
  if (level === 3) return 'Nv.4+ ou Sabedoria I';
  if (level === 4) return 'Nv.6+ ou Sabedoria II';
  return 'Nv.8+ ou Sabedoria III';
}

export const HeroExchangeModal: React.FC<HeroExchangeModalProps> = ({
  heroA,
  heroB,
  canControl,
  onExchangeArmy,
  onSplitSlot,
  onExchangeArtifact,
  onEquipArtifact,
  onUnequipArtifact,
  onTeachSpell,
  onSelectHero,
  onClose,
}) => {
  const [tab, setTab] = useState<ExchangeTab>('army');
  const [selected, setSelected] = useState<{ side: 'a' | 'b'; slot: number } | null>(null);
  const [lastGuardMsg, setLastGuardMsg] = useState<string | null>(null);

  const maxLearnA = useMemo(() => getHeroMaxLearnableSpellLevel(heroA), [heroA]);
  const maxLearnB = useMemo(() => getHeroMaxLearnableSpellLevel(heroB), [heroB]);

  const teachableAtoB = useMemo(
    () => heroA.spells.filter((sp) => !heroB.spells.includes(sp)),
    [heroA.spells, heroB.spells]
  );
  const teachableBtoA = useMemo(
    () => heroB.spells.filter((sp) => !heroA.spells.includes(sp)),
    [heroA.spells, heroB.spells]
  );

  const eligibleAtoB = useMemo(
    () => teachableAtoB.filter((sp) => SPELLS[sp].level <= maxLearnB),
    [teachableAtoB, maxLearnB]
  );
  const eligibleBtoA = useMemo(
    () => teachableBtoA.filter((sp) => SPELLS[sp].level <= maxLearnA),
    [teachableBtoA, maxLearnA]
  );

  const handleSlotClick = (side: 'a' | 'b', slot: number) => {
    if (!canControl) return;
    setLastGuardMsg(null);
    const arr = side === 'a' ? heroA.army : heroB.army;
    if (!selected) {
      if (arr[slot]) setSelected({ side, slot });
      return;
    }
    if (selected.side === side && selected.slot === slot) {
      setSelected(null);
      return;
    }
    const srcArr = selected.side === 'a' ? heroA.army : heroB.army;
    const dstArr = side === 'a' ? heroA.army : heroB.army;
    if (selected.side !== side && !dstArr[slot]) {
      const srcCount = srcArr.filter((s) => s !== null && s.count > 0).length;
      if (srcCount <= 1) {
        const srcName = selected.side === 'a' ? heroA.name : heroB.name;
        setLastGuardMsg(`${srcName} precisa manter ao menos 1 esquadrão.`);
        setSelected(null);
        return;
      }
    }
    onExchangeArmy(selected.side, selected.slot, side, slot);
    setSelected(null);
  };

  const renderHeroHeader = (hero: Hero, maxLearn: number) => {
    const wisdomLv = hero.secondarySkills.find((s) => s.id === 'wisdom')?.level || 0;
    return (
      <div className="flex items-center gap-3 min-w-0 bg-[#1B120B]/90 border border-[#7A5E2A] p-2.5">
        <HeroPortrait portrait={hero.portrait} name={hero.name} sizeClass="w-14 h-14 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm sm:text-base font-display font-bold text-[#F6E2A2] truncate">
              {hero.name}
            </h3>
            {onSelectHero && (
              <button
                type="button"
                onClick={() => onSelectHero(hero.id)}
                className="text-[9.5px] px-1.5 py-0.5 border border-[#8C6D2E] bg-[#2D2013] text-[#E5C25C] hover:border-[#F5D677] cursor-pointer shrink-0"
                title={`Selecionar ${hero.name} no mapa`}
              >
                Ativar
              </button>
            )}
          </div>
          <div className="text-[10.5px] text-[#CBB58A] truncate">
            Nv.{hero.level} · {hero.heroClass}
            {hero.garrisonedInCastleId ? ' · Na Guarnição' : ''}
          </div>
          <div className="flex flex-wrap items-center gap-2.5 mt-1 text-[10px] font-mono-nums">
            <span className="text-[#FFF3CD]">ATQ {hero.attack}</span>
            <span className="text-[#FFF3CD]">DEF {hero.defense}</span>
            <span className="text-sky-300">POD {hero.spellPower}</span>
            <span className="text-emerald-300">CON {hero.knowledge}</span>
            <span className="text-[#D8C59B]">
              Magia máx: Nv.{maxLearn}
              {wisdomLv > 0 ? ` (Sab.${wisdomLv})` : ''}
            </span>
          </div>
        </div>
      </div>
    );
  };

  const renderArmySide = (side: 'a' | 'b', hero: Hero) => {
    const isSelectedOnSide = selected?.side === side;
    const selStack = isSelectedOnSide && selected ? hero.army[selected.slot] : null;
    const canSplit = Boolean(
      selStack && selStack.count >= 2 && hero.army.some((s) => s === null)
    );
    const totalTroops = hero.army.reduce((sum, s) => sum + (s?.count || 0), 0);

    return (
      <div className="homm-inset p-3 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-display font-bold text-[#F0D379]">
            Exército de {hero.name.split(' ')[0]}
          </span>
          <span className="font-mono-nums text-[#CBB58A]">{totalTroops} tropas</span>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {hero.army.map((stack, i) => {
            const isSel = selected?.side === side && selected.slot === i;
            const eff = stack ? getCreatureEffectiveDef(stack.creatureId, stack.upgraded) : null;
            return (
              <button
                key={`${side}_${i}`}
                type="button"
                disabled={!canControl}
                onClick={() => handleSlotClick(side, i)}
                title={
                  stack && eff
                    ? `${eff.name}${stack.upgraded ? ' ★' : ''} (${stack.count})`
                    : 'Espaço vazio — clique para mover'
                }
                className={`relative homm-slot h-16 flex flex-col items-center justify-center p-1 cursor-pointer ${
                  isSel
                    ? 'homm-slot-selected'
                    : stack?.upgraded
                    ? 'border-[#F5D677]'
                    : 'hover:border-[#E5C25C]'
                }`}
              >
                {stack ? (
                  <>
                    {stack.upgraded && (
                      <Star className="w-2.5 h-2.5 text-[#F5D677] fill-[#F5D677] absolute top-0.5 right-0.5" />
                    )}
                    <CreatureArt creatureId={stack.creatureId} size={32} />
                    <span className="text-[10.5px] font-mono-nums font-bold text-[#FFF2CE] leading-none mt-0.5">
                      {stack.count}
                    </span>
                  </>
                ) : (
                  <span className="text-[10px] text-[#5C4B32]">—</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between min-h-[26px]">
          {isSelectedOnSide && selStack ? (
            <div className="text-[11px] text-[#EED9A8] truncate">
              {getCreatureEffectiveDef(selStack.creatureId, selStack.upgraded).name} ({selStack.count})
            </div>
          ) : (
            <div className="text-[10.5px] text-[#9E8A68]">
              Clique em um esquadrão e depois no destino
            </div>
          )}
          {isSelectedOnSide && selected && canSplit && (
            <button
              type="button"
              onClick={() => {
                onSplitSlot(hero.id, selected.slot);
                setSelected(null);
              }}
              className="homm-btn px-2 py-0.5 text-[10px] flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Split className="w-3 h-3" />
              Dividir
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderArtifactSide = (side: 'a' | 'b', hero: Hero) => {
    const otherSide: 'a' | 'b' = side === 'a' ? 'b' : 'a';
    const otherName = (side === 'a' ? heroB : heroA).name.split(' ')[0];

    return (
      <div className="homm-inset p-3 space-y-3">
        <div className="text-xs font-display font-bold text-[#F0D379] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          Artefatos de {hero.name.split(' ')[0]}
        </div>

        {/* Equipped */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-display text-[#CBB58A] uppercase tracking-wide">
            Equipados ({hero.artifacts.length})
          </div>
          {hero.artifacts.length === 0 ? (
            <div className="text-[11px] text-[#8E7A58] py-1">Nenhum artefato equipado.</div>
          ) : (
            <div className="space-y-1">
              {hero.artifacts.map((art, idx) => (
                <div
                  key={`${art.id}_eq_${idx}`}
                  className="flex items-center justify-between gap-2 bg-[#23180F] border border-[#6E5225] px-2 py-1.5"
                >
                  <div
                    className="flex items-center gap-2 min-w-0"
                    title={`${art.name} (${SLOT_LABEL[art.slot]}) — ${formatArtifactBonus(art)}${
                      art.setId && ARTIFACT_SETS[art.setId]
                        ? ` · Conjunto: ${ARTIFACT_SETS[art.setId].name}`
                        : ''
                    }`}
                  >
                    <ArtifactIcon
                      artifactId={art.id}
                      spriteKey={art.spriteKey}
                      tintFilter={art.tintFilter}
                      rarity={art.rarity}
                      name={art.name}
                      size={38}
                    />
                    <div className="min-w-0">
                      <div className="text-[9.5px] text-[#A99573] leading-tight">
                        {SLOT_LABEL[art.slot]}
                      </div>
                      <div className="text-[10px] font-mono-nums text-[#8CE07A] leading-tight truncate">
                        {formatArtifactBonus(art)}
                      </div>
                    </div>
                  </div>
                  {canControl && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUnequipArtifact(hero.id, idx)}
                        className="homm-btn px-1.5 py-0.5 text-[9.5px] cursor-pointer"
                        title="Guardar na mochila"
                      >
                        Guardar
                      </button>
                      <button
                        type="button"
                        onClick={() => onExchangeArtifact(side, 'equipped', idx, otherSide)}
                        className="homm-btn-gold px-2 py-0.5 text-[9.5px] flex items-center gap-1 cursor-pointer"
                        title={`Entregar para ${otherName}`}
                      >
                        {side === 'a' ? (
                          <>
                            <span>{otherName}</span>
                            <ArrowRight className="w-3 h-3" />
                          </>
                        ) : (
                          <>
                            <ArrowLeft className="w-3 h-3" />
                            <span>{otherName}</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Backpack */}
        <div className="space-y-1.5 pt-2 border-t border-[#6E5225]/50">
          <div className="text-[10px] font-display text-[#CBB58A] uppercase tracking-wide flex items-center gap-1">
            <Backpack className="w-3 h-3" />
            Mochila ({hero.artifactBackpack.length})
          </div>
          {hero.artifactBackpack.length === 0 ? (
            <div className="text-[11px] text-[#8E7A58] py-1">Mochila vazia.</div>
          ) : (
            <div className="space-y-1">
              {hero.artifactBackpack.map((art, idx) => (
                <div
                  key={`${art.id}_bp_${idx}`}
                  className="flex items-center justify-between gap-2 bg-[#1A120B] border border-[#5A4320] px-2 py-1.5"
                >
                  <div
                    className="flex items-center gap-2 min-w-0"
                    title={`${art.name} (${SLOT_LABEL[art.slot]}) — ${formatArtifactBonus(art)}${
                      art.setId && ARTIFACT_SETS[art.setId]
                        ? ` · Conjunto: ${ARTIFACT_SETS[art.setId].name}`
                        : ''
                    }`}
                  >
                    <ArtifactIcon
                      artifactId={art.id}
                      spriteKey={art.spriteKey}
                      tintFilter={art.tintFilter}
                      rarity={art.rarity}
                      name={art.name}
                      size={38}
                    />
                    <div className="min-w-0">
                      <div className="text-[9.5px] text-[#A99573] leading-tight">
                        {SLOT_LABEL[art.slot]}
                      </div>
                      <div className="text-[10px] font-mono-nums text-[#8CE07A] leading-tight truncate">
                        {formatArtifactBonus(art)}
                      </div>
                    </div>
                  </div>
                  {canControl && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEquipArtifact(hero.id, idx)}
                        className="homm-btn px-1.5 py-0.5 text-[9.5px] cursor-pointer"
                        title="Equipar"
                      >
                        Equipar
                      </button>
                      <button
                        type="button"
                        onClick={() => onExchangeArtifact(side, 'backpack', idx, otherSide)}
                        className="homm-btn-gold px-2 py-0.5 text-[9.5px] flex items-center gap-1 cursor-pointer"
                        title={`Entregar para ${otherName}`}
                      >
                        {side === 'a' ? (
                          <>
                            <span>{otherName}</span>
                            <ArrowRight className="w-3 h-3" />
                          </>
                        ) : (
                          <>
                            <ArrowLeft className="w-3 h-3" />
                            <span>{otherName}</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderSpellTeachColumn = (
    teacher: Hero,
    learner: Hero,
    teachable: SpellId[],
    eligible: SpellId[],
    learnerMaxLv: number,
    direction: 'a_to_b' | 'b_to_a'
  ) => (
    <div className="homm-inset p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-display font-bold text-[#F0D379] truncate">
            {teacher.name.split(' ')[0]} → {learner.name.split(' ')[0]}
          </div>
          <div className="text-[10px] text-[#CBB58A]">
            {learner.name.split(' ')[0]} aprende até Magia Nv.{learnerMaxLv}
          </div>
        </div>
        {canControl && eligible.length > 1 && (
          <button
            type="button"
            onClick={() => eligible.forEach((spId) => onTeachSpell(teacher.id, learner.id, spId))}
            className="homm-btn-gold px-2 py-1 text-[10px] whitespace-nowrap cursor-pointer shrink-0"
          >
            Aprender Todas ({eligible.length})
          </button>
        )}
      </div>

      {teachable.length === 0 ? (
        <div className="text-[11px] text-[#8E7A58] py-4 text-center">
          {learner.name.split(' ')[0]} já conhece todas as magias de {teacher.name.split(' ')[0]}.
        </div>
      ) : (
        <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
          {teachable.map((spId) => {
            const sp = SPELLS[spId];
            const canLearn = sp.level <= learnerMaxLv;
            const effect = getSpellEffectInfo(spId, learner.spellPower);
            return (
              <div
                key={spId}
                className={`flex items-center justify-between gap-2 px-2 py-1.5 border ${
                  canLearn
                    ? 'bg-[#21170E] border-[#7A5E2A]'
                    : 'bg-[#17110C] border-[#44341F] opacity-75'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <SpellIcon spellId={spId} size={28} />
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-bold text-[#F6E2A2] truncate">
                      {sp.name}{' '}
                      <span className="text-[9.5px] font-mono-nums text-[#78C7FF]">
                        Nv.{sp.level} · {sp.manaCost} MP
                      </span>
                    </div>
                    <div className="text-[9.5px] text-[#CBB58A] truncate">
                      {effect.label}
                    </div>
                  </div>
                </div>
                {canLearn ? (
                  <button
                    type="button"
                    disabled={!canControl}
                    onClick={() => onTeachSpell(teacher.id, learner.id, spId)}
                    className="homm-btn-gold px-2 py-1 text-[10px] flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {direction === 'b_to_a' && <ArrowLeft className="w-3 h-3" />}
                    <span>Aprender</span>
                    {direction === 'a_to_b' && <ArrowRight className="w-3 h-3" />}
                  </button>
                ) : (
                  <span
                    className="inline-flex items-center gap-1 text-[9.5px] text-amber-300/90 shrink-0 whitespace-nowrap"
                    title={`Exige ${spellReqLabel(sp.level)}`}
                  >
                    <Lock className="w-3 h-3" />
                    {spellReqLabel(sp.level)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-5xl homm-frame-border homm-panel overflow-hidden flex flex-col max-h-[93vh]">
        {/* Header */}
        <div className="px-4 py-3 bg-[#1A120B] border-b-2 border-[#8C6D2E] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ArrowLeftRight className="w-5 h-5 text-[#F4D372] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-display font-bold text-[#F4D372] leading-tight truncate">
                Encontro de Heróis
              </h2>
              <p className="text-[11px] text-[#CBB58A] truncate">
                Troque guerreiros, artefatos e compartilhe magias conforme o nível de experiência.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="homm-btn px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
            Fechar
          </button>
        </div>

        {/* Both Hero Banners */}
        <div className="px-4 pt-3 pb-2 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-2.5 items-center bg-[#140E08] border-b border-[#6E5225]/70">
          {renderHeroHeader(heroA, maxLearnA)}
          <div className="hidden md:flex items-center justify-center w-9 h-9 border border-[#8C6D2E] bg-[#241A11] text-[#F5D677]">
            <ArrowLeftRight className="w-4 h-4" />
          </div>
          {renderHeroHeader(heroB, maxLearnB)}
        </div>

        {/* Tabs */}
        <div className="px-4 pt-2.5 bg-[#19110A] border-b border-[#6E5225] flex items-center gap-1.5">
          {(
            [
              { id: 'army', label: 'Guerreiros', icon: Swords, badge: null },
              {
                id: 'artifacts',
                label: 'Artefatos',
                icon: Sparkles,
                badge:
                  heroA.artifacts.length +
                    heroA.artifactBackpack.length +
                    heroB.artifacts.length +
                    heroB.artifactBackpack.length || null,
              },
              {
                id: 'spells',
                label: 'Magias',
                icon: BookOpen,
                badge: eligibleAtoB.length + eligibleBtoA.length || null,
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setSelected(null);
                  setLastGuardMsg(null);
                }}
                className={`px-3.5 py-2 text-xs font-display flex items-center gap-1.5 border-t border-x cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#261B11] border-[#D4AF37] text-[#F6E2A2] font-bold -mb-px pb-[9px]'
                    : 'bg-[#150F09] border-[#5E4724] text-[#BDA880] hover:text-[#F0D379]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {t.badge !== null && (
                  <span className="ml-0.5 px-1.5 py-px text-[9.5px] font-mono-nums bg-[#3A2914] border border-[#8C6D2E] text-[#F5D677]">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 bg-[#1E150D]">
          {tab === 'army' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {renderArmySide('a', heroA)}
                {renderArmySide('b', heroB)}
              </div>
              {lastGuardMsg && (
                <div className="text-xs text-amber-300 text-center bg-[#2D1D0D] border border-[#A87528] px-3 py-1.5">
                  {lastGuardMsg}
                </div>
              )}
              <div className="text-[11px] text-[#B8A17A] text-center">
                Clique em um espaço para selecioná-lo e depois em qualquer espaço do mesmo ou do outro herói para mover, trocar ou unir tropas iguais.
              </div>
            </div>
          )}

          {tab === 'artifacts' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {renderArtifactSide('a', heroA)}
              {renderArtifactSide('b', heroB)}
            </div>
          )}

          {tab === 'spells' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {renderSpellTeachColumn(
                  heroA,
                  heroB,
                  teachableAtoB,
                  eligibleAtoB,
                  maxLearnB,
                  'a_to_b'
                )}
                {renderSpellTeachColumn(
                  heroB,
                  heroA,
                  teachableBtoA,
                  eligibleBtoA,
                  maxLearnA,
                  'b_to_a'
                )}
              </div>
              <div className="text-[10.5px] text-[#B8A17A] text-center">
                Limite por experiência: Nv.1 aprende magias Nv.1 · Nv.2+ ou Sabedoria I aprende Nv.2 · Nv.4+ ou Sabedoria I aprende Nv.3.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
