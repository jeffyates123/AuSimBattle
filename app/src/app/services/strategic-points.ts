import { ArmySide } from '../models/turn';

export interface LabeledStrategicPoint {
  x: number;
  y: number;
  side: ArmySide;
  index: number;
}

const SEQUENCES: Record<number, number[]> = {
  1: [1, 2, 3],
  2: [1, 3, 2],
  3: [2, 1, 3],
  4: [2, 3, 1],
  5: [3, 1, 2],
  6: [3, 2, 1],
};

export function labelStrategicPoints(
  side: ArmySide,
  points: Array<{ x: number; y: number }>,
): LabeledStrategicPoint[] {
  return points.map((point, offset) => ({ ...point, side, index: offset + 1 }));
}

export function strategicPointLabel(point: LabeledStrategicPoint): string {
  return `${point.side}${point.index}`;
}

export function sequenceForOrder(order: number | null, additional: number | null, side: ArmySide): ArmySide | null {
  if (order === null || additional === null || additional < 1 || additional > 6) {
    return null;
  }
  if (order === 21 || order === 22) {
    return side === 'A' ? 'B' : 'A';
  }
  if (order === 23 || order === 24) {
    return side;
  }
  return null;
}

export function sequenceIndexes(additional: number): number[] {
  return SEQUENCES[additional] ?? [];
}

export function occupyingSide(
  x: number,
  y: number,
  units: Array<{ x: number; y: number; side: ArmySide }>,
): ArmySide | null {
  const found = units.find((unit) => unit.x === x && unit.y === y);
  return found?.side ?? null;
}

export function captureWin(
  points: LabeledStrategicPoint[],
  units: Array<{ x: number; y: number; side: ArmySide }>,
): ArmySide | null {
  for (const side of ['A', 'B'] as const) {
    const enemy = side === 'A' ? 'B' : 'A';
    const ownHeld = points.filter((point) => point.side === side && occupyingSide(point.x, point.y, units) === side).length;
    const enemyHeld = points.filter((point) => point.side === enemy && occupyingSide(point.x, point.y, units) === side).length;
    if (ownHeld >= 2 && enemyHeld >= 2) {
      return side;
    }
  }
  return null;
}

export function holdCount(
  points: LabeledStrategicPoint[],
  units: Array<{ x: number; y: number; side: ArmySide }>,
  side: ArmySide,
): { own: number; enemy: number } {
  const other = side === 'A' ? 'B' : 'A';
  return {
    own: points.filter((point) => point.side === side && occupyingSide(point.x, point.y, units) === side).length,
    enemy: points.filter((point) => point.side === other && occupyingSide(point.x, point.y, units) === side).length,
  };
}
