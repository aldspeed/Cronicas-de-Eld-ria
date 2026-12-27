import React, { useState } from 'react';
import {
  FolderOpen,
  Gauge,
  Home,
  Monitor,
  PlusCircle,
  Save,
  Settings,
  Swords,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { GameState } from '../shared/gameTypes.ts';
import {
  type GameSettings,
  type GameSpeed,
  type SavedGameSlot,
} from '../utils/gameStorage.ts';
import { ScrollNoticeFrame } from './ScrollNoticeModal.tsx';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  activeGame: GameState | null;
  savedSlots: SavedGameSlot[];
  onSaveCurrentGame: () => { ok: boolean; error?: string };
  onLoadSavedGame: (slot: SavedGameSlot) => boolean;
  onDeleteSavedGame: (slotId: string) => void;
  onNewGame: () => void;
  onGoHome: () => void;
  onExitDesktop: () => void;
}

const SPEED_OPTIONS: { id: GameSpeed; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'fast', label: 'Rápida' },
  { id: 'instant', label: 'Instantânea' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  settings,
  onUpdateSettings,
  activeGame,
  savedSlots,
  onSaveCurrentGame,
  onLoadSavedGame,
  onDeleteSavedGame,
  onNewGame,
  onGoHome,
  onExitDesktop,
}) => {
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [confirmExit, setConfirmExit] = useState<'none' | 'new' | 'desktop'>('none');

  if (!open) return null;

  const isOnline = activeGame?.mode === 'online';

  const handleSave = () => {
    const res = onSaveCurrentGame();
    if (res.ok) {
      setFeedback({ tone: 'ok', text: 'Partida salva com sucesso neste navegador.' });
    } else {
      setFeedback({ tone: 'err', text: res.error || 'Não foi possível salvar a partida.' });
    }
  };

  const handleLoad = (slot: SavedGameSlot) => {
    const ok = onLoadSavedGame(slot);
    if (ok) {
      setFeedback(null);
      setConfirmExit('none');
      onClose();
    } else {
      setFeedback({ tone: 'err', text: 'Não foi possível restaurar este jogo salvo.' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-4 overflow-y-auto">
      <ScrollNoticeFrame
        maxWidthClass="max-w-xl"
        variant="royal"
        sealIcon={<Settings className="w-6 h-6" />}
      >
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 text-center pl-6">
              <h3 className="text-xl font-display font-bold text-[#341E0A]">Configurações</h3>
              <p className="text-xs text-[#6B461D] mt-0.5">
                Ajustes de áudio, velocidade, partidas salvas e saída
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setConfirmExit('none');
                setFeedback(null);
                onClose();
              }}
              aria-label="Fechar configurações"
              className="p-1.5 text-[#5D3816] hover:text-[#241305] cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="homm-scroll-divider" />

          {/* Audio & Speed Controls */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-display font-bold text-[#3B2310] flex items-center gap-2">
                {settings.muted ? <VolumeX className="w-4 h-4 text-[#8E1C1C]" /> : <Volume2 className="w-4 h-4 text-[#6B461D]" />}
                Som do Jogo
              </span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, muted: !settings.muted })}
                className={`${settings.muted ? 'homm-btn' : 'homm-btn-gold'} px-4 py-1.5 text-xs cursor-pointer whitespace-nowrap`}
              >
                {settings.muted ? 'Silenciado' : 'Ativado'}
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-display font-bold text-[#3B2310] flex items-center gap-2">
                <Gauge className="w-4 h-4 text-[#6B461D]" />
                Velocidade de Movimentação
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {SPEED_OPTIONS.map((opt) => {
                  const active = settings.moveSpeed === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, moveSpeed: opt.id })}
                      className={`${active ? 'homm-btn-gold' : 'homm-btn'} py-1.5 text-xs cursor-pointer whitespace-nowrap`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-display font-bold text-[#3B2310] flex items-center gap-2">
                <Swords className="w-4 h-4 text-[#6B461D]" />
                Velocidade de Batalha
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {SPEED_OPTIONS.map((opt) => {
                  const active = settings.battleSpeed === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, battleSpeed: opt.id })}
                      className={`${active ? 'homm-btn-gold' : 'homm-btn'} py-1.5 text-xs cursor-pointer whitespace-nowrap`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="homm-scroll-divider" />

          {/* Save & Load Section */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-display font-bold text-[#3B2310] flex items-center gap-1.5">
                <FolderOpen className="w-4 h-4 text-[#6B461D]" />
                Jogos Salvos ({savedSlots.length}/5)
              </span>
              <button
                type="button"
                disabled={!activeGame || isOnline}
                onClick={handleSave}
                className="homm-btn-gold px-3.5 py-1.5 text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title={isOnline ? 'Partidas online são controladas pelo servidor' : 'Salvar progresso atual'}
              >
                <Save className="w-3.5 h-3.5" />
                Salvar Jogo
              </button>
            </div>

            {isOnline && (
              <p className="text-[11px] text-[#6B461D]">
                Em partidas online o progresso é sincronizado pelo servidor; o salvamento local fica disponível para Solo e Hotseat.
              </p>
            )}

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

            {savedSlots.length === 0 ? (
              <div className="py-3 text-center text-xs text-[#6B461D] border border-dashed border-[#8C6126]/45 bg-[#F7EBCF]/55">
                Nenhum jogo salvo ainda. Clique em "Salvar Jogo" para guardar seu progresso.
              </div>
            ) : (
              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                {savedSlots.map((slot) => (
                  <div
                    key={slot.slotId}
                    className="p-2 bg-[#F7EBCF]/70 border border-[#8C6126]/50 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#2D1A0B] truncate">{slot.mapName}</div>
                      <div className="text-[10.5px] font-mono-nums text-[#6B461D]">
                        {slot.playerName} · M{slot.month}·S{slot.week}·D{slot.day} · {new Date(slot.savedAt).toLocaleDateString('pt-BR')}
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
          </div>

          <div className="homm-scroll-divider" />

          {/* Navigation & Desktop Exit */}
          {confirmExit === 'desktop' ? (
            <div className="p-3 bg-[#8E1C1C]/12 border border-[#8E1C1C]/50 text-center space-y-2.5">
              <p className="text-xs font-bold text-[#5C1212]">
                Fechar o jogo agora sem salvar e retornar à tela inicial do equipamento?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmExit('none');
                    onExitDesktop();
                  }}
                  className="homm-btn py-2 text-xs text-rose-200 cursor-pointer"
                >
                  Sim, fechar sem salvar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmExit('none')}
                  className="homm-btn-gold py-2 text-xs cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : confirmExit === 'new' ? (
            <div className="p-3 bg-[#8C6126]/12 border border-[#8C6126]/55 text-center space-y-2.5">
              <p className="text-xs font-bold text-[#4A2F11]">
                Iniciar um novo jogo? Progresso não salvo da partida atual será perdido.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmExit('none');
                    onClose();
                    onNewGame();
                  }}
                  className="homm-btn-gold py-2 text-xs cursor-pointer"
                >
                  Confirmar Novo Jogo
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmExit('none')}
                  className="homm-btn py-2 text-xs cursor-pointer"
                >
                  Voltar
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => (activeGame ? setConfirmExit('new') : (onClose(), onNewGame()))}
                className="homm-btn py-2 px-2 text-xs flex flex-col items-center gap-1 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4 text-[#F4CE52]" />
                <span>Novo Jogo</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoHome();
                }}
                className="homm-btn py-2 px-2 text-xs flex flex-col items-center gap-1 cursor-pointer"
              >
                <Home className="w-4 h-4 text-[#E6C56B]" />
                <span>Tela Inicial</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmExit('desktop')}
                className="homm-btn py-2 px-2 text-xs flex flex-col items-center gap-1 cursor-pointer"
              >
                <Monitor className="w-4 h-4 text-rose-300" />
                <span>Desktop</span>
              </button>
            </div>
          )}
        </div>
      </ScrollNoticeFrame>
    </div>
  );
};
