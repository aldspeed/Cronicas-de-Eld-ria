import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Hammer,
  Users,
  ArrowLeftRight,
  Beer,
  Scale,
  Castle as CastleIcon,
  Sparkles,
  Wrench,
  BookOpen,
  Shield,
  MessageSquareQuote,
  Minus,
  Plus,
  Check,
  Lock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ArrowUpCircle,
  Star,
  LogIn,
  LogOut,
} from 'lucide-react';
import {
  ADVENTURE_SPELLS,
  CREATURES,
  FACTION_CREATURES,
  FACTIONS,
  getCreatureEffectiveDef,
  getCreatureUpgradeCost,
  getDwellingUpgradeCost,
  getFactionBuildings,
  GUILD_SPELL_QUOTA,
  getSpellEffectInfo,
  isDwellingTierUpgraded,
  RESOURCE_META,
  SECONDARY_SKILLS,
  SPELLS,
  TAVERN_RUMORS,
  WAR_MACHINES,
} from '../shared/gameData.ts';
import {
  canAfford,
  getCastleDailyIncome,
  getMarketTradeRate,
} from '../shared/gameEngine.ts';
import type {
  BuildingId,
  Castle,
  CreatureAbility,
  Hero,
  Resources,
  ResourceType,
  WarMachineId,
} from '../shared/gameTypes.ts';
import { AncientSpellbookShell } from './AncientSpellbook.tsx';
import { CreatureArt, HeroPortrait, SpellIcon } from './CreatureArt.tsx';
import { ResourceBar, ResourceIcon } from './ResourceBar.tsx';

interface CastleScreenProps {
  castle: Castle;
  ownedCastles?: Castle[];
  onSwitchCastle?: (castleId: string) => void;
  resources: Resources;
  visitingHero: Hero | null;
  garrisonHero?: Hero | null;
  fieldHeroCount?: number;
  maxFieldHeroes?: number;
  onMoveHeroToGarrison?: (castleId: string) => void;
  onMoveHeroOutOfGarrison?: (castleId: string) => void;
  onExchangeWithGarrisonHero?: () => void;
  canControl: boolean;
  onBuild: (castleId: string, buildingId: BuildingId) => void;
  onRecruit: (castleId: string, creatureId: string, amount: number) => void;
  onUpgradeDwelling: (castleId: string, tier: number) => void;
  onUpgradeStack: (castleId: string, zone: 'hero' | 'garrison', slotIndex: number) => void;
  onUpgradeAllStacks: (castleId: string) => void;
  onRecruitHero: (castleId: string, poolIndex: number) => void;
  onBuyWarMachine: (castleId: string, machineId: WarMachineId) => void;
  onTradeMarket: (
    castleId: string,
    from: ResourceType,
    to: ResourceType,
    batches: number
  ) => void;
  onTransfer: (
    castleId: string,
    fromZone: 'hero' | 'garrison',
    fromSlot: number,
    toZone: 'hero' | 'garrison',
    toSlot: number
  ) => void;
  onClose: () => void;
}

type TownTab = 'recruit' | 'build' | 'tavern' | 'market' | 'guild' | 'blacksmith';

const ABILITY_LABELS: Record<CreatureAbility, string> = {
  flying: 'Voador',
  ranged: 'Atirador',
  double_strike: 'Ataque Duplo',
  no_retaliation: 'Sem Retaliação',
  unlimited_retaliation: 'Retaliação Ilimitada',
  life_drain: 'Drena Vida',
  magic_resist: 'Resist. Mágica',
  fear_decay: 'Aura de Pavor',
  jousting: 'Investida',
  death_stare: 'Olhar Mortal',
};

const SKILL_LEVEL_LABELS: Record<number, string> = {
  1: 'Básico',
  2: 'Avançado',
  3: 'Mestre',
};

const WarMachineEmblem: React.FC<{ id: WarMachineId }> = ({ id }) => {
  if (id === 'ballista') {
    return (
      <svg width="42" height="42" viewBox="0 0 42 42" aria-hidden="true">
        <rect x="7" y="29" width="28" height="4" rx="1" fill="#6E4623" stroke="#1C1208" />
        <circle cx="13" cy="34" r="4" fill="#5A391B" stroke="#E5C25C" strokeWidth="1.2" />
        <circle cx="29" cy="34" r="4" fill="#5A391B" stroke="#E5C25C" strokeWidth="1.2" />
        <path d="M9 17 Q21 8 33 17" fill="none" stroke="#8C5D2D" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="9" y1="17" x2="21" y2="25" stroke="#D9C8A2" strokeWidth="1.4" />
        <line x1="33" y1="17" x2="21" y2="25" stroke="#D9C8A2" strokeWidth="1.4" />
        <line x1="21" y1="29" x2="21" y2="6" stroke="#A6A6A6" strokeWidth="2.4" />
        <polygon points="21,3 17,10 25,10" fill="#FDE047" stroke="#422006" strokeWidth="0.9" />
      </svg>
    );
  }
  if (id === 'ammo_cart') {
    return (
      <svg width="42" height="42" viewBox="0 0 42 42" aria-hidden="true">
        <rect x="8" y="16" width="26" height="14" rx="2" fill="#7D4F24" stroke="#1C1208" strokeWidth="1.2" />
        <line x1="8" y1="22" x2="34" y2="22" stroke="#4A2E14" strokeWidth="1.4" />
        <circle cx="14" cy="32" r="4.5" fill="#4A2E14" stroke="#D4AF37" strokeWidth="1.2" />
        <circle cx="28" cy="32" r="4.5" fill="#4A2E14" stroke="#D4AF37" strokeWidth="1.2" />
        <line x1="14" y1="16" x2="11" y2="7" stroke="#E8D5B0" strokeWidth="1.8" />
        <line x1="19" y1="16" x2="19" y2="6" stroke="#E8D5B0" strokeWidth="1.8" />
        <line x1="24" y1="16" x2="25" y2="6" stroke="#E8D5B0" strokeWidth="1.8" />
        <line x1="29" y1="16" x2="32" y2="8" stroke="#E8D5B0" strokeWidth="1.8" />
        <polygon points="11,5 9,9 13,9" fill="#CBD5E1" />
        <polygon points="19,4 17,8 21,8" fill="#CBD5E1" />
        <polygon points="25,4 23,8 27,8" fill="#CBD5E1" />
      </svg>
    );
  }
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" aria-hidden="true">
      <polygon points="21,6 7,28 35,28" fill="#ECE2CC" stroke="#6B532B" strokeWidth="1.4" />
      <polygon points="21,6 15,28 27,28" fill="#D9CCB0" opacity="0.6" />
      <rect x="19" y="15" width="4" height="10" fill="#B91C1C" />
      <rect x="16" y="18" width="10" height="4" fill="#B91C1C" />
      <line x1="5" y1="28" x2="37" y2="28" stroke="#4D351A" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="19" y="28" width="4" height="7" fill="#5A391B" />
    </svg>
  );
};

