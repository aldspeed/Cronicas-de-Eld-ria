import React, { useEffect, useMemo, useState } from 'react';
import { Crown, Coins, Skull, Sparkles, Swords, Users } from 'lucide-react';
import type { WeeklyEventKind, WeeklyEventState } from '../shared/gameTypes.ts';
import { CreatureArt } from './CreatureArt.tsx';
import { ScrollNoticeFrame } from './ScrollNoticeModal.tsx';

interface WeekRouletteModalProps {
  month: number;
  week: number;
  event: WeeklyEventState | null;
  fallbackText: string;
  onConfirm: () => void;
}

interface RouletteTile {
  kind: WeeklyEventKind;
  label: string;
  color: string;
  border: string;
  icon: React.FC<{ className?: string }>;
}

const ROULETTE_POOL: RouletteTile[] = [
  {
    kind: 'normal',
    label: 'Semana Comum',
    color: 'from-[#3E2C1A] to-[#23180E]',
    border: 'border-[#A37F3E]',
    icon: Swords,
  },
  {
    kind: 'creature_double',
    label: 'Criatura ×2',
    color: 'from-[#173652] to-[#0D1E30]',
    border: 'border-[#60A5FA]',
    icon: Sparkles,
  },
  {
    kind: 'double_population',
    label: 'População ×2',
    color: 'from-[#174226] to-[#0C2615]',
    border: 'border-[#4ADE80]',
    icon: Users,
  },
  {
    kind: 'plague',
    label: 'Praga!',
    color: 'from-[#4F1616] to-[#290B0B]',
    border: 'border-[#F87171]',
    icon: Skull,
  },
  {
    kind: 'prosperity',
    label: 'Prosperidade',
    color: 'from-[#4A3810] to-[#291E07]',
    border: 'border-[#FACC15]',
    icon: Coins,
  },
];

const TILE_WIDTH = 104;
const TILE_GAP = 8;
const STEP = TILE_WIDTH + TILE_GAP;
const TARGET_INDEX = 22;
const STRIP_LEN = 30;

