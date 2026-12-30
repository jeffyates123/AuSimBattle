const MONTHS: Record<string, string> = {
  january: '01',
  february: '02',
  march: '03',
  april: '04',
  may: '05',
  june: '06',
  july: '07',
  august: '08',
  september: '09',
  october: '10',
  november: '11',
  december: '12',
};

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export type TurnSheetKind = 'Setup' | 'Battle';

export function turnNationGame(text: string): { gameNo: string; letter: string } | null {
  const gameMatch = text.match(/Game:\s*([A-Z]{2}-\d+)/i);
  if (!gameMatch) {
    return null;
  }
  const gameNo = gameMatch[1].toUpperCase();
  const gameDigits = gameNo.split('-')[1] ?? '';
  const letters = [...text.matchAll(/\bAU\s+(\d+)\s+([A-Z])\b/g)];
  const letter = letters.find((match) => match[1] === gameDigits)?.[2] ?? letters[0]?.[2];
  return letter ? { gameNo, letter } : null;
}

export function turnArchiveName(text: string, kind: TurnSheetKind): string | null {
  const identity = turnNationGame(text);
  const monthMatch = text.match(/Month:\s*([A-Za-z]+)\s+(\d{4})/i);
  const simMatch = text.match(/Simulated battle No\.\s*(\d+)/i);
  if (!identity || !monthMatch || !simMatch) {
    return null;
  }
  const month = MONTHS[monthMatch[1].toLowerCase()];
  if (!month) {
    return null;
  }
  const year = monthMatch[2].slice(-2);
  return `${identity.gameNo}_${identity.letter}_${month}${year}_Sim${simMatch[1]}_${kind}.txt`;
}

export function turnArchiveFolder(fileName: string): string | null {
  const match = fileName.match(/^([A-Z]{2}-\d+_[A-Z]_\d{4}_Sim\d+)_(?:Setup|Battle)\.txt$/);
  return match?.[1] ?? null;
}

export function turnShortCodeFromName(fileName: string): string | null {
  const base = fileName.split(/[/\\]/).pop() ?? fileName;
  const match = base.match(/^(\d+)([A-Za-z])(\d{2})(\d{2})(?:_(?:R|S|RS)|_.+_(?:R|S|RS))?(?:\.[^.]+)?$/i);
  if (!match) {
    return null;
  }
  const month = Number(match[3]);
  if (month < 1 || month > 12) {
    return null;
  }
  return `${match[1]}${match[2].toUpperCase()}${match[3]}${match[4]}`;
}

export function turnFileMatchesCode(fileName: string, code: string): boolean {
  const wanted = code.toUpperCase();
  const named = turnShortCodeFromName(fileName);
  if (named === wanted) {
    return true;
  }
  const base = (fileName.split(/[/\\]/).pop() ?? fileName).replace(/\.(txt|pdf)$/i, '');
  return base.toUpperCase() === wanted || base.toUpperCase().startsWith(`${wanted}_`);
}

export function collectionFileSuffix(fileName: string): 'S' | 'R' | 'RS' | null {
  const base = (fileName.split(/[/\\]/).pop() ?? fileName).replace(/\.(txt|pdf)$/i, '');
  const match = base.match(/_(RS|R|S)$/i);
  return match ? (match[1].toUpperCase() as 'S' | 'R' | 'RS') : null;
}