export const CastleScreen: React.FC<CastleScreenProps> = ({
  castle,
  ownedCastles,
  onSwitchCastle,
  resources,
  visitingHero,
  garrisonHero = null,
  fieldHeroCount = 0,
  maxFieldHeroes = 8,
  onMoveHeroToGarrison,
  onMoveHeroOutOfGarrison,
  onExchangeWithGarrisonHero,
  canControl,
  onBuild,
  onRecruit,
  onUpgradeDwelling,
  onUpgradeStack,
  onUpgradeAllStacks,
  onRecruitHero,
  onBuyWarMachine,
  onTradeMarket,
  onTransfer,
  onClose,
}) => {
  const [tab, setTab] = useState<TownTab | null>(null);
  const [guildSpread, setGuildSpread] = useState<number>(0);
  const [imgError, setImgError] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [tradeFrom, setTradeFrom] = useState<ResourceType>('wood');
  const [tradeTo, setTradeTo] = useState<ResourceType>('gems');
  const [selectedTransfer, setSelectedTransfer] = useState<{
    zone: 'hero' | 'garrison';
    slot: number;
  } | null>(null);
  const [recruitModalCreatureId, setRecruitModalCreatureId] = useState<string | null>(null);
  const [recruitQty, setRecruitQty] = useState<number>(1);
  const [garrisonOpen, setGarrisonOpen] = useState<boolean>(false);
  const [rumorIdx, setRumorIdx] = useState<number>(() =>
    Math.floor(castle.name.length % TAVERN_RUMORS.length)
  );

  useEffect(() => {
    setImgError(false);
    setSwitcherOpen(false);
    setSelectedTransfer(null);
    setRecruitModalCreatureId(null);
    setTab(null);
    setGuildSpread(0);
  }, [castle.id]);

  const canSwitchCity = Boolean(ownedCastles && ownedCastles.length > 1 && onSwitchCastle);
  const currentCastleIdx = ownedCastles ? ownedCastles.findIndex((c) => c.id === castle.id) : -1;
  const switchByOffset = (delta: number) => {
    if (!ownedCastles || ownedCastles.length < 2 || !onSwitchCastle || currentCastleIdx < 0) return;
    const nextIdx = (currentCastleIdx + delta + ownedCastles.length) % ownedCastles.length;
    onSwitchCastle(ownedCastles[nextIdx].id);
  };

  const buildingsDef = getFactionBuildings(castle.faction);
  const buildingIds = Object.keys(buildingsDef) as BuildingId[];
  const factionCreatures = FACTION_CREATURES[castle.faction];
  const factionMeta = FACTIONS[castle.faction];
  const dailyIncome = getCastleDailyIncome(castle);

  const hasTavern = castle.buildings.includes('tavern');
  const hasMarket = castle.buildings.includes('marketplace');
  const hasBlacksmith = castle.buildings.includes('blacksmith');
  const hasSilo = castle.buildings.includes('resource_silo');
  const guildLevel = castle.buildings.includes('mage_guild_5')
    ? 5
    : castle.buildings.includes('mage_guild_4')
    ? 4
    : castle.buildings.includes('mage_guild_3')
    ? 3
    : castle.buildings.includes('mage_guild_2')
    ? 2
    : castle.buildings.includes('mage_guild')
    ? 1
    : 0;
  const hasLibrary = castle.faction === 'arcane' && castle.buildings.includes('library');
  const fortLevel = castle.buildings.includes('castle')
    ? 3
    : castle.buildings.includes('citadel')
    ? 2
    : castle.buildings.includes('fort')
    ? 1
    : 0;
  const hallLevel = castle.buildings.includes('capitol')
    ? 3
    : castle.buildings.includes('city_hall')
    ? 2
    : castle.buildings.includes('town_hall')
    ? 1
    : 0;
  const fortLabel = castle.buildings.includes('castle')
    ? 'Castelo'
    : castle.buildings.includes('citadel')
    ? 'Cidadela'
    : castle.buildings.includes('fort')
    ? 'Forte'
    : 'Vila';
  const hallLabel = castle.buildings.includes('capitol')
    ? 'Capitólio'
    : castle.buildings.includes('city_hall')
    ? 'Câmara Municipal'
    : castle.buildings.includes('town_hall')
    ? 'Prefeitura'
    : 'Salão da Vila';

  const isCreatureUpgraded = (cId: string) => {
    const base = CREATURES[cId];
    return Boolean(base && base.faction === castle.faction && isDwellingTierUpgraded(castle, base.tier));
  };

  const canStackUpgrade = (stack: { creatureId: string; count: number; upgraded?: boolean } | null) => {
    if (!stack || stack.count <= 0 || stack.upgraded) return false;
    return isCreatureUpgraded(stack.creatureId);
  };

  const getMaxRecruitable = (cId: string) => {
    const def = getCreatureEffectiveDef(cId, isCreatureUpgraded(cId));
    const avail = castle.availableRecruits[cId] || 0;
    const maxByGold = Math.floor(resources.gold / def.cost.gold);
    const maxByAll = RESOURCE_META.reduce((min, r) => {
      const unitCost = def.cost[r.id] || 0;
      if (unitCost <= 0) return min;
      return Math.min(min, Math.floor(resources[r.id] / unitCost));
    }, maxByGold);
    return Math.min(avail, maxByAll);
  };

  const upgradableTotal = useMemo(() => {
    let count = 0;
    let gold = 0;
    const lists = visitingHero ? [visitingHero.army, castle.garrison] : [castle.garrison];
    for (const arr of lists) {
      for (const s of arr) {
        if (!s || s.count <= 0 || s.upgraded) continue;
        const base = CREATURES[s.creatureId];
        if (!base || base.faction !== castle.faction) continue;
        if (!isDwellingTierUpgraded(castle, base.tier)) continue;
        count += 1;
        gold += getCreatureUpgradeCost(s.creatureId, s.count);
      }
    }
    return { count, gold };
  }, [castle, visitingHero]);

  const openRecruitModal = (cId: string) => {
    const max = getMaxRecruitable(cId);
    setRecruitQty(max > 0 ? max : 0);
    setRecruitModalCreatureId(cId);
  };

  const handleSlotClick = (zone: 'hero' | 'garrison', slot: number) => {
    if (!visitingHero || !canControl) return;
    const arr = zone === 'hero' ? visitingHero.army : castle.garrison;
    if (!selectedTransfer) {
      if (arr[slot]) setSelectedTransfer({ zone, slot });
      return;
    }
    onTransfer(castle.id, selectedTransfer.zone, selectedTransfer.slot, zone, slot);
    setSelectedTransfer(null);
  };

  const tradeRate = getMarketTradeRate(tradeFrom, tradeTo);
  const maxBatches =
    tradeFrom === tradeTo ? 0 : Math.floor(resources[tradeFrom] / tradeRate.give);

  const renderCostSummary = (cost: Partial<Resources>, multiplier = 1) => {
    const entries = RESOURCE_META.filter((r) => (cost[r.id] || 0) > 0);
    return (
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-nums text-[#E8D5B0]">
        {entries.map((r) => (
          <span key={r.id} className="inline-flex items-center gap-0.5">
            <ResourceIcon type={r.id} size={13} />
            {((cost[r.id] || 0) * multiplier).toLocaleString('pt-BR')}
          </span>
        ))}
      </div>
    );
  };

  const groupedBuildings = useMemo(() => {
    const groups: { label: string; ids: BuildingId[] }[] = [
      { label: 'Governo & Defesa', ids: [] },
      { label: 'Utilidade & Magia', ids: [] },
      { label: 'Covis de Criaturas (Tiers 1–7)', ids: [] },
    ];
    for (const bId of buildingIds) {
      // Collapse stacked upgrade chains into single slots (same pattern as Mage Guild)
      if (
        bId === 'city_hall' ||
        bId === 'capitol' ||
        bId === 'citadel' ||
        bId === 'castle' ||
        bId === 'mage_guild_2' ||
        bId === 'mage_guild_3' ||
        bId === 'mage_guild_4' ||
        bId === 'mage_guild_5'
      ) {
        continue;
      }
      // Library is exclusive to Tower (arcane)
      if (bId === 'library' && castle.faction !== 'arcane') {
        continue;
      }
      const cat = buildingsDef[bId].category;
      if (cat === 'civic' || cat === 'defense') groups[0].ids.push(bId);
      else if (cat === 'utility') groups[1].ids.push(bId);
      else groups[2].ids.push(bId);
    }
    return groups;
  }, [buildingIds, buildingsDef, castle.faction]);

  const heroWisdomLevel =
    visitingHero?.secondarySkills.find((s) => s.id === 'wisdom')?.level || 0;

  // Town Panorama building hotspots placed naturally across the painted castle artwork
  const hotspots: {
    id: string;
    label: string;
    sub: string;
    built: boolean;
    left: string;
    top: string;
    onClick: () => void;
  }[] = [
    {
      id: 'hall',
      label: hallLabel,
      sub: `${dailyIncome.toLocaleString('pt-BR')} Ouro/d`,
      built: true,
      left: '16%',
      top: '26%',
      onClick: () => setTab('build'),
    },
    {
      id: 'fort',
      label: fortLabel,
      sub: castle.buildings.includes('castle')
        ? '3 Torres · +100%'
        : castle.buildings.includes('citadel')
        ? '1 Torre · +50%'
        : castle.buildings.includes('fort')
        ? 'Muralha'
        : 'Sem muralha',
      built: castle.buildings.includes('fort'),
      left: '50%',
      top: '18%',
      onClick: () => setTab('build'),
    },
    {
      id: 'guild',
      label: guildLevel > 0 ? `Guilda Nv.${guildLevel}` : 'Guilda dos Magos',
      sub: guildLevel > 0 ? `${castle.guildSpells.length} magias` : 'Não construída',
      built: guildLevel > 0,
      left: '80%',
      top: '24%',
      onClick: () => setTab('guild'),
    },
    {
      id: 'tavern',
      label: 'Taverna',
      sub: hasTavern ? `${castle.tavernHeroPool.length} heróis` : 'Não construída',
      built: hasTavern,
      left: '13%',
      top: '56%',
      onClick: () => setTab('tavern'),
    },
    {
      id: 'market',
      label: 'Mercado',
      sub: hasMarket ? 'Troca de recursos' : 'Não construído',
      built: hasMarket,
      left: '34%',
      top: '60%',
      onClick: () => setTab('market'),
    },
    {
      id: 'silo',
      label: 'Silo de Recursos',
      sub: hasSilo
        ? `+${factionMeta.siloAmount} ${RESOURCE_META.find((r) => r.id === factionMeta.siloResource)?.short}/d`
        : 'Não construído',
      built: hasSilo,
      left: '65%',
      top: '59%',
      onClick: () => setTab('build'),
    },
    {
      id: 'blacksmith',
      label: 'Ferreiro',
      sub: hasBlacksmith ? 'Máq. de Guerra' : 'Não construído',
      built: hasBlacksmith,
      left: '86%',
      top: '55%',
      onClick: () => setTab('blacksmith'),
    },
  ];

  const modalUpgraded = recruitModalCreatureId ? isCreatureUpgraded(recruitModalCreatureId) : false;
  const modalCreature = recruitModalCreatureId
    ? getCreatureEffectiveDef(recruitModalCreatureId, modalUpgraded)
    : null;
  const modalMax = recruitModalCreatureId ? getMaxRecruitable(recruitModalCreatureId) : 0;
  const modalAvail = recruitModalCreatureId
    ? castle.availableRecruits[recruitModalCreatureId] || 0
    : 0;

  const totalGarrisonTroops = castle.garrison.reduce((acc, s) => acc + (s?.count || 0), 0);
  const totalHeroTroops = visitingHero
    ? visitingHero.army.reduce((acc, s) => acc + (s?.count || 0), 0)
    : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-1.5 sm:p-3">
      <div className="relative w-full max-w-7xl h-[96vh] homm-frame-border homm-panel flex flex-col overflow-hidden">
        {/* Interactive HoMM3 Town Panorama Stage (expands to fill the city view) */}
        <div className="relative flex-1 min-h-[260px] w-full bg-[#120C07] overflow-hidden border-b-2 border-[#8C6D2E]">
          {!imgError ? (
            <img
              src={factionMeta.townBackdrop}
              alt={castle.name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              style={factionMeta.townBackdropFilter ? { filter: factionMeta.townBackdropFilter } : undefined}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-r from-[#261A0F] via-[#3A2716] to-[#261A0F]" />
          )}
          {factionMeta.townTintOverlay && (
            <div
              className="absolute inset-0 pointer-events-none mix-blend-color"
              style={{ backgroundColor: factionMeta.townTintOverlay }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#1A120B] via-black/15 to-black/35 pointer-events-none" />

          {/* Town Title Top-Left */}
          <div className="absolute top-3 left-4 z-10 pointer-events-none">
            <div className="text-[11px] font-medium text-[#F5D677] homm-text-shadow">
              {factionMeta.name} · {fortLabel} · {dailyIncome.toLocaleString('pt-BR')} Ouro/dia
            </div>
            <h2 className="text-xl sm:text-2xl font-display font-bold text-[#FFF5DC] homm-text-shadow leading-tight">
              {castle.name}
            </h2>
          </div>

          {/* Town Switcher & Exit Controls Top-Right */}
          <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
            {canSwitchCity && ownedCastles && onSwitchCastle && (
              <div className="relative flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => switchByOffset(-1)}
                  className="homm-btn p-1.5 cursor-pointer"
                  title="Cidade anterior"
                  aria-label="Cidade anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSwitcherOpen((v) => !v)}
                  className={`homm-btn px-2.5 py-1.5 text-xs font-display flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    switcherOpen ? 'border-[#F4CE52]' : ''
                  }`}
                  title="Trocar entre suas cidades"
                >
                  <CastleIcon className="w-3.5 h-3.5 text-[#F4CE52] shrink-0" />
                  <span>
                    {currentCastleIdx + 1}/{ownedCastles.length}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${switcherOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => switchByOffset(1)}
                  className="homm-btn p-1.5 cursor-pointer"
                  title="Próxima cidade"
                  aria-label="Próxima cidade"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                {switcherOpen && (
                  <div className="absolute right-0 top-full mt-1.5 w-60 max-h-56 overflow-y-auto homm-panel border-2 border-[#D4AF37] shadow-2xl p-1.5 space-y-1 z-30">
                    <div className="text-[10px] font-display text-[#E5C25C] px-1 pb-1 border-b border-[#6E5225]/60">
                      Suas Cidades ({ownedCastles.length})
                    </div>
                    {ownedCastles.map((c) => {
                      const isCurrent = c.id === castle.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSwitcherOpen(false);
                            onSwitchCastle(c.id);
                          }}
                          className={`w-full p-2 flex items-center gap-2 text-left homm-slot cursor-pointer ${
                            isCurrent ? 'homm-slot-selected' : 'hover:border-[#F0CE68]'
                          }`}
                        >
                          <CastleIcon className="w-4 h-4 text-[#F0CE68] shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-display font-bold text-[#FFF2CE] truncate">
                              {c.name}
                            </div>
                            <div className="text-[10px] text-[#C8B288] truncate">
                              {FACTIONS[c.faction].name} · {getCastleDailyIncome(c).toLocaleString('pt-BR')} Ouro/dia
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="homm-btn px-3 py-1.5 text-xs font-display font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <X className="w-4 h-4" />
              Sair
            </button>
          </div>

          {/* Interactive Clickable Building Hotspots on Panorama */}
          {hotspots.map((spot) => (
            <button
              key={spot.id}
              type="button"
              onClick={spot.onClick}
              style={{ left: spot.left, top: spot.top }}
              className={`absolute z-10 -translate-x-1/2 -translate-y-1/2 px-2 py-1 text-left transition-transform hover:scale-105 cursor-pointer border shadow-lg ${
                spot.built
                  ? 'bg-[#1A120B]/85 border-[#E5C25C] hover:bg-[#2E2012]'
                  : 'bg-[#0F0A06]/70 border-[#6E5631]/70 opacity-75 hover:opacity-100'
              }`}
              title={`Abrir ${spot.label}`}
            >
              <div className="flex items-center gap-1 whitespace-nowrap">
                <span
                  className={`inline-block w-1.5 h-1.5 rounded-full ${
                    spot.built ? 'bg-emerald-400' : 'bg-[#7A6340]'
                  }`}
                />
                <span className="text-[10px] sm:text-[11px] font-display font-bold text-[#FFF2CE]">
                  {spot.label}
                </span>
              </div>
              <div className="text-[9px] font-mono-nums text-[#D8C190] leading-none mt-0.5 whitespace-nowrap">
                {spot.sub}
              </div>
            </button>
          ))}

          {/* Quick-Recruit Dwelling Crest Strip along bottom horizon of Panorama */}
          <div className="absolute bottom-2 left-3 right-3 z-10 flex items-center justify-center gap-1.5 flex-wrap">
            {factionCreatures.map((cId, idx) => {
              const dwellingId = `dwelling_${idx + 1}` as BuildingId;
              const isBuilt = castle.buildings.includes(dwellingId);
              const isUpgraded = isDwellingTierUpgraded(castle, idx + 1);
              const effDef = getCreatureEffectiveDef(cId, isUpgraded);
              const avail = castle.availableRecruits[cId] || 0;
              return (
                <button
                  key={cId}
                  type="button"
                  onClick={() => (isBuilt ? openRecruitModal(cId) : setTab('build'))}
                  title={
                    isBuilt
                      ? `${effDef.name}${isUpgraded ? ' ★' : ''} — ${avail} disponíveis (clique para recrutar)`
                      : `Construa o covil de ${CREATURES[cId].name}`
                  }
                  className={`relative flex items-center gap-1 px-1.5 py-0.5 border text-[10px] cursor-pointer transition-colors ${
                    isUpgraded
                      ? 'bg-[#2B1F09]/95 border-[#F5D677] shadow-[0_0_8px_rgba(245,214,119,0.4)] hover:bg-[#3D2C0F] text-[#FFF3C4]'
                      : isBuilt
                      ? 'bg-[#1D130B]/90 border-[#D4AF37] hover:bg-[#352414] text-[#FFF2CE]'
                      : 'bg-[#0F0A06]/75 border-[#5A462A] opacity-60 hover:opacity-100 text-[#B8A17A]'
                  }`}
                >
                  <CreatureArt creatureId={cId} size={20} />
                  <span className="font-mono-nums font-bold">
                    {isBuilt ? avail : `T${idx + 1}`}
                  </span>
                  {isUpgraded && (
                    <Star className="w-2.5 h-2.5 text-[#F5D677] fill-[#F5D677]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Navigation Tabs Strip */}
        <div className="px-3 py-2 bg-[#17100A] border-b border-[#6E5225] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['recruit', 'Recrutar', Users],
                ['build', `Construir (${castle.builtToday ? 'Feito' : 'Livre'})`, Hammer],
                ['tavern', 'Taverna', Beer],
                ['market', 'Mercado', Scale],
                ['guild', `Guilda Nv.${guildLevel}`, Sparkles],
                ['blacksmith', 'Ferreiro', Wrench],
              ] as [TownTab, string, React.FC<{ className?: string }>][]
            ).map(([tId, label, Icon]) => (
              <button
                key={tId}
                type="button"
                onClick={() => setTab(tId)}
                className={`px-3 py-1.5 text-xs font-display font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  tab === tId ? 'homm-btn-gold' : 'homm-btn'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          {hasSilo && (
            <div className="text-[11px] font-mono-nums text-[#E8D5B0] flex items-center gap-1.5">
              <span>Silo ativo:</span>
              <span className="inline-flex items-center gap-0.5 text-[#F5D677] font-bold">
                +{factionMeta.siloAmount}
                <ResourceIcon type={factionMeta.siloResource} size={13} />
                /dia
              </span>
            </div>
          )}
        </div>

        {/* Floating Building Overlay Modal (opens above the city panorama with X close button) */}
        {tab && tab !== 'guild' && (
          <div
            onClick={() => setTab(null)}
            className="absolute inset-0 z-40 bg-black/68 backdrop-blur-[1.5px] flex items-center justify-center p-2 sm:p-5"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-5xl max-h-[88%] homm-frame-border homm-panel flex flex-col overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.92)]"
            >
              {/* Modal Header with Building Name & Top-Right X Close Button */}
              <div className="px-4 py-2.5 bg-gradient-to-b from-[#2E1F11] to-[#1A1109] border-b-2 border-[#8C6D2E] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  {tab === 'recruit' && <Users className="w-4 h-4 text-[#F5D677] shrink-0" />}
                  {tab === 'build' && <Hammer className="w-4 h-4 text-[#F5D677] shrink-0" />}
                  {tab === 'tavern' && <Beer className="w-4 h-4 text-[#F5D677] shrink-0" />}
                  {tab === 'market' && <Scale className="w-4 h-4 text-[#F5D677] shrink-0" />}
                  {tab === 'blacksmith' && <Wrench className="w-4 h-4 text-[#F5D677] shrink-0" />}
                  <h3 className="font-display font-bold text-sm sm:text-base text-[#FFF2CE] truncate">
                    {tab === 'recruit'
                      ? `Recrutamento — ${castle.name}`
                      : tab === 'build'
                      ? `Construções — ${castle.name}`
                      : tab === 'tavern'
                      ? `Taverna — ${castle.name}`
                      : tab === 'market'
                      ? `Mercado — ${castle.name}`
                      : `Ferreiro — ${castle.name}`}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setTab(null)}
                  className="homm-btn w-8 h-8 flex items-center justify-center cursor-pointer shrink-0 hover:border-[#F8D978]"
                  title="Fechar construção"
                  aria-label="Fechar construção"
                >
                  <X className="w-4 h-4 text-[#FFE69A]" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 sm:p-4 bg-[#1F150C]">
          {/* RECRUIT (ALL 7 TIERS) */}
          {tab === 'recruit' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {factionCreatures.map((cId, idx) => {
                const tier = idx + 1;
                const dwellingId = `dwelling_${tier}` as BuildingId;
                const isBuilt = castle.buildings.includes(dwellingId);
                const isUpgraded = isBuilt && isDwellingTierUpgraded(castle, tier);
                const def = getCreatureEffectiveDef(cId, isUpgraded);
                const avail = castle.availableRecruits[cId] || 0;
                const maxRecruitable = getMaxRecruitable(cId);
                const upgradeCost = getDwellingUpgradeCost(castle.faction, tier);
                const canUpgradeDwelling =
                  canControl && isBuilt && !isUpgraded && !castle.builtToday && canAfford(resources, upgradeCost);

                return (
                  <div
                    key={cId}
                    className={`homm-inset p-3 flex flex-col justify-between gap-2.5 ${
                      isUpgraded
                        ? 'border-[#F5D677] bg-[#241B0D] shadow-[inset_0_0_16px_rgba(245,214,119,0.12)]'
                        : isBuilt
                        ? 'hover:border-[#D4AF37]'
                        : 'opacity-60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => (isBuilt ? openRecruitModal(cId) : setTab('build'))}
                      className="flex items-start gap-2.5 text-left w-full cursor-pointer"
                    >
                      <div
                        className={`homm-slot w-14 h-14 flex items-center justify-center shrink-0 relative ${
                          isUpgraded ? 'border-[#F5D677] shadow-[0_0_10px_rgba(245,214,119,0.35)]' : ''
                        }`}
                      >
                        <CreatureArt creatureId={cId} size={46} />
                        {isUpgraded && (
                          <Star className="w-3.5 h-3.5 text-[#F5D677] fill-[#F5D677] absolute top-0.5 right-0.5 drop-shadow" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <h4
                            className={`font-display font-bold text-xs truncate ${
                              isUpgraded ? 'text-[#FFE28A]' : 'text-[#F8E7BD]'
                            }`}
                          >
                            {def.name}
                          </h4>
                          <span className="text-[11px] font-mono-nums text-[#E5C25C] shrink-0">
                            Nv.{def.tier}
                          </span>
                        </div>
                        <p className="text-[10px] font-mono-nums text-[#C9B38A] mt-0.5">
                          ATQ {def.attack} · DEF {def.defense} · {def.minDamage}-{def.maxDamage} · PV {def.hp} · VEL {def.speed}
                        </p>
                        <div className="mt-1.5">{renderCostSummary(def.cost)}</div>
                      </div>
                    </button>

                    <div className="space-y-1.5 pt-2 border-t border-[#4B391C]">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-mono-nums text-[#E2CE9F]">
                          {isBuilt ? `Disp: ${avail}` : 'Construa o covil'}
                        </span>
                        {isBuilt && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!canControl || avail < 1}
                              onClick={() => openRecruitModal(cId)}
                              className="homm-btn px-2 py-1 text-[11px] whitespace-nowrap cursor-pointer"
                            >
                              Escolher
                            </button>
                            <button
                              type="button"
                              disabled={!canControl || maxRecruitable < 1}
                              onClick={() => onRecruit(castle.id, cId, maxRecruitable)}
                              className="homm-btn-gold px-2 py-1 text-[11px] whitespace-nowrap cursor-pointer"
                            >
                              Máx ({maxRecruitable})
                            </button>
                          </div>
                        )}
                      </div>
                      {isBuilt && !isUpgraded && (
                        <button
                          type="button"
                          disabled={!canUpgradeDwelling}
                          onClick={() => onUpgradeDwelling(castle.id, tier)}
                          className="homm-btn w-full py-1 px-2 text-[10.5px] flex items-center justify-between gap-1.5 cursor-pointer border-[#C9A238]/70 text-[#FFE28A]"
                          title={
                            castle.builtToday
                              ? 'Você já construiu ou evoluiu uma estrutura hoje neste castelo.'
                              : 'Evolui esta casinha para recrutar a versão aprimorada (+ATQ, +DEF, +Dano, +PV, +VEL e +1 tropa grátis). Consome a construção do dia.'
                          }
                        >
                          <span className="inline-flex items-center gap-1 font-display font-semibold">
                            <ArrowUpCircle className="w-3 h-3" />
                            {castle.builtToday ? 'Construído hoje' : 'Evoluir Casinha'}
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-mono-nums text-[#F5D677]">
                            <ResourceIcon type="gold" size={11} />
                            {upgradeCost.gold.toLocaleString('pt-BR')}
                          </span>
                        </button>
                      )}
                      {isUpgraded && (
                        <div className="text-[10px] font-display font-semibold text-[#F5D677] flex items-center gap-1">
                          <Star className="w-3 h-3 fill-[#F5D677]" />
                          Casinha Evoluída
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* BUILD (FULL TREE GROUPED) */}
          {tab === 'build' && (
            <div className="space-y-5">
              {castle.builtToday && (
                <div className="homm-inset px-4 py-2 text-xs text-amber-200 border-amber-700/60 bg-[#2B1D0E]">
                  Você já construiu ou evoluiu uma estrutura hoje em <strong>{castle.name}</strong>. Retorne amanhã para construir ou evoluir outra.
                </div>
              )}
              {groupedBuildings.map((group) => (
                <div key={group.label} className="space-y-2.5">
                  <h3 className="text-xs font-display font-bold text-[#F5D677] border-b border-[#6E5225] pb-1">
                    {group.label}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {group.ids.map((rawBId) => {
                      const stackChain: { ids: BuildingId[]; label: string; builtCount: number; maxLabel: string } | null =
                        rawBId === 'mage_guild'
                          ? {
                              ids: ['mage_guild', 'mage_guild_2', 'mage_guild_3', 'mage_guild_4', 'mage_guild_5'],
                              label: 'Guilda dos Magos',
                              builtCount: guildLevel,
                              maxLabel: 'Máxima (Nv.5)',
                            }
                          : rawBId === 'town_hall'
                          ? {
                              ids: ['town_hall', 'city_hall', 'capitol'],
                              label: 'Governo',
                              builtCount: hallLevel,
                              maxLabel: 'Capitólio',
                            }
                          : rawBId === 'fort'
                          ? {
                              ids: ['fort', 'citadel', 'castle'],
                              label: 'Fortificação',
                              builtCount: fortLevel,
                              maxLabel: 'Castelo',
                            }
                          : null;

                      const isStacked = Boolean(stackChain);
                      const nextChainId = stackChain
                        ? stackChain.ids.find((id) => !castle.buildings.includes(id))
                        : undefined;
                      const bId: BuildingId = stackChain
                        ? nextChainId || stackChain.ids[stackChain.ids.length - 1]
                        : rawBId;
                      const def = buildingsDef[bId];
                      const built = stackChain
                        ? !nextChainId
                        : castle.buildings.includes(bId);
                      const isDwelling = def.category === 'dwelling' && Boolean(def.creatureId);
                      const dwellingTier = isDwelling ? Number(bId.split('_')[1]) : 0;
                      const dwellingUpgraded = isDwelling && isDwellingTierUpgraded(castle, dwellingTier);
                      const baseCreature = def.creatureId ? CREATURES[def.creatureId] : null;
                      const evolvedCreature = def.creatureId
                        ? getCreatureEffectiveDef(def.creatureId, true)
                        : null;
                      const upgCost = isDwelling
                        ? getDwellingUpgradeCost(castle.faction, dwellingTier)
                        : null;
                      const canUpgradeNow =
                        canControl &&
                        built &&
                        !castle.builtToday &&
                        isDwelling &&
                        !dwellingUpgraded &&
                        Boolean(upgCost) &&
                        canAfford(resources, upgCost!);

                      const reqsMet =
                        !def.requires || def.requires.every((r) => castle.buildings.includes(r));
                      const affordable = canAfford(resources, def.cost);
                      const canBuildNow =
                        canControl && !built && !castle.builtToday && reqsMet && affordable;

                      return (
                        <div
                          key={bId}
                          className={`homm-inset p-3.5 flex flex-col justify-between gap-2.5 ${
                            dwellingUpgraded
                              ? 'border-[#F5D677] bg-[#211A0E]'
                              : built
                              ? 'border-emerald-700/70 bg-[#142316]'
                              : ''
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="font-display font-bold text-xs text-[#F8E7BD]">
                                {stackChain
                                  ? rawBId === 'mage_guild'
                                    ? `${stackChain.label} (${stackChain.builtCount}/${stackChain.ids.length})`
                                    : `${
                                        stackChain.builtCount > 0
                                          ? buildingsDef[stackChain.ids[stackChain.builtCount - 1]].name
                                          : buildingsDef[stackChain.ids[0]].name
                                      } (${stackChain.builtCount}/${stackChain.ids.length})`
                                  : def.name}
                              </h4>
                              <span
                                className={`text-[11px] font-medium flex items-center gap-1 shrink-0 ${
                                  dwellingUpgraded || (isStacked && built)
                                    ? 'text-[#F5D677]'
                                    : built
                                    ? 'text-emerald-400'
                                    : stackChain && stackChain.builtCount > 0
                                    ? 'text-[#7BC4FF]'
                                    : 'text-[#BBA57E]'
                                }`}
                              >
                                {stackChain ? (
                                  built ? (
                                    <>
                                      <Star className="w-3 h-3 fill-[#F5D677]" />
                                      {stackChain.maxLabel}
                                    </>
                                  ) : stackChain.builtCount > 0 ? (
                                    `Próx: ${
                                      rawBId === 'mage_guild'
                                        ? `Nv.${stackChain.builtCount + 1}`
                                        : def.name
                                    }`
                                  ) : (
                                    rawBId === 'mage_guild' ? 'Nv.1 disp.' : 'Disponível'
                                  )
                                ) : dwellingUpgraded ? (
                                  <>
                                    <Star className="w-3 h-3 fill-[#F5D677]" />
                                    Evoluída
                                  </>
                                ) : built ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    Construído
                                  </>
                                ) : (
                                  'Pendente'
                                )}
                              </span>
                            </div>
                            {stackChain && (
                              <div className="flex items-center gap-1 mt-1.5">
                                {stackChain.ids.map((cid, idx) => {
                                  const lv = idx + 1;
                                  return (
                                    <div
                                      key={cid}
                                      className={`h-1.5 flex-1 border ${
                                        stackChain.builtCount >= lv
                                          ? 'bg-[#7BC4FF] border-[#BAE6FD]'
                                          : stackChain.builtCount + 1 === lv
                                          ? 'bg-[#F5D677]/45 border-[#F5D677]'
                                          : 'bg-[#120C07] border-[#4B391C]'
                                      }`}
                                      title={buildingsDef[cid].name}
                                    />
                                  );
                                })}
                              </div>
                            )}
                            <p className="text-[11px] text-[#C8B288] mt-1">{def.description}</p>
                            {isDwelling && baseCreature && evolvedCreature && built && (
                              <div className="mt-2 p-2 bg-[#120C07]/75 border border-[#5E4722] flex items-center gap-2">
                                <CreatureArt creatureId={baseCreature.id} size={28} />
                                <div className="min-w-0 flex-1 text-[10px] leading-snug">
                                  <div className="font-display font-bold text-[#FFE28A] truncate">
                                    {dwellingUpgraded ? 'Ativa: ' : 'Evolui para: '}
                                    {evolvedCreature.name} ★
                                  </div>
                                  <div className="font-mono-nums text-[#C9B38A]">
                                    ATQ +{evolvedCreature.attack - baseCreature.attack} · DEF +
                                    {evolvedCreature.defense - baseCreature.defense} · PV +
                                    {evolvedCreature.hp - baseCreature.hp} · VEL +
                                    {evolvedCreature.speed - baseCreature.speed}
                                  </div>
                                </div>
                              </div>
                            )}
                            {!reqsMet && def.requires && (
                              <p className="text-[10px] text-amber-300 mt-1.5 flex items-center gap-1">
                                <Lock className="w-3 h-3 shrink-0" />
                                Requer: {def.requires.map((r) => buildingsDef[r].name).join(', ')}
                              </p>
                            )}
                          </div>

                          {!built && (
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#4B391C]">
                              {renderCostSummary(def.cost)}
                              <button
                                type="button"
                                disabled={!canBuildNow}
                                onClick={() => onBuild(castle.id, bId)}
                                className="homm-btn-gold px-3 py-1 text-[11px] whitespace-nowrap cursor-pointer shrink-0"
                              >
                                {stackChain && stackChain.builtCount > 0
                                  ? rawBId === 'mage_guild'
                                    ? `Evoluir Nv.${stackChain.builtCount + 1}`
                                    : `Evoluir: ${def.name}`
                                  : 'Construir'}
                              </button>
                            </div>
                          )}

                          {built && isDwelling && !dwellingUpgraded && upgCost && (
                            <div className="space-y-2 pt-2 border-t border-[#4B391C]">
                              <div className="flex items-center justify-between gap-2">
                                {renderCostSummary(upgCost)}
                                <button
                                  type="button"
                                  disabled={!canUpgradeNow}
                                  onClick={() => onUpgradeDwelling(castle.id, dwellingTier)}
                                  className="homm-btn-gold px-3 py-1 text-[11px] whitespace-nowrap cursor-pointer shrink-0 flex items-center gap-1"
                                >
                                  <ArrowUpCircle className="w-3.5 h-3.5" />
                                  Evoluir
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAVERN (HEROES + RUMORS) */}
          {tab === 'tavern' && (
            <div className="max-w-4xl mx-auto space-y-4">
              {!hasTavern ? (
                <div className="homm-inset p-6 text-center text-sm text-[#CBB58A]">
                  Construa a Taverna na aba <strong>Construir</strong> para recrutar heróis adicionais e ouvir boatos do reino.
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs mb-2 px-1">
                    <span className="text-[#CBB58A]">
                      Heróis em campo:{' '}
                      <strong
                        className={
                          fieldHeroCount >= maxFieldHeroes ? 'text-amber-300' : 'text-[#F6E2A2]'
                        }
                      >
                        {fieldHeroCount}/{maxFieldHeroes}
                      </strong>
                    </span>
                    {fieldHeroCount >= maxFieldHeroes && (
                      <span className="text-[10.5px] text-amber-300">
                        Limite em campo atingido — coloque um herói na guarnição para liberar vaga.
                      </span>
                    )}
                  </div>
                  {castle.tavernHeroPool.length === 0 ? (
                    <div className="homm-inset p-5 text-center text-sm text-[#CBB58A]">
                      Todos os heróis disponíveis já foram recrutados nesta cidade.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {castle.tavernHeroPool.map((cand, idx) => (
                        <div key={cand.name} className="homm-inset p-4 flex flex-col justify-between gap-3">
                          <div className="space-y-2.5">
                            <div className="flex items-start gap-3">
                              <HeroPortrait
                                portrait={cand.portrait}
                                name={cand.name}
                                sizeClass="w-16 h-16"
                              />
                              <div
                                className="homm-slot w-16 h-16 flex items-center justify-center shrink-0"
                                title="Aparência do cavaleiro no mapa"
                              >
                                <CreatureArt creatureId={cand.mountSkin || `hero_${cand.faction}`} size={54} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="font-display font-bold text-base text-[#F8E08A] truncate">
                                  {cand.name}
                                </div>
                                <div className="text-xs text-[#CBB58A]">
                                  {cand.heroClass} · Nível 1
                                </div>
                                <div className="text-[11px] text-[#E5C25C] mt-0.5">
                                  Especialidade: <strong>{cand.specialty}</strong>
                                </div>
                              </div>
                            </div>

                            <p className="text-[11px] text-[#C8B288] italic leading-relaxed">
                              "{cand.bio}"
                            </p>

                            <div className="grid grid-cols-4 gap-1 text-center text-[11px] font-mono-nums bg-[#120C07] border border-[#5A4220] p-1.5">
                              <div>
                                <span className="text-[#9E8A68] text-[9px] block">ATQ</span>
                                <strong className="text-[#FFF3CD]">{cand.attack}</strong>
                              </div>
                              <div>
                                <span className="text-[#9E8A68] text-[9px] block">DEF</span>
                                <strong className="text-[#FFF3CD]">{cand.defense}</strong>
                              </div>
                              <div>
                                <span className="text-[#9E8A68] text-[9px] block">POD</span>
                                <strong className="text-sky-300">{cand.spellPower}</strong>
                              </div>
                              <div>
                                <span className="text-[#9E8A68] text-[9px] block">CON</span>
                                <strong className="text-emerald-300">{cand.knowledge}</strong>
                              </div>
                            </div>

                            {cand.skills.length > 0 && (
                              <div className="text-[10.5px] text-[#D8C59B]">
                                <span className="text-[#9E8A68]">Habilidades: </span>
                                {cand.skills
                                  .map(
                                    (s) =>
                                      `${SECONDARY_SKILLS[s.id].name} (${SKILL_LEVEL_LABELS[s.level]})`
                                  )
                                  .join(' · ')}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={!canControl || resources.gold < 2500 || fieldHeroCount >= maxFieldHeroes}
                            onClick={() => onRecruitHero(castle.id, idx)}
                            className="homm-btn-gold w-full py-2 text-xs whitespace-nowrap cursor-pointer"
                          >
                            {fieldHeroCount >= maxFieldHeroes
                              ? `Limite de ${maxFieldHeroes} Heróis em Campo`
                              : 'Contratar Herói (2.500 Ouro)'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Rotating Tavern Rumor Parchment */}
                  <div className="homm-parchment p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <MessageSquareQuote className="w-5 h-5 text-[#6E4014] shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-display font-bold text-[#3B2310]">
                          Boatos da Taverna
                        </div>
                        <p className="text-xs text-[#4D341C] mt-0.5 leading-relaxed">
                          {TAVERN_RUMORS[rumorIdx % TAVERN_RUMORS.length]}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRumorIdx((i) => (i + 1) % TAVERN_RUMORS.length)}
                      className="homm-btn px-3 py-1.5 text-[11px] whitespace-nowrap cursor-pointer shrink-0"
                    >
                      Ouvir outro boato
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* MARKETPLACE */}
          {tab === 'market' && (
            <div className="max-w-2xl mx-auto">
              {!hasMarket ? (
                <div className="homm-inset p-6 text-center text-sm text-[#CBB58A]">
                  Construa o Mercado na aba <strong>Construir</strong> para trocar recursos entre si.
                </div>
              ) : (
                <div className="homm-inset p-5 space-y-4">
                  <div className="text-sm font-display font-bold text-[#F5D677]">
                    Mercado Real — Troca de Recursos
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-[#CBB58A] mb-1.5">Você entrega</label>
                      <select
                        value={tradeFrom}
                        onChange={(e) => setTradeFrom(e.target.value as ResourceType)}
                        className="w-full bg-[#120C07] border border-[#7A5C28] px-3 py-2 text-xs text-[#F4E7C8]"
                      >
                        {RESOURCE_META.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.label} (possui {resources[r.id].toLocaleString('pt-BR')})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-[#CBB58A] mb-1.5">Você recebe</label>
                      <select
                        value={tradeTo}
                        onChange={(e) => setTradeTo(e.target.value as ResourceType)}
                        className="w-full bg-[#120C07] border border-[#7A5C28] px-3 py-2 text-xs text-[#F4E7C8]"
                      >
                        {RESOURCE_META.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.label} (possui {resources[r.id].toLocaleString('pt-BR')})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#4B391C] text-xs">
                    <span className="font-mono-nums text-[#E8D5B0]">
                      Taxa: {tradeRate.give} {RESOURCE_META.find((r) => r.id === tradeFrom)?.label} →{' '}
                      {tradeRate.receive} {RESOURCE_META.find((r) => r.id === tradeTo)?.label}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!canControl || tradeFrom === tradeTo || maxBatches < 1}
                        onClick={() => onTradeMarket(castle.id, tradeFrom, tradeTo, 1)}
                        className="homm-btn-gold px-3 py-1.5 text-xs whitespace-nowrap cursor-pointer"
                      >
                        Trocar ×1
                      </button>
                      <button
                        type="button"
                        disabled={!canControl || tradeFrom === tradeTo || maxBatches < 5}
                        onClick={() => onTradeMarket(castle.id, tradeFrom, tradeTo, 5)}
                        className="homm-btn px-3 py-1.5 text-xs whitespace-nowrap cursor-pointer"
                      >
                        ×5
                      </button>
                      <button
                        type="button"
                        disabled={!canControl || tradeFrom === tradeTo || maxBatches < 1}
                        onClick={() => onTradeMarket(castle.id, tradeFrom, tradeTo, maxBatches)}
                        className="homm-btn px-3 py-1.5 text-xs whitespace-nowrap cursor-pointer"
                      >
                        Máx ({maxBatches})
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* BLACKSMITH (WAR MACHINES) */}
          {tab === 'blacksmith' && (
            <div className="max-w-4xl mx-auto space-y-4">
              {!hasBlacksmith ? (
                <div className="homm-inset p-6 text-center text-sm text-[#CBB58A]">
                  Construa o <strong>Ferreiro</strong> na aba <strong>Construir</strong> para forjar e adquirir Máquinas de Guerra (Balista, Carroça de Munição e Tenda de Primeiros Socorros).
                </div>
              ) : (
                <>
                  {!visitingHero && (
                    <div className="homm-inset p-3 text-xs text-amber-200 border-amber-700/60">
                      Traga um herói até a porta de {castle.name} para equipar Máquinas de Guerra no Ferreiro.
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {(['ballista', 'ammo_cart', 'first_aid_tent'] as WarMachineId[]).map((wmId) => {
                      const wm = WAR_MACHINES[wmId];
                      const owned = Boolean(visitingHero?.warMachines.includes(wmId));
                      const canBuy =
                        canControl && Boolean(visitingHero) && !owned && resources.gold >= wm.cost;

                      return (
                        <div
                          key={wmId}
                          className={`homm-inset p-4 flex flex-col justify-between gap-3 ${
                            owned ? 'border-emerald-700/70 bg-[#142316]' : ''
                          }`}
                        >
                          <div className="space-y-2.5 text-center">
                            <div className="homm-slot w-16 h-16 mx-auto flex items-center justify-center">
                              <WarMachineEmblem id={wmId} />
                            </div>
                            <h4 className="font-display font-bold text-sm text-[#F8E08A]">
                              {wm.name}
                            </h4>
                            <p className="text-[11px] text-[#C8B288] leading-relaxed">
                              {wm.description}
                            </p>
                          </div>

                          <div className="pt-2 border-t border-[#4B391C] space-y-2">
                            <div className="flex items-center justify-center gap-1 text-xs font-mono-nums text-[#F5D677]">
                              <ResourceIcon type="gold" size={14} />
                              {wm.cost.toLocaleString('pt-BR')} Ouro
                            </div>
                            <button
                              type="button"
                              disabled={!canBuy}
                              onClick={() => onBuyWarMachine(castle.id, wmId)}
                              className={`${
                                owned ? 'homm-btn' : 'homm-btn-gold'
                              } w-full py-2 text-xs whitespace-nowrap cursor-pointer`}
                            >
                              {owned ? 'Já Equipada' : 'Comprar Máquina'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
              </div>
            </div>
          </div>
        )}

        {/* MAGE GUILD (Unified Paginated Ancient Spellbook Overlay) */}
        {tab === 'guild' && (() => {
          const allAdvAtGuild = ADVENTURE_SPELLS.filter((sp) =>
            (castle.guildAdventureSpells || []).includes(sp.id)
          );

          const renderGuildLevelPage = (lvl: 1 | 2 | 3 | 4 | 5) => {
            const builtLvl = guildLevel >= lvl;
            const spellsAtLvl = castle.guildSpells.filter((id) => SPELLS[id]?.level === lvl);
            const advSpellsAtLvl = allAdvAtGuild.filter((sp) => sp.level === lvl);
            const quotaAtLvl = GUILD_SPELL_QUOTA[lvl] + (hasLibrary ? 1 : 0);
            const totalRolledAtLvl = spellsAtLvl.length + advSpellsAtLvl.length;
            const wisdomReq = lvl === 3 ? 1 : lvl === 4 ? 2 : lvl === 5 ? 3 : 0;
            const wisdomLabel =
              lvl === 3
                ? 'Sabedoria Básica'
                : lvl === 4
                ? 'Sabedoria Avançada'
                : lvl === 5
                ? 'Sabedoria Mestre'
                : 'Sem exigência';

            if (!builtLvl) {
              return (
                <div className="h-full flex flex-col items-center justify-center text-center p-4 space-y-2">
                  <Lock className="w-7 h-7 text-[#6A4620]" />
                  <p className="text-xs font-display font-bold text-[#2B1708]">
                    Círculo Nível {lvl} Selado
                  </p>
                  <p className="text-[11px] text-[#4E3114] leading-relaxed">
                    Construa a <strong>Guilda dos Magos Nível {lvl}</strong> em <strong>Construir</strong> para revelar estes feitiços.
                  </p>
                </div>
              );
            }

            return (
              <div className="h-full flex flex-col justify-between gap-2">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-[#5A3A1B] mb-2">
                    <span className="font-mono-nums font-bold">
                      {totalRolledAtLvl}/{quotaAtLvl} feitiços{hasLibrary ? ' · Biblioteca' : ''}
                    </span>
                    <span className="italic">{wisdomLabel}</span>
                  </div>

                  {spellsAtLvl.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {spellsAtLvl.map((spId) => {
                        const sp = SPELLS[spId];
                        const heroKnows = visitingHero?.spells.includes(spId);
                        const powerForPreview = visitingHero?.spellPower ?? 1;
                        const effect = getSpellEffectInfo(spId, powerForPreview);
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
                            title={`${sp.name} — ${sp.description}`}
                            className="p-2 rounded-xs border border-[#8C642D]/75 bg-[#FBF1DA]/85 flex flex-col items-center text-center shadow-[0_1px_4px_rgba(40,22,8,0.14)]"
                          >
                            <div className="relative mb-1">
                              <SpellIcon spellId={spId} name={sp.name} size={46} className="shadow" />
                              <span className="absolute -top-1 -right-2 px-1 py-0.5 leading-none font-mono-nums text-[8.5px] font-bold bg-[#14233C] text-[#9ED4FF] border border-[#5A86C8] rounded-xs">
                                {sp.manaCost} MP
                              </span>
                            </div>
                            <div className="font-display font-bold text-[10.5px] text-[#2D1A0B] leading-tight line-clamp-1">
                              {sp.name}
                            </div>
                            <span
                              className={`mt-0.5 px-1.5 py-0.5 text-[8.5px] font-mono-nums font-bold border rounded-xs leading-none ${toneClass}`}
                            >
                              {effect.label}
                            </span>
                            {visitingHero && (
                              <div
                                className={`text-[8.5px] font-semibold mt-0.5 leading-none ${
                                  heroKnows
                                    ? 'text-[#1F5A18]'
                                    : heroWisdomLevel < wisdomReq
                                    ? 'text-[#8B3B0E]'
                                    : 'text-[#1B4A7E]'
                                }`}
                              >
                                {heroKnows
                                  ? 'Aprendida'
                                  : heroWisdomLevel < wisdomReq
                                  ? 'Sabedoria insuf.'
                                  : 'Copiável'}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[11px] italic text-[#5C3E1F]">
                      Nenhum pergaminho de combate registrado neste círculo.
                    </p>
                  )}
                </div>

                {advSpellsAtLvl.length > 0 && (
                  <div className="pt-1.5 border-t border-[#5A3A1B]/35 space-y-1">
                    <div className="text-[9.5px] font-display font-bold text-[#174272] uppercase tracking-wider">
                      Aventura (Mapa)
                    </div>
                    {advSpellsAtLvl.map((adv) => {
                      const knowsAdv = Boolean(visitingHero?.adventureSpells?.includes(adv.id));
                      return (
                        <div
                          key={adv.id}
                          className="p-1.5 rounded-xs bg-[#D8E7F5]/85 border border-[#4A72A2]/75 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <span className="font-display font-bold text-[10.5px] text-[#143052]">
                              {adv.name}{' '}
                              <span className="text-[9px] font-mono-nums text-[#1F518A]">
                                ({adv.manaCost} MP)
                              </span>
                            </span>
                          </div>
                          {visitingHero && (
                            <span
                              className={`shrink-0 text-[8.5px] font-bold px-1.5 py-0.5 rounded-xs ${
                                knowsAdv
                                  ? 'bg-[#1D5B2B] text-[#DCFCE7]'
                                  : heroWisdomLevel < wisdomReq
                                  ? 'bg-[#7A3412] text-[#FFEDD5]'
                                  : 'bg-[#1E4473] text-[#DBEAFE]'
                              }`}
                            >
                              {knowsAdv
                                ? 'Aprendida'
                                : heroWisdomLevel < wisdomReq
                                ? 'Sabedoria'
                                : 'Copiável'}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          };

          const guildPages = [
            { title: 'Círculo I', footer: 'Página 1 · Nível I', node: renderGuildLevelPage(1) },
            { title: 'Círculo II', footer: 'Página 2 · Nível II', node: renderGuildLevelPage(2) },
            { title: 'Círculo III', footer: 'Página 3 · Nível III', node: renderGuildLevelPage(3) },
            { title: 'Círculo IV', footer: 'Página 4 · Nível IV', node: renderGuildLevelPage(4) },
            { title: 'Círculo V', footer: 'Página 5 · Nível V', node: renderGuildLevelPage(5) },
            {
              title: 'Magias de Aventura',
              footer: 'Página 6 · Mapa',
              node:
                allAdvAtGuild.length > 0 ? (
                  <div className="space-y-2">
                    {allAdvAtGuild.slice(0, 4).map((adv) => {
                      const knowsAdv = Boolean(visitingHero?.adventureSpells?.includes(adv.id));
                      return (
                        <div
                          key={adv.id}
                          className="p-2 rounded-xs bg-[#D8E7F5]/85 border border-[#4A72A2]/75"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-xs text-[#143052]">
                              {adv.name}
                            </span>
                            <span className="text-[9.5px] font-mono-nums font-bold px-1.5 py-0.5 bg-[#163052] text-[#9ED4FF]">
                              Nv.{adv.level} · {adv.manaCost} MP
                            </span>
                          </div>
                          <p className="text-[10px] text-[#284466] mt-0.5 leading-snug">
                            {adv.description}
                          </p>
                          {visitingHero && (
                            <div className="text-[9px] font-semibold mt-0.5 text-[#1B4A7E]">
                              {knowsAdv ? 'Aprendida pelo herói visitante' : 'Copiada ao visitar com Sabedoria suficiente'}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center p-4 space-y-2">
                    <BookOpen className="w-7 h-7 text-[#6A4620]" />
                    <p className="text-[11px] italic text-[#4E3114] leading-relaxed">
                      {guildLevel === 0
                        ? 'Construa a Guilda dos Magos para inscrever feitiços de mapa nesta página.'
                        : 'Nenhuma magia de aventura foi sorteada nesta cidade ainda.'}
                    </p>
                  </div>
                ),
            },
          ];

          const totalSpreads = Math.ceil(guildPages.length / 2);
          const safeSpread = Math.min(guildSpread, totalSpreads - 1);
          const leftPage = guildPages[safeSpread * 2];
          const rightPage = guildPages[safeSpread * 2 + 1];

          return (
            <AncientSpellbookShell
              isModal
              zIndexClass="z-[60]"
              onClose={() => {
                setTab(null);
                setGuildSpread(0);
              }}
              leftTitle={`Guilda Nv.${guildLevel} — ${leftPage.title}`}
              leftMeta={hasLibrary ? 'Biblioteca (+1/nv)' : undefined}
              rightTitle={
                visitingHero && safeSpread === 0
                  ? `${rightPage.title} · ${visitingHero.name} (Sab. ${heroWisdomLevel})`
                  : rightPage.title
              }
              leftPageFooter={leftPage.footer}
              rightPageFooter={rightPage.footer}
              onPrevPage={() => setGuildSpread((s) => Math.max(0, s - 1))}
              onNextPage={() => setGuildSpread((s) => Math.min(totalSpreads - 1, s + 1))}
              canPrevPage={safeSpread > 0}
              canNextPage={safeSpread < totalSpreads - 1}
              spreadLabel={`Folha ${safeSpread + 1}/${totalSpreads}`}
              leftContent={leftPage.node}
              rightContent={rightPage.node}
            />
          );
        })()}

        {/* Compact Collapsible Garrison & Visiting Hero Dock */}
        <div className="bg-[#1B120B] border-t-2 border-[#8C6D2E] shrink-0">
          <div className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] text-[#C9B38A]">
            <button
              type="button"
              onClick={() => setGarrisonOpen((v) => !v)}
              className="flex items-center gap-2 min-w-0 cursor-pointer hover:text-[#FFF2CE] transition-colors"
            >
              <span className="font-display font-semibold text-[#F0D379] flex items-center gap-1.5 whitespace-nowrap">
                <CastleIcon className="w-3.5 h-3.5" />
                Guarnição
              </span>
              <span className="font-mono-nums text-[#D8C59B] whitespace-nowrap">
                ({totalGarrisonTroops})
              </span>
              {visitingHero && (
                <>
                  <span className="text-[#6E5225]">·</span>
                  <span className="flex items-center gap-1.5 min-w-0 truncate">
                    <HeroPortrait
                      portrait={visitingHero.portrait}
                      name={visitingHero.name}
                      sizeClass="w-5 h-5"
                    />
                    <span className="truncate text-[#EED9A8] font-medium">
                      {visitingHero.name}
                    </span>
                    <span className="font-mono-nums text-[#F5D677] shrink-0">
                      ({totalHeroTroops})
                    </span>
                  </span>
                </>
              )}
              {garrisonHero && (
                <>
                  <span className="text-[#6E5225]">·</span>
                  <span className="flex items-center gap-1 min-w-0 truncate" title={`Dentro da guarnição: ${garrisonHero.name}`}>
                    <HeroPortrait
                      portrait={garrisonHero.portrait}
                      name={garrisonHero.name}
                      sizeClass="w-5 h-5"
                    />
                    <span className="truncate text-[#CBB58A]">
                      {garrisonHero.name}
                    </span>
                    <span className="text-[9.5px] text-amber-300 shrink-0">(Dentro)</span>
                  </span>
                </>
              )}
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              {canControl && visitingHero && garrisonHero && onExchangeWithGarrisonHero && (
                <button
                  type="button"
                  onClick={onExchangeWithGarrisonHero}
                  className="homm-btn-gold px-2 py-0.5 text-[10.5px] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  title="Trocar tropas, artefatos e magias entre o herói visitante e o herói da guarnição"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Trocar / Magias
                </button>
              )}
              {canControl && visitingHero && onMoveHeroToGarrison && (
                <button
                  type="button"
                  onClick={() => onMoveHeroToGarrison(castle.id)}
                  className="homm-btn px-2 py-0.5 text-[10.5px] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  title={
                    garrisonHero
                      ? `Colocar ${visitingHero.name} dentro da guarnição e trazer ${garrisonHero.name} para o portão`
                      : `Mover ${visitingHero.name} para dentro da guarnição, liberando o portão para outro herói`
                  }
                >
                  <LogIn className="w-3.5 h-3.5 text-[#E5C25C]" />
                  {garrisonHero ? 'Trocar Posição' : 'Entrar na Cidade'}
                </button>
              )}
              {canControl && garrisonHero && !visitingHero && onMoveHeroOutOfGarrison && (
                <button
                  type="button"
                  disabled={fieldHeroCount >= maxFieldHeroes}
                  onClick={() => onMoveHeroOutOfGarrison(castle.id)}
                  className="homm-btn px-2 py-0.5 text-[10.5px] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  title={
                    fieldHeroCount >= maxFieldHeroes
                      ? `Limite de ${maxFieldHeroes} heróis em campo atingido`
                      : `Trazer ${garrisonHero.name} de volta para o portão da cidade`
                  }
                >
                  <LogOut className="w-3.5 h-3.5 text-emerald-300" />
                  Sair p/ Portão
                </button>
              )}
              {upgradableTotal.count > 0 && (
                <button
                  type="button"
                  disabled={!canControl || resources.gold < upgradableTotal.gold}
                  onClick={() => onUpgradeAllStacks(castle.id)}
                  className="homm-btn-gold px-2 py-0.5 text-[10.5px] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  title="Evolui todas as tropas elegíveis da guarnição e do herói visitante"
                >
                  <ArrowUpCircle className="w-3.5 h-3.5" />
                  Evoluir Tudo ({upgradableTotal.gold.toLocaleString('pt-BR')})
                </button>
              )}
              {garrisonOpen && visitingHero && (
                <span className="hidden md:flex items-center gap-1 text-[10px] text-[#BDA880]">
                  <ArrowLeftRight className="w-3 h-3" />
                  Clique em 2 espaços para trocar ou unir
                </span>
              )}
              <button
                type="button"
                onClick={() => setGarrisonOpen((v) => !v)}
                className="homm-btn px-2 py-0.5 text-[10.5px] flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                {garrisonOpen ? (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    Ocultar
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    Gerenciar Tropas
                  </>
                )}
              </button>
            </div>
          </div>

          {garrisonOpen && (
            <div className="px-3 pb-2 pt-0.5 space-y-2">
              <div
                className={`grid gap-2 ${
                  visitingHero ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {/* Garrison Row (Compact) */}
                <div className="grid grid-cols-[36px_1fr] gap-1.5 items-center">
                  <div
                    className={`homm-slot h-11 flex items-center justify-center ${
                      garrisonHero ? 'border-[#D4AF37]' : ''
                    }`}
                    title={
                      garrisonHero
                        ? `Herói na Guarnição: ${garrisonHero.name} (Nv.${garrisonHero.level})`
                        : 'Guarnição do Castelo'
                    }
                  >
                    {garrisonHero ? (
                      <HeroPortrait
                        portrait={garrisonHero.portrait}
                        name={garrisonHero.name}
                        sizeClass="w-9 h-11"
                      />
                    ) : (
                      <CastleIcon className="w-4 h-4 text-[#D4AF37]" />
                    )}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {castle.garrison.map((stack, i) => {
                      const sel = selectedTransfer?.zone === 'garrison' && selectedTransfer.slot === i;
                      const eligible = canStackUpgrade(stack);
                      const effDef = stack ? getCreatureEffectiveDef(stack.creatureId, stack.upgraded) : null;
                      return (
                        <button
                          key={`g_${i}`}
                          type="button"
                          onClick={() => {
                            if (visitingHero) {
                              handleSlotClick('garrison', i);
                            } else if (stack) {
                              setSelectedTransfer((cur) =>
                                cur?.zone === 'garrison' && cur.slot === i
                                  ? null
                                  : { zone: 'garrison', slot: i }
                              );
                            }
                          }}
                          title={
                            stack && effDef
                              ? `${effDef.name}${stack.upgraded ? ' ★' : ''} (${stack.count})${eligible ? ' — Pode evoluir!' : ''}`
                              : 'Vazio'
                          }
                          className={`relative homm-slot h-11 flex flex-col items-center justify-center p-0.5 cursor-pointer ${
                            sel
                              ? 'homm-slot-selected'
                              : stack?.upgraded
                              ? 'border-[#F5D677] shadow-[0_0_6px_rgba(245,214,119,0.4)]'
                              : ''
                          }`}
                        >
                          {stack ? (
                            <>
                              {stack.upgraded && (
                                <Star className="w-2.5 h-2.5 text-[#F5D677] fill-[#F5D677] absolute top-0.5 right-0.5" />
                              )}
                              {eligible && (
                                <ArrowUpCircle className="w-2.5 h-2.5 text-amber-300 absolute top-0.5 right-0.5" />
                              )}
                              <CreatureArt creatureId={stack.creatureId} size={24} />
                              <span className="text-[9.5px] font-mono-nums font-bold text-[#F6E6BE] leading-none">
                                {stack.count}
                              </span>
                            </>
                          ) : (
                            <span className="text-[9px] text-[#5C4B32]">—</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Visiting Hero Row (Compact, side-by-side on desktop) */}
                {visitingHero && (
                  <div className="grid grid-cols-[36px_1fr] gap-1.5 items-center">
                    <div title={visitingHero.name} className="flex items-center justify-center">
                      <HeroPortrait
                        portrait={visitingHero.portrait}
                        name={visitingHero.name}
                        sizeClass="w-9 h-11"
                      />
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {visitingHero.army.map((stack, i) => {
                        const sel = selectedTransfer?.zone === 'hero' && selectedTransfer.slot === i;
                        const eligible = canStackUpgrade(stack);
                        const effDef = stack ? getCreatureEffectiveDef(stack.creatureId, stack.upgraded) : null;
                        return (
                          <button
                            key={`h_${i}`}
                            type="button"
                            onClick={() => handleSlotClick('hero', i)}
                            title={
                              stack && effDef
                                ? `${effDef.name}${stack.upgraded ? ' ★' : ''} (${stack.count})${eligible ? ' — Pode evoluir!' : ''}`
                                : 'Vazio'
                            }
                            className={`relative homm-slot h-11 flex flex-col items-center justify-center p-0.5 cursor-pointer ${
                              sel
                                ? 'homm-slot-selected'
                                : stack?.upgraded
                                ? 'border-[#F5D677] shadow-[0_0_6px_rgba(245,214,119,0.4)]'
                                : ''
                            }`}
                          >
                            {stack ? (
                              <>
                                {stack.upgraded && (
                                  <Star className="w-2.5 h-2.5 text-[#F5D677] fill-[#F5D677] absolute top-0.5 right-0.5" />
                                )}
                                {eligible && (
                                  <ArrowUpCircle className="w-2.5 h-2.5 text-amber-300 absolute top-0.5 right-0.5" />
                                )}
                                <CreatureArt creatureId={stack.creatureId} size={24} />
                                <span className="text-[9.5px] font-mono-nums font-bold text-[#F5D677] leading-none">
                                  {stack.count}
                                </span>
                              </>
                            ) : (
                              <span className="text-[9px] text-[#5C4B32]">—</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Quick single-stack upgrade bar when a selected stack qualifies */}
              {selectedTransfer && (() => {
                const arr = selectedTransfer.zone === 'hero' ? visitingHero?.army : castle.garrison;
                const s = arr?.[selectedTransfer.slot] || null;
                if (!s) return null;
                const base = CREATURES[s.creatureId];
                const eff = getCreatureEffectiveDef(s.creatureId, s.upgraded);
                const eligible = canStackUpgrade(s);
                const evolved = getCreatureEffectiveDef(s.creatureId, true);
                const goldCost = getCreatureUpgradeCost(s.creatureId, s.count);
                return (
                  <div className="homm-inset px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <CreatureArt creatureId={s.creatureId} size={24} />
                      <span className={`font-display font-bold ${s.upgraded ? 'text-[#FFE28A]' : 'text-[#F6E6BE]'}`}>
                        {s.count}x {eff.name} {s.upgraded ? '★' : ''}
                      </span>
                      {eligible && (
                        <span className="text-[#C9B38A] hidden sm:inline">
                          → <strong className="text-[#FFE28A]">{evolved.name}</strong> (ATQ +{evolved.attack - base.attack}, DEF +{evolved.defense - base.defense}, PV +{evolved.hp - base.hp})
                        </span>
                      )}
                    </div>
                    {eligible && (
                      <button
                        type="button"
                        disabled={!canControl || resources.gold < goldCost}
                        onClick={() => {
                          onUpgradeStack(castle.id, selectedTransfer.zone, selectedTransfer.slot);
                          setSelectedTransfer(null);
                        }}
                        className="homm-btn-gold px-2.5 py-1 text-[11px] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        <ArrowUpCircle className="w-3.5 h-3.5" />
                        Evoluir ({goldCost.toLocaleString('pt-BR')} Ouro)
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Classic Bottom 7-Resource Bar */}
        <ResourceBar resources={resources} />
      </div>

      {/* Classic HoMM3 Recruit Creature Slider Modal */}
      {modalCreature && recruitModalCreatureId && (
        <div className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-lg w-full homm-frame-border homm-panel p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#6E5225] pb-3">
              <div className="flex items-center gap-3">
                <div
                  className={`homm-slot w-20 h-20 flex items-center justify-center shrink-0 relative ${
                    modalUpgraded ? 'border-[#F5D677] shadow-[0_0_12px_rgba(245,214,119,0.45)]' : ''
                  }`}
                >
                  <CreatureArt creatureId={recruitModalCreatureId} size={66} />
                  {modalUpgraded && (
                    <Star className="w-4 h-4 text-[#F5D677] fill-[#F5D677] absolute top-1 right-1 drop-shadow" />
                  )}
                </div>
                <div>
                  <div className="text-[11px] text-[#E5C25C] font-mono-nums">
                    Tier {modalCreature.tier} · {factionMeta.name}
                    {modalUpgraded ? ' · Evoluída ★' : ''}
                    {modalCreature.isLegendary ? ' · Campeão' : ''}
                  </div>
                  <h3 className={`text-xl font-display font-bold ${modalUpgraded ? 'text-[#FFE28A]' : 'text-[#FFF2CE]'}`}>
                    Recrutar {modalCreature.name}
                  </h3>
                  <p className="text-[11px] text-[#C8B288] mt-0.5 leading-snug">
                    {modalCreature.description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRecruitModalCreatureId(null)}
                className="homm-btn p-1.5 cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center text-[10px] font-mono-nums homm-inset p-2">
              <div>
                <span className="text-[#9E8A68] block">ATQ</span>
                <strong className="text-white">{modalCreature.attack}</strong>
              </div>
              <div>
                <span className="text-[#9E8A68] block">DEF</span>
                <strong className="text-white">{modalCreature.defense}</strong>
              </div>
              <div>
                <span className="text-[#9E8A68] block">DANO</span>
                <strong className="text-[#F5D677]">
                  {modalCreature.minDamage}-{modalCreature.maxDamage}
                </strong>
              </div>
              <div>
                <span className="text-[#9E8A68] block">PV</span>
                <strong className="text-emerald-300">{modalCreature.hp}</strong>
              </div>
              <div>
                <span className="text-[#9E8A68] block">VEL</span>
                <strong className="text-sky-300">{modalCreature.speed}</strong>
              </div>
              <div>
                <span className="text-[#9E8A68] block">CRESC.</span>
                <strong className="text-amber-200">{modalCreature.growth}/s</strong>
              </div>
            </div>

            {modalCreature.abilities.length > 0 && (
              <div className="flex items-center gap-1.5 text-[10.5px] text-[#E5C25C]">
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {modalCreature.abilities.map((a) => ABILITY_LABELS[a]).join(' · ')}
                  {modalCreature.shots ? ` (${modalCreature.shots} tiros)` : ''}
                </span>
              </div>
            )}

            <div className="homm-inset p-3.5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#D8C59B]">
                  Disponíveis: <strong className="font-mono-nums text-white">{modalAvail}</strong>
                </span>
                <span className="text-[#D8C59B]">
                  Máx. acessível: <strong className="font-mono-nums text-[#F5D677]">{modalMax}</strong>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={recruitQty <= 0}
                  onClick={() => setRecruitQty((q) => Math.max(0, q - 1))}
                  className="homm-btn w-8 h-8 flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="range"
                  min={0}
                  max={modalMax}
                  value={Math.min(recruitQty, modalMax)}
                  onChange={(e) => setRecruitQty(Number(e.target.value))}
                  disabled={modalMax <= 0}
                  className="flex-1 accent-[#D4AF37]"
                />
                <button
                  type="button"
                  disabled={recruitQty >= modalMax}
                  onClick={() => setRecruitQty((q) => Math.min(modalMax, q + 1))}
                  className="homm-btn w-8 h-8 flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={modalMax <= 0}
                  onClick={() => setRecruitQty(modalMax)}
                  className="homm-btn px-2.5 h-8 text-[11px] whitespace-nowrap cursor-pointer"
                >
                  Máx
                </button>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#4B391C]">
                <span className="text-xs text-[#C9B38A]">Custo total ({Math.min(recruitQty, modalMax)}):</span>
                {renderCostSummary(modalCreature.cost, Math.max(0, Math.min(recruitQty, modalMax)))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRecruitModalCreatureId(null)}
                className="homm-btn px-4 py-2 text-xs whitespace-nowrap cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!canControl || recruitQty < 1 || recruitQty > modalMax}
                onClick={() => {
                  onRecruit(castle.id, recruitModalCreatureId, Math.min(recruitQty, modalMax));
                  setRecruitModalCreatureId(null);
                }}
                className="homm-btn-gold px-5 py-2 text-xs whitespace-nowrap cursor-pointer"
              >
                Recrutar {Math.min(recruitQty, modalMax)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
