import { useEffect, useState } from 'react';

const SHEET_CASTLE = '/src/assets/images/sheet_castle_units_1797863018828.jpg';
const SHEET_NECRO = '/src/assets/images/sheet_necro_units_1797863019639.jpg';
const SHEET_TOWER = '/src/assets/images/sheet_tower_units_1797863020914.jpg';
const SHEET_CASTLES = '/src/assets/images/sheet_map_castles_1797863022880.jpg';
const SHEET_PROPS = '/src/assets/images/sheet_map_props_1797863022654.jpg';
const SHEET_EXTRAS = '/src/assets/images/sheet_neutral_extras_1797863022449.jpg';
const SHEET_RESOURCES_A = '/src/assets/images/sheet_map_resources_a_1797863770685.jpg';
const SHEET_LANDMARKS_B = '/src/assets/images/sheet_map_landmarks_b_1797863771042.jpg';
const SHEET_RESOURCES_C = '/src/assets/images/sheet_map_resources_c_1797863771768.jpg';
const SHEET_MICRO_PROPS = '/src/assets/images/sheet_map_micro_props_1797972911006.jpg';
const SHEET_SPELLS_A = '/src/assets/images/sheet_spells_a_1798130492046.jpg';
const SHEET_SPELLS_B = '/src/assets/images/sheet_spells_b_1798130495495.jpg';
const SHEET_SPELLS_C = '/src/assets/images/sheet_spells_c_1798130492166.jpg';

export type SpriteSpec = {
  sheet: string;
  cols: number;
  rows: number;
  col: number;
  row: number;
  /** Optional fractional cell padding tweaks (positive expands inward, negative bleeds out) */
  padX?: number;
  padY?: number;
  /** Bottom alignment inside output square canvas (0 = fill/center, 1 = grounded bottom) */
  ground?: boolean;
  /** Tight-crop painted icon on dark obsidian background without erasing internal shadows */
  darkCrop?: boolean;
  /** Fill edge-to-edge when the icon itself is a full square painting */
  darkBleed?: boolean;
};

