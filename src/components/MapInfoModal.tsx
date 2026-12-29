import React from 'react';
import { Globe, Castle, Users, Shield, Cpu, User, X, Skull } from 'lucide-react';
import type { GameState } from '../shared/gameTypes';
import { DIFFICULTY_META, FACTIONS } from '../shared/gameData';

interface MapInfoModalProps {
  gameState: GameState;
  onClose: () => void;
}

export function MapInfoModal({ gameState, onClose }: MapInfoModalProps) {
  const difficulty = gameState.difficulty || 'normal';
  const diffMeta = DIFFICULTY_META[difficulty] || DIFFICULTY_META.normal;
  const activeCount = gameState.players.filter((p) => !p.eliminated).length;
  const neutralCastles = gameState.castles.filter((c) => !c.ownerId).length;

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
        <div className="px-4 py-3 border-b border-[#7B5B26] bg-gradient-to-r from-[#2D1D0F] via-[#3A2613] to-[#2D1D0F] flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 border border-[#D4AF37] bg-[#140D07] flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4 text-[#F5D677]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-sm text-[#F8E7BD] truncate">
                Informações do Mapa
              </h2>
              <p className="text-[11px] text-[#CBB58A] truncate">{gameState.mapName}</p>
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

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 bg-[#150E08] border-b border-[#4E391B]">
          <div className="homm-inset px-2.5 py-2 text-center">
            <div className="text-[9.5px] uppercase tracking-wider text-[#B8A078]">Dificuldade</div>
            <div className={`mt-1 inline-block px-2 py-0.5 text-[10.5px] font-bold border ${diffMeta.badgeClass}`}>
              {diffMeta.label}
            </div>
          </div>
          <div className="homm-inset px-2.5 py-2 text-center">
            <div className="text-[9.5px] uppercase tracking-wider text-[#B8A078]">Participantes</div>
            <div className="mt-0.5 text-sm font-mono-nums font-bold text-[#F5D677] flex items-center justify-center gap-1">
              <Users className="w-3.5 h-3.5 text-[#D4AF37]" />
              {activeCount}/{gameState.players.length}
            </div>
          </div>
          <div className="homm-inset px-2.5 py-2 text-center">
            <div className="text-[9.5px] uppercase tracking-wider text-[#B8A078]">Dimensões</div>
            <div className="mt-0.5 text-sm font-mono-nums font-bold text-[#F8E7BD]">
              {gameState.width}×{gameState.height}
            </div>
          </div>
          <div className="homm-inset px-2.5 py-2 text-center">
            <div className="text-[9.5px] uppercase tracking-wider text-[#B8A078]">Cidades Neutras</div>
            <div className="mt-0.5 text-sm font-mono-nums font-bold text-[#F8E7BD] flex items-center justify-center gap-1">
              <Castle className="w-3.5 h-3.5 text-[#CBB58A]" />
              {neutralCastles}
            </div>
          </div>
        </div>

        {/* Participants List */}
        <div className="p-3.5 max-h-[60vh] overflow-y-auto space-y-2">
          <div className="text-[10.5px] font-display font-bold uppercase tracking-wider text-[#E6C56B] px-1">
            Jogadores & Facções ({gameState.players.length})
          </div>
          {gameState.players.map((p, idx) => {
            const faction = FACTIONS[p.faction];
            const ownedCastles = gameState.castles.filter((c) => c.ownerId === p.id);
            const fieldHeroes = gameState.heroes.filter(
              (h) => h.ownerId === p.id && !h.garrisonedInCastleId
            ).length;
            const garrisonHeroes = gameState.heroes.filter(
              (h) => h.ownerId === p.id && Boolean(h.garrisonedInCastleId)
            ).length;
            const isActiveTurn = idx === gameState.activePlayerIndex;
            return (
              <div
                key={p.id}
                className={`homm-inset p-2.5 flex items-center justify-between gap-3 ${
                  p.eliminated
                    ? 'opacity-50 grayscale'
                    : isActiveTurn
                    ? 'border-[#F5D677] bg-[#281C0E]'
                    : ''
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-5 h-5 border-2 border-[#E6C56B] shrink-0 shadow"
                    style={{ backgroundColor: p.color }}
                    title={`Cor: ${p.color}`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-display font-bold text-xs text-[#F8E7BD] truncate">
                        {p.name}
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.25 text-[9.5px] border font-semibold ${
                          p.control === 'ai'
                            ? 'bg-[#2C1B1B] border-[#993E3E] text-red-200'
                            : 'bg-[#19281B] border-[#4A8B50] text-emerald-200'
                        }`}
                      >
                        {p.control === 'ai' ? <Cpu className="w-2.5 h-2.5" /> : <User className="w-2.5 h-2.5" />}
                        {p.control === 'ai' ? 'IA' : 'Humano'}
                      </span>
                      {p.eliminated && (
                        <span className="inline-flex items-center gap-0.5 text-[9.5px] text-red-300 font-semibold">
                          <Skull className="w-3 h-3" /> Eliminado
                        </span>
                      )}
                      {isActiveTurn && !p.eliminated && (
                        <span className="text-[9.5px] font-bold text-[#F5D677]">· Turno Atual</span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-[#C8B288] truncate mt-0.5">
                      Facção: <span className="text-[#F5D677] font-semibold">{faction.name}</span>
                      {ownedCastles[0] ? ` · Capital: ${ownedCastles[0].name}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 text-[11px] font-mono-nums text-[#E8D5B0]">
                  <div className="text-right" title="Cidades conquistadas">
                    <div className="flex items-center justify-end gap-1">
                      <Castle className="w-3 h-3 text-[#F5D677]" />
                      <span className="font-bold">{ownedCastles.length}</span>
                    </div>
                    <div className="text-[9px] text-[#A8926E]">cidades</div>
                  </div>
                  <div className="text-right" title="Heróis ativos (em campo / guarnição)">
                    <div className="flex items-center justify-end gap-1">
                      <Shield className="w-3 h-3 text-[#7BC4FF]" />
                      <span className="font-bold">
                        {fieldHeroes}
                        {garrisonHeroes > 0 ? `+${garrisonHeroes}` : ''}
                      </span>
                    </div>
                    <div className="text-[9px] text-[#A8926E]">heróis</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-4 py-2.5 border-t border-[#4E391B] bg-[#150E08] flex items-center justify-between text-[10.5px] text-[#B8A078]">
          <span>
            Mês {gameState.month} · Semana {gameState.week} · Dia {gameState.day}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="homm-btn-gold px-4 py-1 text-xs cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