export function simSheetNameMatches(fileName: string, state: string, sim: number | string): boolean {
  const base = fileName.split(/[/\\]/).pop() ?? fileName;
  if (new RegExp(`^\\d+[A-Za-z]\\d{4}_Sim${sim}_(?:RS|R|S)(?:_[0-9]+)?\\.xlsx$`, 'i').test(base)) {
    return true;
  }
  const safeState = state.replace(/[\\/:*?"<>|]/g, '').trim();
  if (!safeState) {
    return false;
  }
  const escaped = safeState.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^SIM Sheet v0\\.6-${escaped} Sim ${sim}(?:_(?:RS|R|S))?(?:_[0-9]+)?\\.xlsx$`, 'i').test(base);
}

export function turnFileKinds(text: string): { setup: boolean; results: boolean } {
  return {
    setup: /The Battle field/i.test(text),
    results: /Simulated battle No\.\s*\d+\s+Initial Deployment/i.test(text),
  };
}

export function turnKindSuffix(text: string): 'S' | 'R' | 'RS' | null {
  const kinds = turnFileKinds(text);
  if (kinds.setup && kinds.results) {
    return 'RS';
  }
  if (kinds.results) {
    return 'R';
  }
  if (kinds.setup) {
    return 'S';
  }
  return null;
}

export function collectionFolderName(text: string, fileName = ''): string | null {
  const identity = turnNationGame(text);
  if (identity) {
    const gameDigits = identity.gameNo.split('-')[1] ?? '';
    if (gameDigits) {
      return `${gameDigits}_${identity.letter}`;
    }
  }
  return collectionFolderFromTurnName(fileName);
}

export function collectionFolderFromTurnName(fileName: string): string | null {
  const code = turnShortCodeFromName(fileName);
  const match = code?.match(/^(\d+)([A-Z])/);
  return match ? `${match[1]}_${match[2]}` : null;
}

export function collectionTurnFileName(fileName: string, text: string): string | null {
  const code = turnShortCode(text) ?? turnShortCodeFromName(fileName);
  const suffix = turnKindSuffix(text);
  if (!code || !suffix) {
    return null;
  }
  const base = (fileName.split(/[/\\]/).pop() ?? fileName).replace(/\.(txt|pdf)$/i, '');
  const stem = base.replace(/_(?:R|S|RS)$/i, '');
  if (stem.toUpperCase() === code) {
    return `${code}_${suffix}.txt`;
  }
  return `${code}_${stem}_${suffix}.txt`;
}

export function collectionSimFileName(
  state: string,
  sim: number | string,
  suffix: 'S' | 'R' | 'RS',
  version?: number,
  turnCode?: string | null,
): string {
  const versionSuffix = version ? `_${version}` : '';
  if (turnCode) {
    return `${turnCode}_Sim${sim}_${suffix}${versionSuffix}.xlsx`;
  }
  const safeState = state.replace(/[\\/:*?"<>|]/g, '').trim() || 'Unknown';
  return `SIM Sheet v0.6-${safeState} Sim ${sim}_${suffix}${versionSuffix}.xlsx`;
}

export function opponentSimFileName(fileName: string): string {
  return fileName.replace(/\.xlsx$/i, '_saved_opponent_do_not_send.xlsx');
}

export function isOpponentSimFileName(fileName: string): boolean {
  const base = fileName.split(/[/\\]/).pop() ?? fileName;
  return /_(?:Opp|saved_opponent_do_not_send)\.xlsx$/i.test(base);
}

export function opponentSimNameMatches(fileName: string, sim: number | string): boolean {
  const base = fileName.split(/[/\\]/).pop() ?? fileName;
  if (new RegExp(`^\\d+[A-Za-z]\\d{4}_Sim${sim}_(?:RS|R|S)(?:_[0-9]+)?_(?:Opp|saved_opponent_do_not_send)\\.xlsx$`, 'i').test(base)) {
    return true;
  }
  return new RegExp(`^SIM Sheet v0\\.6-.+ Sim ${sim}_(?:RS|R|S)(?:_[0-9]+)?_(?:Opp|saved_opponent_do_not_send)\\.xlsx$`, 'i').test(base);
}

export function turnDisplayLabel(fileName: string, text = ''): string {
  return labelFromFileName(fileName, text) ?? labelFromText(text) ?? '';
}

export function turnShortCode(text: string): string | null {
  const identity = turnNationGame(text);
  const monthMatch = text.match(/Month:\s*([A-Za-z]+)\s+(\d{4})/i);
  if (!identity || !monthMatch) {
    return null;
  }
  const month = MONTHS[monthMatch[1].toLowerCase()];
  if (!month) {
    return null;
  }
  const gameDigits = identity.gameNo.split('-')[1] ?? '';
  return `${gameDigits}${identity.letter}${month}${monthMatch[2].slice(-2)}`;
}

export function nextTurnShortCode(code: string): string | null {
  return shiftTurnShortCode(code, 1);
}

export function previousTurnShortCode(code: string): string | null {
  return shiftTurnShortCode(code, -1);
}

export function expectedResultsCode(fileName: string, text: string): string | null {
  const code = turnShortCodeFromName(fileName) ?? turnShortCode(text);
  return code ? nextTurnShortCode(code) : null;
}

export function expectedSetupCode(fileName: string, text: string): string | null {
  const code = turnShortCodeFromName(fileName) ?? turnShortCode(text);
  return code ? previousTurnShortCode(code) : null;
}

function labelFromFileName(fileName: string, text: string): string | null {
  const base = fileName.split(/[/\\]/).pop() ?? fileName;
  const code = turnShortCodeFromName(fileName);
  if (code) {
    return labelFromCode(code);
  }
  const lead = base.match(/^(\d+)([A-Za-z])/);
  if (!lead) {
    return null;
  }
  const namedMonth = base.match(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})\b/i,
  );
  if (namedMonth) {
    return formatTurnLabel(lead[1], lead[2], MONTHS[namedMonth[1].toLowerCase()], namedMonth[2]);
  }
  const textMonth = text.match(/Month:\s*([A-Za-z]+)\s+(\d{4})/i);
  if (!textMonth) {
    return null;
  }
  return formatTurnLabel(lead[1], lead[2], MONTHS[textMonth[1].toLowerCase()], textMonth[2]);
}

function labelFromText(text: string): string | null {
  const identity = turnNationGame(text);
  const monthMatch = text.match(/Month:\s*([A-Za-z]+)\s+(\d{4})/i);
  if (!identity || !monthMatch) {
    return null;
  }
  const gameDigits = identity.gameNo.split('-')[1] ?? '';
  return formatTurnLabel(gameDigits, identity.letter, MONTHS[monthMatch[1].toLowerCase()], monthMatch[2]);
}

function labelFromCode(code: string): string | null {
  const match = code.match(/^(\d+)([A-Z])(\d{2})(\d{2})$/);
  if (!match) {
    return null;
  }
  return formatTurnLabel(match[1], match[2], match[3], `18${match[4]}`);
}

function formatTurnLabel(game: string, letter: string, month: string | undefined, year: string): string | null {
  const monthIndex = Number(month) - 1;
  if (!game || !letter || monthIndex < 0 || monthIndex > 11 || !/^\d{4}$/.test(year)) {
    return null;
  }
  return `${game} ${letter.toUpperCase()} ${MONTH_LABELS[monthIndex]} ${year}`;
}

function shiftTurnShortCode(code: string, delta: number): string | null {
  const match = code.match(/^(\d+)([A-Z])(\d{2})(\d{2})$/);
  if (!match) {
    return null;
  }
  let month = Number(match[3]);
  let year = Number(match[4]);
  if (month < 1 || month > 12) {
    return null;
  }
  month += delta;
  if (month > 12) {
    month = 1;
    year = (year + 1) % 100;
  } else if (month < 1) {
    month = 12;
    year = (year + 99) % 100;
  }
  return `${match[1]}${match[2]}${String(month).padStart(2, '0')}${String(year).padStart(2, '0')}`;
}
