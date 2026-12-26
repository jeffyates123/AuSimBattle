import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import crypto from 'node:crypto';
import { attachCollectionRoutes, createCollectionStore } from './collection-store.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..');
const appDist = path.resolve(repoRoot, process.env.APP_DIST ?? 'app/dist/ausim-battle/browser');
const dataRoot = path.resolve(repoRoot, process.env.DATA_ROOT ?? 'server/data/battles');
const collectionRoot = path.resolve(repoRoot, process.env.COLLECTION_ROOT ?? 'Austerlitz-Sim-Battle-Turns');
const collectionStore = createCollectionStore({ collectionRoot, publicRoot: appDist });

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '25mb' }));

const localSession = Object.freeze({
  username: 'local',
  isAdmin: true,
  displayName: 'Local',
});

function jsonError(response, status, message) {
  response.status(status).json({ error: message });
}

function withLocalSession(request, _response, next) {
  request.session = localSession;
  next();
}

function requireAdmin(request, response, next) {
  if (!request.session?.isAdmin) {
    jsonError(response, 403, 'Admin access required.');
    return;
  }
  next();
}

function battleDir(id) {
  const name = String(id);
  if (!/^[\w.-]+$/.test(name)) {
    throw new Error('Invalid battle id.');
  }
  return path.join(dataRoot, name);
}

function battleFile(id, name) {
  return path.join(battleDir(id), name);
}

async function readBattleMeta(id) {
  const text = await fs.readFile(battleFile(id, 'meta.json'), 'utf8');
  return JSON.parse(text);
}

async function writeBattleMeta(id, meta) {
  await fs.writeFile(battleFile(id, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`, 'utf8');
}

async function listBattleIds() {
  try {
    const entries = await fs.readdir(dataRoot, { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  } catch (error) {
    if (error && typeof error === 'object' && error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

function buildBattleRecord(body, session) {
  const createdAt = new Date().toISOString();
  return {
    id: `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
    createdAt,
    account: session.username,
    isAdmin: session.isAdmin,
    displayName: session.displayName,
    turnFileName: body.fileName,
    gameId: body.gameId ?? null,
    simulationNumber: body.simulationNumber ?? null,
    army: body.army ?? null,
    parseError: body.parseError ?? null,
    sheetFileName: null,
    sheetStoredAt: null,
  };
}

app.get('/api/me', (request, response) => {
  const session = localSession;
  response.json({
    username: session.username,
    isAdmin: session.isAdmin,
    displayName: session.displayName,
  });
});

app.get('/api/turn-file', withLocalSession, async (request, response) => {
  const code = firstQuery(request.query.code).toUpperCase();
  const simText = firstQuery(request.query.sim);
  const match = code.match(/^(\d+)([A-Z])(\d{4})$/);
  if (!match || (simText && !/^\d+$/.test(simText))) {
    jsonError(response, 400, 'A turn code such as 136F0209 is required.');
    return;
  }
  const kind = firstQuery(request.query.kind).toLowerCase() === 'setup' ? 'setup' : 'results';
  const found = kind === 'setup'
    ? await findSetupFile(code, match[1], match[2], match[3], simText)
    : await findTurnFile(code, match[1], match[2], match[3], simText);
  if (!found) {
    jsonError(response, 404, 'That turn file was not found.');
    return;
  }
  response.json(found);
});

app.get('/api/setup-terrain', withLocalSession, async (request, response) => {
  const game = firstQuery(request.query.game);
  const letter = firstQuery(request.query.letter).toUpperCase();
  const sim = firstQuery(request.query.sim);
  if (!/^[A-Z]{2}-\d+$/.test(game) || !/^[A-Z]$/.test(letter) || !/^\d+$/.test(sim)) {
    jsonError(response, 400, 'Game, nation, and sim are required.');
    return;
  }
  const setup = await findSetupTurn(game, letter, sim);
  if (!setup) {
    jsonError(response, 404, 'No setup turn stored for that nation, game, and sim.');
    return;
  }
  response.json(setup);
});

app.post('/api/battles', withLocalSession, async (request, response) => {
  const { fileName, turnText } = request.body ?? {};
  if (typeof fileName !== 'string' || !fileName.trim()) {
    jsonError(response, 400, 'fileName is required.');
    return;
  }
  if (typeof turnText !== 'string') {
    jsonError(response, 400, 'turnText is required.');
    return;
  }

  const record = buildBattleRecord(request.body, request.session);
  const folder = archiveFolderName(record.turnFileName);
  if (folder) {
    record.id = folder;
    try {
      const existing = await readBattleMeta(folder);
      record.createdAt = existing.createdAt || record.createdAt;
      record.sheetFileName = existing.sheetFileName ?? null;
      record.sheetStoredAt = existing.sheetStoredAt ?? null;
    } catch {
      // First copy for this game and sim.
    }
  }
  const dir = battleDir(record.id);
  const storedTurnFile = storedTurnFileName(record.turnFileName);
  record.turnStoredFile = storedTurnFile;
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, storedTurnFile), turnText, 'utf8');
  await writeBattleMeta(record.id, record);
  response.json({ id: record.id });
});

