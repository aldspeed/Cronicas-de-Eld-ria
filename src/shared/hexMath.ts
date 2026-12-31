import type { HexTile, TerrainType } from './gameTypes.ts';

export const hexKey = (q: number, r: number): string => `${q},${r}`;

// Odd-r offset coordinates to cube coordinates (pointy-top hexes)
export function offsetToCube(q: number, r: number): { x: number; y: number; z: number } {
  const x = q - ((r - (r & 1)) >> 1);
  const z = r;
  const y = -x - z;
  return { x, y, z };
}

export function hexDistance(q1: number, r1: number, q2: number, r2: number): number {
  const a = offsetToCube(q1, r1);
  const b = offsetToCube(q2, r2);
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z));
}

const EVEN_ROW_DIRS = [
  [1, 0],
  [0, -1],
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

const ODD_ROW_DIRS = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [0, 1],
  [1, 1],
];

export function getHexNeighbors(
  q: number,
  r: number,
  width: number,
  height: number
): { q: number; r: number }[] {
  const dirs = (r & 1) === 0 ? EVEN_ROW_DIRS : ODD_ROW_DIRS;
  const result: { q: number; r: number }[] = [];
  for (const [dq, dr] of dirs) {
    const nq = q + dq;
    const nr = r + dr;
    if (nq >= 0 && nq < width && nr >= 0 && nr < height) {
      result.push({ q: nq, r: nr });
    }
  }
  return result;
}

export function getHexesInRadius(
  centerQ: number,
  centerR: number,
  radius: number,
  width: number,
  height: number
): { q: number; r: number }[] {
  const res: { q: number; r: number }[] = [];
  const rMin = Math.max(0, centerR - radius);
  const rMax = Math.min(height - 1, centerR + radius);
  const qMin = Math.max(0, centerQ - radius - 1);
  const qMax = Math.min(width - 1, centerQ + radius + 1);
  for (let r = rMin; r <= rMax; r++) {
    for (let q = qMin; q <= qMax; q++) {
      if (hexDistance(centerQ, centerR, q, r) <= radius) {
        res.push({ q, r });
      }
    }
  }
  return res;
}

export function getTerrainMoveCost(terrain: TerrainType): number {
  switch (terrain) {
    case 'road':
      return 0.75;
    case 'grass':
      return 1;
    case 'sand':
      return 1.5;
    case 'forest':
      return Infinity;
    case 'swamp':
      return 2;
    case 'mountain':
    case 'water':
      return Infinity;
  }
}

export function isTerrainPassable(terrain: TerrainType): boolean {
  return terrain !== 'mountain' && terrain !== 'water' && terrain !== 'forest';
}

export type MicroPropKey =
  | 'prop_boulder_cluster'
  | 'prop_ruin_pillars'
  | 'prop_thicket'
  | 'prop_fallen_log'
  | 'decor_flowers'
  | 'decor_mushrooms'
  | 'decor_stones'
  | 'decor_reeds'
  | 'decor_cactus'
  | 'decor_crystals'
  | 'decor_hillock'
  | 'decor_sand_rocks'
  | 'decor_signpost'
  | 'decor_well'
  | 'decor_statue'
  | 'decor_obelisk'
  | 'decor_wagon'
  | 'decor_cairn'
  | 'decor_hay'
  | 'decor_ivy_wall';

export const MICRO_PROPS: readonly MicroPropKey[] = [
  'prop_boulder_cluster',
  'prop_ruin_pillars',
  'prop_thicket',
  'prop_fallen_log',
  'decor_flowers',
  'decor_mushrooms',
  'decor_stones',
  'decor_reeds',
  'decor_cactus',
  'decor_crystals',
  'decor_hillock',
  'decor_sand_rocks',
  'decor_signpost',
  'decor_well',
  'decor_statue',
  'decor_obelisk',
  'decor_wagon',
  'decor_cairn',
  'decor_hay',
  'decor_ivy_wall',
];

