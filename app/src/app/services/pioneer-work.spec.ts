import { describe, expect, it } from 'vitest';
import { MapCell } from '../models/turn';
import { pioneerWorkProblem } from './pioneer-work';

function cell(x: number, y: number, feature: MapCell['feature']): MapCell {
  return { x, y, token: '.', feature, height: 2 };
}

describe('pioneer work', () => {
  it('accepts a clear square in army A half for a dig', () => {
    expect(pioneerWorkProblem(36, 'A', 20, 12, cell(20, 12, 'open'), () => undefined)).toBeNull();
  });

  it('rejects a dig on bushes or in the enemy half', () => {
    expect(pioneerWorkProblem(36, 'A', 20, 12, cell(20, 12, 'bush'), () => undefined)).toContain('clear');
    expect(pioneerWorkProblem(36, 'A', 20, 25, cell(20, 25, 'open'), () => undefined)).toContain('half');
  });

  it('needs a river beside a pontoon square', () => {
    const river = cell(20, 19, 'water');
    expect(
      pioneerWorkProblem(37, 'A', 20, 18, cell(20, 18, 'open'), (x, y) => (x === 20 && y === 19 ? river : undefined)),
    ).toBeNull();
    expect(pioneerWorkProblem(37, 'A', 20, 12, cell(20, 12, 'open'), () => undefined)).toContain('river');
  });
});
