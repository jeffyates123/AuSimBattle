import { describe, expect, it } from 'vitest';
import { FederationOrder } from '../models/battle';
import { computeFedNoOrder, fedNoProblems, hasDuplicateFedNos, type FedNumberingUnit } from './fed-numbering';

function row(order: number | null, additionalOrder: number | null): FederationOrder {
  return {
    federation: 0,
    battalionGroup: 0,
    start: { x: 0, y: 0 },
    primary: {
      startAttack: 0,
      order,
      additionalOrder,
      formation: 1,
      destination1: { x: null, y: null },
      destination2: { x: null, y: null },
    },
    alternative: {
      condition: null,
      order: null,
      additionalOrder: null,
      formation: null,
      destination1: { x: null, y: null },
      destination2: { x: null, y: null },
    },
  };
}

describe('fed-numbering', () => {
  it('sorts front to back for Army A', () => {
    const units: FedNumberingUnit[] = [
      { unitId: 1, start: { x: 20, y: 5 }, currentFedNo: 3, speed: 8, orderRow: null },
      { unitId: 2, start: { x: 22, y: 5 }, currentFedNo: 1, speed: 8, orderRow: null },
      { unitId: 3, start: { x: 19, y: 8 }, currentFedNo: 2, speed: 8, orderRow: null },
    ];
    expect(computeFedNoOrder(units, 'A', 'frontToBack')).toEqual([3, 2, 1]);
  });

  it('prioritizes the federation that vacates first', () => {
    const units: FedNumberingUnit[] = [
      {
        unitId: 1,
        start: { x: 20, y: 10 },
        currentFedNo: 1,
        speed: 8,
        orderRow: {
          ...row(11, 0),
          primary: { ...row(11, 0).primary, destination1: { x: 20, y: 12 }, destination2: { x: null, y: null } },
        },
      },
      {
        unitId: 2,
        start: { x: 20, y: 9 },
        currentFedNo: 2,
        speed: 8,
        orderRow: {
          ...row(11, 0),
          primary: { ...row(11, 0).primary, destination1: { x: 20, y: 10 }, destination2: { x: null, y: null } },
        },
      },
    ];
    expect(computeFedNoOrder(units, 'A', 'clearTheWay')).toEqual([1, 2]);
  });

  it('packs detachments with the leader first', () => {
    const units: FedNumberingUnit[] = [
      { unitId: 11, start: { x: 20, y: 12 }, currentFedNo: 31, speed: 8, orderRow: row(33, 9) },
      { unitId: 12, start: { x: 20, y: 11 }, currentFedNo: 32, speed: 8, orderRow: row(55, 31) },
      { unitId: 13, start: { x: 21, y: 12 }, currentFedNo: 33, speed: 8, orderRow: row(47, 31) },
    ];
    expect(computeFedNoOrder(units, 'A', 'clearTheWayDetachments')).toEqual([11, 12, 13]);
  });

  it('finds duplicate and discontinuous fed numbers', () => {
    const fedNoByUnit = new Map<number, number>([
      [1, 1],
      [2, 3],
      [3, 3],
    ]);
    const messages = fedNoProblems([1, 2, 3], fedNoByUnit, 10).map((item) => item.message);
    expect(messages.some((message) => message.includes('duplicated'))).toBe(true);
    expect(messages.some((message) => message.includes('continuous'))).toBe(true);
    expect(hasDuplicateFedNos([1, 2, 3], fedNoByUnit)).toBe(true);
  });
});
