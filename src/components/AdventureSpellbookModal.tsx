import React, { useState } from 'react';
import { Sparkles, Compass, Navigation, Eye, Footprints, Castle, Lock } from 'lucide-react';
import type { AdventureSpellId, Castle as CastleType, Hero } from '../shared/gameTypes';
import { ADVENTURE_SPELLS } from '../shared/gameData';
import { AncientSpellbookShell } from './AncientSpellbook.tsx';

interface AdventureSpellbookModalProps {
  hero: Hero;
  ownedCastles: CastleType[];
  onClose: () => void;
  onCastInstant: (spellId: AdventureSpellId, castleId?: string) => void;
  onStartHexTarget: (spellId: AdventureSpellId, maxRange: number, spellName: string) => void;
}

const SPELLS_PER_PAGE = 2;

function getAdventureSpellIcon(id: AdventureSpellId) {
  switch (id) {
    case 'view_air':
      return <Eye className="w-6 h-6 text-[#7BC4FF]" />;
    case 'haste_march':
      return <Footprints className="w-6 h-6 text-[#F5D677]" />;
    case 'fly':
      return <Compass className="w-6 h-6 text-[#6EE7B7]" />;
    case 'dimension_door':
      return <Navigation className="w-6 h-6 text-[#C4B5FD]" />;
    case 'town_portal':
      return <Castle className="w-6 h-6 text-[#FDBA74]" />;
  }
}

