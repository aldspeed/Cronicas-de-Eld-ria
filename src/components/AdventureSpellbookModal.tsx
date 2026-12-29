import React, { useState } from 'react';
import { BookOpen, Sparkles, Compass, Navigation, Eye, Footprints, Castle, Lock, X } from 'lucide-react';
import type { AdventureSpellId, Castle as CastleType, Hero } from '../shared/gameTypes';
import { ADVENTURE_SPELLS } from '../shared/gameData';

interface AdventureSpellbookModalProps {
  hero: Hero;
  ownedCastles: CastleType[];
  onClose: () => void;
  onCastInstant: (spellId: AdventureSpellId, castleId?: string) => void;
  onStartHexTarget: (spellId: AdventureSpellId, maxRange: number, spellName: string) => void;
}

function getAdventureSpellIcon(id: AdventureSpellId) {
  switch (id) {
    case 'view_air':
      return <Eye className="w-5 h-5 text-[#7BC4FF]" />;
    case 'haste_march':
      return <Footprints className="w-5 h-5 text-[#F5D677]" />;
    case 'fly':
      return <Compass className="w-5 h-5 text-[#6EE7B7]" />;
    case 'dimension_door':
      return <Navigation className="w-5 h-5 text-[#C4B5FD]" />;
    case 'town_portal':
      return <Castle className="w-5 h-5 text-[#FDBA74]" />;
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

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl homm-panel border-2 border-[#C89E44] bg-[#1D130A] shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#7B5B26] bg-gradient-to-r from-[#1A2436] via-[#261B38] to-[#1A2436] flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 border border-[#7BC4FF] bg-[#0E1828] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4 text-[#7BC4FF]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-sm text-[#F8E7BD] truncate">
                Livro de Magias de Aventura
              </h2>
              <p className="text-[11px] text-[#B8D7FF] truncate">
                {hero.name} · Mana:{' '}
                <strong className="font-mono-nums text-[#7BC4FF]">
                  {hero.mana}/{hero.maxMana}
                </strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="homm-btn w-7 h-7 flex items-center justify-center cursor-pointer"
            title="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Spells Grid */}
        <div className="p-3.5 max-h-[62vh] overflow-y-auto space-y-2.5">
          {hero.garrisonedInCastleId && (
            <div className="homm-inset px-3 py-2 text-xs text-amber-200 border-amber-700/60 bg-[#2B1D0E]">
              Retire {hero.name} da guarnição do castelo para lançar magias de mapa.
            </div>
          )}

          {ADVENTURE_SPELLS.map((sp) => {
            const learned = Boolean(hero.adventureSpells?.includes(sp.id));
            const hasMana = learned && hero.mana >= sp.manaCost && !hero.garrisonedInCastleId;
            const isPortal = sp.id === 'town_portal';
            const canPortal = hasMana && ownedCastles.length > 0;
            return (
              <div
                key={sp.id}
                className={`homm-inset p-3 flex flex-col gap-2 ${
                  !learned
                    ? 'opacity-50 border-[#4A3820]'
                    : hasMana
                    ? 'hover:border-[#7BC4FF]/70'
                    : 'opacity-70'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-10 h-10 border border-[#6E5225] bg-[#120D08] flex items-center justify-center shrink-0">
                      {getAdventureSpellIcon(sp.id)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display font-bold text-xs text-[#F8E7BD]">{sp.name}</h3>
                        <span className="text-[9.5px] font-mono-nums px-1.5 py-0.5 bg-[#1E160D] border border-[#6E5225] text-[#F5D677]">
                          Nv.{sp.level}
                        </span>
                        <span className="text-[9.5px] font-mono-nums px-1.5 py-0.5 bg-[#112038] border border-[#4A78B5] text-[#7BC4FF] font-bold">
                          {sp.manaCost} MP
                        </span>
                        {!learned && (
                          <span className="inline-flex items-center gap-1 text-[9.5px] px-1.5 py-0.5 bg-[#2A1B10] border border-[#8A5A2B] text-amber-300 font-semibold">
                            <Lock className="w-2.5 h-2.5" />
                            Aprenda na Guilda Nv.{sp.level}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#C8B288] mt-1 leading-snug">
                        {sp.description}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {!learned ? (
                      <div className="homm-btn px-3 py-1.5 text-[10.5px] text-amber-200/80 flex items-center gap-1 whitespace-nowrap opacity-75">
                        <Lock className="w-3 h-3" />
                        Bloqueada
                      </div>
                    ) : sp.requiresTarget === 'none' && (
                      <button
                        type="button"
                        disabled={!hasMana}
                        onClick={() => {
                          onCastInstant(sp.id);
                          onClose();
                        }}
                        className="homm-btn-gold px-3 py-1.5 text-[11px] cursor-pointer flex items-center gap-1 whitespace-nowrap"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Conjurar
                      </button>
                    )}
                    {learned && sp.requiresTarget === 'hex' && (
                      <button
                        type="button"
                        disabled={!hasMana}
                        onClick={() => {
                          onStartHexTarget(sp.id, sp.maxRange || 8, sp.name);
                          onClose();
                        }}
                        className="homm-btn-gold px-3 py-1.5 text-[11px] cursor-pointer flex items-center gap-1 whitespace-nowrap"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        Escolher Alvo
                      </button>
                    )}
                    {learned && isPortal && (
                      <button
                        type="button"
                        disabled={!canPortal}
                        onClick={() => setPortalOpen((v) => !v)}
                        className="homm-btn-gold px-3 py-1.5 text-[11px] cursor-pointer flex items-center gap-1 whitespace-nowrap"
                      >
                        <Castle className="w-3.5 h-3.5" />
                        {portalOpen ? 'Cancelar' : 'Escolher Cidade'}
                      </button>
                    )}
                  </div>
                </div>

                {isPortal && portalOpen && canPortal && (
                  <div className="pt-2 border-t border-[#4B391C] grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {ownedCastles.map((c) => (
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
          })}
        </div>

        <div className="px-4 py-2.5 border-t border-[#4E391B] bg-[#150E08] flex items-center justify-between text-[10.5px] text-[#B8A078]">
          <span>Visite cidades com Guilda dos Magos para aprender magias de mapa (Nv.3+ exige Sabedoria).</span>
          <button
            type="button"
            onClick={onClose}
            className="homm-btn px-3 py-1 text-xs cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