/** Flat low-profile ground dressing that heroes can walk right over */
export const PASSABLE_MICRO_PROPS: ReadonlySet<MicroPropKey> = new Set([
  'decor_flowers',
  'decor_mushrooms',
  'decor_stones',
  'decor_reeds',
  'decor_hillock',
]);

export function propHash(q: number, r: number): number {
  let n = Math.imul(q, 374761393) + Math.imul(r, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  return (Math.imul(n, 1274126177) >>> 0) % 1000;
}

/** Smooth low-frequency biome region selector (0..1) so groves & prop clusters feel natural instead of salt-and-pepper */
export function regionNoise(q: number, r: number, scale: number, seed = 17): number {
  const sx = q / scale;
  const sy = r / scale;
  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  const fx = sx - x0;
  const fy = sy - y0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const h = (ix: number, iy: number) => propHash(ix + seed * 31, iy - seed * 17) / 1000;
  const a = h(x0, y0);
  const b = h(x0 + 1, y0);
  const c = h(x0, y0 + 1);
  const d = h(x0 + 1, y0 + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export interface TerrainPropSpec {
  key: string;
  w: number;
  h: number;
  sinkY: number;
  shadowRx: number;
  shadowRy: number;
}

const FOREST_DIMENSIONS: Record<string, { w: number; h: number; sinkY: number }> = {
  prop_forest: { w: 88, h: 78, sinkY: 26 },
  forest_oak: { w: 86, h: 76, sinkY: 26 },
  forest_autumn: { w: 84, h: 74, sinkY: 26 },
  forest_willow: { w: 86, h: 74, sinkY: 26 },
  forest_pine: { w: 82, h: 80, sinkY: 26 },
  forest_blossom: { w: 82, h: 72, sinkY: 25 },
  forest_dead: { w: 80, h: 70, sinkY: 25 },
  forest_palm: { w: 84, h: 76, sinkY: 26 },
  forest_redwood: { w: 92, h: 92, sinkY: 27 },
  forest_cypress: { w: 76, h: 80, sinkY: 26 },
  forest_saplings: { w: 72, h: 62, sinkY: 24 },
  forest_elder_oak: { w: 90, h: 80, sinkY: 27 },
  forest_taiga: { w: 86, h: 84, sinkY: 27 },
  forest_oasis: { w: 88, h: 74, sinkY: 26 },
  forest_mangrove: { w: 86, h: 74, sinkY: 26 },
  forest_acacia: { w: 84, h: 68, sinkY: 25 },
  forest_birch: { w: 80, h: 74, sinkY: 25 },
};

const MOUNTAIN_DIMENSIONS: Record<string, { w: number; h: number; sinkY: number }> = {
  prop_mountain: { w: 120, h: 88, sinkY: 31 },
  mountain_snow: { w: 124, h: 88, sinkY: 31 },
  mountain_highland: { w: 120, h: 80, sinkY: 30 },
  mountain_mesa: { w: 122, h: 78, sinkY: 30 },
  mountain_volcanic: { w: 122, h: 86, sinkY: 31 },
  mountain_icy_spire: { w: 124, h: 92, sinkY: 31 },
  mountain_foothills: { w: 116, h: 72, sinkY: 29 },
  mountain_spires: { w: 118, h: 88, sinkY: 31 },
  mountain_volcano_crater: { w: 126, h: 84, sinkY: 31 },
};

function sampleBiomeContext(
  q: number,
  r: number,
  targetTerrain: 'forest' | 'mountain',
  getTerrainAt?: (nq: number, nr: number) => TerrainType | undefined
) {
  let sandCount = 0;
  let swampCount = 0;
  let waterCount = 0;
  let forestCount = 0;
  let mountainCount = 0;
  let nearWater = false;
  let nearRoad = false;
  let sameRing1 = 0;
  let sameRing2 = 0;

  if (getTerrainAt) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dq = -3; dq <= 3; dq++) {
        if (dq === 0 && dr === 0) continue;
        const nq = q + dq;
        const nr = r + dr;
        const dist = hexDistance(q, r, nq, nr);
        if (dist === 0 || dist > 2) continue;
        const nt = getTerrainAt(nq, nr);
        if (!nt) continue;
        const weight = dist === 1 ? 2 : 1;
        if (nt === 'sand') sandCount += weight;
        else if (nt === 'swamp') swampCount += weight;
        else if (nt === 'water') {
          waterCount += weight;
          if (dist === 1) nearWater = true;
        } else if (nt === 'road') {
          nearRoad = true;
        } else if (nt === 'forest') forestCount += weight;
        else if (nt === 'mountain') mountainCount += weight;
        if (nt === targetTerrain) {
          if (dist === 1) sameRing1++;
          else sameRing2++;
        }
      }
    }
  }

  return { sandCount, swampCount, waterCount, forestCount, mountainCount, nearWater, nearRoad, sameRing1, sameRing2 };
}

