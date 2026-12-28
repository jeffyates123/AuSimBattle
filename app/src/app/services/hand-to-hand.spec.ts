import { describe, expect, it } from 'vitest';
import { canStandOn, meleeBlockReason, orthogonalAdjacent } from './hand-to-hand';

describe('hand to hand', () => {
  it('keeps cavalry out of a village and heavy cavalry out of woods', () => {
    expect(canStandOn('cavalry', 'village')).toBe(false);
    expect(canStandOn('infantry', 'village')).toBe(true);
    expect(canStandOn('cavalry', 'woods')).toBe(false);
    expect(canStandOn('light-cavalry', 'woods')).toBe(true);
    expect(canStandOn('artillery', 'bush')).toBe(false);
  });

  it('blocks melee when either side cannot stand on the other square', () => {
    expect(meleeBlockReason('cavalry', 'infantry', 'open', 'village')).toContain('village');
    expect(meleeBlockReason('infantry', 'infantry', 'open', 'village')).toBeNull();
    expect(meleeBlockReason('artillery', 'infantry', 'open', 'woods')).toContain('woods');
  });

  it('counts only north, south, east, and west as adjacent', () => {
    expect(orthogonalAdjacent(10, 10, 10, 11)).toBe(true);
    expect(orthogonalAdjacent(10, 10, 11, 11)).toBe(false);
  });
});
