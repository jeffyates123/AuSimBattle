import { describe, expect, it } from 'vitest';
import { blockedSquares, type SightCell } from './firing-sight';

function board(): SightCell[] {
  const cells: SightCell[] = [];
  for (let y = 1; y <= 7; y += 1) {
    for (let x = 1; x <= 7; x += 1) {
      cells.push({ x, y, height: 2, blocks: false });
    }
  }
  return cells;
}

function has(squares: Array<{ x: number; y: number }>, x: number, y: number): boolean {
  return squares.some((square) => square.x === x && square.y === y);
}

describe('firing sight', () => {
  it('sees across open ground', () => {
    expect(blockedSquares(2, 2, 3, board())).toEqual([]);
  });

  it('lets a shot reach the near edge of woods and hides the ground beyond', () => {
    const cells = board();
    cells.find((cell) => cell.x === 4 && cell.y === 2)!.blocks = true;
    const blocked = blockedSquares(2, 2, 4, cells);
    expect(has(blocked, 4, 2)).toBe(false);
    expect(has(blocked, 5, 2)).toBe(true);
    expect(has(blocked, 3, 2)).toBe(false);
  });

  it('hides ground behind a hill that rises above the line of sight', () => {
    const cells = board();
    cells.find((cell) => cell.x === 4 && cell.y === 2)!.height = 6;
    const blocked = blockedSquares(2, 2, 4, cells);
    expect(has(blocked, 5, 2)).toBe(true);
    expect(has(blocked, 4, 2)).toBe(false);
  });

  it('looks over lower ground from a higher square', () => {
    const cells = board();
    cells.find((cell) => cell.x === 2 && cell.y === 2)!.height = 8;
    cells.find((cell) => cell.x === 4 && cell.y === 2)!.height = 4;
    const blocked = blockedSquares(2, 2, 4, cells);
    expect(has(blocked, 5, 2)).toBe(false);
  });

  it('hides ground behind a friendly federation on the same elevation', () => {
    const blocked = blockedSquares(2, 2, 4, board(), [{ x: 3, y: 2 }]);
    expect(has(blocked, 3, 2)).toBe(false);
    expect(has(blocked, 4, 2)).toBe(true);
  });

  it('shoots over a friendly federation at least one altitude lower', () => {
    const cells = board();
    cells.find((cell) => cell.x === 3 && cell.y === 2)!.height = 1;
    const blocked = blockedSquares(2, 2, 4, cells, [{ x: 3, y: 2 }]);
    expect(has(blocked, 4, 2)).toBe(false);
  });

  it('shoots over federations when the target is a fortress wall', () => {
    const cells = board();
    cells.find((cell) => cell.x === 4 && cell.y === 2)!.wall = true;
    cells.find((cell) => cell.x === 4 && cell.y === 2)!.blocks = true;
    const blocked = blockedSquares(2, 2, 4, cells, [{ x: 3, y: 2 }]);
    expect(has(blocked, 4, 2)).toBe(false);
  });
});
