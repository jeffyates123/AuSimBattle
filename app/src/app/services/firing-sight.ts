export interface SightCell {
  x: number;
  y: number;
  height: number;
  blocks: boolean;
  wall?: boolean;
  bush?: boolean;
}

export interface SightFriend {
  x: number;
  y: number;
}

export function blockedSquares(
  originX: number,
  originY: number,
  range: number,
  cells: SightCell[],
  friends: SightFriend[] = [],
  enemies: SightFriend[] = [],
  inRange?: (x: number, y: number) => boolean,
): Array<{ x: number; y: number }> {
  if (range < 1) {
    return [];
  }
  const byKey = new Map(cells.map((cell) => [`${cell.x},${cell.y}`, cell]));
  const origin = byKey.get(`${originX},${originY}`);
  if (!origin) {
    return [];
  }
  const friendKeys = new Set(friends.map((friend) => `${friend.x},${friend.y}`));
  const enemyKeys = new Set(enemies.map((enemy) => `${enemy.x},${enemy.y}`));
  const blocked: Array<{ x: number; y: number }> = [];
  for (const cell of cells) {
    const distance = Math.max(Math.abs(cell.x - originX), Math.abs(cell.y - originY));
    if (distance < 1 || distance > range) {
      continue;
    }
    if (inRange && !inRange(cell.x, cell.y)) {
      continue;
    }
    if (lineBlocked(origin, cell, byKey, friendKeys, enemyKeys)) {
      blocked.push({ x: cell.x, y: cell.y });
    }
  }
  return blocked;
}

export function shotBlocked(
  originX: number,
  originY: number,
  targetX: number,
  targetY: number,
  cells: SightCell[],
  friends: SightFriend[] = [],
  enemies: SightFriend[] = [],
): boolean {
  const byKey = new Map(cells.map((cell) => [`${cell.x},${cell.y}`, cell]));
  const origin = byKey.get(`${originX},${originY}`);
  const target = byKey.get(`${targetX},${targetY}`);
  if (!origin || !target) {
    return true;
  }
  return lineBlocked(
    origin,
    target,
    byKey,
    new Set(friends.map((friend) => `${friend.x},${friend.y}`)),
    new Set(enemies.map((enemy) => `${enemy.x},${enemy.y}`)),
  );
}

function lineBlocked(
  origin: SightCell,
  target: SightCell,
  byKey: Map<string, SightCell>,
  friendKeys: Set<string>,
  enemyKeys: Set<string>,
): boolean {
  const dx = Math.abs(target.x - origin.x);
  const dy = Math.abs(target.y - origin.y);
  const sx = origin.x < target.x ? 1 : -1;
  const sy = origin.y < target.y ? 1 : -1;
  let x = origin.x;
  let y = origin.y;
  let error = dx - dy;
  let bushBlock = 0;
  const originHeight = sightHeight(origin);
  const targetHeight = sightHeight(target);
  while (x !== target.x || y !== target.y) {
    const doubled = error * 2;
    if (doubled > -dy) {
      error -= dy;
      x += sx;
    }
    if (doubled < dx) {
      error += dx;
      y += sy;
    }
    if (x === target.x && y === target.y) {
      break;
    }
    const between = byKey.get(`${x},${y}`);
    if (!between) {
      continue;
    }
    if (between.blocks) {
      return true;
    }
    if (between.bush && between.height >= origin.height && between.height >= target.height) {
      bushBlock += 25;
      if (bushBlock >= 100) {
        return true;
      }
    }
    const ridge = sightHeight(between);
    if (ridge > originHeight + 1 && ridge > targetHeight + 1) {
      return true;
    }
    if (target.wall) {
      continue;
    }
    const key = `${x},${y}`;
    if (enemyKeys.has(key)) {
      return true;
    }
    if (friendKeys.has(key) && between.height >= origin.height) {
      return true;
    }
  }
  return false;
}

function sightHeight(cell: SightCell): number {
  return cell.wall ? cell.height + 5 : cell.height;
}
