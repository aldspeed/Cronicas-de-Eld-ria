import { resolveScenarioById } from '../shared/gameData.ts';
import type { GameState } from '../shared/gameTypes.ts';

export type GameSpeed = 'normal' | 'fast' | 'instant';

export interface GameSettings {
  muted: boolean;
  masterVolume: number; // 0..10
  musicVolume: number; // 0..10
  sfxVolume: number; // 0..10
  moveSpeed: GameSpeed;
  battleSpeed: GameSpeed;
}

export interface SavedGameSlot {
  slotId: string;
  label: string;
  savedAt: string;
  mapId: string;
  mapName: string;
  month: number;
  week: number;
  day: number;
  playerName: string;
  heroCount: number;
  castleCount: number;
  usesBuiltInTiles: boolean;
  state: GameState;
}

const SETTINGS_KEY = 'eldoria_settings_v1';
const SAVES_KEY = 'eldoria_saves_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  muted: false,
  masterVolume: 8,
  musicVolume: 7,
  sfxVolume: 8,
  moveSpeed: 'normal',
  battleSpeed: 'normal',
};

export const MOVE_STEP_MS: Record<GameSpeed, number> = {
  normal: 155,
  fast: 95,
  instant: 20,
};

export const BATTLE_AI_STEP_MS: Record<GameSpeed, number> = {
  normal: 520,
  fast: 240,
  instant: 55,
};

export const BATTLE_ANIM_SCALE: Record<GameSpeed, number> = {
  normal: 1,
  fast: 0.5,
  instant: 0.14,
};

export function loadGameSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const validSpeed = (v: unknown): GameSpeed =>
      v === 'fast' || v === 'instant' ? v : 'normal';
    const clampVol = (v: unknown, fallback: number): number => {
      if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
      return Math.max(0, Math.min(10, Math.round(v)));
    };
    return {
      muted: Boolean(parsed.muted),
      masterVolume: clampVol(parsed.masterVolume, DEFAULT_SETTINGS.masterVolume),
      musicVolume: clampVol(parsed.musicVolume, DEFAULT_SETTINGS.musicVolume),
      sfxVolume: clampVol(parsed.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
      moveSpeed: validSpeed(parsed.moveSpeed),
      battleSpeed: validSpeed(parsed.battleSpeed),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function listSavedGames(): SavedGameSlot[] {
  try {
    const raw = localStorage.getItem(SAVES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedGameSlot[]) : [];
  } catch {
    return [];
  }
}

export function saveGameToSlot(
  slotId: string,
  state: GameState,
  customLabel?: string
): { ok: boolean; error?: string; slots: SavedGameSlot[] } {
  try {
    const builtInCheck = resolveScenarioById(state.mapId);
    const usesBuiltInTiles = Boolean(builtInCheck && builtInCheck.tiles.length === state.tiles.length);
    const activePlayer = state.players[state.activePlayerIndex] || state.players[0];
    const compactState: GameState = usesBuiltInTiles
      ? { ...state, tiles: [] }
      : state;

    const entry: SavedGameSlot = {
      slotId,
      label: customLabel || `${state.mapName} · M${state.month}·S${state.week}·D${state.day}`,
      savedAt: new Date().toISOString(),
      mapId: state.mapId,
      mapName: state.mapName,
      month: state.month,
      week: state.week,
      day: state.day,
      playerName: activePlayer?.name || 'Soberano',
      heroCount: state.heroes.filter((h) => h.ownerId === activePlayer?.id).length,
      castleCount: state.castles.filter((c) => c.ownerId === activePlayer?.id).length,
      usesBuiltInTiles,
      state: compactState,
    };

    const existing = listSavedGames().filter((s) => s.slotId !== slotId);
    const next = [entry, ...existing].slice(0, 5);
    localStorage.setItem(SAVES_KEY, JSON.stringify(next));
    return { ok: true, slots: next };
  } catch {
    return {
      ok: false,
      error: 'Espaço insuficiente no navegador para salvar este mapa.',
      slots: listSavedGames(),
    };
  }
}

export function restoreSavedGame(slot: SavedGameSlot): GameState | null {
  try {
    const rawState = JSON.parse(JSON.stringify(slot.state)) as GameState;
    if (slot.usesBuiltInTiles || !Array.isArray(rawState.tiles) || rawState.tiles.length === 0) {
      const rebuilt = resolveScenarioById(slot.mapId);
      if (rebuilt) {
        rawState.tiles = rebuilt.tiles;
      }
    }
    if (!rawState.tiles || rawState.tiles.length === 0) return null;
    if (rawState.pendingDiplomacy === undefined) rawState.pendingDiplomacy = null;
    return rawState;
  } catch {
    return null;
  }
}

export function deleteSavedGameSlot(slotId: string): SavedGameSlot[] {
  try {
    const next = listSavedGames().filter((s) => s.slotId !== slotId);
    localStorage.setItem(SAVES_KEY, JSON.stringify(next));
    return next;
  } catch {
    return listSavedGames();
  }
}
