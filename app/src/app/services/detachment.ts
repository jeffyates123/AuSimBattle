import { ArmySide, Coordinate } from '../models/turn';

export function isFollowOrder(order: number | null | undefined): boolean {
  return order !== null && order !== undefined && ((order >= 41 && order <= 48) || (order >= 51 && order <= 58));
}

/** Square the follower should occupy, facing the enemy. */
export function followSquare(leader: Coordinate, order: number, side: ArmySide): Coordinate | null {
  const delta = followLeaderDelta(order, side);
  if (!delta) {
    return null;
  }
  return { x: leader.x - delta.x, y: leader.y - delta.y };
}

export function followLeaderDelta(order: number, side: ArmySide): Coordinate | null {
  if (!isFollowOrder(order)) {
    return null;
  }
  const front = side === 'A' ? 1 : -1;
  const left = side === 'A' ? 1 : -1;
  const right = -left;
  const back = -front;
  switch (order) {
    case 41:
    case 51:
      return { x: 0, y: back };
    case 42:
    case 52:
      return { x: right, y: back };
    case 43:
    case 53:
      return { x: left, y: 0 };
    case 44:
    case 54:
      return { x: left, y: front };
    case 45:
    case 55:
      return { x: 0, y: front };
    case 46:
    case 56:
      return { x: right, y: front };
    case 47:
    case 57:
      return { x: right, y: 0 };
    case 48:
    case 58:
      return { x: left, y: back };
    default:
      return null;
  }
}
