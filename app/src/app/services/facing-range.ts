import { ArmySide, Coordinate } from '../models/turn';

/** Same facing squares as commander influence: RG to either side and in front, not behind. */
export function inFacingRange(
  origin: Coordinate,
  x: number,
  y: number,
  range: number,
  side: ArmySide,
  width = 45,
  height = 40,
): boolean {
  if (range < 1 || x < 1 || x > width || y < 1 || y > height) {
    return false;
  }
  const dx = x - origin.x;
  const forward = side === 'A' ? y - origin.y : origin.y - y;
  if (dx === 0 && forward === 0) {
    return false;
  }
  if (forward < 0) {
    return false;
  }
  return Math.abs(dx) <= range && forward <= range;
}

export function facingRangeBounds(
  origin: Coordinate,
  range: number,
  side: ArmySide,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
): { minX: number; maxX: number; minY: number; maxY: number } | null {
  const left = Math.max(minX, origin.x - range);
  const right = Math.min(maxX, origin.x + range);
  const frontMin = side === 'A' ? origin.y : origin.y - range;
  const frontMax = side === 'A' ? origin.y + range : origin.y;
  const top = Math.max(minY, frontMin);
  const bottom = Math.min(maxY, frontMax);
  if (left > right || top > bottom) {
    return null;
  }
  return { minX: left, maxX: right, minY: top, maxY: bottom };
}

export function facingRangeSquares(
  origin: Coordinate,
  range: number,
  side: ArmySide,
  minX = 1,
  maxX = 45,
  minY = 1,
  maxY = 40,
): Array<{ x: number; y: number }> {
  const bounds = facingRangeBounds(origin, range, side, minX, maxX, minY, maxY);
  if (!bounds) {
    return [];
  }
  const squares: Array<{ x: number; y: number }> = [];
  for (let y = bounds.minY; y <= bounds.maxY; y += 1) {
    for (let x = bounds.minX; x <= bounds.maxX; x += 1) {
      if (inFacingRange(origin, x, y, range, side, maxX, maxY)) {
        squares.push({ x, y });
      }
    }
  }
  return squares;
}