export const WeekRouletteModal: React.FC<WeekRouletteModalProps> = ({
  month,
  week,
  event,
  fallbackText,
  onConfirm,
}) => {
  const [phase, setPhase] = useState<'spinning' | 'settled'>('spinning');
  const [offsetPx, setOffsetPx] = useState(0);

  const finalKind: WeeklyEventKind = event?.kind || 'normal';

  const strip = useMemo(() => {
    const items: RouletteTile[] = [];
    for (let i = 0; i < STRIP_LEN; i++) {
      if (i === TARGET_INDEX) {
        items.push(ROULETTE_POOL.find((p) => p.kind === finalKind) || ROULETTE_POOL[0]);
      } else {
        items.push(ROULETTE_POOL[(i * 3 + week + month) % ROULETTE_POOL.length]);
      }
    }
    return items;
  }, [finalKind, week, month]);

  useEffect(() => {
    setPhase('spinning');
    setOffsetPx(0);
    const rafId = requestAnimationFrame(() => {
      // Shift so TARGET_INDEX lands right inside the center indicator needle
      setOffsetPx(TARGET_INDEX * STEP);
    });
    const timer = window.setTimeout(() => {
      setPhase('settled');
    }, 2400);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
    };
  }, [month, week, event?.title, fallbackText]);

  const handleSkip = () => {
    setOffsetPx(TARGET_INDEX * STEP);
    setPhase('settled');
  };

  const badgeTone =
    finalKind === 'plague'
      ? 'bg-[#3D1212] border-[#B91C1C] text-[#FCA5A5]'
      : finalKind === 'double_population'
      ? 'bg-[#10301C] border-[#16A34A] text-[#86EFAC]'
      : finalKind === 'creature_double'
      ? 'bg-[#12263F] border-[#3B82F6] text-[#93C5FD]'
      : finalKind === 'prosperity'
      ? 'bg-[#3B2E0D] border-[#CA8A04] text-[#FDE047]'
      : 'bg-[#2C1E10] border-[#8C6D2E] text-[#F5D677]';

  const finalMeta = ROULETTE_POOL.find((p) => p.kind === finalKind) || ROULETTE_POOL[0];
  const FinalIcon = finalMeta.icon;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <ScrollNoticeFrame
        maxWidthClass="max-w-xl"
        variant="royal"
        sealIcon={
          finalKind === 'plague' ? (
            <Skull className="w-6 h-6" />
          ) : finalKind === 'double_population' ? (
            <Users className="w-6 h-6" />
          ) : (
            <Crown className="w-6 h-6" />
          )
        }
      >
        <div className="text-center space-y-4">
          <div>
            <div className="text-[11px] font-display uppercase tracking-[0.18em] text-[#7A5422]">
              Roleta dos Astrólogos · Dia 1
            </div>
            <h3 className="text-2xl font-display font-bold text-[#341E0A]">
              Mês {month}, Semana {week}
            </h3>
          </div>

          {/* Animated Roulette Track */}
          <div className="relative overflow-hidden rounded-xs border-2 border-[#7A5422] bg-[#160F08] py-3 shadow-[inset_0_0_24px_rgba(0,0,0,0.85)]">
            {/* Side fade vignette */}
            <div className="pointer-events-none absolute inset-y-0 left-0 w-16 z-10 bg-gradient-to-r from-[#160F08] to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-16 z-10 bg-gradient-to-l from-[#160F08] to-transparent" />
            {/* Center golden pointer */}
            <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[112px] z-20 border-x-2 border-[#F5D677] shadow-[0_0_16px_rgba(245,214,119,0.5)]" />
            <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[8px] border-r-[8px] border-t-[9px] border-l-transparent border-r-transparent border-t-[#F5D677]" />
            <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[8px] border-r-[8px] border-b-[9px] border-l-transparent border-r-transparent border-b-[#F5D677]" />

            <div
              className="flex items-center"
              style={{
                gap: `${TILE_GAP}px`,
                paddingLeft: `calc(50% - ${TILE_WIDTH / 2}px)`,
                transform: `translateX(-${offsetPx}px)`,
                transition:
                  phase === 'spinning'
                    ? 'transform 2.35s cubic-bezier(0.12, 0.85, 0.18, 1)'
                    : 'none',
              }}
            >
              {strip.map((tile, idx) => {
                const Icon = tile.icon;
                const isWinner = phase === 'settled' && idx === TARGET_INDEX;
                return (
                  <div
                    key={idx}
                    style={{ width: TILE_WIDTH }}
                    className={`shrink-0 h-[74px] rounded-xs border-2 bg-gradient-to-b ${tile.color} ${tile.border} flex flex-col items-center justify-center gap-1 px-1.5 transition-transform ${
                      isWinner ? 'scale-105 shadow-[0_0_18px_rgba(245,214,119,0.75)]' : 'opacity-90'
                    }`}
                  >
                    {idx === TARGET_INDEX && event?.creatureId && tile.kind === 'creature_double' ? (
                      <CreatureArt creatureId={event.creatureId} size={34} />
                    ) : (
                      <Icon className="w-6 h-6 text-[#FFF2CE]" />
                    )}
                    <span className="text-[10px] font-display font-bold text-[#FFF2CE] leading-tight text-center truncate max-w-full">
                      {idx === TARGET_INDEX && event?.creatureName && tile.kind === 'creature_double'
                        ? event.creatureName
                        : tile.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="homm-scroll-divider" />

          {/* Result Summary */}
          <div className="min-h-[96px] flex flex-col items-center justify-center gap-2">
            {phase === 'spinning' ? (
              <p className="text-sm font-display italic text-[#5C3A16] animate-pulse">
                Os céus giram e proclamam o destino da nova semana...
              </p>
            ) : (
              <>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-display font-bold border rounded-xs uppercase tracking-wide ${badgeTone}`}
                >
                  <FinalIcon className="w-3.5 h-3.5" />
                  {event?.subtitle || finalMeta.label}
                </span>
                <div className="text-lg font-display font-bold text-[#2E1A07]">
                  {event?.title || `Semana ${week}`}
                </div>
                <p className="text-sm text-[#432910] leading-relaxed max-w-md">
                  {event?.description || fallbackText}
                </p>
              </>
            )}
          </div>

          <div className="flex items-center justify-center gap-3 pt-1">
            {phase === 'spinning' ? (
              <button
                type="button"
                onClick={handleSkip}
                className="homm-btn px-6 py-2 text-xs font-semibold cursor-pointer"
              >
                Revelar Agora
              </button>
            ) : (
              <button
                type="button"
                onClick={onConfirm}
                className="homm-btn-gold px-8 py-2 text-sm cursor-pointer"
              >
                Confirmar
              </button>
            )}
          </div>
        </div>
      </ScrollNoticeFrame>
    </div>
  );
};
