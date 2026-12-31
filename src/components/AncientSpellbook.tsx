import React from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { soundFx } from '../utils/soundFx.ts';

export const ANCIENT_SPELLBOOK_BG = '/src/assets/images/ancient_spellbook_open_1798641480593.jpg';

interface AncientSpellbookShellProps {
  isModal?: boolean;
  onClose?: () => void;
  leftTitle: React.ReactNode;
  leftMeta?: React.ReactNode;
  rightTitle?: React.ReactNode;
  rightMeta?: React.ReactNode;
  leftPageFooter?: string;
  rightPageFooter?: string;
  leftContent: React.ReactNode;
  rightContent: React.ReactNode;
  sizeClass?: string;
  zIndexClass?: string;
  onContextMenu?: (e: React.MouseEvent) => void;
  /** Optional page-turning controls replacing scrollbars */
  onPrevPage?: () => void;
  onNextPage?: () => void;
  canPrevPage?: boolean;
  canNextPage?: boolean;
  spreadLabel?: string;
}

/**
 * Unified front-facing ancient rare open spellbook container shared by:
 * - Mage Guild (CastleScreen)
 * - Hero Spellbook (HeroScreen)
 * - Adventure Map Spellbook (AdventureSpellbookModal)
 * - Battlefield Spellbook (CombatArena)
 *
 * Uses strict page-turn navigation (Anterior / Próxima) with no scrollbars.
 */
