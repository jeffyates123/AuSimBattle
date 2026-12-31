import { describe, expect, it } from 'vitest';
import { marchBudget, reachOverRounds, reachableSquares, type MarchCosts, type MarchTerrain } from './march-reach';

const costs: MarchCosts = {
  clear: { infantry: 2, cavalry: 2, artillery: 2 },
  forest_woods: { infantry: 4, cavalry: 8, artillery: null },
  bushes_shrubs: { infantry: 3, cavalry: 4, artillery: null },
  villages: { infantry: 4, cavalry: null, artillery: null },
  entrenchments: { infantry: 4, cavalry: 8, artillery: 6 },
  river: { infantry: 25, cavalry: 25, artillery: 25 },
  pontoon_bridge: { infantry: 4, cavalry: 4, artillery: 4 },
  fortress_walls: { infantry: null, cavalry: null, artillery: null },
  altitudeRiseCostPerLevel: 1,
};

function field(kind: MarchTerrain['kind'] = 'clear', height = 2): MarchTerrain[] {
  const cells: MarchTerrain[] = [];
  for (let y = 1; y <= 8; y += 1) {
    for (let x = 1; x <= 8; x += 1) {
      cells.push({ x, y, kind, height, entrenched: false });
    }
  }
  return cells;
}

function has(squares: Array<{ x: number; y: number }>, x: number, y: number): boolean {
  return squares.some((square) => square.x === x && square.y === y);
}

describe('march reach', () => {
  it('spends 2 movement points for each clear square', () => {
    const squares = reachableSquares(4, 4, 6, 'infantry', field(), costs);
    expect(has(squares, 7, 4)).toBe(true);
    expect(has(squares, 8, 4)).toBe(false);
    expect(has(squares, 4, 4)).toBe(false);
  });

  it('lets a short budget enter one expensive square that is not a river', () => {
    const squares = reachableSquares(4, 4, 2, 'infantry', field('woods'), costs);
    expect(has(squares, 5, 4)).toBe(true);
    expect(has(squares, 6, 4)).toBe(false);
  });

  it('keeps artillery out of woods and cavalry out of villages', () => {
    expect(reachableSquares(4, 4, 8, 'artillery', field('woods'), costs)).toEqual([]);
    expect(reachableSquares(4, 4, 8, 'cavalry', field('village'), costs)).toEqual([]);
    expect(reachableSquares(4, 4, 8, 'light-cavalry', field('village'), costs)).toEqual([]);
  });

  it('lets cavalry enter bushes and keeps artillery out', () => {
    expect(has(reachableSquares(4, 4, 8, 'cavalry', field('bush'), costs), 5, 4)).toBe(true);
    expect(reachableSquares(4, 4, 8, 'artillery', field('bush'), costs)).toEqual([]);
  });

  it('lets only light cavalry enter woods', () => {
    expect(reachableSquares(4, 4, 8, 'cavalry', field('woods'), costs)).toEqual([]);
    expect(has(reachableSquares(4, 4, 8, 'light-cavalry', field('woods'), costs), 5, 4)).toBe(true);
  });

  it('adds one movement point for each height level climbed', () => {
    const cells = field();
    for (const cell of cells) {
      if (cell.x === 5) {
        cell.height = 5;
      }
    }
    const squares = reachableSquares(4, 4, 6, 'infantry', cells, costs);
    expect(has(squares, 5, 4)).toBe(true);
    expect(has(squares, 6, 4)).toBe(true);
    expect(has(squares, 7, 4)).toBe(false);
    expect(has(squares, 1, 4)).toBe(true);
  });

  it('does not cross a fortress wall or a river on a normal budget', () => {
    const cells = field();
    cells.find((cell) => cell.x === 5 && cell.y === 4)!.kind = 'wall';
    cells.find((cell) => cell.x === 3 && cell.y === 4)!.kind = 'river';
    const squares = reachableSquares(4, 4, 8, 'infantry', cells, costs);
    expect(has(squares, 5, 4)).toBe(false);
    expect(has(squares, 3, 4)).toBe(false);
    expect(has(squares, 4, 5)).toBe(true);
  });

  it('uses the entrenchment cost when a square is entrenched', () => {
    const cells = field();
    cells.find((cell) => cell.x === 5 && cell.y === 4)!.entrenched = true;
    const squares = reachableSquares(4, 4, 2, 'infantry', cells, costs);
    expect(has(squares, 5, 4)).toBe(true);
    expect(has(squares, 6, 4)).toBe(false);
  });

  it('keeps the full movement budget, including a missing value as zero', () => {
    expect(marchBudget(8)).toBe(8);
    expect(marchBudget(6)).toBe(6);
    expect(marchBudget(null)).toBe(0);
  });

  it('gives a fleeing federation two half-rounds at the fleeing percent', () => {
    expect(marchBudget(18, true, 60)).toBe(20);
    expect(marchBudget(8, true, 60)).toBe(8);
    expect(marchBudget(8, false, 60)).toBe(8);
  });

  it('paints later rounds beyond one fresh movement budget', () => {
    const cells: MarchTerrain[] = [];
    for (let y = 1; y <= 12; y += 1) {
      for (let x = 1; x <= 12; x += 1) {
        cells.push({ x, y, kind: 'clear', height: 2, entrenched: false });
      }
    }
    const one = reachableSquares(4, 4, 6, 'infantry', cells, costs);
    const bands = reachOverRounds(4, 4, 6, 2, 'infantry', cells, costs);
    expect(has(one, 7, 4)).toBe(true);
    expect(has(one, 8, 4)).toBe(false);
    expect(bands.find((square) => square.x === 7 && square.y === 4)?.round).toBe(1);
    expect(bands.find((square) => square.x === 10 && square.y === 4)?.round).toBe(2);
    expect(bands.some((square) => square.round > 2)).toBe(false);
  });

  it('lets a rifleman with 8 movement points reach 4 clear squares', () => {
    const squares = reachableSquares(4, 4, marchBudget(8), 'infantry', field(), costs);
    expect(has(squares, 8, 4)).toBe(true);
    expect(has(squares, 4, 8)).toBe(true);
    expect(has(squares, 1, 4)).toBe(true);
  });
});
