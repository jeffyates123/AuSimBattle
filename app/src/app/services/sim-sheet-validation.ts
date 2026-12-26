export interface SimSheetValidationRow {
  battalionGroup: string;
  startX: string;
  startY: string;
  startAttack: string;
  order: string;
  additionalOrder: string;
  formation: string;
  dest1X: string;
  dest1Y: string;
  dest2X: string;
  dest2Y: string;
  altCondition: string;
  altOrder: string;
  altAdditional: string;
  altFormation: string;
  altDest1X: string;
  altDest1Y: string;
  altDest2X: string;
  altDest2Y: string;
}

export function simSheetSaveProblems(
  rows: Array<SimSheetValidationRow & { federation: number }>,
  army: string,
): string[] {
  return simSheetSaveProblemItems(rows, army).map((item) => item.message);
}

export function simSheetSaveProblemItems(
  rows: Array<SimSheetValidationRow & { federation: number }>,
  army: string,
): Array<{ federation: number; relatedFederation?: number; message: string }> {
  const problems: Array<{ federation: number; relatedFederation?: number; message: string }> = [];
  const usedGroups = new Map<string, number>();
  for (const row of rows) {
    if (!blank(row.battalionGroup)) {
      const previous = usedGroups.get(row.battalionGroup);
      if (previous !== undefined) {
        problems.push({
          federation: row.federation,
          relatedFederation: previous,
          message: `Federation ${row.federation} battalion group ${row.battalionGroup} is already used by federation ${previous}.`,
        });
      } else {
        usedGroups.set(row.battalionGroup, row.federation);
      }
    }
    const results = simSheetValidationResults(row, army);
    for (const value of Object.values(results)) {
      if (/error|must be/i.test(value)) {
        problems.push({
          federation: row.federation,
          message: `Federation ${row.federation}: ${value}`,
        });
      }
    }
  }
  return problems;
}

export function simSheetValidationResults(
  row: SimSheetValidationRow,
  army: string,
): Record<string, string> {
  return {
    X: startPositionResult(row, army),
    Z: startAttackResult(row),
    AA: orderResult(row.battalionGroup, row.order),
    AB: additionalOrderResult(row.battalionGroup, row.order, row.additionalOrder),
    AC: formationResult(row),
    AD: destinationResult(row.battalionGroup, row.dest1X, row.dest1Y, 'Destination 1'),
    AF: destinationResult(row.battalionGroup, row.dest2X, row.dest2Y, 'Destination 2'),
    AH: alternativeConditionResult(row),
    AI: alternativeOrderResult(row),
    AJ: alternativeAdditionalResult(row),
    AK: alternativeFormationResult(row),
    AL: alternativeDestinationResult(row, row.altDest1X, row.altDest1Y, 'Alternative Destination 1'),
    AN: alternativeDestinationResult(row, row.altDest2X, row.altDest2Y, 'Alternative Destination 2'),
  };
}

function startPositionResult(row: SimSheetValidationRow, army: string): string {
  if (blank(row.battalionGroup)) {
    return '';
  }
  if (blank(row.startX) && blank(row.startY)) {
    return 'Error: Start position must be specified for Battalion Group';
  }
  if (blank(row.startX) || blank(row.startY)) {
    return 'Error: Both X and Y coordinates must be specified';
  }
  const x = asNumber(row.startX);
  const y = asNumber(row.startY);
  if (x === null || y === null) {
    return 'Error: Coordinates must be numbers';
  }
  if (army === 'Army A' && (x < 11 || x > 35 || y < 1 || y > 10)) {
    return 'Error: Army A start position must be X(11-35) and Y(1-10)';
  }
  if (army === 'Army B' && (x < 11 || x > 35 || y < 31 || y > 40)) {
    return 'Error: Army B start position must be X(11-35) and Y(31-40)';
  }
  if (army !== 'Army A' && army !== 'Army B') {
    return "Error: Army must be specified as 'Army A' or 'Army B'";
  }
  return 'Valid';
}

function startAttackResult(row: SimSheetValidationRow): string {
  if (blank(row.battalionGroup)) {
    return '';
  }
  if (blank(row.startAttack)) {
    return 'Valid';
  }
  const value = asNumber(row.startAttack);
  if (value === null) {
    return 'Error: Attack round must be a number';
  }
  if (value < 0 || value > 25) {
    return 'Error: Attack round must be between 0 and 25';
  }
  return 'Valid';
}

function orderResult(battalionGroup: string, order: string): string {
  if (blank(battalionGroup)) {
    return '';
  }
  if (blank(order)) {
    return 'Order must be specified';
  }
  return validOrder(order) ? 'Valid' : asNumber(order) === null ? 'Error: Order must be a number' : 'Error: Invalid order number';
}

