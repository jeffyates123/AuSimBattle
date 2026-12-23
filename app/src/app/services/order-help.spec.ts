import { additionalOrderChoices, additionalOrderHelp, conditionHelp, formationHelp, orderHelp, orderNeedsAdditional } from './order-help';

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
});
