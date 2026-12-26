import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  battleCommanderComc,
  commanderInfluenceReach,
  inCommanderInfluence,
  parseSetupCommanderComc,
  parseTurnCommanders,
  turnCommanderComc,
} from './commander-influence';

describe('commander influence', () => {
  it('reads Field Marshal NEY command capability from the France setup', () => {
    const text = readFileSync(resolve(process.cwd(), '../Austerlitz-Sim-Battle-Turns/136_F/136F0109_S.txt'), 'utf8');
    expect(parseSetupCommanderComc(text, 'France')).toBe(18);
    expect(turnCommanderComc(text, 'France')).toBe(18);
  });

  it('reads the Warsaw setup command capability for the player army', () => {
    const text = readFileSync(resolve(process.cwd(), '../124W0213.txt'), 'utf8');
    expect(parseSetupCommanderComc(text, 'Duchy of Warsaw')).toBe(18);
    expect(turnCommanderComc(text, 'Duchy of Warsaw')).toBe(18);
  });

  it('reads the Denmark commanders and uses the highest ComC', () => {
    const text = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const commanders = parseTurnCommanders(text);
    expect(commanders[0]).toEqual({ id: 1, name: 'AUGUSTENBORG', comc: 20 });
    expect(battleCommanderComc(commanders)).toBe(20);
    expect(commanderInfluenceReach(20)).toBe(5);
  });

  it('covers ComC/4 to either side and in front, without the commander square', () => {
    const origin = { x: 20, y: 5 };
    expect(inCommanderInfluence(origin, 20, 5, 5, 'A')).toBe(false);
    expect(inCommanderInfluence(origin, 15, 5, 5, 'A')).toBe(true);
    expect(inCommanderInfluence(origin, 25, 10, 5, 'A')).toBe(true);
    expect(inCommanderInfluence(origin, 20, 10, 5, 'A')).toBe(true);
    expect(inCommanderInfluence(origin, 20, 4, 5, 'A')).toBe(false);
    expect(inCommanderInfluence(origin, 14, 5, 5, 'A')).toBe(false);
    expect(inCommanderInfluence(origin, 20, 11, 5, 'A')).toBe(false);
  });

  it('faces Army B toward lower rows', () => {
    const origin = { x: 20, y: 35 };
    expect(inCommanderInfluence(origin, 20, 30, 5, 'B')).toBe(true);
    expect(inCommanderInfluence(origin, 20, 36, 5, 'B')).toBe(false);
  });
});
