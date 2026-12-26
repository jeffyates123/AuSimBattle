import { simSheetSaveProblems, type SimSheetValidationRow } from './sim-sheet-validation';

function row(partial: Partial<SimSheetValidationRow> & { federation: number }): SimSheetValidationRow & { federation: number } {
  return {
    battalionGroup: '8',
    startX: '12',
    startY: '4',
    startAttack: '0',
    order: '11',
    additionalOrder: '0',
    formation: '1',
    dest1X: '',
    dest1Y: '',
    dest2X: '',
    dest2Y: '',
    altCondition: '',
    altOrder: '',
    altAdditional: '',
    altFormation: '',
    altDest1X: '',
    altDest1Y: '',
    altDest2X: '',
    altDest2Y: '',
    ...partial,
  };
}

describe('simSheetSaveProblems', () => {
  it('reports Excel fails and a reused battalion group', () => {
    expect(
      simSheetSaveProblems(
        [
          row({ federation: 1, battalionGroup: '8', order: '0', additionalOrder: '' }),
          row({ federation: 2, battalionGroup: '8', order: '11' }),
        ],
        'Army A',
      ),
    ).toEqual([
      'Federation 1: Error: Invalid order number',
      'Federation 2 battalion group 8 is already used by federation 1.',
    ]);
  });
});