export function getForestVariantSpec(
  q: number,
  r: number,
  getTerrainAt?: (nq: number, nr: number) => TerrainType | undefined
): TerrainPropSpec {
  const hVal = propHash(q, r);
  const h2 = propHash(q + 31, r + 19);
  const ctx = sampleBiomeContext(q, r, 'forest', getTerrainAt);
  const isCore = ctx.sameRing1 >= 4 || (ctx.sameRing1 >= 3 && ctx.sameRing2 >= 6);
  const isEdge = ctx.sameRing1 <= 1;

  let key = 'forest_oak';
  if (ctx.sandCount >= 2 && ctx.sandCount >= ctx.swampCount) {
    if (ctx.nearWater) key = 'forest_oasis';
    else if (h2 % 13 === 0 && !isEdge) key = 'forest_oasis';
    else if (isEdge && hVal % 3 === 0) key = 'forest_dead';
    else if (h2 % 2 === 0) key = 'forest_palm';
    else key = 'forest_acacia';
  } else if (ctx.swampCount >= 2) {
    if (ctx.nearWater || h2 % 3 === 0) key = 'forest_mangrove';
    else if (hVal % 4 === 0) key = 'forest_dead';
    else key = 'forest_willow';
  } else if (ctx.mountainCount >= 3) {
    if (isCore) key = h2 % 3 === 0 ? 'forest_redwood' : 'forest_taiga';
    else if (isEdge) key = h2 % 2 === 0 ? 'forest_birch' : 'forest_saplings';
    else key = h2 % 3 === 0 ? 'forest_birch' : h2 % 2 === 0 ? 'forest_pine' : 'forest_taiga';
  } else if (ctx.nearRoad && !isCore) {
    // Tall, structured corridor species along roads to visually frame & guide paths
    const patch = regionNoise(q, r, 10, 53);
    if (patch < 0.28) key = h2 % 3 === 0 ? 'forest_pine' : 'forest_cypress';
    else if (patch < 0.54) key = h2 % 3 === 0 ? 'forest_birch' : 'forest_oak';
    else if (patch < 0.78) key = h2 % 3 === 0 ? 'forest_autumn' : 'forest_blossom';
    else key = h2 % 2 === 0 ? 'forest_cypress' : 'forest_elder_oak';
  } else {
    const patch = regionNoise(q, r, 8, 13);
    if (isEdge) {
      if (patch < 0.26) key = h2 % 2 === 0 ? 'forest_saplings' : 'forest_pine';
      else if (patch < 0.5) key = h2 % 2 === 0 ? 'forest_birch' : 'forest_autumn';
      else if (patch < 0.74) key = h2 % 2 === 0 ? 'forest_blossom' : 'forest_saplings';
      else key = h2 % 2 === 0 ? 'forest_cypress' : 'forest_oak';
    } else if (isCore) {
      if (patch < 0.28) key = h2 % 3 === 0 ? 'forest_taiga' : 'forest_redwood';
      else if (patch < 0.54) key = h2 % 3 === 0 ? 'prop_forest' : 'forest_elder_oak';
      else if (patch < 0.76) key = h2 % 2 === 0 ? 'forest_redwood' : 'prop_forest';
      else key = h2 % 3 === 0 ? 'forest_autumn' : 'forest_elder_oak';
    } else {
      if (patch < 0.2) key = h2 % 3 === 0 ? 'forest_taiga' : 'forest_pine';
      else if (patch < 0.38) key = h2 % 3 === 0 ? 'forest_birch' : 'forest_autumn';
      else if (patch < 0.56) key = h2 % 3 === 0 ? 'forest_oak' : 'forest_cypress';
      else if (patch < 0.72) key = h2 % 3 === 0 ? 'forest_blossom' : 'forest_birch';
      else if (patch < 0.86) key = h2 % 3 === 0 ? 'prop_forest' : 'forest_oak';
      else key = h2 % 3 === 0 ? 'forest_elder_oak' : 'forest_redwood';
    }
  }

  const base = FOREST_DIMENSIONS[key] || FOREST_DIMENSIONS.forest_oak;
  const depthScale = isCore ? 1.09 : ctx.nearRoad ? 0.96 : isEdge ? 0.88 : 1.0;
  const jitterScale = 0.93 + (hVal % 15) * 0.011;
  const totalScale = depthScale * jitterScale;
  const w = Math.round(base.w * totalScale);
  const h = Math.round(base.h * totalScale);

  return {
    key,
    w,
    h,
    sinkY: base.sinkY,
    shadowRx: Math.round(w * 0.33),
    shadowRy: Math.max(4.5, Math.round(w * 0.085)),
  };
}

