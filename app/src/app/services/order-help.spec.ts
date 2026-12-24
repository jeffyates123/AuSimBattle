import {
  additionalChoiceWarning,
  additionalOrderChoices,
  additionalOrderHelp,
  alternativeOrderSentence,
  conditionHelp,
  formationHelp,
  orderChoiceWarning,
  orderHelp,
  orderIntentSentence,
  orderNeedsAdditional,
} from './order-help';

describe('order help', () => {
  it('gives the full Attack if in Reach description', () => {
    const help = orderHelp(11);
    expect(help.name).toBe('Attack if in Reach');
    expect(help.description).toContain('simulated battle movement range');
  });

  it('explains the additional order for the selected order', () => {
    expect(additionalOrderHelp(11, 0)).toBe('all troop types');
    expect(additionalOrderHelp(22, 3)).toContain('2nd, then 1st, then 3rd');
    expect(additionalOrderHelp(13, null)).toContain('distance of 5');
    expect(additionalOrderHelp(47, 1)).toBe('Follow leading federation 1.');
    expect(additionalOrderHelp(32, 0)).toContain('does not need an additional order');
    expect(orderNeedsAdditional(11)).toBe(true);
    expect(orderNeedsAdditional(32)).toBe(false);
    expect(additionalOrderChoices(11).some((choice) => choice.value === 0 && choice.description === 'all troop types')).toBe(true);
    expect(additionalOrderChoices(22).map((choice) => choice.value)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('explains formations and alternative conditions', () => {
    expect(formationHelp(2)).toContain('Line');
    expect(conditionHelp(12)).toBe('Beginning of battle round 12.');
    expect(conditionHelp(41)).toContain('last destination');
  });

  it('writes a live order sentence and an alternative sentence', () => {
    expect(
      orderIntentSentence({
        order: 11,
        additionalOrder: 0,
        formation: 1,
        destination1: { x: 18, y: 12 },
        destination2: { x: null, y: null },
      }),
    ).toContain('Attack if in Reach, attacking all troop types, in column, marching toward 18/12.');
    expect(
      orderIntentSentence({
        order: 13,
        additionalOrder: 5,
        formation: 2,
        destination1: { x: null, y: null },
        destination2: { x: null, y: null },
        troopFamily: 'artillery',
      }),
    ).toContain('Artillery given staged retreat will not fire');
    expect(
      alternativeOrderSentence(12, 13, 5, 1, { x: 10, y: 8 }, { x: null, y: null }),
    ).toBe('If beginning of battle round 12, Staged Retreat, keeping 5 coordinates, in column, marching toward 10/8.');
  });

  it('warns on cavalry attack orders and on additional orders 0 and 30', () => {
    expect(orderChoiceWarning(11, 'cavalry')).toContain('wiped out');
    expect(orderChoiceWarning(13, 'artillery')).toContain('will not fire');
    expect(additionalChoiceWarning(11, 0)).toContain('every troop type');
    expect(additionalChoiceWarning(11, 30)).toContain('will not attack');
  });
});
