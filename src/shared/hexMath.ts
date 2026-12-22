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
  | 'prop_fallen_log';

export const MICRO_PROPS: readonly MicroPropKey[] = [
  'prop_boulder_cluster',
  'prop_ruin_pillars',
  'prop_thicket',
  'prop_fallen_log',
];

export function propHash(q: number, r: number): number {
  let n = Math.imul(q, 374761393) + Math.imul(r, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  return (Math.imul(n, 1274126177) >>> 0) % 1000;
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
): { spriteKey: MicroPropKey; hVal: number } | null {
  if (terrain !== 'grass' && terrain !== 'sand' && terrain !== 'swamp') return null;
  if (staticClearKeys.has(hexKey(q, r))) return null;
  const hVal = propHash(q, r);
  if (hVal >= 95) return null;

  // Never choke a narrow pass between mountains/water: require >= 5 passable neighbors
  if (getTerrainAt) {
    const dirs = (r & 1) === 0 ? EVEN_ROW_DIRS : ODD_ROW_DIRS;
    let passableCount = 0;
    for (let d = 0; d < 6; d++) {
      const nq = q + dirs[d][0];
      const nr = r + dirs[d][1];
      if (nq < 0 || nq >= width || nr < 0 || nr >= height) continue;
      const nt = getTerrainAt(nq, nr);
      if (nt && isTerrainPassable(nt)) passableCount++;
    }
    if (passableCount < 5) return null;
  }

  const microIdx =
    terrain === 'sand'
      ? hVal % 2 === 0
        ? 0
        : 1 // boulders & ruins in desert
      : terrain === 'swamp'
      ? hVal % 2 === 0
        ? 2
        : 3 // thickets & fallen logs in swamp
      : hVal % MICRO_PROPS.length;

  return { spriteKey: MICRO_PROPS[microIdx], hVal };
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
  const maxIterations = Math.min(18000, Math.max(4000, directDist * 90));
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
