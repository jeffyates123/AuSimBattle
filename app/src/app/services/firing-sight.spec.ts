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

  it('lets a ridge one level above both ends stay clear', () => {
    const cells = board();
    cells.find((cell) => cell.x === 4 && cell.y === 2)!.height = 3;
    const blocked = blockedSquares(2, 2, 4, cells);
    expect(has(blocked, 5, 2)).toBe(false);
    expect(has(blocked, 4, 2)).toBe(false);
  });

  it('hides ground behind a ridge more than one level above both ends', () => {
    const cells = board();
    cells.find((cell) => cell.x === 4 && cell.y === 2)!.height = 4;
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

  it('counts a fortress wall as five heights above its square', () => {
    const cells = board();
    const wall = cells.find((cell) => cell.x === 4 && cell.y === 2)!;
    wall.wall = true;
    const blocked = blockedSquares(2, 2, 4, cells);
    expect(has(blocked, 4, 2)).toBe(false);
    expect(has(blocked, 5, 2)).toBe(true);
  });

  it('looks over a fortress wall when both ends are high enough', () => {
    const cells = board();
    for (const cell of cells) {
      cell.height = 6;
    }
    cells.find((cell) => cell.x === 4 && cell.y === 2)!.wall = true;
    cells.find((cell) => cell.x === 4 && cell.y === 2)!.height = 2;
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

  it('hides ground behind an enemy federation even on lower ground', () => {
    const cells = board();
    cells.find((cell) => cell.x === 3 && cell.y === 2)!.height = 1;
    const blocked = blockedSquares(2, 2, 4, cells, [], [{ x: 3, y: 2 }]);
    expect(has(blocked, 4, 2)).toBe(true);
  });

  it('shoots over federations when the target is a fortress wall', () => {
    const cells = board();
    cells.find((cell) => cell.x === 4 && cell.y === 2)!.wall = true;
    const blocked = blockedSquares(2, 2, 4, cells, [{ x: 3, y: 2 }], [{ x: 3, y: 3 }]);
    expect(has(blocked, 4, 2)).toBe(false);
  });

  it('blocks after four bush squares that are at least as high as both ends', () => {
    const cells = board();
    for (const x of [3, 4, 5, 6]) {
      cells.find((cell) => cell.x === x && cell.y === 2)!.bush = true;
    }
    const blocked = blockedSquares(2, 2, 5, cells);
    expect(has(blocked, 6, 2)).toBe(false);
    expect(has(blocked, 7, 2)).toBe(true);
  });
});