app.post('/api/battles/:id/sheet', withLocalSession, async (request, response) => {
  const { id } = request.params;
  const { fileName, sheetBase64 } = request.body ?? {};
  if (typeof fileName !== 'string' || !fileName.trim()) {
    jsonError(response, 400, 'fileName is required.');
    return;
  }
  if (typeof sheetBase64 !== 'string' || !sheetBase64.trim()) {
    jsonError(response, 400, 'sheetBase64 is required.');
    return;
  }
  let meta;
  try {
    meta = await readBattleMeta(id);
  } catch {
    jsonError(response, 404, 'Battle not found.');
    return;
  }
  const isOwner = meta.account === request.session.username;
  if (!isOwner && !request.session.isAdmin) {
    jsonError(response, 403, 'This battle belongs to another account.');
    return;
  }
  const bytes = Buffer.from(sheetBase64, 'base64');
  const storedSheetFile = storedSheetFileName(id, fileName);
  await fs.writeFile(battleFile(id, storedSheetFile), bytes);
  meta.sheetFileName = storedSheetFile;
  meta.sheetStoredFile = storedSheetFile;
  meta.sheetStoredAt = new Date().toISOString();
  await writeBattleMeta(id, meta);
  response.json({ ok: true });
});

app.get('/api/admin/battles', withLocalSession, requireAdmin, async (_request, response) => {
  const ids = await listBattleIds();
  const battles = [];
  for (const id of ids) {
    try {
      const meta = await readBattleMeta(id);
      battles.push(meta);
    } catch {
      // Skip folders with broken metadata.
    }
  }
  battles.sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)));
  response.json({ battles });
});

app.get('/api/admin/battles/:id/turn', withLocalSession, requireAdmin, async (request, response) => {
  const { id } = request.params;
  try {
    const meta = await readBattleMeta(id);
    const turn = await readStoredTurn(id, meta);
    response.setHeader('Content-Type', 'text/plain; charset=utf-8');
    response.setHeader('Content-Disposition', `attachment; filename="${safeName(meta.turnFileName ?? 'turn.txt')}"`);
    response.send(turn);
  } catch {
    jsonError(response, 404, 'Turn not found.');
  }
});

app.get('/api/admin/battles/:id/sheet', withLocalSession, requireAdmin, async (request, response) => {
  const { id } = request.params;
  try {
    const meta = await readBattleMeta(id);
    const sheet = await readStoredSheet(id, meta);
    if (!meta.sheetFileName && !meta.sheetStoredFile) {
      jsonError(response, 404, 'Sheet not stored yet.');
      return;
    }
    response.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    response.setHeader('Content-Disposition', `attachment; filename="${safeName(meta.sheetStoredFile ?? meta.sheetFileName)}"`);
    response.send(sheet);
  } catch {
    jsonError(response, 404, 'Sheet not found.');
  }
});