export const SPRITE_REGISTRY: Record<string, SpriteSpec> = {
  // Castle (Order) Units + Mounted Hero
  pikeman: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  marksman: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  griffin: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  crusader: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  monk: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  cavalier: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  archangel: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  hero_order: { sheet: SHEET_CASTLE, cols: 4, rows: 2, col: 3, row: 1, ground: true },

  // Necropolis Units + Mounted Hero
  skeleton: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  zombie: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  wraith: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  vampire_lord: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  lich: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  dread_knight: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  bone_dragon: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  hero_necropolis: { sheet: SHEET_NECRO, cols: 4, rows: 2, col: 3, row: 1, ground: true },

  // Tower (Arcane) Units + Mounted Hero
  gremlin: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 0, row: 0, ground: true },
  gargoyle: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 1, row: 0, ground: true },
  iron_golem: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 2, row: 0, ground: true },
  mage: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 3, row: 0, ground: true },
  genie: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 0, row: 1, ground: true },
  naga_queen: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 1, row: 1, ground: true },
  titan: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 2, row: 1, ground: true },
  hero_arcane: { sheet: SHEET_TOWER, cols: 4, rows: 2, col: 3, row: 1, ground: true },

  // Neutral Creatures + Map Landmarks
  minotaur_king: { sheet: SHEET_EXTRAS, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  ruby_dragon: { sheet: SHEET_EXTRAS, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  prop_arena: { sheet: SHEET_EXTRAS, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  prop_fountain: { sheet: SHEET_EXTRAS, cols: 2, rows: 2, col: 1, row: 1, ground: true },

  // Castles & Windmill
  castle_order: { sheet: SHEET_CASTLES, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  castle_necropolis: { sheet: SHEET_CASTLES, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  castle_arcane: { sheet: SHEET_CASTLES, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  prop_windmill: { sheet: SHEET_CASTLES, cols: 2, rows: 2, col: 1, row: 1, ground: true },

  // Forests, Mountains, Mines & Chest
  prop_forest: { sheet: SHEET_PROPS, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  prop_mountain: { sheet: SHEET_PROPS, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  prop_mine: { sheet: SHEET_PROPS, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  prop_chest: { sheet: SHEET_PROPS, cols: 2, rows: 2, col: 1, row: 1, ground: true },

  // Painted Resource Pickups (Sheet A & C)
  prop_gold_pile: { sheet: SHEET_RESOURCES_A, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  prop_wood_pile: { sheet: SHEET_RESOURCES_A, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  prop_ore_pile: { sheet: SHEET_RESOURCES_A, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  prop_gems_pile: { sheet: SHEET_RESOURCES_A, cols: 2, rows: 2, col: 1, row: 1, ground: true },
  prop_mercury_pile: { sheet: SHEET_RESOURCES_C, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  prop_sulfur_pile: { sheet: SHEET_RESOURCES_C, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  prop_crystal_pile: { sheet: SHEET_RESOURCES_C, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  prop_artifact_relic: { sheet: SHEET_RESOURCES_C, cols: 2, rows: 2, col: 1, row: 1, ground: true },

  // Painted Landmarks (Sheet B)
  prop_waterwheel: { sheet: SHEET_LANDMARKS_B, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  prop_campfire: { sheet: SHEET_LANDMARKS_B, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  prop_learning_stone: { sheet: SHEET_LANDMARKS_B, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  prop_shrine: { sheet: SHEET_LANDMARKS_B, cols: 2, rows: 2, col: 1, row: 1, ground: true },

  // Small (50% scale) Decorative Terrain Props (Micro Props Sheet)
  prop_boulder_cluster: { sheet: SHEET_MICRO_PROPS, cols: 2, rows: 2, col: 0, row: 0, ground: true },
  prop_ruin_pillars: { sheet: SHEET_MICRO_PROPS, cols: 2, rows: 2, col: 1, row: 0, ground: true },
  prop_thicket: { sheet: SHEET_MICRO_PROPS, cols: 2, rows: 2, col: 0, row: 1, ground: true },
  prop_fallen_log: { sheet: SHEET_MICRO_PROPS, cols: 2, rows: 2, col: 1, row: 1, ground: true },

  // Painted Spell Icons (12 Spells on dark obsidian sheets)
  spell_magic_arrow: { sheet: SHEET_SPELLS_A, cols: 2, rows: 2, col: 0, row: 0, darkCrop: true, darkBleed: true },
  spell_bless: { sheet: SHEET_SPELLS_A, cols: 2, rows: 2, col: 1, row: 0, darkCrop: true, darkBleed: true },
  spell_curse: { sheet: SHEET_SPELLS_A, cols: 2, rows: 2, col: 0, row: 1, darkCrop: true, darkBleed: true },
  spell_haste: { sheet: SHEET_SPELLS_A, cols: 2, rows: 2, col: 1, row: 1, darkCrop: true, darkBleed: true },

  spell_shield: { sheet: SHEET_SPELLS_B, cols: 2, rows: 2, col: 0, row: 0, darkCrop: true },
  spell_slow: { sheet: SHEET_SPELLS_B, cols: 2, rows: 2, col: 1, row: 0, darkCrop: true },
  spell_cure: { sheet: SHEET_SPELLS_B, cols: 2, rows: 2, col: 0, row: 1, darkCrop: true },
  spell_stone_skin: { sheet: SHEET_SPELLS_B, cols: 2, rows: 2, col: 1, row: 1, darkCrop: true },

  spell_lightning: { sheet: SHEET_SPELLS_C, cols: 2, rows: 2, col: 0, row: 0, darkCrop: true },
  spell_fireball: { sheet: SHEET_SPELLS_C, cols: 2, rows: 2, col: 1, row: 0, darkCrop: true },
  spell_chain_lightning: { sheet: SHEET_SPELLS_C, cols: 2, rows: 2, col: 0, row: 1, darkCrop: true },
  spell_resurrection: { sheet: SHEET_SPELLS_C, cols: 2, rows: 2, col: 1, row: 1, darkCrop: true },
};

const sheetImageCache = new Map<string, Promise<HTMLImageElement>>();
const spriteUrlCache = new Map<string, string>();
const spritePromiseCache = new Map<string, Promise<string | null>>();

function loadSheet(url: string): Promise<HTMLImageElement> {
  const existing = sheetImageCache.get(url);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
  sheetImageCache.set(url, p);
  return p;
}

function isBgWhite(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  // Crisp tolerance for pure flat white #FFFFFF JPEGs
  return min >= 224 && max - min <= 26;
}

function isSoftFringeWhite(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return min >= 186 && max - min <= 34;
}

function extractTransparentSprite(img: HTMLImageElement, spec: SpriteSpec): string | null {
  try {
    const cellW = img.naturalWidth / spec.cols;
    const cellH = img.naturalHeight / spec.rows;
    const sx = Math.max(0, Math.floor(spec.col * cellW + (spec.padX || 0) * cellW));
    const sy = Math.max(0, Math.floor(spec.row * cellH + (spec.padY || 0) * cellH));
    const sw = Math.min(img.naturalWidth - sx, Math.floor(cellW - (spec.padX || 0) * cellW * 2));
    const sh = Math.min(img.naturalHeight - sy, Math.floor(cellH - (spec.padY || 0) * cellH * 2));
    if (sw <= 4 || sh <= 4) return null;

    const work = document.createElement('canvas');
    work.width = sw;
    work.height = sh;
    const wctx = work.getContext('2d', { willReadFrequently: true });
    if (!wctx) return null;
    wctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

    const imgData = wctx.getImageData(0, 0, sw, sh);
    const data = imgData.data;

    if (spec.darkCrop) {
      // Sample average obsidian background from the 4 corners of the quadrant
      const corners = [
        0,
        (sw - 1) * 4,
        (sh - 1) * sw * 4,
        ((sh - 1) * sw + (sw - 1)) * 4,
      ];
      let bgR = 0;
      let bgG = 0;
      let bgB = 0;
      for (const cOff of corners) {
        bgR += data[cOff];
        bgG += data[cOff + 1];
        bgB += data[cOff + 2];
      }
      bgR /= 4;
      bgG /= 4;
      bgB /= 4;

      const diffThresh = spec.darkBleed ? 22 : 24;
      let minX = sw;
      let minY = sh;
      let maxX = -1;
      let maxY = -1;

      for (let y = 0; y < sh; y++) {
        let rowCount = 0;
        let rowMinX = sw;
        let rowMaxX = -1;
        for (let x = 0; x < sw; x++) {
          const off = (y * sw + x) * 4;
          const dist = Math.max(
            Math.abs(data[off] - bgR),
            Math.abs(data[off + 1] - bgG),
            Math.abs(data[off + 2] - bgB)
          );
          if (dist > diffThresh) {
            rowCount++;
            if (x < rowMinX) rowMinX = x;
            if (x > rowMaxX) rowMaxX = x;
          }
        }
        if (rowCount >= 4) {
          if (rowMinX < minX) minX = rowMinX;
          if (rowMaxX > maxX) maxX = rowMaxX;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }

      if (maxX <= minX || maxY <= minY) return null;

      // Trim 2px inward for full-bleed painted squares so zero dark outer rim leaks in
      const inset = spec.darkBleed ? 2 : 0;
      const sx2 = Math.min(maxX, minX + inset);
      const sy2 = Math.min(maxY, minY + inset);
      const cropW = Math.max(4, maxX - minX + 1 - inset * 2);
      const cropH = Math.max(4, maxY - minY + 1 - inset * 2);

      const outSize = 256;
      const out = document.createElement('canvas');
      out.width = outSize;
      out.height = outSize;
      const octx = out.getContext('2d');
      if (!octx) return null;

      octx.fillStyle = `rgb(${Math.round(bgR)}, ${Math.round(bgG)}, ${Math.round(bgB)})`;
      octx.fillRect(0, 0, outSize, outSize);
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';

      if (spec.darkBleed) {
        const scale = Math.max(outSize / cropW, outSize / cropH);
        const dw = cropW * scale;
        const dh = cropH * scale;
        octx.drawImage(work, sx2, sy2, cropW, cropH, (outSize - dw) / 2, (outSize - dh) / 2, dw, dh);
      } else {
        const maxDraw = outSize * 0.9;
        const scale = Math.min(maxDraw / cropW, maxDraw / cropH);
        const dw = cropW * scale;
        const dh = cropH * scale;
        octx.drawImage(work, sx2, sy2, cropW, cropH, (outSize - dw) / 2, (outSize - dh) / 2, dw, dh);
      }

      return out.toDataURL('image/png');
    }

    const total = sw * sh;
    const visited = new Uint8Array(total);
    const stack = new Int32Array(total);
    let sp = 0;

    const pushIfBg = (x: number, y: number) => {
      const idx = y * sw + x;
      if (visited[idx]) return;
      const off = idx * 4;
      if (isBgWhite(data[off], data[off + 1], data[off + 2])) {
        visited[idx] = 1;
        stack[sp++] = idx;
      }
    };

    // Seed flood fill from all 4 outer edges of the cell
    for (let x = 0; x < sw; x++) {
      pushIfBg(x, 0);
      pushIfBg(x, sh - 1);
    }
    for (let y = 0; y < sh; y++) {
      pushIfBg(0, y);
      pushIfBg(sw - 1, y);
    }

    // BFS remove exterior white background
    while (sp > 0) {
      const idx = stack[--sp];
      const off = idx * 4;
      data[off + 3] = 0;
      const x = idx % sw;
      const y = (idx - x) / sw;
      if (x > 0) pushIfBg(x - 1, y);
      if (x < sw - 1) pushIfBg(x + 1, y);
      if (y > 0) pushIfBg(x, y - 1);
      if (y < sh - 1) pushIfBg(x, y + 1);
    }

    // Subtle 1px fringe de-halo along removed white boundaries
    const alphaCopy = new Uint8Array(total);
    for (let i = 0; i < total; i++) alphaCopy[i] = data[i * 4 + 3];

    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const idx = y * sw + x;
        if (alphaCopy[idx] === 0) continue;
        const nearZero =
          alphaCopy[idx - 1] === 0 ||
          alphaCopy[idx + 1] === 0 ||
          alphaCopy[idx - sw] === 0 ||
          alphaCopy[idx + sw] === 0;
        if (!nearZero) continue;
        const off = idx * 4;
        const r = data[off];
        const g = data[off + 1];
        const b = data[off + 2];
        if (isSoftFringeWhite(r, g, b)) {
          data[off + 3] = Math.round(data[off + 3] * 0.25);
        }
      }
    }

    wctx.putImageData(imgData, 0, 0);

    // Find tight bounding box of real non-transparent pixels (skip isolated 1px JPEG specks)
    let minX = sw;
    let minY = sh;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < sh; y++) {
      let rowOpaqueCount = 0;
      let rowStrongCount = 0;
      let rowMinX = sw;
      let rowMaxX = -1;
      for (let x = 0; x < sw; x++) {
        const a = data[(y * sw + x) * 4 + 3];
        if (a > 42) {
          rowOpaqueCount++;
          if (a > 140) rowStrongCount++;
          if (x < rowMinX) rowMinX = x;
          if (x > rowMaxX) rowMaxX = x;
        }
      }
      if (rowOpaqueCount >= 2 || rowStrongCount >= 1) {
        if (rowMinX < minX) minX = rowMinX;
        if (rowMaxX > maxX) maxX = rowMaxX;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }

    if (maxX <= minX || maxY <= minY) return null;

    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;

    // Output crisp normalized transparent sprite canvas (384x384 for sharp 2x-3x zoom)
    const outSize = 384;
    const out = document.createElement('canvas');
    out.width = outSize;
    out.height = outSize;
    const octx = out.getContext('2d');
    if (!octx) return null;

    const maxDraw = outSize * (spec.ground ? 0.95 : 0.92);
    const scale = Math.min(maxDraw / cropW, maxDraw / cropH);
    const dw = cropW * scale;
    const dh = cropH * scale;
    const dx = (outSize - dw) / 2;
    const dy = spec.ground ? outSize - dh : (outSize - dh) / 2;

    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(work, minX, minY, cropW, cropH, dx, dy, dw, dh);

    return out.toDataURL('image/png');
  } catch {
    return null;
  }
}

export function getCachedSpriteUrl(key: string): string | null {
  return spriteUrlCache.get(key) || null;
}

export function loadSpriteUrl(key: string): Promise<string | null> {
  const cached = spriteUrlCache.get(key);
  if (cached) return Promise.resolve(cached);
  const existing = spritePromiseCache.get(key);
  if (existing) return existing;
  const spec = SPRITE_REGISTRY[key];
  if (!spec) return Promise.resolve(null);

  const p = loadSheet(spec.sheet)
    .then((img) => {
      const url = extractTransparentSprite(img, spec);
      if (url) spriteUrlCache.set(key, url);
      return url;
    })
    .catch(() => null);

  spritePromiseCache.set(key, p);
  return p;
}

export function preloadAllSprites(): void {
  Object.keys(SPRITE_REGISTRY).forEach((k) => {
    void loadSpriteUrl(k);
  });
}

export function useSpriteUrl(key: string): string | null {
  const [url, setUrl] = useState<string | null>(() => getCachedSpriteUrl(key));

  useEffect(() => {
    const cached = getCachedSpriteUrl(key);
    if (cached) {
      setUrl(cached);
      return;
    }
    let cancelled = false;
    loadSpriteUrl(key).then((result) => {
      if (!cancelled && result) setUrl(result);
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return url;
}
