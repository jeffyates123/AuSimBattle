import { isDevMode, Injectable } from '@angular/core';
import { readTurnFile } from './pdf-turn';
import { collectionFolderName, collectionTurnFileName, turnFileMatchesCode, turnShortCode } from './turn-archive-name';

export interface BattleSummary {
  id: string;
  createdAt: string;
  account: string;
  isAdmin: boolean;
  displayName: string;
  turnFileName: string;
  gameId: string | null;
  simulationNumber: number | null;
  army: string | null;
  parseError: string | null;
  sheetFileName: string | null;
  sheetStoredAt: string | null;
}

type StoreResult = 'stored' | 'failed' | 'skipped';

@Injectable({ providedIn: 'root' })
export class BetaDataService {
  async createBattle(payload: {
    fileName: string;
    turnText: string;
    gameId: string | null;
    simulationNumber: number | null;
    army: string | null;
    parseError: string | null;
  }): Promise<{ result: StoreResult; id: string | null }> {
    if (isDevMode()) {
      return { result: 'skipped', id: null };
    }
    const response = await this.request('/api/battles', {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: { 'Content-Type': 'application/json' },
    });
    if (!response) {
      return { result: 'failed', id: null };
    }
    if (response.status === 404) {
      return { result: 'skipped', id: null };
    }
    if (!response.ok) {
      return { result: 'failed', id: null };
    }
    const body = (await response.json()) as { id: string };
    return { result: 'stored', id: body.id };
  }

  async findTurnFile(code: string, sim: number | null): Promise<{ fileName: string; turnText: string } | null> {
    const served = await this.readServedTurn(code, 'results');
    if (served) {
      return served;
    }
    return this.readApiTurn(code, sim, 'results');
  }

  async findSetupFile(code: string, sim: number | null = null): Promise<{ fileName: string; turnText: string } | null> {
    const served = await this.readServedTurn(code, 'setup');
    if (served) {
      return served;
    }
    return this.readApiTurn(code, sim, 'setup');
  }

  async findSetupTurn(gameNo: string, letter: string, sim: number): Promise<string | null> {
    const params = new URLSearchParams({ game: gameNo, letter, sim: String(sim) });
    const response = await this.request(`/api/setup-terrain?${params}`, { method: 'GET' });
    if (!response?.ok) {
      return null;
    }
    try {
      const body = (await response.json()) as { turnText?: string };
      return body.turnText ?? null;
    } catch {
      return null;
    }
  }

