import React, { useState } from 'react';
import {
  FolderOpen,
  Home,
  LayoutGrid,
  Monitor,
  PlusCircle,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { GameState } from '../shared/gameTypes.ts';
import type { SavedGameSlot } from '../utils/gameStorage.ts';
import { ScrollNoticeFrame } from './ScrollNoticeModal.tsx';

interface SystemMenuModalProps {
  open: boolean;
  onClose: () => void;
  activeGame: GameState | null;
  savedSlots: SavedGameSlot[];
  onSaveCurrentGame: () => { ok: boolean; error?: string };
  onLoadSavedGame: (slot: SavedGameSlot) => boolean;
  onDeleteSavedGame: (slotId: string) => void;
  onNewGame: () => void;
  onGoHome: () => void;
  onGoMainMenu: () => void;
  onExitDesktop: () => void;
}

export const SystemMenuModal: React.FC<SystemMenuModalProps> = ({
  open,
  onClose,
  activeGame,
  savedSlots,
  onSaveCurrentGame,
  onLoadSavedGame,
  onDeleteSavedGame,
  onNewGame,
  onGoHome,
  onGoMainMenu,
  onExitDesktop,
}) => {
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [confirmAction, setConfirmAction] = useState<'none' | 'new' | 'desktop'>('none');
  const [showSaves, setShowSaves] = useState(false);

  if (!open) return null;

  const isOnline = activeGame?.mode === 'online';

  const handleClose = () => {
    setFeedback(null);
    setConfirmAction('none');
    setShowSaves(false);
    onClose();
  };

  const handleSave = () => {
    const res = onSaveCurrentGame();
    if (res.ok) {
      setFeedback({ tone: 'ok', text: 'Jogo salvo com sucesso neste navegador.' });
    } else {
      setFeedback({ tone: 'err', text: res.error || 'Não foi possível salvar o jogo.' });
    }
  };

  const handleLoad = (slot: SavedGameSlot) => {
    const ok = onLoadSavedGame(slot);
    if (ok) {
      handleClose();
    } else {
      setFeedback({ tone: 'err', text: 'Não foi possível continuar este jogo salvo.' });
    }
  };

  return (
    <div
      onClick={handleClose}
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md">
        <ScrollNoticeFrame
          maxWidthClass="max-w-md"
          variant="royal"
          sealIcon={<Home className="w-6 h-6" />}
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 text-center pl-6">
                <h3 className="text-xl font-display font-bold text-[#341E0A]">Menu do Jogo</h3>
                <p className="text-xs text-[#6B461D] mt-0.5">
                  Navegação, salvamento e saída
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Fechar menu"
                className="p-1.5 text-[#5D3816] hover:text-[#241305] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="homm-scroll-divider" />

            {feedback && (
              <div
                className={`px-3 py-1.5 text-xs border ${
                  feedback.tone === 'ok'
                    ? 'bg-[#20582A]/15 border-[#20582A]/45 text-[#194722]'
                    : 'bg-[#8E1C1C]/12 border-[#8E1C1C]/45 text-[#7A1616]'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {confirmAction === 'desktop' ? (
              <div className="p-3 bg-[#8E1C1C]/12 border border-[#8E1C1C]/50 text-center space-y-2.5">
                <p className="text-xs font-bold text-[#5C1212]">
                  Deseja fechar o jogo agora e voltar para a área de trabalho (Windows)? Progresso não salvo será perdido.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmAction('none');
                      onExitDesktop();
                    }}
                    className="homm-btn py-2 text-xs text-rose-200 cursor-pointer"
                  >
                    Sair Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction('none')}
                    className="homm-btn-gold py-2 text-xs cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : confirmAction === 'new' ? (
              <div className="p-3 bg-[#8C6126]/12 border border-[#8C6126]/55 text-center space-y-2.5">
                <p className="text-xs font-bold text-[#4A2F11]">
                  Iniciar um novo jogo? Progresso não salvo da partida atual será perdido.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onNewGame();
                    }}
                    className="homm-btn-gold py-2 text-xs cursor-pointer"
                  >
                    Confirmar Novo Jogo
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction('none')}
                    className="homm-btn py-2 text-xs cursor-pointer"
                  >
                    Voltar
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onGoHome();
                  }}
                  className="homm-btn w-full py-2.5 px-4 text-sm font-display flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Home className="w-4 h-4 text-[#E6C56B]" />
                  <span>Tela inicial</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    activeGame ? setConfirmAction('new') : (handleClose(), onNewGame())
                  }
                  className="homm-btn w-full py-2.5 px-4 text-sm font-display flex items-center justify-center gap-2 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4 text-[#F4CE52]" />
                  <span>Novo Jogo</span>
                </button>

                <button
                  type="button"
                  disabled={!activeGame || isOnline}
                  onClick={handleSave}
                  title={
                    isOnline
                      ? 'Partidas online são salvas pelo servidor'
                      : 'Salvar progresso atual'
                  }
                  className="homm-btn-gold w-full py-2.5 px-4 text-sm font-display flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
                >
                  <Save className="w-4 h-4" />
                  <span>Salvar jogo</span>
                </button>

                <button
                  type="button"
                  disabled={savedSlots.length === 0}
                  onClick={() => {
                    if (savedSlots.length === 1) {
                      handleLoad(savedSlots[0]);
                    } else {
                      setShowSaves((v) => !v);
                    }
                  }}
                  className="homm-btn w-full py-2.5 px-4 text-sm font-display flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
                >
                  <FolderOpen className="w-4 h-4 text-[#7BC4FF]" />
                  <span>
                    Continuar jogo salvo
                    {savedSlots.length > 0 ? ` (${savedSlots.length})` : ''}
                  </span>
                </button>

                {showSaves && savedSlots.length > 0 && (
                  <div className="max-h-40 overflow-y-auto space-y-1.5 p-2 bg-[#F7EBCF]/65 border border-[#8C6126]/45">
                    {savedSlots.map((slot) => (
                      <div
                        key={slot.slotId}
                        className="p-2 bg-[#FFF7E2]/80 border border-[#8C6126]/50 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[#2D1A0B] truncate">
                            {slot.mapName}
                          </div>
                          <div className="text-[10.5px] font-mono-nums text-[#6B461D]">
                            {slot.playerName} · M{slot.month}·S{slot.week}·D{slot.day} ·{' '}
                            {new Date(slot.savedAt).toLocaleDateString('pt-BR')}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLoad(slot)}
                            className="homm-btn-gold px-2.5 py-1 text-[11px] cursor-pointer whitespace-nowrap"
                          >
                            Carregar
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSavedGame(slot.slotId)}
                            aria-label={`Excluir jogo salvo ${slot.mapName}`}
                            className="homm-btn p-1.5 text-rose-300 cursor-pointer"
                            title="Excluir"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onGoMainMenu();
                  }}
                  className="homm-btn w-full py-2.5 px-4 text-sm font-display flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LayoutGrid className="w-4 h-4 text-[#E6C56B]" />
                  <span>Menu principal</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmAction('desktop')}
                  className="homm-btn w-full py-2.5 px-4 text-sm font-display flex items-center justify-center gap-2 cursor-pointer text-rose-200 border-[#8E3232]"
                >
                  <Monitor className="w-4 h-4 text-rose-300" />
                  <span>Sair Desktop</span>
                </button>

                {isOnline && (
                  <p className="text-[11px] text-center text-[#6B461D] pt-1">
                    Em partidas online o progresso é sincronizado pelo servidor.
                  </p>
                )}
              </div>
            )}
          </div>
        </ScrollNoticeFrame>
      </div>
    </div>
  );
};