attachCollectionRoutes(app, collectionStore, { jsonError, withLocalSession });

app.use('/api', (_request, response) => {
  jsonError(response, 404, 'Unknown API route.');
});

app.use(express.static(appDist));
app.get(/.*/, async (_request, response, next) => {
  try {
    response.sendFile(path.join(appDist, 'index.html'));
  } catch (error) {
    next(error);
  }
});

app.use((error, _request, response, _next) => {
  console.error(error);
  jsonError(response, 500, 'Server error.');
});

function safeName(name) {
  return String(name).replace(/[^a-zA-Z0-9._-]+/g, '_');
}

function firstQuery(value) {
  const picked = Array.isArray(value) ? value[0] : value;
  return String(picked ?? '').trim();
}

async function findTurnFile(code, gameDigits, letter, mmyy, sim) {
  const named = await findNamedTurnFile(code, hasBattleResults);
  if (named && (!named.turnText || hasBattleResults(named.turnText))) {
    return named;
  }
  return findStoredResultsTurn(gameDigits, letter, mmyy, sim);
}

async function findSetupFile(code, gameDigits, letter, mmyy, sim) {
  const named = await findNamedTurnFile(code, hasBattleSetup);
  if (named && (!named.turnText || hasBattleSetup(named.turnText))) {
    return named;
  }
  return findStoredSetupForMonth(gameDigits, letter, mmyy, sim);
}

async function findNamedTurnFile(code, matchesText) {
  const dirs = [path.join(repoRoot, 'Austerlitz-Sim-Battle-Turns', 'battle-turns'), repoRoot];
  const collectionRoot = path.join(repoRoot, 'Austerlitz-Sim-Battle-Turns');
  try {
    const folders = await fs.readdir(collectionRoot, { withFileTypes: true });
    for (const folder of folders) {
      if (folder.isDirectory() && /^\d+_[A-Za-z]$/.test(folder.name)) {
        dirs.push(path.join(collectionRoot, folder.name));
      }
    }
  } catch (error) {
    if (!error || error.code !== 'ENOENT') {
      throw error;
    }
  }
  for (const dir of dirs) {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        continue;
      }
      throw error;
    }
    const files = entries.filter((entry) => entry.isFile() && isTurnCodeFile(entry.name, code));
    const txt = files.find((entry) => entry.name.toLowerCase().endsWith('.txt'));
    const pdf = files.find((entry) => entry.name.toLowerCase().endsWith('.pdf'));
    if (txt) {
      const turnText = await fs.readFile(path.join(dir, txt.name), 'utf8');
      if (matchesText(turnText)) {
        return { fileName: txt.name, turnText };
      }
    }
    if (pdf) {
      const bytes = await fs.readFile(path.join(dir, pdf.name));
      return { fileName: pdf.name, pdfBase64: bytes.toString('base64') };
    }
  }
  return null;
}

function isTurnCodeFile(name, code) {
  const parsed = path.parse(name);
  const ext = parsed.ext.toLowerCase();
  if (ext !== '.txt' && ext !== '.pdf') {
    return false;
  }
  const stem = parsed.name.toUpperCase();
  const wanted = code.toUpperCase();
  return stem === wanted || stem.startsWith(`${wanted}_`);
}

async function findStoredResultsTurn(gameDigits, letter, mmyy, sim) {
  const ids = await listBattleIds();
  const wanted = sim ? `AU-${gameDigits}_${letter}_${mmyy}_Sim${sim}` : null;
  const folder = new RegExp(`^AU-${gameDigits}_${letter}_${mmyy}_Sim\\d+$`);
  for (const id of ids) {
    if (wanted ? id !== wanted : !folder.test(id)) {
      continue;
    }
    const fileName = `${id}_Battle.txt`;
    try {
      const turnText = await fs.readFile(battleFile(id, fileName), 'utf8');
      if (hasBattleResults(turnText)) {
        return { fileName, turnText };
      }
    } catch (error) {
      if (!error || error.code !== 'ENOENT') {
        throw error;
      }
    }
  }
  return null;
}