export function AdventureSpellbookModal({
  hero,
  ownedCastles,
  onClose,
  onCastInstant,
  onStartHexTarget,
}: AdventureSpellbookModalProps) {
  const [portalOpen, setPortalOpen] = useState(false);
  const [spread, setSpread] = useState(0);

  const pages: Array<typeof ADVENTURE_SPELLS> = [];
  for (let i = 0; i < ADVENTURE_SPELLS.length; i += SPELLS_PER_PAGE) {
    pages.push(ADVENTURE_SPELLS.slice(i, i + SPELLS_PER_PAGE));
  }
  const totalSpreads = Math.max(1, Math.ceil(pages.length / 2));
  const safeSpread = Math.min(spread, totalSpreads - 1);
  const leftPageIdx = safeSpread * 2;
  const rightPageIdx = safeSpread * 2 + 1;
  const leftSpells = pages[leftPageIdx] || [];
  const rightSpells = pages[rightPageIdx] || [];

  const renderCard = (sp: (typeof ADVENTURE_SPELLS)[number]) => {
    const learned = Boolean(hero.adventureSpells?.includes(sp.id));
    const hasMana = learned && hero.mana >= sp.manaCost && !hero.garrisonedInCastleId;
    const isPortal = sp.id === 'town_portal';
    const canPortal = hasMana && ownedCastles.length > 0;

    return (
      <div
        key={sp.id}
        className={`p-2.5 rounded-xs border transition-colors ${
          !learned
            ? 'bg-[#D7C093]/55 border-[#7B5A32]/50 opacity-75'
            : hasMana
            ? 'bg-[#F8ECCE]/82 border-[#8B622C] shadow-[0_2px_6px_rgba(45,26,10,0.18)]'
            : 'bg-[#E5D0A4]/75 border-[#8B622C]/65 opacity-85'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-11 h-11 shrink-0 rounded-xs bg-[#1E140C] border border-[#9E7735] flex items-center justify-center shadow-inner">
              {getAdventureSpellIcon(sp.id)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="font-display font-bold text-xs text-[#2B1708]">{sp.name}</h3>
                <span className="text-[9.5px] font-mono-nums px-1.5 py-0.5 bg-[#3A2411]/12 border border-[#7A5326]/55 text-[#4A2E11] font-bold">
                  Nv.{sp.level}
                </span>
                <span className="text-[9.5px] font-mono-nums px-1.5 py-0.5 bg-[#163052] text-[#A9D6FF] border border-[#3B68A0] font-bold">
                  {sp.manaCost} MP
                </span>
              </div>
              <p className="text-[11px] text-[#3F260F] mt-1 leading-snug">{sp.description}</p>
              {!learned && (
                <div className="inline-flex items-center gap-1 text-[9.5px] mt-1 text-[#7A3B0E] font-semibold">
                  <Lock className="w-3 h-3" />
                  Aprenda na Guilda dos Magos Nv.{sp.level}
                </div>
              )}
            </div>
          </div>

          <div className="shrink-0">
            {!learned ? (
              <div className="px-2.5 py-1 text-[10px] font-display text-[#5D3C1D] border border-[#8A673A]/60 bg-[#D2BC90]/75 flex items-center gap-1 whitespace-nowrap">
                <Lock className="w-3 h-3" />
                Selada
              </div>
            ) : sp.requiresTarget === 'none' ? (
              <button
                type="button"
                disabled={!hasMana}
                onClick={() => {
                  onCastInstant(sp.id);
                  onClose();
                }}
                className="homm-btn-gold px-2.5 py-1 text-[10.5px] cursor-pointer flex items-center gap-1 whitespace-nowrap disabled:opacity-45"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Conjurar
              </button>
            ) : sp.requiresTarget === 'hex' ? (
              <button
                type="button"
                disabled={!hasMana}
                onClick={() => {
                  onStartHexTarget(sp.id, sp.maxRange || 8, sp.name);
                  onClose();
                }}
                className="homm-btn-gold px-2.5 py-1 text-[10.5px] cursor-pointer flex items-center gap-1 whitespace-nowrap disabled:opacity-45"
              >
                <Compass className="w-3.5 h-3.5" />
                Alvo
              </button>
            ) : isPortal ? (
              <button
                type="button"
                disabled={!canPortal}
                onClick={() => setPortalOpen((v) => !v)}
                className="homm-btn-gold px-2.5 py-1 text-[10.5px] cursor-pointer flex items-center gap-1 whitespace-nowrap disabled:opacity-45"
              >
                <Castle className="w-3.5 h-3.5" />
                {portalOpen ? 'Cancelar' : 'Cidade'}
              </button>
            ) : null}
          </div>
        </div>

        {isPortal && portalOpen && canPortal && (
          <div className="mt-2 pt-2 border-t border-[#7A5326]/40 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {ownedCastles.slice(0, 6).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onCastInstant('town_portal', c.id);
                  onClose();
                }}
                className="homm-btn px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2 cursor-pointer text-left"
              >
                <span className="truncate font-display font-semibold text-[#F8E7BD]">
                  {c.name}
                </span>
                <span className="text-[9.5px] font-mono-nums text-[#7BC4FF] shrink-0">
                  Ir →
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <AncientSpellbookShell
      isModal
      onClose={onClose}
      leftTitle={`Grimório de Aventura — ${hero.name}`}
      leftMeta={`Mana: ${hero.mana}/${hero.maxMana}`}
      rightTitle="Feitiços do Mapa"
      onPrevPage={() => setSpread((s) => Math.max(0, s - 1))}
      onNextPage={() => setSpread((s) => Math.min(totalSpreads - 1, s + 1))}
      canPrevPage={safeSpread > 0}
      canNextPage={safeSpread < totalSpreads - 1}
      spreadLabel={`Folha ${safeSpread + 1}/${totalSpreads}`}
      leftContent={
        <div className="space-y-2.5">
          {hero.garrisonedInCastleId && safeSpread === 0 && (
            <div className="px-2.5 py-1.5 text-[11px] text-[#5C2608] border border-[#9E5220] bg-[#F2D49B]/80 font-medium">
              Retire {hero.name} da guarnição para lançar magias no mapa.
            </div>
          )}
          {leftSpells.length > 0 ? (
            leftSpells.map(renderCard)
          ) : (
            <div className="h-full flex items-center justify-center text-xs italic text-[#5B3B1A]">
              Nenhuma magia nesta página.
            </div>
          )}
        </div>
      }
      rightContent={
        <div className="space-y-2.5">
          {rightSpells.length > 0 ? (
            rightSpells.map(renderCard)
          ) : (
            <div className="p-3 rounded-xs border border-[#7A5326]/35 bg-[#F2E0B8]/55 text-[11px] italic text-[#4E3114] leading-relaxed">
              Visite cidades com Guilda dos Magos para copiar novos feitiços de mapa (Nv.3+ requer Sabedoria).
            </div>
          )}
        </div>
      }
      leftPageFooter={`Página ${leftPageIdx + 1} · Aventura`}
      rightPageFooter={`Página ${rightPageIdx + 1} · Aventura`}
    />
  );
}
