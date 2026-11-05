const pdfName = /\.pdf$/i;

type PdfGlyph = {
  str: string;
  x: number;
  y: number;
};

type PdfjsModule = typeof import('pdfjs-dist/legacy/build/pdf.mjs');

let workerSrcOverride: string | null = null;

export function configurePdfWorker(workerSrc: string): void {
  workerSrcOverride = workerSrc;
}

export function isPdfTurn(file: File): boolean {
  return pdfName.test(file.name) || file.type === 'application/pdf';
}

export function turnTxtName(fileName: string): string {
  if (pdfName.test(fileName)) {
    return fileName.replace(pdfName, '.txt');
  }
  const trimmed = fileName.trim();
  return trimmed ? `${trimmed}.txt` : 'turn.txt';
}

export async function readTurnFile(file: File): Promise<{ text: string; fileName: string }> {
  if (!isPdfTurn(file)) {
    return { text: await file.text(), fileName: file.name };
  }
  const text = await pdfToTurnText(await file.arrayBuffer());
  if (!text.trim()) {
    throw new Error('That PDF has no text to convert.');
  }
  return { text, fileName: turnTxtName(file.name) };
}

export function saveTurnTextFile(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

async function pdfToTurnText(data: ArrayBuffer): Promise<string> {
  const pdfjs = await loadPdfjs();
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
  const pages: string[] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const glyphs = content.items.flatMap((item) => {
      if (!('str' in item) || !item.str) {
        return [];
      }
      return [{ str: item.str, x: item.transform[4] ?? 0, y: item.transform[5] ?? 0 }];
    });
    pages.push(layoutPdfItems(glyphs));
  }
  return pages.filter((page) => page.trim()).join('\n');
}

async function loadPdfjs(): Promise<PdfjsModule> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc =
    workerSrcOverride ?? new URL('pdf.worker.min.mjs', document.baseURI).href;
  return pdfjs;
}

function layoutPdfItems(items: PdfGlyph[]): string {
  const glyphs = items.filter((item) => item.str);
  if (!glyphs.length) {
    return '';
  }
  glyphs.sort((left, right) => right.y - left.y || left.x - right.x);
  const lines: PdfGlyph[][] = [];
  for (const glyph of glyphs) {
    const line = lines.find((entry) => Math.abs((entry[0]?.y ?? glyph.y) - glyph.y) < 2);
    if (line) {
      line.push(glyph);
    } else {
      lines.push([glyph]);
    }
  }
  return lines.map((line) => renderPdfLine(line)).join('\n');
}

function renderPdfLine(items: PdfGlyph[]): string {
  const sorted = [...items].sort((left, right) => left.x - right.x);
  const samples: number[] = [];
  for (let index = 0; index < sorted.length - 1; index += 1) {
    const current = sorted[index];
    const next = sorted[index + 1];
    if (!current || !next || !current.str.length) {
      continue;
    }
    const advance = (next.x - current.x) / current.str.length;
    if (advance > 0.5 && advance < 20) {
      samples.push(advance);
    }
  }
  const charWidth = median(samples) || 3.5;
  const minX = sorted[0]?.x ?? 0;
  const columns: string[][] = [];
  for (const item of sorted) {
    let column = Math.max(0, Math.round((item.x - minX) / charWidth));
    for (const character of item.str) {
      const bucket = columns[column] ?? [];
      columns[column] = bucket;
      if (character === ' ') {
        if (!bucket.length) {
          bucket.push(' ');
        }
      } else if (!bucket.includes(character)) {
        bucket.push(character);
      }
      column += 1;
    }
  }

  let text = '';
  let column = 0;
  while (column < columns.length) {
    const bucket = columns[column];
    if (!bucket || bucket.every((character) => character === ' ')) {
      text += ' ';
      column += 1;
      continue;
    }
    const underscores: string[] = [];
    const rest: string[] = [];
    while (column < columns.length && columns[column]?.some((character) => character !== ' ')) {
      for (const character of columns[column] ?? []) {
        if (character === '_') {
          underscores.push(character);
        } else if (character !== ' ') {
          rest.push(character);
        }
      }
      column += 1;
    }
    text += underscores.join('') + rest.join('');
  }
  return text.replace(/\s+$/g, '');
}

function median(values: number[]): number {
  if (!values.length) {
    return 0;
  }
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? 0;
  if (sorted.length % 2) {
    return upper;
  }
  const lower = sorted[middle - 1] ?? upper;
  return (lower + upper) / 2;
}
