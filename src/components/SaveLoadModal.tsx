import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  FolderOpen,
  Play,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { GameState } from '../shared/gameTypes.ts';
import { exportSaveToFile, type SavedGameSlot } from '../utils/gameStorage.ts';
import { soundFx } from '../utils/soundFx.ts';
import { ScrollNoticeFrame } from './ScrollNoticeModal.tsx';

interface SaveLoadModalProps {
  open: boolean;
  mode: 'save' | 'load';
  onClose: () => void;
  activeGame: GameState | null;
  savedSlots: SavedGameSlot[];
  onSaveByName: (
    name: string,
    overwriteSlotId?: string
  ) => { ok: boolean; error?: string; replaced?: boolean; slot?: SavedGameSlot };
  onLoadSavedGame: (slot: SavedGameSlot) => boolean;
  onDeleteSavedGame: (slotId: string) => void;
  onImportFile: (
    file: File
  ) => Promise<{ ok: boolean; error?: string; slot?: SavedGameSlot }>;
}

export const SaveLoadModal: React.FC<SaveLoadModalProps> = ({
  open,
  mode,
  onClose,
  activeGame,
  savedSlots,
  onSaveByName,
  onLoadSavedGame,
  onDeleteSavedGame,
  onImportFile,
}) => {
  const [saveName, setSaveName] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canSaveActive = Boolean(activeGame && activeGame.mode !== 'online');

  useEffect(() => {
    if (!open) return;
    setFeedback(null);
    if (activeGame) {
      setSaveName(`${activeGame.mapName} - M${activeGame.month}S${activeGame.week}D${activeGame.day}`);
    } else {
      setSaveName('');
    }
    if (mode === 'save') {
      setTimeout(() => inputRef.current?.select(), 60);
    }
  }, [open, mode, activeGame]);

  if (!open) return null;

  const handleCreateOrSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canSaveActive) return;
    const trimmed = saveName.trim();
    if (!trimmed) {
      setFeedback({ tone: 'err', text: 'Digite um nome para salvar este jogo.' });
      return;
    }
    const res = onSaveByName(trimmed);
    if (res.ok) {
      soundFx.playGold();
      setFeedback({
        tone: 'ok',
        text: res.replaced
          ? `Jogo "${trimmed}" atualizado com sucesso.`
          : `Jogo "${trimmed}" salvo com sucesso.`,
      });
    } else {
      setFeedback({ tone: 'err', text: res.error || 'Não foi possível salvar o jogo.' });
    }
  };

  const handleOverwriteSlot = (slot: SavedGameSlot) => {
    if (!canSaveActive) return;
    const res = onSaveByName(slot.label, slot.slotId);
    if (res.ok) {
      soundFx.playGold();
      setFeedback({ tone: 'ok', text: `Save "${slot.label}" sobrescrito com o progresso atual.` });
    } else {
      setFeedback({ tone: 'err', text: res.error || 'Não foi possível sobrescrever o save.' });
    }
  };

  const handleLoad = (slot: SavedGameSlot) => {
    soundFx.playUiClick();
    const ok = onLoadSavedGame(slot);
    if (ok) {
      onClose();
    } else {
      setFeedback({ tone: 'err', text: 'Não foi possível carregar este jogo salvo.' });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await onImportFile(file);
    if (res.ok && res.slot) {
      soundFx.playGold();
      setFeedback({ tone: 'ok', text: `Ficheiro "${res.slot.label}" importado com sucesso.` });
    } else {
      setFeedback({ tone: 'err', text: res.error || 'Falha ao importar o ficheiro.' });
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl">
        <ScrollNoticeFrame
          maxWidthClass="max-w-xl"
          variant="royal"
          sealIcon={mode === 'save' ? <Save className="w-6 h-6" /> : <FolderOpen className="w-6 h-6" />}
        >
          <div className="space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 text-center pl-6">
                <h3 className="text-xl font-display font-bold text-[#341E0A]">
                  {mode === 'save' ? 'Salvar Jogo por Nome' : 'Jogos Salvos'}
                </h3>
                <p className="text-xs text-[#6B461D] mt-0.5">
                  Salve, reinicie ou importe vários jogos nomeados
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar janela de saves"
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

            {/* Save-by-name input (shown whenever there is an active local game) */}
            {canSaveActive && (
              <form
                onSubmit={handleCreateOrSave}
                className="p-2.5 bg-[#F7EBCF]/70 border border-[#8C6126]/50 space-y-2"
              >
                <label
                  htmlFor="save-game-name-input"
                  className="block text-xs font-display font-bold text-[#3B2310]"
                >
                  Nome do ficheiro para salvar a partida atual
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="save-game-name-input"
                    ref={inputRef}
                    type="text"
                    value={saveName}
                    maxLength={60}
                    onChange={(e) => setSaveName(e.target.value)}
                    placeholder="Ex: Campanha Arthur, Guerra do Norte..."
                    className="flex-1 min-w-0 bg-[#FFF9EA] border border-[#8C6126] px-2.5 py-1.5 text-xs text-[#2D1A0B] placeholder:text-[#8C6D46] focus:outline-none focus:ring-1 focus:ring-[#9A6A1E]"
                  />
                  <button
                    type="submit"
                    className="homm-btn-gold px-4 py-1.5 text-xs font-display flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Salvar
                  </button>
                </div>
              </form>
            )}

            {/* Saved Games List */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-display font-bold text-[#4E3114]">
                <span>Ficheiros salvos ({savedSlots.length})</span>
                <span className="font-normal text-[#6B461D]">Mais recentes primeiro</span>
              </div>

              {savedSlots.length === 0 ? (
                <div className="p-5 bg-[#F7EBCF]/45 border border-dashed border-[#8C6126]/50 text-center text-xs text-[#6B461D]">
                  Nenhum jogo salvo ainda. Salve uma partida por nome ou importe um ficheiro{' '}
                  <strong>.json</strong>.
                </div>
              ) : (
                <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                  {savedSlots.map((slot) => (
                    <div
                      key={slot.slotId}
                      className="p-2.5 bg-[#FFF7E2]/88 border border-[#8C6126]/55 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-display font-bold text-[#2D1A0B] truncate" title={slot.label}>
                          {slot.label}
                        </div>
                        <div className="text-[10.5px] font-mono-nums text-[#6B461D] flex flex-wrap items-center gap-x-2">
                          <span>{slot.mapName}</span>
                          <span>·</span>
                          <span>{slot.playerName}</span>
                          <span>·</span>
                          <span>M{slot.month}·S{slot.week}·D{slot.day}</span>
                          <span>·</span>
                          <span>{slot.castleCount} cid. / {slot.heroCount} her.</span>
                        </div>
                        <div className="text-[10px] text-[#7D582C]">
                          Salvo em {new Date(slot.savedAt).toLocaleString('pt-BR')}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleLoad(slot)}
                          className="homm-btn-gold px-2.5 py-1 text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          title="Carregar e continuar este jogo"
                        >
                          <Play className="w-3 h-3" />
                          Carregar
                        </button>
                        {canSaveActive && (
                          <button
                            type="button"
                            onClick={() => handleOverwriteSlot(slot)}
                            className="homm-btn px-2 py-1 text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            title="Substituir este save pela partida atual"
                          >
                            <RefreshCw className="w-3 h-3 text-[#E6C56B]" />
                            <span className="hidden sm:inline">Atualizar</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playUiClick();
                            exportSaveToFile(slot);
                            setFeedback({
                              tone: 'ok',
                              text: `Ficheiro "${slot.label}.eldoria.json" baixado.`,
                            });
                          }}
                          className="homm-btn p-1.5 text-[#BCE0FF] cursor-pointer"
                          title="Baixar ficheiro de save (.eldoria.json)"
                          aria-label={`Baixar save ${slot.label}`}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playUiClick();
                            onDeleteSavedGame(slot.slotId);
                            setFeedback({ tone: 'ok', text: `Save "${slot.label}" excluído.` });
                          }}
                          className="homm-btn p-1.5 text-rose-300 cursor-pointer"
                          title="Excluir save"
                          aria-label={`Excluir save ${slot.label}`}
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

            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="homm-btn px-3 py-1.5 text-xs font-display flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#7BC4FF]" />
                Importar ficheiro (.json)
              </button>
              <button
                type="button"
                onClick={onClose}
                className="homm-btn px-4 py-1.5 text-xs font-display cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </ScrollNoticeFrame>
      </div>
    </div>
  );
};
