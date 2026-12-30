import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { collectionFileSuffix, collectionFolderFromTurnName, collectionFolderName, collectionSimFileName, collectionTurnFileName, expectedResultsCode, expectedSetupCode, isOpponentSimFileName, nextTurnShortCode, opponentSimFileName, opponentSimNameMatches, previousTurnShortCode, simSheetNameMatches, turnArchiveFolder, turnArchiveName, turnDisplayLabel, turnFileKinds, turnFileMatchesCode, turnKindSuffix, turnNationGame, turnShortCode, turnShortCodeFromName } from './turn-archive-name';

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
    expect(turnShortCodeFromName('124D0213_RS.txt')).toBe('124D0213');
    expect(expectedResultsCode('124D0113_S.txt', text)).toBe('124D0213');
    expect(expectedSetupCode('124D0213_R.txt', text)).toBe('124D0113');
    expect(turnFileMatchesCode('348B0909_348B-September 1809_RS.txt', '348B0909')).toBe(true);
    expect(turnFileMatchesCode('348B0809_S.txt', '348B0909')).toBe(false);
    expect(collectionFileSuffix('348B0909_348B-September 1809_RS.txt')).toBe('RS');
    expect(simSheetNameMatches('SIM Sheet v0.6-Conf. of the Rhine Sim 87_RS.xlsx', 'Conf. of the Rhine', 87)).toBe(true);
    expect(simSheetNameMatches('SIM Sheet v0.6-Conf. of the Rhine Sim 87_RS_1.xlsx', 'Conf. of the Rhine', 87)).toBe(true);
    expect(simSheetNameMatches('348B0909_Sim87_RS.xlsx', 'Conf. of the Rhine', 87)).toBe(true);
    expect(simSheetNameMatches('136F0109_Sim19_S.xlsx', 'France', 19)).toBe(true);
  });

  it('names collection folders and files from the turn text', () => {
    const text = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    expect(turnKindSuffix(text)).toBe('S');
    expect(turnFileKinds(text)).toEqual({ setup: true, results: false });
    expect(collectionFolderName(text)).toBe('124_D');
    expect(collectionTurnFileName('124D0113.txt', text)).toBe('124D0113_S.txt');
    expect(collectionTurnFileName('Practice sim set up.txt', text)).toBe('124D0113_Practice sim set up_S.txt');
    expect(collectionSimFileName('Denmark', 196, 'RS')).toBe('SIM Sheet v0.6-Denmark Sim 196_RS.xlsx');
    expect(collectionSimFileName('Denmark', 196, 'RS', 1)).toBe('SIM Sheet v0.6-Denmark Sim 196_RS_1.xlsx');
    expect(collectionSimFileName('France', 19, 'S', undefined, '136F0109')).toBe('136F0109_Sim19_S.xlsx');
    expect(opponentSimFileName('136F0109_Sim19_S.xlsx')).toBe('136F0109_Sim19_S_saved_opponent_do_not_send.xlsx');
    expect(isOpponentSimFileName('136F0109_Sim19_S_saved_opponent_do_not_send.xlsx')).toBe(true);
    expect(isOpponentSimFileName('136F0109_Sim19_S_Opp.xlsx')).toBe(true);
    expect(isOpponentSimFileName('136F0109_Sim19_S.xlsx')).toBe(false);
    expect(opponentSimNameMatches('136F0109_Sim19_RS_saved_opponent_do_not_send.xlsx', 19)).toBe(true);
    expect(opponentSimNameMatches('136F0109_Sim19_RS_Opp.xlsx', 19)).toBe(true);
    expect(simSheetNameMatches('136F0109_Sim19_S_saved_opponent_do_not_send.xlsx', 'France', 19)).toBe(false);
    expect(simSheetNameMatches('136F0109_Sim19_S_Opp.xlsx', 'France', 19)).toBe(false);
    expect(collectionSimFileName('France', 19, 'S', 1, '136F0109')).toBe('136F0109_Sim19_S_1.xlsx');
    expect(collectionFolderName('Game: AU-101\nMonth: June 1809\n', '101F0609_Practice sim set up_S.txt')).toBe('101_F');
  });

  it('shows game, state letter, month, and year instead of the file name', () => {
    const text = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    expect(turnDisplayLabel('124D0113.txt', text)).toBe('124 D Jan 1813');
    expect(turnDisplayLabel('124D0213_RS.txt', '')).toBe('124 D Feb 1813');
    expect(turnDisplayLabel('348B-September 1809.txt', '')).toBe('348 B Sep 1809');
    expect(turnDisplayLabel('notes.txt', text)).toBe('124 D Jan 1813');
  });

  it('keeps the original name when the state letter line is missing', () => {
    const text = 'Game: AU-102\nMonth: July 1809\nSimulated battle No. 1\n';
    expect(turnArchiveName(text, 'Setup')).toBeNull();
  });
});