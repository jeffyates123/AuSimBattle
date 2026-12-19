import { describe, expect, it } from 'vitest';
import { orderWarnings, type OrderCheckUnit } from './order-check';

function unit(patch: Partial<OrderCheckUnit> = {}): OrderCheckUnit {
  return {
    id: 9,
    troopCode: 'GR',
    typeName: 'Grenadier',
    pioneer: false,
    allowedFormations: ['Co', 'Li', 'Sq'],
    order: 11,
    altOrder: null,
    formation: 1,
    altFormation: null,
    ...patch,
  };
}

describe('order warnings', () => {
  it('accepts a formation and order the troop type can use', () => {
    expect(orderWarnings([unit()])).toEqual([]);
  });

  it('warns when the formation is not in the battalion list', () => {
    const warnings = orderWarnings([unit({ formation: 3 })]);
    expect(warnings[0]).toContain('cannot use skirmish');
    expect(warnings[0]).toContain('column, line, or square');
  });

  it('warns when a gun is put into line', () => {
    const warnings = orderWarnings([
      unit({ id: 4, troopCode: 'La', typeName: 'Light Artillery', allowedFormations: ['Co'], formation: 2 }),
    ]);
    expect(warnings[0]).toContain('Light Artillery can use column');
  });

  it('keeps dig and bridge orders on pioneers', () => {
    expect(orderWarnings([unit({ order: 36 })])[0]).toContain('Dig Entrenchments');
    expect(orderWarnings([unit({ troopCode: 'Pi', typeName: 'Pioneer', pioneer: true, order: 36, allowedFormations: ['Co'] })])).toEqual([]);
  });

  it('checks the alternative order and formation as well', () => {
    const warnings = orderWarnings([unit({ altOrder: 37, altFormation: 3 })]);
    expect(warnings).toHaveLength(2);
  });
});
