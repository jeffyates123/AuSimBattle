import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(appDir, '..');
const destination = join(appDir, 'public', 'sim-sheets');

mkdirSync(destination, { recursive: true });

for (const name of readdirSync(repoRoot)) {
  if (name.startsWith('~$') || !/^SIM Sheet v0\.6-.+\.xlsx$/i.test(name)) {
    continue;
  }
  copyFileSync(join(repoRoot, name), join(destination, name));
}

const turnName = /^\d+[A-Za-z]\d{4}\.(txt|pdf)$/i;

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

copyTurnFiles(join(repoRoot, 'Austerlitz-Sim-Battle-Turns', 'battle-turns'), join(appDir, 'public', 'battle-turns'));
copyTurnFiles(repoRoot, join(appDir, 'public', 'turn-files'));
