import { describe, expect, it } from 'vitest';
import { MapCell } from '../models/turn';
import { planWarningItems, type PlanWarningUnit } from './plan-warnings';

function cell(x: number, y: number, feature: MapCell['feature'] = 'open'): MapCell {
  return { x, y, token: '.', feature, height: 2 };
}

function unit(patch: Partial<PlanWarningUnit> = {}): PlanWarningUnit {
  return {
    id: 1,
    troopCode: 'GR',
    family: 'infantry',
    placed: true,
    order: 11,
    additionalOrder: 0,
    dest1: { x: 20, y: 12 },
    dest2: { x: null, y: null },
    altOrder: null,
    altAdditional: null,
    altDest1: { x: null, y: null },
    altDest2: { x: null, y: null },
    altCondition: null,
    ...patch,
  };
}

describe('plan warnings', () => {
  it('warns when allocated federations stay off the map', () => {
    const warnings = planWarningItems(
      [unit({ placed: true }), unit({ id: 2, placed: false })],
      'A',
      2,
      (x, y) => cell(x, y),
    );
    expect(warnings.some((item) => item.message.includes('Place all allocated'))).toBe(true);
  });

  it('warns on order 32 with condition 41 and artillery staged retreat', () => {
    const fire = planWarningItems([unit({ order: 32, altCondition: 41 })], 'A', 1, (x, y) => cell(x, y));
    expect(fire[0]?.message).toContain('condition 41');
    const guns = planWarningItems(
      [unit({ troopCode: 'La', family: 'artillery', order: 13 })],
      'A',
      1,
      (x, y) => cell(x, y),
    );
    expect(guns[0]?.message).toContain('artillery');
  });

  it('warns when a pioneer digs on bushes', () => {
    const warnings = planWarningItems(
      [unit({ troopCode: 'Pi', order: 36, dest1: { x: 20, y: 12 } })],
      'A',
      1,
      (x, y) => cell(x, y, 'bush'),
    );
    expect(warnings.some((item) => item.message.includes('clear'))).toBe(true);
  });
});
