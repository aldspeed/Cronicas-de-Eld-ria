import React from 'react';
import {
  Castle as CastleIcon,
  Coins,
  Compass,
  Crown,
  Gem,
  Shield,
  Sparkles,
  Swords,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { FACTIONS, RESOURCE_META } from '../shared/gameData.ts';
import { getCastleDailyIncome, MAX_FIELD_HEROES } from '../shared/gameEngine.ts';
import type { GameState, ResourceType } from '../shared/gameTypes.ts';
import { ScrollNoticeFrame } from './ScrollNoticeModal.tsx';

interface KingdomOverviewModalProps {
  state: GameState;
  playerId: string;
  onClose: () => void;
}

const MINE_META: {
  type: GameState['objects'][number]['type'];
  res: ResourceType;
  label: string;
  perMine: number;
  unit: string;
}[] = [
  { type: 'mine_gold', res: 'gold', label: 'Minas de Ouro', perMine: 1000, unit: 'Ouro/dia' },
  { type: 'mine_wood', res: 'wood', label: 'Serrarias', perMine: 2, unit: 'Madeira/dia' },
  { type: 'mine_ore', res: 'ore', label: 'Pedreiras', perMine: 2, unit: 'Minério/dia' },
  { type: 'mine_mercury', res: 'mercury', label: 'Lab. de Mercúrio', perMine: 1, unit: 'Mercúrio/dia' },
  { type: 'mine_sulfur', res: 'sulfur', label: 'Minas de Enxofre', perMine: 1, unit: 'Enxofre/dia' },
  { type: 'mine_crystal', res: 'crystal', label: 'Cav. de Cristal', perMine: 1, unit: 'Cristal/dia' },
  { type: 'mine_gems', res: 'gems', label: 'Minas de Gemas', perMine: 1, unit: 'Gemas/dia' },
];

export const KingdomOverviewModal: React.FC<KingdomOverviewModalProps> = ({
  state,
  playerId,
  onClose,
}) => {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return null;

  const ownedCastles = state.castles.filter((c) => c.ownerId === playerId);
  const ownedHeroes = state.heroes.filter((h) => h.ownerId === playerId);
  const fieldHeroes = ownedHeroes.filter((h) => !h.garrisonedInCastleId);
  const garrisonHeroes = ownedHeroes.filter((h) => Boolean(h.garrisonedInCastleId));

  // City counts by fortification tier (no city names displayed per user request)
  let tierCastle = 0;
  let tierCitadel = 0;
  let tierFort = 0;
  let tierVillage = 0;
  const factionCounts: Record<string, number> = {};
  let castleGoldIncome = 0;
  let totalGarrisonUnits = 0;

  for (const c of ownedCastles) {
    if (c.buildings.includes('castle')) tierCastle++;
    else if (c.buildings.includes('citadel')) tierCitadel++;
    else if (c.buildings.includes('fort')) tierFort++;
    else tierVillage++;
    factionCounts[c.faction] = (factionCounts[c.faction] || 0) + 1;
    castleGoldIncome += getCastleDailyIncome(c);
    for (const s of c.garrison) {
      if (s && s.count > 0) totalGarrisonUnits += s.count;
    }
  }

  // Mines owned by type vs total on map
  const mineStats = MINE_META.map((m) => {
    const owned = state.objects.filter(
      (o) => !o.collected && o.type === m.type && o.ownerId === playerId
    ).length;
    const total = state.objects.filter((o) => !o.collected && o.type === m.type).length;
    return { ...m, owned, total, daily: owned * m.perMine };
  });
  const totalOwnedMines = mineStats.reduce((sum, m) => sum + m.owned, 0);
  const totalMapMines = mineStats.reduce((sum, m) => sum + m.total, 0);
  const mineGoldIncome = mineStats.find((m) => m.res === 'gold')?.daily || 0;
  const totalDailyGold = castleGoldIncome + mineGoldIncome;

  // Army, artifacts, spells, war machines across all owned heroes
  let totalFieldUnits = 0;
  let equippedArtifacts = 0;
  let backpackArtifacts = 0;
  let warMachinesCount = 0;
  const uniqueSpells = new Set<string>();
  for (const h of ownedHeroes) {
    for (const s of h.army) {
      if (s && s.count > 0) totalFieldUnits += s.count;
    }
    equippedArtifacts += h.artifacts.length;
    backpackArtifacts += h.artifactBackpack.length;
    warMachinesCount += h.warMachines?.length || 0;
    for (const sp of h.spells) uniqueSpells.add(sp);
  }

  // Realm overview stats
  const totalTiles = state.width * state.height;
  const exploredPct = Math.min(100, Math.round((player.exploredHexKeys.length / Math.max(1, totalTiles)) * 100));
  const enemyCastles = state.castles.filter((c) => c.ownerId && c.ownerId !== playerId).length;
  const neutralCastles = state.castles.filter((c) => !c.ownerId).length;
  const enemyHeroes = state.heroes.filter((h) => h.ownerId !== playerId).length;
  const remainingGuards = state.objects.filter(
    (o) => !o.collected && o.guardedBy && o.guardedBy.length > 0
  ).length;
  const remainingArtifacts = state.objects.filter(
    (o) => !o.collected && o.type === 'artifact_relic'
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <ScrollNoticeFrame
          maxWidthClass="max-w-2xl"
          variant="royal"
          sealIcon={<Crown className="w-5 h-5" />}
        >
          <div className="space-y-4 text-[#2B1D0E]">
            <div className="text-center border-b border-[#B08E5B] pb-2">
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#7A511D]">
                Relatório do Reino
              </div>
              <h2 className="text-xl font-display font-bold text-[#3B2610] leading-tight">
                Panorama do Castelo
              </h2>
              <p className="text-[11px] text-[#6B502B] mt-0.5">
                Mês {state.month} · Semana {state.week} · Dia {state.day} — {player.name}
              </p>
            </div>
            {/* Top KPI strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded border border-[#8E6F42] bg-[#EAD6B0]/85 px-2.5 py-2 text-center">
                <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[#5C411D]">
                  <CastleIcon className="w-3.5 h-3.5" />
                  Cidades
                </div>
                <div className="text-2xl font-display font-bold font-mono-nums text-[#3B2610]">
                  {ownedCastles.length}
                </div>
              </div>

              <div className="rounded border border-[#8E6F42] bg-[#EAD6B0]/85 px-2.5 py-2 text-center">
                <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[#5C411D]">
                  <Gem className="w-3.5 h-3.5" />
                  Minas
                </div>
                <div className="text-2xl font-display font-bold font-mono-nums text-[#3B2610]">
                  {totalOwnedMines}
                  <span className="text-xs text-[#6B502B] font-normal">/{totalMapMines}</span>
                </div>
              </div>

              <div className="rounded border border-[#8E6F42] bg-[#EAD6B0]/85 px-2.5 py-2 text-center">
                <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[#5C411D]">
                  <User className="w-3.5 h-3.5" />
                  Heróis
                </div>
                <div className="text-2xl font-display font-bold font-mono-nums text-[#3B2610]">
                  {fieldHeroes.length}
                  <span className="text-xs text-[#6B502B] font-normal">/{MAX_FIELD_HEROES}</span>
                </div>
                <div className="text-[9.5px] text-[#6B502B]">
                  {garrisonHeroes.length} em guarnição
                </div>
              </div>

              <div className="rounded border border-[#8E6F42] bg-[#EAD6B0]/85 px-2.5 py-2 text-center">
                <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[#5C411D]">
                  <Coins className="w-3.5 h-3.5" />
                  Ouro/Dia
                </div>
                <div className="text-xl font-display font-bold font-mono-nums text-[#7C4A03]">
                  +{totalDailyGold.toLocaleString('pt-BR')}
                </div>
                <div className="text-[9.5px] text-[#6B502B]">
                  Castelos +{castleGoldIncome.toLocaleString('pt-BR')}
                </div>
              </div>
            </div>

            {/* Mines by resource type */}
            <div className="rounded border border-[#8E6F42] bg-[#F2E2C2]/80 p-3">
              <div className="text-xs font-display font-bold uppercase tracking-wide text-[#4E3415] mb-2 flex items-center justify-between">
                <span>Minas de Recursos por Tipo</span>
                <span className="font-mono-nums text-[10.5px] text-[#6B502B]">
                  Produção diária ativa
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {mineStats.map((m) => (
                  <div
                    key={m.type}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#E6D0A6]/75 border border-[#B08E5B]"
                  >
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-bold text-[#3B2610] truncate">
                        {m.label}
                      </div>
                      <div className="text-[10px] text-[#6B502B]">
                        {RESOURCE_META.find((rm) => rm.id === m.res)?.label || m.res}: +{m.daily.toLocaleString('pt-BR')} ({m.unit})
                      </div>
                    </div>
                    <div className="font-mono-nums text-sm font-bold text-[#5C3A12] shrink-0 pl-2">
                      {m.owned}
                      <span className="text-[10px] font-normal text-[#7B613B]">/{m.total}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Fortifications (counts only, no names) + Forces */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded border border-[#8E6F42] bg-[#F2E2C2]/80 p-3 space-y-2">
                <div className="text-xs font-display font-bold uppercase tracking-wide text-[#4E3415] flex items-center gap-1.5">
                  <CastleIcon className="w-3.5 h-3.5" />
                  Cidades por Fortificação
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <div className="flex justify-between px-2 py-1 rounded bg-[#E6D0A6]/70 border border-[#B08E5B]">
                    <span>Castelos</span>
                    <strong className="font-mono-nums">{tierCastle}</strong>
                  </div>
                  <div className="flex justify-between px-2 py-1 rounded bg-[#E6D0A6]/70 border border-[#B08E5B]">
                    <span>Cidadelas</span>
                    <strong className="font-mono-nums">{tierCitadel}</strong>
                  </div>
                  <div className="flex justify-between px-2 py-1 rounded bg-[#E6D0A6]/70 border border-[#B08E5B]">
                    <span>Fortes</span>
                    <strong className="font-mono-nums">{tierFort}</strong>
                  </div>
                  <div className="flex justify-between px-2 py-1 rounded bg-[#E6D0A6]/70 border border-[#B08E5B]">
                    <span>Vilas</span>
                    <strong className="font-mono-nums">{tierVillage}</strong>
                  </div>
                </div>
                {Object.keys(factionCounts).length > 0 && (
                  <div className="pt-1 border-t border-[#C4A574] text-[10.5px] text-[#5C411D] flex flex-wrap gap-x-3 gap-y-0.5">
                    {Object.entries(factionCounts).map(([fId, count]) => (
                      <span key={fId}>
                        {FACTIONS[fId as keyof typeof FACTIONS]?.name || fId}:{' '}
                        <strong className="font-mono-nums">{count}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded border border-[#8E6F42] bg-[#F2E2C2]/80 p-3 space-y-1.5 text-[11px]">
                <div className="text-xs font-display font-bold uppercase tracking-wide text-[#4E3415] flex items-center gap-1.5 mb-1">
                  <Swords className="w-3.5 h-3.5" />
                  Forças & Patrimônio
                </div>
                <div className="flex items-center justify-between px-2 py-1 rounded bg-[#E6D0A6]/70 border border-[#B08E5B]">
                  <span className="flex items-center gap-1">
                    <Shield className="w-3 h-3 text-[#6E471C]" />
                    Tropas em Campo
                  </span>
                  <strong className="font-mono-nums">{totalFieldUnits.toLocaleString('pt-BR')}</strong>
                </div>
                <div className="flex items-center justify-between px-2 py-1 rounded bg-[#E6D0A6]/70 border border-[#B08E5B]">
                  <span className="flex items-center gap-1">
                    <CastleIcon className="w-3 h-3 text-[#6E471C]" />
                    Tropas em Guarnição
                  </span>
                  <strong className="font-mono-nums">{totalGarrisonUnits.toLocaleString('pt-BR')}</strong>
                </div>
                <div className="flex items-center justify-between px-2 py-1 rounded bg-[#E6D0A6]/70 border border-[#B08E5B]">
                  <span className="flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#6E471C]" />
                    Artefatos (Eq. / Mochila)
                  </span>
                  <strong className="font-mono-nums">
                    {equippedArtifacts} / {backpackArtifacts}
                  </strong>
                </div>
                <div className="flex items-center justify-between px-2 py-1 rounded bg-[#E6D0A6]/70 border border-[#B08E5B]">
                  <span className="flex items-center gap-1">
                    <Wrench className="w-3 h-3 text-[#6E471C]" />
                    Máq. de Guerra / Magias
                  </span>
                  <strong className="font-mono-nums">
                    {warMachinesCount} / {uniqueSpells.size}
                  </strong>
                </div>
              </div>
            </div>

            {/* World Progress */}
            <div className="rounded border border-[#8E6F42] bg-[#F2E2C2]/80 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="flex items-center gap-1">
                <Compass className="w-3.5 h-3.5 text-[#5C411D]" />
                Mapa explorado: <strong className="font-mono-nums">{exploredPct}%</strong>
              </span>
              <span>
                Cidades inimigas: <strong className="font-mono-nums text-[#7F1D1D]">{enemyCastles}</strong>
              </span>
              <span>
                Neutras: <strong className="font-mono-nums">{neutralCastles}</strong>
              </span>
              <span>
                Heróis inimigos: <strong className="font-mono-nums text-[#7F1D1D]">{enemyHeroes}</strong>
              </span>
              <span>
                Guardas: <strong className="font-mono-nums">{remainingGuards}</strong>
              </span>
              <span>
                Relíquias no mapa: <strong className="font-mono-nums">{remainingArtifacts}</strong>
              </span>
            </div>

            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={onClose}
                className="homm-btn-gold px-6 py-2 text-xs font-display flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Fechar
              </button>
            </div>
          </div>
        </ScrollNoticeFrame>
      </div>
    </div>
  );
};
