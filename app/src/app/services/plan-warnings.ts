import { ArmySide, MapCell } from '../models/turn';
import { MarchFamily } from './march-reach';
import { canStandOn } from './hand-to-hand';
import { pioneerWorkProblem } from './pioneer-work';

export interface PlanWarningUnit {
  id: number;
  troopCode: string;
  family: MarchFamily;
  placed: boolean;
  order: number | null;
  additionalOrder: number | null;
  dest1: { x: number | null; y: number | null };
  dest2: { x: number | null; y: number | null };
  altOrder: number | null;
  altAdditional: number | null;
  altDest1: { x: number | null; y: number | null };
  altDest2: { x: number | null; y: number | null };
  altCondition: number | null;
}

export function planWarningItems(
  units: PlanWarningUnit[],
  side: ArmySide,
  maxFederations: number | null,
  cellAt: (x: number, y: number) => MapCell | undefined,
): Array<{ unitId: number; message: string }> {
  const warnings: Array<{ unitId: number; message: string }> = [];
  const placed = units.filter((unit) => unit.placed).length;
  const need = Math.min(units.length, maxFederations ?? units.length);
  if (placed < need) {
    warnings.push({
      unitId: units.find((unit) => !unit.placed)?.id ?? units[0]?.id ?? 0,
      message: `Place all allocated federations. ${placed} of ${need} are on the map.`,
    });
  }
  for (const unit of units) {
    if (!unit.placed) {
      continue;
    }
    addOrderWarnings(warnings, unit, unit.order, unit.additionalOrder, unit.dest1, unit.dest2, unit.altCondition, side, cellAt, false);
    addOrderWarnings(warnings, unit, unit.altOrder, unit.altAdditional, unit.altDest1, unit.altDest2, null, side, cellAt, true);
  }
  return warnings;
}

function addOrderWarnings(
  warnings: Array<{ unitId: number; message: string }>,
  unit: PlanWarningUnit,
  order: number | null,
  additional: number | null,
  dest1: { x: number | null; y: number | null },
  dest2: { x: number | null; y: number | null },
  condition: number | null,
  side: ArmySide,
  cellAt: (x: number, y: number) => MapCell | undefined,
  alternative: boolean,
): void {
  const label = alternative ? 'alternative order' : 'order';
  if (order === 32 && condition === 41) {
    warnings.push({
      unitId: unit.id,
      message: `Federation ${unit.id} uses order 32 with alternative condition 41. The last destination is fired at, not reached.`,
    });
  }
  if (order === 13 && unit.family === 'artillery') {
    warnings.push({
      unitId: unit.id,
      message: `Federation ${unit.id} artillery should not use Staged Retreat. That order does not fire.`,
    });
  }
  for (const dest of [dest1, dest2]) {
    if (dest.x === null || dest.y === null) {
      continue;
    }
    const cell = cellAt(dest.x, dest.y);
    if (cell && !canStandOn(unit.family, cell.feature) && !(order === 32 && dest === dest2)) {
      warnings.push({
        unitId: unit.id,
        message: `Federation ${unit.id} ${label} destination ${dest.x}/${dest.y} is terrain this federation cannot enter.`,
      });
    }
    if (order === 36 || order === 37) {
      const problem = pioneerWorkProblem(order, side, dest.x, dest.y, cell, cellAt);
      if (problem) {
        warnings.push({
          unitId: unit.id,
          message: `Federation ${unit.id} ${problem}`,
        });
      }
    }
  }
}
