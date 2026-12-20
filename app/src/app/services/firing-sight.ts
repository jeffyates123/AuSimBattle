export interface SightCell {
  x: number;
  y: number;
  height: number;
  blocks: boolean;
  wall?: boolean;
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
  const blocked: Array<{ x: number; y: number }> = [];
  for (const cell of cells) {
    const distance = Math.max(Math.abs(cell.x - originX), Math.abs(cell.y - originY));
    if (distance < 1 || distance > range) {
      continue;
    }
    if (lineBlocked(origin, cell, byKey, friendKeys)) {
      blocked.push({ x: cell.x, y: cell.y });
    }
  }
  return blocked;
}

function lineBlocked(
  origin: SightCell,
  target: SightCell,
  byKey: Map<string, SightCell>,
  friendKeys: Set<string>,
): boolean {
  const dx = Math.abs(target.x - origin.x);
  const dy = Math.abs(target.y - origin.y);
  const sx = origin.x < target.x ? 1 : -1;
  const sy = origin.y < target.y ? 1 : -1;
  const total = Math.max(dx, dy);
  let x = origin.x;
  let y = origin.y;
  let error = dx - dy;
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
    const step = Math.max(Math.abs(x - origin.x), Math.abs(y - origin.y));
    const sight = origin.height + ((target.height - origin.height) * step) / total;
    if (between.height > sight) {
      return true;
    }
    if (!target.wall && friendKeys.has(`${x},${y}`) && between.height >= origin.height) {
      return true;
    }
  }
  return false;
}
