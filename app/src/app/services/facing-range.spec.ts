import { describe, expect, it } from 'vitest';
import { facingRangeBounds, inFacingRange } from './facing-range';

describe('facing range', () => {
  it('covers RG to either side and in front for Army A, not behind', () => {
    const origin = { x: 20, y: 5 };
    expect(inFacingRange(origin, 20, 5, 3, 'A')).toBe(false);
    expect(inFacingRange(origin, 17, 5, 3, 'A')).toBe(true);
    expect(inFacingRange(origin, 23, 8, 3, 'A')).toBe(true);
    expect(inFacingRange(origin, 20, 8, 3, 'A')).toBe(true);
    expect(inFacingRange(origin, 20, 4, 3, 'A')).toBe(false);
    expect(inFacingRange(origin, 16, 5, 3, 'A')).toBe(false);
    expect(inFacingRange(origin, 20, 9, 3, 'A')).toBe(false);
  });

  it('faces Army B toward lower rows', () => {
    const origin = { x: 20, y: 35 };
    expect(inFacingRange(origin, 20, 32, 3, 'B')).toBe(true);
    expect(inFacingRange(origin, 20, 36, 3, 'B')).toBe(false);
  });

  it('clips the facing box to the map', () => {
    expect(facingRangeBounds({ x: 2, y: 1 }, 3, 'A', 1, 45, 1, 40)).toEqual({
      minX: 1,
      maxX: 5,
      minY: 1,
      maxY: 4,
    });
  });
});
