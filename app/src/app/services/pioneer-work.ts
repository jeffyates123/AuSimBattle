import { ArmySide, MapCell } from '../models/turn';

export function inOwnHalf(side: ArmySide, y: number): boolean {
  return side === 'A' ? y >= 1 && y <= 20 : y >= 21 && y <= 40;
}

export function pioneerWorkProblem(
  order: number,
  side: ArmySide,
  x: number,
  y: number,
  cell: MapCell | undefined,
  neighbour: (nx: number, ny: number) => MapCell | undefined,
): string | null {
  if (order !== 36 && order !== 37) {
    return null;
  }
  if (!inOwnHalf(side, y)) {
    return `Pioneer work must stay in army ${side}'s half of the map.`;
  }
  if (!cell) {
    return 'That work square is off the map.';
  }
  if (order === 36 && cell.feature !== 'open') {
    return 'Dig Entrenchments needs clear terrain.';
  }
  if (order === 37) {
    const river = [
      neighbour(x, y - 1),
      neighbour(x, y + 1),
      neighbour(x - 1, y),
      neighbour(x + 1, y),
    ].some((item) => item?.feature === 'water');
    if (!river) {
      return 'Build Pontoon Bridge needs a river square beside the work square.';
    }
  }
  return null;
}
