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

const MAX_SAVED_GAMES = 25;

function slugifyFileName(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'jogo_salvo'
  );
}

export function saveGameByName(
  rawName: string,
  state: GameState,
  overwriteSlotId?: string
): { ok: boolean; error?: string; slot?: SavedGameSlot; replaced?: boolean; slots: SavedGameSlot[] } {
  try {
    const cleanName = rawName.trim() || `${state.mapName} · M${state.month}·S${state.week}·D${state.day}`;
    const existingList = listSavedGames();
    const matchById = overwriteSlotId
      ? existingList.find((s) => s.slotId === overwriteSlotId)
      : undefined;
    const matchByName = existingList.find(
      (s) => s.label.trim().toLowerCase() === cleanName.toLowerCase()
    );
    const target = matchById || matchByName;
    const slotId =
      target?.slotId ||
      `save_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const builtInCheck = resolveScenarioById(state.mapId);
    const usesBuiltInTiles = Boolean(builtInCheck && builtInCheck.tiles.length === state.tiles.length);
    const activePlayer = state.players[state.activePlayerIndex] || state.players[0];
    const compactState: GameState = usesBuiltInTiles
      ? { ...state, tiles: [] }
      : state;

    const entry: SavedGameSlot = {
      slotId,
      label: cleanName,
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

    const filtered = existingList.filter((s) => s.slotId !== slotId);
    const next = [entry, ...filtered].slice(0, MAX_SAVED_GAMES);
    localStorage.setItem(SAVES_KEY, JSON.stringify(next));
    return { ok: true, slot: entry, replaced: Boolean(target), slots: next };
  } catch {
    return {
      ok: false,
      error: 'Espaço insuficiente no navegador para salvar este jogo. Exporte um ficheiro ou exclua saves antigos.',
      slots: listSavedGames(),
    };
  }
}

export function saveGameToSlot(
  slotId: string,
  state: GameState,
  customLabel?: string
): { ok: boolean; error?: string; slots: SavedGameSlot[] } {
  const res = saveGameByName(
    customLabel || `${state.mapName} · M${state.month}·S${state.week}·D${state.day}`,
    state,
    slotId
  );
  return { ok: res.ok, error: res.error, slots: res.slots };
}

export function exportSaveToFile(slot: SavedGameSlot): void {
  const payload = JSON.stringify(
    {
      format: 'eldoria_save_v1',
      slot,
    },
    null,
    2
  );
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugifyFileName(slot.label)}.eldoria.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importSaveFromFile(
  file: File
): Promise<{ ok: boolean; slot?: SavedGameSlot; error?: string; slots: SavedGameSlot[] }> {
  try {
    const text = await file.text();
    const parsed = JSON.parse(text) as { format?: string; slot?: SavedGameSlot } | SavedGameSlot;
    const rawSlot =
      parsed && typeof parsed === 'object' && 'slot' in parsed && parsed.slot
        ? parsed.slot
        : (parsed as SavedGameSlot);
    if (!rawSlot || typeof rawSlot !== 'object' || !rawSlot.state || !rawSlot.mapId) {
      return {
        ok: false,
        error: 'Ficheiro inválido. Escolha um ficheiro .eldoria.json salvo por este jogo.',
        slots: listSavedGames(),
      };
    }
    const restoredTest = restoreSavedGame(rawSlot);
    if (!restoredTest) {
      return {
        ok: false,
        error: 'Não foi possível restaurar o mapa deste ficheiro salvo.',
        slots: listSavedGames(),
      };
    }
    const slotId = `save_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const entry: SavedGameSlot = {
      ...rawSlot,
      slotId,
      label: rawSlot.label?.trim() || file.name.replace(/\.eldoria\.json$|\.json$/i, '') || rawSlot.mapName,
      savedAt: rawSlot.savedAt || new Date().toISOString(),
    };
    const next = [entry, ...listSavedGames()].slice(0, MAX_SAVED_GAMES);
    localStorage.setItem(SAVES_KEY, JSON.stringify(next));
    return { ok: true, slot: entry, slots: next };
  } catch {
    return {
      ok: false,
      error: 'Erro ao ler o ficheiro. Verifique se é um arquivo .json válido.',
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
