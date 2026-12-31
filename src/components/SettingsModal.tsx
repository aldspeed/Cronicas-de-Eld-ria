import React from 'react';
import {
  Gauge,
  Music,
  Settings,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  type GameSettings,
  type GameSpeed,
} from '../utils/gameStorage.ts';
import { soundFx } from '../utils/soundFx.ts';
import { ScrollNoticeFrame } from './ScrollNoticeModal.tsx';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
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
}) => {
  if (!open) return null;

  const isEffectivelyMuted = settings.muted || settings.masterVolume === 0;

  const handleMasterVolume = (val: number) => {
    const clamped = Math.max(0, Math.min(10, Math.round(val)));
    onUpdateSettings({
      ...settings,
      masterVolume: clamped,
      muted: clamped === 0,
    });
    soundFx.muted = clamped === 0;
    soundFx.masterVolume = clamped;
    soundFx.updateGains();
    if (clamped > 0) {
      soundFx.playUiTick();
    }
  };

  const handleMusicVolume = (val: number) => {
    const clamped = Math.max(0, Math.min(10, Math.round(val)));
    const nextMuted = clamped > 0 && settings.masterVolume > 0 ? false : settings.muted;
    onUpdateSettings({
      ...settings,
      musicVolume: clamped,
      muted: nextMuted,
    });
    soundFx.muted = nextMuted;
    soundFx.musicVolume = clamped;
    soundFx.updateGains();
  };

  const handleSfxVolume = (val: number) => {
    const clamped = Math.max(0, Math.min(10, Math.round(val)));
    onUpdateSettings({
      ...settings,
      sfxVolume: clamped,
      muted: clamped > 0 && settings.masterVolume > 0 ? false : settings.muted,
    });
    soundFx.sfxVolume = clamped;
    soundFx.updateGains();
    if (clamped > 0 && settings.masterVolume > 0) {
      soundFx.muted = false;
      soundFx.playUiTick();
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md">
        <ScrollNoticeFrame
          maxWidthClass="max-w-md"
          variant="royal"
          sealIcon={<Settings className="w-6 h-6" />}
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 text-center pl-6">
                <h3 className="text-xl font-display font-bold text-[#341E0A]">Configurações</h3>
                <p className="text-xs text-[#6B461D] mt-0.5">
                  Ajustes de música, efeitos sonoros e velocidade do jogo
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar configurações"
                className="p-1.5 text-[#5D3816] hover:text-[#241305] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="homm-scroll-divider" />

            {/* Audio & Volume Sliders (0 to 10) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-display font-bold text-[#3B2310] flex items-center gap-2">
                  {isEffectivelyMuted ? (
                    <VolumeX className="w-4 h-4 text-[#8E1C1C]" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-[#6B461D]" />
                  )}
                  Som do Jogo
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nextMuted = !settings.muted;
                    const nextMaster = !nextMuted && settings.masterVolume === 0 ? 8 : settings.masterVolume;
                    onUpdateSettings({
                      ...settings,
                      muted: nextMuted,
                      masterVolume: nextMaster,
                    });
                    soundFx.muted = nextMuted;
                    soundFx.masterVolume = nextMaster;
                    soundFx.updateGains();
                  }}
                  className={`${isEffectivelyMuted ? 'homm-btn' : 'homm-btn-gold'} px-4 py-1.5 text-xs cursor-pointer whitespace-nowrap`}
                >
                  {isEffectivelyMuted ? 'Silenciado' : 'Ativado'}
                </button>
              </div>

              {/* Master Volume 0-10 Slider */}
              <div className="space-y-1.5 p-2.5 bg-[#F7EBCF]/60 border border-[#8C6126]/40">
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="slider-master-vol"
                    className="font-display font-bold text-[#3B2310] flex items-center gap-1.5"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#6B461D]" />
                    Volume Geral
                  </label>
                  <span className="font-mono-nums font-bold text-[#2D1A0B] bg-[#E8D2A4] border border-[#8C6126]/60 px-2 py-0.5 text-[11px]">
                    {settings.muted ? 0 : settings.masterVolume}/10
                  </span>
                </div>
                <input
                  id="slider-master-vol"
                  type="range"
                  min={0}
                  max={10}
                  step={1}
                  value={settings.muted ? 0 : settings.masterVolume}
                  onChange={(e) => handleMasterVolume(Number(e.target.value))}
                  aria-label="Volume Geral de 0 a 10"
                  className="w-full h-2 rounded-sm appearance-none cursor-pointer bg-[#B89863]/70 accent-[#9A6A1E]"
                />
                <div className="flex justify-between text-[9.5px] font-mono-nums text-[#6B461D] px-0.5">
                  <span>0</span>
                  <span>5</span>
                  <span>10</span>
                </div>
              </div>

              {/* Music Volume 0-10 Slider */}
              <div className="space-y-1.5 p-2.5 bg-[#F7EBCF]/60 border border-[#8C6126]/40">
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="slider-music-vol"
                    className="font-display font-bold text-[#3B2310] flex items-center gap-1.5"
                  >
                    <Music className="w-3.5 h-3.5 text-[#6B461D]" />
                    Volume da Música
                  </label>
                  <span className="font-mono-nums font-bold text-[#2D1A0B] bg-[#E8D2A4] border border-[#8C6126]/60 px-2 py-0.5 text-[11px]">
                    {settings.musicVolume}/10
                  </span>
                </div>
                <input
                  id="slider-music-vol"
                  type="range"
                  min={0}
                  max={10}
                  step={1}
                  value={settings.musicVolume}
                  onChange={(e) => handleMusicVolume(Number(e.target.value))}
                  aria-label="Volume da Música de 0 a 10"
                  className="w-full h-2 rounded-sm appearance-none cursor-pointer bg-[#B89863]/70 accent-[#9A6A1E]"
                />
                <div className="flex justify-between text-[9.5px] font-mono-nums text-[#6B461D] px-0.5">
                  <span>0</span>
                  <span>5</span>
                  <span>10</span>
                </div>
              </div>

              {/* Sound Effects Volume 0-10 Slider */}
              <div className="space-y-1.5 p-2.5 bg-[#F7EBCF]/60 border border-[#8C6126]/40">
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="slider-sfx-vol"
                    className="font-display font-bold text-[#3B2310] flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#6B461D]" />
                    Som de Efeitos
                  </label>
                  <span className="font-mono-nums font-bold text-[#2D1A0B] bg-[#E8D2A4] border border-[#8C6126]/60 px-2 py-0.5 text-[11px]">
                    {settings.sfxVolume}/10
                  </span>
                </div>
                <input
                  id="slider-sfx-vol"
                  type="range"
                  min={0}
                  max={10}
                  step={1}
                  value={settings.sfxVolume}
                  onChange={(e) => handleSfxVolume(Number(e.target.value))}
                  aria-label="Som de Efeitos de 0 a 10"
                  className="w-full h-2 rounded-sm appearance-none cursor-pointer bg-[#B89863]/70 accent-[#9A6A1E]"
                />
                <div className="flex justify-between text-[9.5px] font-mono-nums text-[#6B461D] px-0.5">
                  <span>0</span>
                  <span>5</span>
                  <span>10</span>
                </div>
              </div>

              <div className="homm-scroll-divider" />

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
          </div>
        </ScrollNoticeFrame>
      </div>
    </div>
  );
};