export function getForestVariantKey(
  q: number,
  r: number,
  getTerrainAt?: (nq: number, nr: number) => TerrainType | undefined
): string {
  return getForestVariantSpec(q, r, getTerrainAt).key;
}

export function getMountainVariantSpec(
  q: number,
  r: number,
  getTerrainAt?: (nq: number, nr: number) => TerrainType | undefined
): TerrainPropSpec {
  const hVal = propHash(q, r);
  const h2 = propHash(q + 23, r + 41);
  const ctx = sampleBiomeContext(q, r, 'mountain', getTerrainAt);
  const isCore = ctx.sameRing1 >= 4 || (ctx.sameRing1 >= 3 && ctx.sameRing2 >= 6);
  const isEdge = ctx.sameRing1 <= 2;

  let key = 'mountain_highland';
  if (ctx.sandCount >= 2 && ctx.sandCount >= ctx.swampCount) {
    // Strictly desert rock formations (no grassy foothills or icy peaks in deserts)
    key = isCore ? (h2 % 2 === 0 ? 'mountain_spires' : 'mountain_mesa') : h2 % 3 === 0 ? 'mountain_spires' : 'mountain_mesa';
  } else if (ctx.swampCount >= 2) {
    // Strictly volcanic & dark crag ranges near swamps (no desert mesa or snow spires)
    if (isCore) key = h2 % 2 === 0 ? 'mountain_volcano_crater' : 'mountain_volcanic';
    else if (isEdge) key = h2 % 3 === 0 ? 'mountain_foothills' : 'mountain_highland';
    else key = h2 % 3 === 0 ? 'mountain_volcano_crater' : 'mountain_volcanic';
  } else {
    // Temperate & alpine ranges: smooth transition from outer foothills into cohesive snow/granite peaks
    const patch = regionNoise(q, r, 12, 29);
    if (isEdge) {
      key = patch < 0.72 ? 'mountain_foothills' : 'mountain_highland';
    } else if (isCore) {
      if (patch < 0.46) key = h2 % 2 === 0 ? 'mountain_icy_spire' : 'mountain_snow';
      else if (patch < 0.76) key = h2 % 3 === 0 ? 'mountain_icy_spire' : 'prop_mountain';
      else key = h2 % 3 === 0 ? 'mountain_snow' : 'mountain_highland';
    } else {
      if (patch < 0.36) key = h2 % 3 === 0 ? 'mountain_icy_spire' : 'mountain_snow';
      else if (patch < 0.72) key = h2 % 3 === 0 ? 'prop_mountain' : 'mountain_highland';
      else key = h2 % 2 === 0 ? 'mountain_snow' : 'prop_mountain';
    }
  }

  const base = MOUNTAIN_DIMENSIONS[key] || MOUNTAIN_DIMENSIONS.mountain_highland;
  const depthScale = isCore ? 1.11 : isEdge ? 0.87 : 1.0;
  const jitterScale = 0.93 + (hVal % 13) * 0.012;
  const totalScale = depthScale * jitterScale;
  const w = Math.round(base.w * totalScale);
  const h = Math.round(base.h * totalScale);

  return {
    key,
    w,
    h,
    sinkY: base.sinkY,
    shadowRx: Math.round(w * 0.38),
    shadowRy: Math.max(5.5, Math.round(w * 0.075)),
  };
}