export const AncientSpellbookShell: React.FC<AncientSpellbookShellProps> = ({
  isModal = false,
  onClose,
  leftTitle,
  leftMeta,
  rightTitle,
  rightMeta,
  leftPageFooter = 'Página I',
  rightPageFooter = 'Página II',
  leftContent,
  rightContent,
  sizeClass = 'w-full max-w-[1160px] h-[86vh] min-h-[420px] max-h-[760px]',
  zIndexClass = 'z-50',
  onContextMenu,
  onPrevPage,
  onNextPage,
  canPrevPage = false,
  canNextPage = false,
  spreadLabel,
}) => {
  const showPagination = Boolean(onPrevPage || onNextPage);

  const pageNavBtnClass =
    'inline-flex items-center gap-1 px-2.5 py-0.5 text-[10.5px] font-display font-bold text-[#3D2109] bg-[#E8D2A4]/92 hover:bg-[#F7E6C2] border border-[#7A5220] rounded-xs shadow-sm cursor-pointer transition-colors disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-[#E8D2A4]/92';

  const bookBody = (
    <div
      onClick={(e) => e.stopPropagation()}
      onContextMenu={onContextMenu}
      className={`relative select-none flex flex-col overflow-hidden rounded-[6px] shadow-[0_30px_90px_rgba(0,0,0,0.95)] ${sizeClass}`}
      style={{
        backgroundColor: '#0A0705',
        backgroundImage: `url('${ANCIENT_SPELLBOOK_BG}')`,
        backgroundSize: '100% 100%',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }}
    >
      {/* Subtle antique brass outer edge sheen */}
      <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-[#C9A045]/25" />

      {/* Crimson silk bookmark ribbon draping along the center spine */}
      <div
        className="pointer-events-none hidden md:block absolute bottom-[2%] left-1/2 -translate-x-1/2 w-3.5 h-16 bg-gradient-to-b from-[#7E1212] via-[#590A0A] to-[#3B0505] shadow-[0_6px_12px_rgba(0,0,0,0.85)] opacity-90 [clip-path:polygon(0_0,100%_0,100%_100%,50%_78%,0_100%)]"
        aria-hidden="true"
      />

      {/* Two symmetrical open parchment writing zones positioned inside the clean sepia centers */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col md:flex-row items-stretch px-[6%] sm:px-[8.2%] pt-[5.8%] pb-[5.2%] gap-4 md:gap-[5.5%]">
        {/* LEFT PAGE */}
        <section className="flex-1 min-w-0 min-h-0 flex flex-col rounded-[8px] px-3 sm:px-4 py-2.5 bg-[#EBD5A7]/58 shadow-[0_0_26px_rgba(235,213,167,0.42),inset_0_0_18px_rgba(74,44,16,0.18)] border border-[#7A5326]/30">
          <header className="flex items-center justify-between gap-2 border-b border-[#5D3B18]/55 pb-1.5 mb-2.5 shrink-0">
            <div className="font-display font-bold text-xs sm:text-[15px] text-[#2B1708] tracking-wide truncate drop-shadow-[0_1px_0_rgba(255,244,210,0.65)]">
              {leftTitle}
            </div>
            {leftMeta && (
              <div className="shrink-0 text-[11px] font-mono-nums font-bold text-[#173E6E] drop-shadow-[0_1px_0_rgba(255,244,210,0.6)]">
                {leftMeta}
              </div>
            )}
          </header>

          <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
            {leftContent}
          </div>

          <footer className="mt-2 pt-1.5 border-t border-[#5D3B18]/35 flex items-center justify-between gap-2 shrink-0 min-h-[26px]">
            {showPagination ? (
              <button
                type="button"
                onClick={() => {
                  soundFx.playPageFlip();
                  onPrevPage?.();
                }}
                disabled={!canPrevPage}
                className={pageNavBtnClass}
                title="Página anterior"
                aria-label="Página anterior"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Anterior</span>
              </button>
            ) : (
              <span />
            )}
            <span className="text-[10.5px] font-display italic text-[#4E3114] truncate">
              {leftPageFooter}
            </span>
            {showPagination ? <span className="w-[74px] hidden sm:inline-block" aria-hidden="true" /> : <span />}
          </footer>
        </section>

        {/* RIGHT PAGE */}
        <section className="flex-1 min-w-0 min-h-0 flex flex-col rounded-[8px] px-3 sm:px-4 py-2.5 bg-[#EBD5A7]/58 shadow-[0_0_26px_rgba(235,213,167,0.42),inset_0_0_18px_rgba(74,44,16,0.18)] border border-[#7A5326]/30">
          <header className="flex items-center justify-between gap-2 border-b border-[#5D3B18]/55 pb-1.5 mb-2.5 shrink-0">
            <div className="font-display font-bold text-xs sm:text-sm text-[#3B220E] truncate drop-shadow-[0_1px_0_rgba(255,244,210,0.6)]">
              {rightTitle}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {rightMeta}
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-display font-bold text-[#4A2208] hover:text-black bg-[#E7CFA0]/90 hover:bg-[#F5E3BE] border border-[#7B5220] rounded-xs shadow-sm cursor-pointer"
                  title="Fechar grimório"
                  aria-label="Fechar grimório"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Fechar</span>
                </button>
              )}
            </div>
          </header>

          <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
            {rightContent}
          </div>

          <footer className="mt-2 pt-1.5 border-t border-[#5D3B18]/35 flex items-center justify-between gap-2 shrink-0 min-h-[26px]">
            {showPagination ? (
              <span className="text-[9.5px] font-mono-nums font-semibold text-[#5B3B1A] min-w-[46px] hidden sm:inline-block">
                {spreadLabel || ''}
              </span>
            ) : (
              <span />
            )}
            <span className="text-[10.5px] font-display italic text-[#4E3114] truncate">
              {rightPageFooter}
            </span>
            {showPagination ? (
              <button
                type="button"
                onClick={() => {
                  soundFx.playPageFlip();
                  onNextPage?.();
                }}
                disabled={!canNextPage}
                className={pageNavBtnClass}
                title="Próxima página"
                aria-label="Próxima página"
              >
                <span>Próxima</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span />
            )}
          </footer>
        </section>
      </div>
    </div>
  );

  if (!isModal) {
    return bookBody;
  }

  return (
    <div
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      className={`fixed inset-0 ${zIndexClass} bg-black/82 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4`}
    >
      {bookBody}
    </div>
  );
};