function hasBattleResults(text) {
  return /Simulated battle No\.\s*\d+\s+Initial Deployment/i.test(text);
}

function hasBattleSetup(text) {
  return /The Battle field/i.test(text);
}

async function findStoredSetupForMonth(gameDigits, letter, mmyy, sim) {
  const ids = await listBattleIds();
  const wanted = sim ? `AU-${gameDigits}_${letter}_${mmyy}_Sim${sim}` : null;
  const folder = new RegExp(`^AU-${gameDigits}_${letter}_${mmyy}_Sim\\d+$`);
  for (const id of ids) {
    if (wanted ? id !== wanted : !folder.test(id)) {
      continue;
    }
    const fileName = `${id}_Setup.txt`;
    try {
      const turnText = await fs.readFile(battleFile(id, fileName), 'utf8');
      if (hasBattleSetup(turnText)) {
        return { fileName, turnText };
      }
    } catch (error) {
      if (!error || error.code !== 'ENOENT') {
        throw error;
      }
    }
  }
  return null;
}

async function findSetupTurn(game, letter, sim) {
  const folder = new RegExp(`^${game}_${letter}_\\d{4}_Sim${sim}$`);
  const ids = await listBattleIds();
  let best = null;
  for (const id of ids) {
    if (!folder.test(id)) {
      continue;
    }
    const fileName = `${id}_Setup.txt`;
    try {
      const stat = await fs.stat(battleFile(id, fileName));
      if (!best || stat.mtimeMs > best.mtimeMs) {
        best = { id, fileName, mtimeMs: stat.mtimeMs };
      }
    } catch (error) {
      if (!error || error.code !== 'ENOENT') {
        throw error;
      }
    }
  }
  if (!best) {
    return null;
  }
  return {
    fileName: best.fileName,
    turnText: await fs.readFile(battleFile(best.id, best.fileName), 'utf8'),
  };
}

function archiveFolderName(fileName) {
  const match = String(fileName).match(/^([A-Z]{2}-\d+_[A-Z]_\d{4}_Sim\d+)_(?:Setup|Battle)\.txt$/);
  return match ? match[1] : null;
}

function storedSheetFileName(id, requestedName) {
  if (/^[A-Z]{2}-\d+_[A-Z]_\d{4}_Sim\d+$/.test(String(id))) {
    return `${id}_Setup.xlsx`;
  }
  const safe = safeName(requestedName);
  if (safe.toLowerCase().endsWith('.xlsx') && safe !== '.xlsx') {
    return safe;
  }
  return 'sheet.xlsx';
}

async function readStoredSheet(id, meta) {
  const named = meta.sheetStoredFile || meta.sheetFileName;
  if (named) {
    try {
      return await fs.readFile(battleFile(id, storedSheetFileName(id, named)));
    } catch (error) {
      if (!error || error.code !== 'ENOENT') {
        throw error;
      }
    }
  }
  return fs.readFile(battleFile(id, 'sheet.xlsx'));
}

function storedTurnFileName(name) {
  const safe = safeName(name);
  if (!safe.toLowerCase().endsWith('.txt') || safe === '.txt') {
    return 'turn.txt';
  }
  return safe;
}

async function readStoredTurn(id, meta) {
  const named = meta.turnStoredFile;
  if (named) {
    try {
      return await fs.readFile(battleFile(id, storedTurnFileName(named)));
    } catch (error) {
      if (!error || error.code !== 'ENOENT') {
        throw error;
      }
    }
  }
  return fs.readFile(battleFile(id, 'turn.txt'));
}

const port = Number(process.env.PORT ?? 8080);
await fs.mkdir(dataRoot, { recursive: true });
const host = process.env.HOST ?? '127.0.0.1';
app.listen(port, host, () => {
  console.log(`AuSim beta server listening on ${port}`);
  console.log(`Bound host: ${host}`);
  console.log(`Serving app dist from ${appDist}`);
});