export function getMountainVariantKey(
  q: number,
  r: number,
  getTerrainAt?: (nq: number, nr: number) => TerrainType | undefined
): string {
  return getMountainVariantSpec(q, r, getTerrainAt).key;
}

/**
 * Computes static open clear zones around castles (r=2) and map objects (r=1)
 * so decorative props never trap entrances, resources, or bonus houses,
 * and never pop in/out when collectibles are picked up.
 */
export function buildStaticClearKeys(
  castles: { q: number; r: number }[],
  objects: { q: number; r: number }[],
  width: number,
  height: number
): Set<string> {
  const clear = new Set<string>();
  for (const c of castles) {
    for (const hex of getHexesInRadius(c.q, c.r, 2, width, height)) {
      clear.add(hexKey(hex.q, hex.r));
    }
  }
  for (const o of objects) {
    for (const hex of getHexesInRadius(o.q, o.r, 1, width, height)) {
      clear.add(hexKey(hex.q, hex.r));
    }
  }
  return clear;
}

export function getMicroPropAt(
  q: number,
  r: number,
  terrain: TerrainType | undefined,
  staticClearKeys: Set<string>,
  width: number,
  height: number,
  getTerrainAt?: (nq: number, nr: number) => TerrainType | undefined
): { spriteKey: MicroPropKey; hVal: number; blocking: boolean } | null {
  if (terrain !== 'grass' && terrain !== 'sand' && terrain !== 'swamp') return null;
  if (staticClearKeys.has(hexKey(q, r))) return null;

  const hVal = propHash(q, r);
  const cluster = regionNoise(q, r, 6, 41);
  // Natural clustered pockets: rich meadows & groves with open breathing clearings between them
  const h2 = propHash(q + 19, r + 37);

  let nearRoad = false;
  let nearMountain = false;
  let nearWater = false;
  let nearForest = false;
  let passableCount = 6;
  if (getTerrainAt) {
    const dirs = (r & 1) === 0 ? EVEN_ROW_DIRS : ODD_ROW_DIRS;
    passableCount = 0;
    for (let d = 0; d < 6; d++) {
      const nq = q + dirs[d][0];
      const nr = r + dirs[d][1];
      if (nq < 0 || nq >= width || nr < 0 || nr >= height) continue;
      const nt = getTerrainAt(nq, nr);
      if (!nt) continue;
      if (isTerrainPassable(nt)) passableCount++;
      if (nt === 'road') nearRoad = true;
      if (nt === 'mountain') nearMountain = true;
      if (nt === 'water') nearWater = true;
      if (nt === 'forest') nearForest = true;
    }
  }

  // Decide passable low ground dressing vs solid landmark obstacle
  // Strictly anchor boulders near mountains and thickets/logs near forests so nothing looks randomly dropped
  const dressingChance = cluster > 0.5 ? 490 : cluster > 0.24 ? 320 : 185;
  const landmarkChance = passableCount >= 5 ? (cluster > 0.54 ? 120 : cluster > 0.28 ? 72 : 38) : 0;

  let chosen: MicroPropKey | null = null;

  // Strictly biome-matched roadside storytelling landmarks
  if (nearRoad && passableCount >= 5 && hVal < 118) {
    const roadProps: MicroPropKey[] =
      terrain === 'sand'
        ? ['decor_signpost', 'decor_wagon', 'decor_obelisk']
        : terrain === 'swamp'
        ? ['decor_signpost', 'decor_cairn', 'decor_ivy_wall', 'decor_obelisk']
        : ['decor_signpost', 'decor_wagon', 'decor_hay', 'decor_well', 'decor_ivy_wall', 'decor_statue'];
    chosen = roadProps[h2 % roadProps.length];
  } else if (nearMountain && passableCount >= 5 && hVal < 168) {
    // Talus boulders & cairns naturally hug mountain range feet
    const mtnProps: MicroPropKey[] =
      terrain === 'sand'
        ? ['decor_sand_rocks', 'decor_cairn', 'decor_obelisk']
        : terrain === 'swamp'
        ? ['prop_boulder_cluster', 'decor_cairn', 'decor_obelisk', 'decor_stones']
        : ['decor_crystals', 'prop_boulder_cluster', 'decor_stones', 'decor_cairn'];
    chosen = mtnProps[h2 % mtnProps.length];
  } else if (nearForest && passableCount >= 5 && hVal < 142) {
    // Undergrowth thickets & fallen logs naturally skirt forest walls
    const forestEdgeProps: MicroPropKey[] =
      terrain === 'sand'
        ? ['decor_cactus', 'decor_sand_rocks']
        : terrain === 'swamp'
        ? ['prop_fallen_log', 'prop_thicket', 'decor_mushrooms', 'decor_reeds']
        : ['prop_thicket', 'prop_fallen_log', 'decor_mushrooms', 'decor_ivy_wall'];
    chosen = forestEdgeProps[h2 % forestEdgeProps.length];
  } else if (nearWater && terrain !== 'sand' && hVal < 290) {
    chosen = h2 % 3 === 0 ? 'decor_stones' : 'decor_reeds';
  } else if (hVal < landmarkChance) {
    if (terrain === 'sand') {
      const sandSolid: MicroPropKey[] = ['decor_cactus', 'decor_cactus', 'decor_statue', 'decor_obelisk'];
      chosen = sandSolid[h2 % sandSolid.length];
    } else if (terrain === 'swamp') {
      const swampSolid: MicroPropKey[] = ['prop_ruin_pillars', 'decor_cairn', 'decor_obelisk', 'decor_ivy_wall'];
      chosen = swampSolid[h2 % swampSolid.length];
    } else {
      // Open countryside landmarks only — no stray boulders or random thickets in bare meadows
      const grassSolid: MicroPropKey[] = [
        'prop_ruin_pillars',
        'decor_well',
        'decor_statue',
        'decor_obelisk',
        'decor_wagon',
        'decor_hay',
        'decor_ivy_wall',
        'decor_cairn',
        'decor_signpost',
      ];
      chosen = grassSolid[h2 % grassSolid.length];
    }
  } else if (hVal < landmarkChance + dressingChance) {
    if (terrain === 'sand') {
      if (h2 % 4 === 0) chosen = 'decor_cactus';
      else if (h2 % 7 === 0) chosen = 'decor_stones';
    } else if (terrain === 'swamp') {
      const swampSoft: MicroPropKey[] = ['decor_reeds', 'decor_reeds', 'decor_mushrooms', 'decor_stones'];
      chosen = swampSoft[h2 % swampSoft.length];
    } else {
      // Near woods favor mushrooms/mossy stones; open meadows favor wildflowers & clover mounds
      if (nearForest && h2 % 2 === 0) {
        chosen = h2 % 3 === 0 ? 'decor_mushrooms' : 'decor_stones';
      } else {
        const grassSoft: MicroPropKey[] = [
          'decor_flowers',
          'decor_flowers',
          'decor_hillock',
          'decor_hillock',
          'decor_mushrooms',
          'decor_stones',
        ];
        chosen = grassSoft[h2 % grassSoft.length];
      }
    }
  }

  if (!chosen) return null;
  const blocking = !PASSABLE_MICRO_PROPS.has(chosen);
  if (blocking && passableCount < 5) return null;
  return { spriteKey: chosen, hVal, blocking };
}