function additionalOrderResult(battalionGroup: string, order: string, additional: string): string {
  if (blank(battalionGroup) || blank(additional)) {
    return '';
  }
  const extra = asNumber(additional);
  if (extra === null) {
    return 'Error: Additional order must be a number';
  }
  const primary = asNumber(order);
  if (primary === 13 && extra >= 1 && extra <= 50) {
    return 'Valid: Distance for staged retreat';
  }
  if (primary !== null && [11, 12, 31, 33].includes(primary) && extra >= 0 && extra <= 30) {
    return 'Valid: Troop type specification';
  }
  if (primary !== null && primary >= 21 && primary <= 24 && extra >= 1 && extra <= 6) {
    return 'Valid: Strategic point sequence';
  }
  if (
    primary !== null &&
    ((primary >= 41 && primary <= 48) || (primary >= 51 && primary <= 58)) &&
    extra >= 1 &&
    extra <= 180
  ) {
    return 'Valid: Leader federation number';
  }
  if (primary !== null && (primary === 32 || primary === 34 || (primary >= 36 && primary <= 39))) {
    return 'Error: This order type does not use additional orders';
  }
  return 'Error: Invalid additional order for this order type';
}

function formationResult(row: SimSheetValidationRow): string {
  if (blank(row.battalionGroup)) {
    return '';
  }
  if (blank(row.formation)) {
    return 'Formation must be specified';
  }
  const value = asNumber(row.formation);
  if (value === null) {
    return 'Error: Formation must be a number';
  }
  if (value < 1 || value > 4) {
    return 'Error: Formation must be between 1 and 4 (Column, Line, Skirmishing, Square)';
  }
  return 'Valid';
}

function destinationResult(battalionGroup: string, xText: string, yText: string, label: string): string {
  if (blank(battalionGroup) || (blank(xText) && blank(yText))) {
    return '';
  }
  if (blank(xText) || blank(yText)) {
    return `Error: Both X and Y coordinates must be specified for ${label}`;
  }
  const x = asNumber(xText);
  const y = asNumber(yText);
  if (x === null || y === null) {
    return 'Error: Coordinates must be numbers';
  }
  if (x < 1 || x > 45 || y < 1 || y > 40) {
    return 'Error: Coordinates must be between 1 and 45, and 1 and 40';
  }
  return 'Valid';
}

function alternativeConditionResult(row: SimSheetValidationRow): string {
  if (blank(row.battalionGroup) || blank(row.altCondition)) {
    return '';
  }
  const value = asNumber(row.altCondition);
  if (value === null) {
    return 'Error: Alternative condition must be a number';
  }
  if (value >= 1 && value <= 25) {
    return 'Valid: Battle round condition';
  }
  if (value >= 30 && value <= 39) {
    return 'Valid: Headcount condition';
  }
  if (value === 41 || value === 45 || value === 46) {
    return 'Valid: Special condition';
  }
  return 'Error: Invalid alternative condition (must be 1-25, 30-39, 41, 45, or 46)';
}

function alternativeOrderResult(row: SimSheetValidationRow): string {
  if (blank(row.battalionGroup) || (blank(row.altCondition) && blank(row.altOrder))) {
    return '';
  }
  if (blank(row.altCondition) && !blank(row.altOrder)) {
    return 'Error: Alternative Order specified without Alternative Condition';
  }
  if (!blank(row.altCondition) && blank(row.altOrder)) {
    return 'Error: Alternative Order must be specified when Alternative Condition exists';
  }
  return validOrder(row.altOrder)
    ? 'Valid'
    : asNumber(row.altOrder) === null
      ? 'Error: Order must be a number'
      : 'Error: Invalid order number';
}

function alternativeAdditionalResult(row: SimSheetValidationRow): string {
  if (blank(row.battalionGroup) || blank(row.altCondition) || blank(row.altOrder) || blank(row.altAdditional)) {
    return '';
  }
  return additionalOrderResult(row.battalionGroup, row.altOrder, row.altAdditional);
}

function alternativeFormationResult(row: SimSheetValidationRow): string {
  if (blank(row.battalionGroup) || (blank(row.altCondition) && blank(row.altFormation))) {
    return '';
  }
  if (blank(row.altCondition) && !blank(row.altFormation)) {
    return 'Error: Alternative Formation specified without Alternative Condition';
  }
  if (!blank(row.altCondition) && blank(row.altFormation)) {
    return 'Error: Formation must be specified when Alternative Condition exists';
  }
  const value = asNumber(row.altFormation);
  if (value === null) {
    return 'Error: Formation must be a number';
  }
  if (value < 1 || value > 4) {
    return 'Error: Formation must be between 1 and 4 (Column, Line, Skirmishing, Square)';
  }
  return 'Valid';
}

function alternativeDestinationResult(
  row: SimSheetValidationRow,
  xText: string,
  yText: string,
  label: string,
): string {
  if (blank(row.battalionGroup) || blank(row.altCondition)) {
    return '';
  }
  return destinationResult(row.battalionGroup, xText, yText, label);
}

function validOrder(order: string): boolean {
  const value = asNumber(order);
  if (value === null) {
    return false;
  }
  return (
    (value >= 1 && value <= 5) ||
    (value >= 11 && value <= 13) ||
    (value >= 21 && value <= 24) ||
    (value >= 31 && value <= 34) ||
    (value >= 36 && value <= 39) ||
    (value >= 41 && value <= 48) ||
    (value >= 51 && value <= 58)
  );
}

function blank(value: string): boolean {
  return value === '';
}

function asNumber(value: string): number | null {
  if (blank(value) || !Number.isFinite(Number(value))) {
    return null;
  }
  return Number(value);
}
