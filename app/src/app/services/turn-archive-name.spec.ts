import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expectedResultsCode, expectedSetupCode, nextTurnShortCode, previousTurnShortCode, turnArchiveFolder, turnArchiveName, turnNationGame, turnShortCode } from './turn-archive-name';

describe('turnArchiveName', () => {
  it('names a setup from the game, state letter, month, and sim', () => {
    const text = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    expect(turnArchiveName(text, 'Setup')).toBe('AU-124_D_0113_Sim196_Setup.txt');
    expect(turnArchiveFolder('AU-124_D_0113_Sim196_Setup.txt')).toBe('AU-124_D_0113_Sim196');
    expect(turnNationGame(text)).toEqual({ gameNo: 'AU-124', letter: 'D' });
  });

  it('names a battle result with the Battle suffix', () => {
    const text = [
      'AUSTERLITZ   Game: AU-102                        Prussia',
      'The Rise of the Eagle   Month: August 1815',
      'Simulated battle No. 2 Initial Deployment',
      'AU 102 P',
    ].join('\n');
    expect(turnArchiveName(text, 'Battle')).toBe('AU-102_P_0815_Sim2_Battle.txt');
  });

  it('names the next month results turn, including the year change', () => {
    expect(nextTurnShortCode('136F0109')).toBe('136F0209');
    expect(nextTurnShortCode('136F1209')).toBe('136F0110');
    const text = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    expect(turnShortCode(text)).toBe('124D0113');
    expect(expectedResultsCode('124D0113.txt', text)).toBe('124D0213');
    expect(expectedResultsCode('notes.txt', text)).toBe('124D0213');
    expect(previousTurnShortCode('136F0209')).toBe('136F0109');
    expect(previousTurnShortCode('136F0110')).toBe('136F1209');
    expect(expectedSetupCode('124D0213.txt', text)).toBe('124D0113');
  });

  it('keeps the original name when the state letter line is missing', () => {
    const text = 'Game: AU-102\nMonth: July 1809\nSimulated battle No. 1\n';
    expect(turnArchiveName(text, 'Setup')).toBeNull();
  });
});