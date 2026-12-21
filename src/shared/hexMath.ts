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
  for (let r = 0; r < height; r++) {
    for (let q = 0; q < width; q++) {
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
      return 1.5;
    case 'swamp':
      return 2;
    case 'mountain':
    case 'water':
      return Infinity;
  }
}

export function isTerrainPassable(terrain: TerrainType): boolean {
  return terrain !== 'mountain' && terrain !== 'water';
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
  allowGoalBlocked: boolean = true
): PathResult | null {
  if (startQ === goalQ && startR === goalR) {
    return { path: [], totalCost: 0 };
  }

  const tileMap = new Map<string, HexTile>();
  for (const t of tiles) {
    tileMap.set(hexKey(t.q, t.r), t);
  }

  const goalTile = tileMap.get(hexKey(goalQ, goalR));
  if (!goalTile || !isTerrainPassable(goalTile.terrain)) {
    return null;
  }
  if (!allowGoalBlocked && blockedKeys.has(hexKey(goalQ, goalR))) {
    return null;
  }

  const startKey = hexKey(startQ, startR);
  const goalKey = hexKey(goalQ, goalR);

  const openSet = new Set<string>([startKey]);
  const cameFrom = new Map<string, { q: number; r: number; stepCost: number }>();
  const gScore = new Map<string, number>([[startKey, 0]]);
  const fScore = new Map<string, number>([[startKey, hexDistance(startQ, startR, goalQ, goalR)]]);

  while (openSet.size > 0) {
    let currentKey = '';
    let bestF = Infinity;
    for (const k of openSet) {
      const f = fScore.get(k) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        currentKey = k;
      }
    }

    if (currentKey === goalKey) {
      const path: { q: number; r: number; cost: number }[] = [];
      let curr = goalKey;
      while (curr !== startKey) {
        const prev = cameFrom.get(curr)!;
        const [cq, cr] = curr.split(',').map(Number);
        path.unshift({ q: cq, r: cr, cost: prev.stepCost });
        curr = hexKey(prev.q, prev.r);
      }
      return { path, totalCost: gScore.get(goalKey) ?? 0 };
    }

    openSet.delete(currentKey);
    const [cq, cr] = currentKey.split(',').map(Number);

    for (const neighbor of getHexNeighbors(cq, cr, width, height)) {
      const nKey = hexKey(neighbor.q, neighbor.r);
      const nTile = tileMap.get(nKey);
      if (!nTile || !isTerrainPassable(nTile.terrain)) continue;

      if (nKey !== goalKey && blockedKeys.has(nKey)) {
        continue;
      }

      const stepCost = getTerrainMoveCost(nTile.terrain);
      const tentativeG = (gScore.get(currentKey) ?? Infinity) + stepCost;
      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, { q: cq, r: cr, stepCost });
        gScore.set(nKey, tentativeG);
        fScore.set(nKey, tentativeG + hexDistance(neighbor.q, neighbor.r, goalQ, goalR));
        openSet.add(nKey);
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
