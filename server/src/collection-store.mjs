import fs from 'node:fs/promises';
import path from 'node:path';

const folderName = /^\d+_[A-Za-z]$/;
const turnName = /\.(txt|pdf)$/i;
const sheetName = /\.xlsx$/i;

export function createCollectionStore({ collectionRoot, publicRoot = null }) {
  function assertFolder(folder) {
    if (!folderName.test(String(folder ?? ''))) {
      throw new Error('A collection folder such as 124_D is required.');
    }
    return String(folder);
  }

  function assertFileName(fileName, kind) {
    const name = path.basename(String(fileName ?? ''));
    if (!name || name !== String(fileName) || name.startsWith('~$')) {
      throw new Error('A plain file name is required.');
    }
    if (kind === 'sheet' && !sheetName.test(name)) {
      throw new Error('A SIM sheet file name is required.');
    }
    if (kind === 'turn' && !/\.txt$/i.test(name)) {
      throw new Error('A turn text file name is required.');
    }
    return name;
  }

  async function ensureFolder(folder) {
    const dir = path.join(collectionRoot, folder);
    await fs.mkdir(dir, { recursive: true });
    return dir;
  }

  async function listFolder(folder) {
    const turns = [];
    const sheets = [];
    const sheetModified = {};
    let names = [];
    try {
      names = await fs.readdir(path.join(collectionRoot, folder));
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        return { turns, sheets, sheetModified };
      }
      throw error;
    }
    for (const name of names) {
      if (name.startsWith('~$')) {
        continue;
      }
      if (turnName.test(name)) {
        turns.push(name);
      } else if (sheetName.test(name)) {
        sheets.push(name);
        try {
          const stat = await fs.stat(path.join(collectionRoot, folder, name));
          sheetModified[name] = stat.mtimeMs;
        } catch {
          // Keep the sheet listed even if the timestamp cannot be read.
        }
      }
    }
    return { turns, sheets, sheetModified };
  }

  async function readIndex() {
    const folders = {};
    let names = [];
    try {
      names = await fs.readdir(collectionRoot, { withFileTypes: true });
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        return { folders };
      }
      throw error;
    }
    for (const entry of names) {
      if (!entry.isDirectory() || !folderName.test(entry.name)) {
        continue;
      }
      folders[entry.name] = await listFolder(entry.name);
    }
    return { folders };
  }

  async function writePublicCopy(folder, fileName, bytes) {
    if (!publicRoot) {
      return;
    }
    try {
      const collectionDir = path.join(publicRoot, 'collection', folder);
      await fs.mkdir(collectionDir, { recursive: true });
      await fs.writeFile(path.join(collectionDir, fileName), bytes);
      if (sheetName.test(fileName)) {
        const sheetsDir = path.join(publicRoot, 'sim-sheets');
        await fs.mkdir(sheetsDir, { recursive: true });
        await fs.writeFile(path.join(sheetsDir, fileName), bytes);
      }
      await fs.mkdir(path.join(publicRoot, 'collection'), { recursive: true });
      await fs.writeFile(
        path.join(publicRoot, 'collection', 'index.json'),
        `${JSON.stringify(await readIndex(), null, 2)}\n`,
        'utf8',
      );
    } catch (error) {
      console.error('Public collection copy failed.', error);
    }
  }

  async function readFile(folder, fileName) {
    const safeFolder = assertFolder(folder);
    const safeName = path.basename(String(fileName ?? ''));
    if (!safeName || safeName !== String(fileName)) {
      throw new Error('A plain file name is required.');
    }
    return fs.readFile(path.join(collectionRoot, safeFolder, safeName));
  }

  async function writeTurn(folder, fileName, turnText) {
    const safeFolder = assertFolder(folder);
    const safeName = assertFileName(fileName, 'turn');
    const dir = await ensureFolder(safeFolder);
    const target = path.join(dir, safeName);
    try {
      await fs.access(target);
      return { folder: safeFolder, fileName: safeName, wrote: false };
    } catch (error) {
      if (!error || error.code !== 'ENOENT') {
        throw error;
      }
    }
    const existing = await listFolder(safeFolder);
    const suffix = safeName.match(/_(RS|R|S)\.txt$/i)?.[1]?.toUpperCase();
    const code = safeName.match(/^(\d+[A-Za-z]\d{4})/i)?.[1]?.toUpperCase();
    if (suffix && code) {
      const already = existing.turns.find((name) => {
        const stem = name.replace(/\.(txt|pdf)$/i, '');
        return stem.toUpperCase().startsWith(code) && stem.toUpperCase().endsWith(`_${suffix}`);
      });
      if (already) {
        return { folder: safeFolder, fileName: already, wrote: false };
      }
    }
    await fs.writeFile(target, turnText, 'utf8');
    await writePublicCopy(safeFolder, safeName, Buffer.from(turnText, 'utf8'));
    return { folder: safeFolder, fileName: safeName, wrote: true };
  }

  async function writeSheet(folder, fileName, bytes) {
    const safeFolder = assertFolder(folder);
    const safeName = assertFileName(fileName, 'sheet');
    const dir = await ensureFolder(safeFolder);
    const target = path.join(dir, safeName);
    try {
      await fs.writeFile(target, bytes);
    } catch (error) {
      if (error && (error.code === 'EBUSY' || error.code === 'EPERM' || error.code === 'EACCES')) {
        throw new Error('The SIM sheet is open in another program. Close it and save again.');
      }
      throw error;
    }
    await writePublicCopy(safeFolder, safeName, bytes);
    return { folder: safeFolder, fileName: safeName, path: target };
  }

  return { readIndex, readFile, writeTurn, writeSheet };
}

export function attachCollectionRoutes(app, store, { jsonError, withLocalSession }) {
  app.get('/api/collection/index', withLocalSession, async (_request, response) => {
    response.json(await store.readIndex());
  });

  app.get('/api/collection/file', withLocalSession, async (request, response) => {
    try {
      const folder = String(request.query.folder ?? '');
      const name = String(request.query.name ?? '');
      const bytes = await store.readFile(folder, name);
      if (name.toLowerCase().endsWith('.xlsx')) {
        response.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      } else if (name.toLowerCase().endsWith('.txt')) {
        response.setHeader('Content-Type', 'text/plain; charset=utf-8');
      }
      response.send(bytes);
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        jsonError(response, 404, 'That collection file was not found.');
        return;
      }
      jsonError(response, 400, error instanceof Error ? error.message : 'Unable to read that collection file.');
    }
  });

  app.post('/api/collection/turn', withLocalSession, async (request, response) => {
    const { folder, fileName, turnText } = request.body ?? {};
    if (typeof turnText !== 'string') {
      jsonError(response, 400, 'turnText is required.');
      return;
    }
    try {
      response.json(await store.writeTurn(folder, fileName, turnText));
    } catch (error) {
      jsonError(response, 400, error instanceof Error ? error.message : 'Unable to store that turn.');
    }
  });

  app.post('/api/collection/sheet', withLocalSession, async (request, response) => {
    const { folder, fileName, sheetBase64 } = request.body ?? {};
    if (typeof sheetBase64 !== 'string' || !sheetBase64.trim()) {
      jsonError(response, 400, 'sheetBase64 is required.');
      return;
    }
    try {
      response.json(await store.writeSheet(folder, fileName, Buffer.from(sheetBase64, 'base64')));
    } catch (error) {
      jsonError(response, 400, error instanceof Error ? error.message : 'Unable to store that SIM sheet.');
    }
  });
}
