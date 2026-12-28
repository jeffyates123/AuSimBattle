import { describe, expect, it } from 'vitest';
import { captureWin, holdCount, labelStrategicPoints, sequenceForOrder, sequenceIndexes } from './strategic-points';

describe('strategic points', () => {
  const points = [
    ...labelStrategicPoints('A', [
      { x: 12, y: 4 },
      { x: 20, y: 3 },
      { x: 28, y: 5 },
    ]),
    ...labelStrategicPoints('B', [
      { x: 12, y: 36 },
      { x: 20, y: 37 },
      { x: 28, y: 35 },
    ]),
  ];

  it('reads the printed attack sequences', () => {
    expect(sequenceIndexes(2)).toEqual([1, 3, 2]);
    expect(sequenceForOrder(21, 2, 'A')).toBe('B');
    expect(sequenceForOrder(23, 1, 'A')).toBe('A');
  });

  it('declares a capture win at two own and two enemy points', () => {
    const units = [
      { x: 12, y: 4, side: 'A' as const },
      { x: 20, y: 3, side: 'A' as const },
      { x: 12, y: 36, side: 'A' as const },
      { x: 20, y: 37, side: 'A' as const },
    ];
    expect(holdCount(points, units, 'A')).toEqual({ own: 2, enemy: 2 });
    expect(captureWin(points, units)).toBe('A');
  });
});
