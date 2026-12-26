export type FormationToken = 'Co' | 'Li' | 'Sk' | 'Sq';

const FORMATION_NAMES: Record<FormationToken, string> = {
  Co: 'column',
  Li: 'line',
  Sk: 'skirmish',
  Sq: 'square',
};

const PIONEER_ORDERS: Record<number, string> = {
  36: 'Dig Entrenchments',
  37: 'Build Pontoon Bridge',
  38: 'Move and Destroy Entrenchments',
  39: 'Move and Destroy Pontoon Bridges',
};

export interface OrderCheckUnit {
  id: number;
  troopCode: string;
  typeName: string;
  pioneer: boolean;
  allowedFormations: FormationToken[];
  order: number | null;
  altOrder: number | null;
  formation: number | null;
  altFormation: number | null;
}

export function orderWarnings(units: OrderCheckUnit[]): string[] {
  return orderWarningItems(units).map((item) => item.message);
}

export function orderWarningItems(units: OrderCheckUnit[]): Array<{ unitId: number; message: string }> {
  const warnings: Array<{ unitId: number; message: string }> = [];
  for (const unit of units) {
    for (const order of [unit.order, unit.altOrder]) {
      const name = order === null ? undefined : PIONEER_ORDERS[order];
      if (name && !unit.pioneer) {
        warnings.push({
          unitId: unit.id,
          message: `Federation ${unit.id} ${unit.troopCode} cannot use ${name}. That order is for pioneers.`,
        });
      }
    }
    const formation = formationWarning(unit, unit.formation, 'formation');
    if (formation) {
      warnings.push({ unitId: unit.id, message: formation });
    }
    const alternative = formationWarning(unit, unit.altFormation, 'alternative formation');
    if (alternative) {
      warnings.push({ unitId: unit.id, message: alternative });
    }
  }
  return warnings;
}

function formationWarning(unit: OrderCheckUnit, code: number | null, label: string): string | null {
  const token = formationToken(code);
  if (!token || unit.allowedFormations.includes(token)) {
    return null;
  }
  const allowed = joinList(unit.allowedFormations.map((item) => FORMATION_NAMES[item]));
  const who = unit.typeName || unit.troopCode;
  return `Federation ${unit.id} ${unit.troopCode} cannot use ${FORMATION_NAMES[token]} as its ${label}. ${who} can use ${allowed}.`;
}

function joinList(items: string[]): string {
  if (items.length <= 1) {
    return items[0] ?? 'no formation';
  }
  return `${items.slice(0, -1).join(', ')}, or ${items[items.length - 1]}`;
}

function formationToken(code: number | null): FormationToken | null {
  if (code === 1) {
    return 'Co';
  }
  if (code === 2) {
    return 'Li';
  }
  if (code === 3) {
    return 'Sk';
  }
  if (code === 4) {
    return 'Sq';
  }
  return null;
}