  async archiveTurn(fileName: string, turnText: string): Promise<void> {
    const folder = collectionFolderName(turnText, fileName);
    const storedName = collectionTurnFileName(fileName, turnText);
    if (!folder || !storedName) {
      return;
    }
    await this.request('/api/collection/turn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folder, fileName: storedName, turnText }),
    });
  }

  async saveCollectionSheet(
    folder: string,
    fileName: string,
    buffer: ArrayBuffer,
  ): Promise<{ ok: boolean; error: string | null; path: string | null }> {
    const response = await this.request('/api/collection/sheet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        folder,
        fileName,
        sheetBase64: this.toBase64(buffer),
      }),
    });
    if (!response) {
      return { ok: false, error: 'The collection store did not answer.', path: null };
    }
    if (!response.ok) {
      return { ok: false, error: await this.readError(response, 'The SIM sheet could not be written.'), path: null };
    }
    try {
      const body = (await response.json()) as { path?: string };
      return { ok: true, error: null, path: typeof body.path === 'string' && body.path ? body.path : null };
    } catch {
      return { ok: true, error: null, path: null };
    }
  }

  async attachSheet(battleId: string, fileName: string, buffer: ArrayBuffer): Promise<StoreResult> {
    const response = await this.request(`/api/battles/${encodeURIComponent(battleId)}/sheet`, {
      method: 'POST',
      body: JSON.stringify({
        fileName,
        sheetBase64: this.toBase64(buffer),
      }),
      headers: { 'Content-Type': 'application/json' },
    });
    if (!response) {
      return 'failed';
    }
    if (response.status === 404) {
      return 'skipped';
    }
    return response.ok ? 'stored' : 'failed';
  }

  async listBattles(): Promise<{ result: 'ok'; battles: BattleSummary[] } | { result: 'failed'; error: string }> {
    const response = await this.request('/api/admin/battles', { method: 'GET' });
    if (!response) {
      return { result: 'failed', error: 'Admin service is unreachable.' };
    }
    if (!response.ok) {
      return { result: 'failed', error: await this.readError(response, 'Unable to load battle list.') };
    }
    try {
      const body = (await response.json()) as { battles?: BattleSummary[] };
      return { result: 'ok', battles: body.battles ?? [] };
    } catch {
      return { result: 'failed', error: 'Battle list response was invalid.' };
    }
  }

  turnDownloadUrl(id: string): string {
    return `/api/admin/battles/${encodeURIComponent(id)}/turn`;
  }

  sheetDownloadUrl(id: string): string {
    return `/api/admin/battles/${encodeURIComponent(id)}/sheet`;
  }

  private async readApiTurn(
    code: string,
    sim: number | null,
    kind: 'results' | 'setup',
  ): Promise<{ fileName: string; turnText: string } | null> {
    const params = new URLSearchParams({ code, kind });
    if (sim !== null) {
      params.set('sim', String(sim));
    }
    const response = await this.request(`/api/turn-file?${params}`, { method: 'GET' });
    if (!response?.ok) {
      return null;
    }
    try {
      const body = (await response.json()) as { fileName?: string; turnText?: string; pdfBase64?: string };
      const loaded = body.turnText
        ? { fileName: body.fileName || `${code}.txt`, turnText: body.turnText }
        : body.pdfBase64
          ? await this.readPdfBytes(body.fileName || `${code}.pdf`, body.pdfBase64)
          : null;
      return loaded && this.turnMatchesKind(loaded.turnText, kind) ? loaded : null;
    } catch {
      return null;
    }
  }

  private async readServedTurn(code: string, kind: 'results' | 'setup'): Promise<{ fileName: string; turnText: string } | null> {
    const names = [`${code}.txt`, `${code}.TXT`, `${code}.pdf`, `${code}.PDF`];
    for (const root of ['/battle-turns/', '/turn-files/']) {
      for (const name of names) {
        const loaded = await this.readServedFile(`${root}${name}`, name);
        if (loaded && this.turnMatchesKind(loaded.turnText, kind)) {
          return loaded;
        }
      }
    }
    return this.readCollectionTurn(code, kind);
  }

  private async readCollectionTurn(
    code: string,
    kind: 'results' | 'setup',
  ): Promise<{ fileName: string; turnText: string } | null> {
    const index = await this.readCollectionIndex();
    if (!index) {
      return null;
    }
    const candidates: Array<{ folder: string; fileName: string; txt: boolean }> = [];
    for (const [folder, entry] of Object.entries(index.folders ?? {})) {
      for (const fileName of entry.turns ?? []) {
        if (!turnFileMatchesCode(fileName, code)) {
          continue;
        }
        candidates.push({
          folder,
          fileName,
          txt: fileName.toLowerCase().endsWith('.txt'),
        });
      }
    }
    candidates.sort((left, right) => Number(right.txt) - Number(left.txt));
    for (const candidate of candidates) {
      const loaded = await this.readCollectionFile(candidate.folder, candidate.fileName);
      if (loaded && this.turnMatchesKind(loaded.turnText, kind)) {
        return loaded;
      }
    }
    return this.readCollectionTurnByText(code, kind, index);
  }

  private async readCollectionTurnByText(
    code: string,
    kind: 'results' | 'setup',
    index: { folders?: Record<string, { turns?: string[] }> },
  ): Promise<{ fileName: string; turnText: string } | null> {
    for (const [folder, entry] of Object.entries(index.folders ?? {})) {
      for (const fileName of entry.turns ?? []) {
        if (turnFileMatchesCode(fileName, code) || !fileName.toLowerCase().endsWith('.txt')) {
          continue;
        }
        const loaded = await this.readCollectionFile(folder, fileName);
        if (loaded && this.turnMatchesKind(loaded.turnText, kind) && turnShortCode(loaded.turnText) === code.toUpperCase()) {
          return loaded;
        }
      }
    }
    return null;
  }

  private async readCollectionFile(folder: string, fileName: string): Promise<{ fileName: string; turnText: string } | null> {
    const live = await this.readServedFile(
      `/api/collection/file?folder=${encodeURIComponent(folder)}&name=${encodeURIComponent(fileName)}`,
      fileName,
    );
    if (live) {
      return live;
    }
    return this.readServedFile(
      `/collection/${encodeURIComponent(folder)}/${encodeURIComponent(fileName)}`,
      fileName,
    );
  }

  private async readCollectionIndex(): Promise<{ folders?: Record<string, { turns?: string[]; sheets?: string[] }> } | null> {
    for (const url of ['/api/collection/index', '/collection/index.json']) {
      const response = await this.request(url, { method: 'GET' });
      if (!response?.ok) {
        continue;
      }
      try {
        return (await response.json()) as { folders?: Record<string, { turns?: string[]; sheets?: string[] }> };
      } catch {
        // Try the copied public index next.
      }
    }
    return null;
  }

  private turnMatchesKind(text: string, kind: 'results' | 'setup'): boolean {
    return kind === 'results'
      ? /Simulated battle No\.\s*\d+\s+Initial Deployment/i.test(text)
      : /The Battle field/i.test(text);
  }

  private async readServedFile(url: string, fileName: string): Promise<{ fileName: string; turnText: string } | null> {
    const response = await this.request(url, { method: 'GET' });
    if (!response?.ok) {
      return null;
    }
    if (fileName.toLowerCase().endsWith('.pdf')) {
      const bytes = new Uint8Array(await response.arrayBuffer());
      return this.readPdfBytes(fileName, bytes);
    }
    try {
      return { fileName, turnText: await response.text() };
    } catch {
      return null;
    }
  }

  private async readPdfBytes(fileName: string, bytes: Uint8Array | string): Promise<{ fileName: string; turnText: string } | null> {
    try {
      const source = typeof bytes === 'string' ? Uint8Array.from(atob(bytes), (char) => char.charCodeAt(0)) : bytes;
      const copy = new ArrayBuffer(source.byteLength);
      new Uint8Array(copy).set(source);
      const file = new File([copy], fileName, { type: 'application/pdf' });
      const uploaded = await readTurnFile(file);
      return { fileName: uploaded.fileName, turnText: uploaded.text };
    } catch {
      return null;
    }
  }

  private async request(path: string, init: RequestInit): Promise<Response | null> {
    try {
      return await fetch(path, { ...init, credentials: 'include' });
    } catch {
      return null;
    }
  }

  private toBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let index = 0; index < bytes.length; index += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    }
    return btoa(binary);
  }

  private async readError(response: Response, fallback: string): Promise<string> {
    try {
      const body = (await response.json()) as { error?: string };
      return body.error ?? fallback;
    } catch {
      return fallback;
    }
  }
}
