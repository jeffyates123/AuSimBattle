import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ReplayParserService } from './replay-parser.service';
import { TurnParserService } from './turn-parser.service';
import { configurePdfWorker, readTurnFile, turnTxtName } from './pdf-turn';

const require = createRequire(import.meta.url);
configurePdfWorker(pathToFileURL(require.resolve('pdfjs-dist/legacy/build/pdf.worker.min.mjs')).href);

describe('pdf turn conversion', () => {
  it('names the text file from the pdf', () => {
    expect(turnTxtName('117E1113.pdf')).toBe('117E1113.txt');
    expect(turnTxtName('Practice sim set up.PDF')).toBe('Practice sim set up.txt');
  });

  it('converts a turn pdf into text the setup and results parsers can read', async () => {
    const path = resolve(process.cwd(), '../Austerlitz-Sim-Battle-Turns/battle-turns/117E1113.pdf');
    const bytes = readFileSync(path);
    const file = new File([bytes], '117E1113.pdf', { type: 'application/pdf' });
    const uploaded = await readTurnFile(file);

    expect(uploaded.fileName).toBe('117E1113.txt');
    const turn = new TurnParserService().parse(uploaded.text);
    expect(turn.simNumber).toBe(248);
    expect(turn.header.gameId).toBe('AU-117');
    expect(turn.mapCells).toHaveLength(45 * 40);

    const battle = new ReplayParserService().parse(uploaded.text).find((item) => item.battleNo === 247);
    const initial = battle?.frames.find((frame) => frame.round === null);
    expect(initial?.units.filter((unit) => unit.side === 'A').length ?? 0).toBeGreaterThan(50);
    expect(initial?.units.filter((unit) => unit.side === 'B').length ?? 0).toBeGreaterThan(50);
  });
});
