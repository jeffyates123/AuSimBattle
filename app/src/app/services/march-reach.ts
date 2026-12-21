export type MarchFamily = 'infantry' | 'cavalry' | 'light-cavalry' | 'artillery';

export interface MarchCostRow {
  infantry: number | null;
  cavalry: number | null;
  artillery: number | null;
}

export interface MarchCosts {
  clear: MarchCostRow;
  forest_woods: MarchCostRow;
  bushes_shrubs: MarchCostRow;
  villages: MarchCostRow;
  entrenchments: MarchCostRow;
  river: MarchCostRow;
  pontoon_bridge: MarchCostRow;
  fortress_walls: MarchCostRow;
  altitudeRiseCostPerLevel: number;
}

export interface MarchTerrain {
  x: number;
  y: number;
  kind: 'clear' | 'woods' | 'bush' | 'village' | 'river' | 'pontoon' | 'wall';
  height: number;
  entrenched: boolean;
}

/** Fire, dig, and build orders keep the federation on its square. */
export const STATIONARY_ORDER_CODES = new Set([32, 33, 36, 37]);

/** Retreat orders use the fleeing movement percent from the rules. */
export const RETREAT_ORDER_CODES = new Set([13, 34]);

const NEIGHBORS: Array<[number, number]> = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];

export function marchBudget(movement: number | null, order: number | null, fleeingPercent: number): number {
  if (!movement || movement < 1) {
    return 0;
  }
  if (order !== null && STATIONARY_ORDER_CODES.has(order)) {
    return 0;
  }
  if (order !== null && RETREAT_ORDER_CODES.has(order)) {
    return Math.floor((movement * fleeingPercent) / 100);
  }
  return movement;
}

export function reachableSquares(
  startX: number,
  startY: number,
  movement: number,
  family: MarchFamily,
  cells: MarchTerrain[],
  costs: MarchCosts,
): Array<{ x: number; y: number }> {
  if (movement < 1) {
    return [];
  }
  const byKey = new Map(cells.map((cell) => [`${cell.x},${cell.y}`, cell]));
  if (!byKey.has(`${startX},${startY}`)) {
    return [];
  }
  const best = new Map<string, number>([[`${startX},${startY}`, movement]]);
  const queue: Array<{ x: number; y: number; remaining: number }> = [{ x: startX, y: startY, remaining: movement }];
  while (queue.length) {
    queue.sort((left, right) => right.remaining - left.remaining);
    const current = queue.shift()!;
    if ((best.get(`${current.x},${current.y}`) ?? -1) !== current.remaining) {
      continue;
    }
    const from = byKey.get(`${current.x},${current.y}`)!;
    for (const [dx, dy] of NEIGHBORS) {
      const next = byKey.get(`${current.x + dx},${current.y + dy}`);
      if (!next) {
        continue;
      }
      const printed = printedCost(from, next, family, costs);
      if (printed === null) {
        continue;
      }
      let spent = printed;
      if (printed > current.remaining) {
        if (next.kind === 'river' || current.remaining < 1) {
          continue;
        }
        spent = current.remaining;
      }
      const remaining = current.remaining - spent;
      const key = `${next.x},${next.y}`;
      if (remaining <= (best.get(key) ?? -1)) {
        continue;
      }
      best.set(key, remaining);
      queue.push({ x: next.x, y: next.y, remaining });
    }
  }
  const reached: Array<{ x: number; y: number }> = [];
  for (const key of best.keys()) {
    if (key === `${startX},${startY}`) {
      continue;
    }
    const [x, y] = key.split(',').map(Number);
    reached.push({ x, y });
  }
  return reached;
}

function printedCost(from: MarchTerrain, to: MarchTerrain, family: MarchFamily, costs: MarchCosts): number | null {
  if (to.kind === 'woods' && family === 'cavalry') {
    return null;
  }
  const table = to.entrenched && to.kind !== 'wall' ? costs.entrenchments : costs[terrainKey(to.kind)];
  const terrain = table[costFamily(family)];
  if (terrain === null) {
    return null;
  }
  return terrain + Math.max(0, to.height - from.height) * costs.altitudeRiseCostPerLevel;
}

function costFamily(family: MarchFamily): 'infantry' | 'cavalry' | 'artillery' {
  return family === 'light-cavalry' ? 'cavalry' : family;
}

function terrainKey(
  kind: MarchTerrain['kind'],
): 'clear' | 'forest_woods' | 'bushes_shrubs' | 'villages' | 'river' | 'pontoon_bridge' | 'fortress_walls' {
  switch (kind) {
    case 'woods':
      return 'forest_woods';
    case 'bush':
      return 'bushes_shrubs';
    case 'village':
      return 'villages';
    case 'river':
      return 'river';
    case 'pontoon':
      return 'pontoon_bridge';
    case 'wall':
      return 'fortress_walls';
    default:
      return 'clear';
  }
}