export function isMicroPropBlockingAt(
  q: number,
  r: number,
  terrain: TerrainType | undefined,
  staticClearKeys: Set<string>,
  width: number,
  height: number,
  getTerrainAt?: (nq: number, nr: number) => TerrainType | undefined
): boolean {
  const prop = getMicroPropAt(q, r, terrain, staticClearKeys, width, height, getTerrainAt);
  return prop !== null && prop.blocking;
}

export interface PathResult {
  path: { q: number; r: number; cost: number }[];
  totalCost: number;
}

export function findAdventurePath(
  startQ: number,
  startR: number,
  goalQ: number,
  goalR: number,
  width: number,
  height: number,
  tiles: HexTile[],
  blockedKeys: Set<string>,
  allowGoalBlocked: boolean = true,
  hardBlocked?: (q: number, r: number, terrain: TerrainType) => boolean
): PathResult | null {
  if (startQ === goalQ && startR === goalR) {
    return { path: [], totalCost: 0 };
  }
  if (goalQ < 0 || goalQ >= width || goalR < 0 || goalR >= height) {
    return null;
  }

  // O(1) dense lookup when tiles are row-major (width * height), with Map fallback
  const isDense = tiles.length === width * height;
  let fallbackMap: Map<string, TerrainType> | null = null;
  const terrainAt = (q: number, r: number): TerrainType | undefined => {
    if (isDense) {
      const t = tiles[r * width + q];
      if (t && t.q === q && t.r === r) return t.terrain;
    }
    if (!fallbackMap) {
      fallbackMap = new Map<string, TerrainType>();
      for (const t of tiles) fallbackMap.set(hexKey(t.q, t.r), t.terrain);
    }
    return fallbackMap.get(hexKey(q, r));
  };

  const goalTerrain = terrainAt(goalQ, goalR);
  if (!goalTerrain || !isTerrainPassable(goalTerrain)) {
    return null;
  }
  if (hardBlocked && hardBlocked(goalQ, goalR, goalTerrain)) {
    return null;
  }
  const goalKeyStr = hexKey(goalQ, goalR);
  if (!allowGoalBlocked && blockedKeys.has(goalKeyStr)) {
    return null;
  }

  const startIdx = startR * width + startQ;
  const goalIdx = goalR * width + goalQ;

  // Binary Min-Heap of [fScore, idx]
  const heapF: number[] = [hexDistance(startQ, startR, goalQ, goalR)];
  const heapIdx: number[] = [startIdx];
  const pushHeap = (f: number, idx: number) => {
    let i = heapF.length;
    heapF.push(f);
    heapIdx.push(idx);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= f) break;
      heapF[i] = heapF[p];
      heapIdx[i] = heapIdx[p];
      i = p;
    }
    heapF[i] = f;
    heapIdx[i] = idx;
  };
  const popHeap = (): number => {
    const top = heapIdx[0];
    const lastF = heapF.pop()!;
    const lastI = heapIdx.pop()!;
    const n = heapF.length;
    if (n > 0) {
      let i = 0;
      while (true) {
        const l = i * 2 + 1;
        const r = l + 1;
        let smallest = i;
        if (l < n && heapF[l] < lastF) smallest = l;
        if (r < n && heapF[r] < (smallest === i ? lastF : heapF[smallest])) smallest = r;
        if (smallest === i) break;
        heapF[i] = heapF[smallest];
        heapIdx[i] = heapIdx[smallest];
        i = smallest;
      }
      heapF[i] = lastF;
      heapIdx[i] = lastI;
    }
    return top;
  };

  const gScore = new Map<number, number>([[startIdx, 0]]);
  const cameFrom = new Map<number, number>();
  const cameCost = new Map<number, number>();
  const closed = new Set<number>();

  // Cap search steps on huge 400x400 / 600x600 maps so UI stays instantaneous even for distant unreachable hexes
  const directDist = hexDistance(startQ, startR, goalQ, goalR);
  const maxIterations = Math.min(40000, Math.max(8000, directDist * 180));
  let iterations = 0;

  while (heapIdx.length > 0 && iterations++ < maxIterations) {
    const currentIdx = popHeap();
    if (closed.has(currentIdx)) continue;
    closed.add(currentIdx);

    if (currentIdx === goalIdx) {
      const path: { q: number; r: number; cost: number }[] = [];
      let curr = goalIdx;
      while (curr !== startIdx) {
        const cq = curr % width;
        const cr = (curr - cq) / width;
        path.push({ q: cq, r: cr, cost: cameCost.get(curr) ?? 1 });
        curr = cameFrom.get(curr)!;
      }
      path.reverse();
      return { path, totalCost: gScore.get(goalIdx) ?? 0 };
    }

    const cq = currentIdx % width;
    const cr = (currentIdx - cq) / width;
    const currG = gScore.get(currentIdx) ?? Infinity;

    const dirs = (cr & 1) === 0 ? EVEN_ROW_DIRS : ODD_ROW_DIRS;
    for (let d = 0; d < 6; d++) {
      const nq = cq + dirs[d][0];
      const nr = cr + dirs[d][1];
      if (nq < 0 || nq >= width || nr < 0 || nr >= height) continue;
      const nIdx = nr * width + nq;
      if (closed.has(nIdx)) continue;

      const nTerrain = terrainAt(nq, nr);
      if (!nTerrain || !isTerrainPassable(nTerrain)) continue;
      if (hardBlocked && hardBlocked(nq, nr, nTerrain)) continue;
      if (nIdx !== goalIdx && blockedKeys.has(hexKey(nq, nr))) continue;

      const stepCost = getTerrainMoveCost(nTerrain);
      const tentativeG = currG + stepCost;
      if (tentativeG < (gScore.get(nIdx) ?? Infinity)) {
        cameFrom.set(nIdx, currentIdx);
        cameCost.set(nIdx, stepCost);
        gScore.set(nIdx, tentativeG);
        pushHeap(tentativeG + hexDistance(nq, nr, goalQ, goalR) * 0.75, nIdx);
      }
    }
  }

  return null;
}

