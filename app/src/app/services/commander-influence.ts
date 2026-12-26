import { ArmySide, Coordinate } from '../models/turn';

export interface TurnCommander {
  id: number;
  name: string;
  comc: number;
}

const COMMANDER_ENTRY =
  /(\d+)\s+(?:Field Marshal|Lieut(?:enant)? General|Major[- ]General|Brigadier|Colonel)\s+(.+?)\s+(?:\d+\s*\/\s*\d+|Brd)\s+\S+\s+\d+\s+\d+\s+(\d+)/gi;

export function parseTurnCommanders(text: string): TurnCommander[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((line) => /^\s*Commander\s*$/i.test(line));
  if (start < 0) {
    return [];
  }
  const commanders: TurnCommander[] = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    if (/^\s*(Pay\b|Brigades\b)/i.test(line)) {
      break;
    }
    COMMANDER_ENTRY.lastIndex = 0;
    let match = COMMANDER_ENTRY.exec(line);
    while (match) {
      commanders.push({
        id: Number(match[1]),
        name: match[2].trim(),
        comc: Number(match[3]),
      });
      match = COMMANDER_ENTRY.exec(line);
    }
  }
  return commanders;
}

export function battleCommanderComc(commanders: TurnCommander[]): number | null {
  if (!commanders.length) {
    return null;
  }
  return Math.max(...commanders.map((commander) => commander.comc));
}

export function parseSetupCommanderComc(text: string, armyName?: string | null): number | null {
  const setup = text.replace(/\r\n/g, '\n');
  const battle = setup.search(/Simulated battle No\.\s*\d+/i);
  const window = battle >= 0 ? setup.slice(battle) : setup;
  const army = armyName?.trim();
  if (army) {
    const escaped = army.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const owned = window.match(
      new RegExp(String.raw`Command Capability of\s+(\d+)\s*\)[\s\S]{0,400}?Battalion Groups of\s+${escaped}\b`, 'i'),
    );
    if (owned) {
      return Number(owned[1]);
    }
  }
  const match = window.match(/Command Capability of\s+(\d+)/i);
  return match ? Number(match[1]) : null;
}

export function turnCommanderComc(text: string, armyName?: string | null): number | null {
  return parseSetupCommanderComc(text, armyName) ?? battleCommanderComc(parseTurnCommanders(text));
}

export function commanderInfluenceReach(comc: number): number {
  return comc / 4;
}

export function inCommanderInfluence(
  origin: Coordinate,
  x: number,
  y: number,
  reach: number,
  side: ArmySide,
  width = 45,
  height = 40,
): boolean {
  if (x < 1 || x > width || y < 1 || y > height) {
    return false;
  }
  const dx = x - origin.x;
  const forward = side === 'A' ? y - origin.y : origin.y - y;
  if (dx === 0 && forward === 0) {
    return false;
  }
  if (forward < 0) {
    return false;
  }
  return Math.abs(dx) <= reach && forward <= reach;
}
