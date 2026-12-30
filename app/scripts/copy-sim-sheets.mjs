import { copyFileSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(appDir, '..');
const destination = join(appDir, 'public', 'sim-sheets');
const collectionRoot = join(repoRoot, 'Austerlitz-Sim-Battle-Turns');
const collectionPublic = join(appDir, 'public', 'collection');

mkdirSync(destination, { recursive: true });

for (const name of readdirSync(repoRoot)) {
  if (name.startsWith('~$') || !/^SIM Sheet v0\.6-.+\.xlsx$/i.test(name)) {
    continue;
  }
  copyFileSync(join(repoRoot, name), join(destination, name));
}

const turnName = /^\d+[A-Za-z]\d{4}\.(txt|pdf)$/i;
const collectionFolder = /^\d+_[A-Za-z]$/;
const collectionTurn = /\.(txt|pdf)$/i;
const collectionSheet = /\.xlsx$/i;

function copyTurnFiles(source, target) {
  mkdirSync(target, { recursive: true });
  let names;
  try {
    names = readdirSync(source);
  } catch {
    return;
  }
  for (const name of names) {
    if (!turnName.test(name)) {
      continue;
    }
    copyFileSync(join(source, name), join(target, name));
  }
}

function copyCollection() {
  rmSync(collectionPublic, { recursive: true, force: true });
  mkdirSync(collectionPublic, { recursive: true });
  const folders = {};
  let names;
  try {
    names = readdirSync(collectionRoot);
  } catch {
    writeFileSync(join(collectionPublic, 'index.json'), JSON.stringify({ folders }, null, 2));
    return;
  }
  for (const folder of names) {
    if (!collectionFolder.test(folder)) {
      continue;
    }
    const source = join(collectionRoot, folder);
    const target = join(collectionPublic, folder);
    mkdirSync(target, { recursive: true });
    const turns = [];
    const sheets = [];
    const sheetModified = {};
    for (const name of readdirSync(source)) {
      if (name.startsWith('~$')) {
        continue;
      }
      if (collectionTurn.test(name)) {
        copyFileSync(join(source, name), join(target, name));
        turns.push(name);
        continue;
      }
      if (collectionSheet.test(name)) {
        copyFileSync(join(source, name), join(target, name));
        copyFileSync(join(source, name), join(destination, name));
        sheets.push(name);
        sheetModified[name] = statSync(join(source, name)).mtimeMs;
      }
    }
    folders[folder] = { turns, sheets, sheetModified };
  }
  writeFileSync(join(collectionPublic, 'index.json'), JSON.stringify({ folders }, null, 2));
}

copyTurnFiles(join(collectionRoot, 'battle-turns'), join(appDir, 'public', 'battle-turns'));
copyTurnFiles(repoRoot, join(appDir, 'public', 'turn-files'));
copyCollection();