export function getCombatReachableHexes(
  startQ: number,
  startR: number,
  speed: number,
  isFlying: boolean,
  width: number,
  height: number,
  occupiedKeys: Set<string>
): Map<string, { q: number; r: number; dist: number }> {
  const reachable = new Map<string, { q: number; r: number; dist: number }>();

  if (isFlying) {
    for (let r = 0; r < height; r++) {
      for (let q = 0; q < width; q++) {
        const k = hexKey(q, r);
        const dist = hexDistance(startQ, startR, q, r);
        if (dist > 0 && dist <= speed && !occupiedKeys.has(k)) {
          reachable.set(k, { q, r, dist });
        }
      }
    }
    return reachable;
  }

  const queue: { q: number; r: number; dist: number }[] = [{ q: startQ, r: startR, dist: 0 }];
  const visited = new Map<string, number>([[hexKey(startQ, startR), 0]]);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr.dist >= speed) continue;

    for (const n of getHexNeighbors(curr.q, curr.r, width, height)) {
      const k = hexKey(n.q, n.r);
      if (occupiedKeys.has(k)) continue;
      const nd = curr.dist + 1;
      if (nd <= speed && nd < (visited.get(k) ?? Infinity)) {
        visited.set(k, nd);
        reachable.set(k, { q: n.q, r: n.r, dist: nd });
        queue.push({ q: n.q, r: n.r, dist: nd });
      }
    }
  }

  return reachable;
}

// Pixel math for pointy-top odd-r hexes
export function hexToPixel(q: number, r: number, size: number): { x: number; y: number } {
  const x = size * Math.sqrt(3) * (q + 0.5 * (r & 1));
  const y = size * 1.5 * r;
  return { x, y };
}

export function hexPolygonPoints(cx: number, cy: number, size: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angleRad = ((60 * i - 30) * Math.PI) / 180;
    pts.push(`${(cx + size * Math.cos(angleRad)).toFixed(2)},${(cy + size * Math.sin(angleRad)).toFixed(2)}`);
  }
  return pts.join(' ');
}
