import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCollectionStore } from '../../server/src/collection-store.mjs';

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.join(appDir, '..');
const port = Number(process.env.COLLECTION_PORT ?? 4202);
const store = createCollectionStore({
  collectionRoot: path.resolve(repoRoot, process.env.COLLECTION_ROOT ?? 'Austerlitz-Sim-Battle-Turns'),
  publicRoot: path.join(appDir, 'public'),
});

function send(response, status, body, headers = {}) {
  const payload = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  response.writeHead(status, {
    'Content-Type': Buffer.isBuffer(body) || typeof body === 'string' ? 'application/octet-stream' : 'application/json',
    ...headers,
  });
  response.end(payload);
}

async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`);
    if (request.method === 'GET' && url.pathname === '/api/collection/index') {
      send(response, 200, await store.readIndex());
      return;
    }
    if (request.method === 'GET' && url.pathname === '/api/collection/file') {
      const folder = url.searchParams.get('folder') ?? '';
      const name = url.searchParams.get('name') ?? '';
      const bytes = await store.readFile(folder, name);
      const type = name.toLowerCase().endsWith('.xlsx')
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'text/plain; charset=utf-8';
      send(response, 200, bytes, { 'Content-Type': type });
      return;
    }
    if (request.method === 'POST' && url.pathname === '/api/collection/turn') {
      const body = JSON.parse(await readBody(request) || '{}');
      if (typeof body.turnText !== 'string') {
        send(response, 400, { error: 'turnText is required.' });
        return;
      }
      send(response, 200, await store.writeTurn(body.folder, body.fileName, body.turnText));
      return;
    }
    if (request.method === 'POST' && url.pathname === '/api/collection/sheet') {
      const body = JSON.parse(await readBody(request) || '{}');
      if (typeof body.sheetBase64 !== 'string' || !body.sheetBase64.trim()) {
        send(response, 400, { error: 'sheetBase64 is required.' });
        return;
      }
      send(response, 200, await store.writeSheet(body.folder, body.fileName, Buffer.from(body.sheetBase64, 'base64')));
      return;
    }
    send(response, 404, { error: 'Unknown collection route.' });
  } catch (error) {
    const status = error && error.code === 'ENOENT' ? 404 : 400;
    send(response, status, { error: error instanceof Error ? error.message : 'Collection store error.' });
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Collection store listening on ${port}`);
});
