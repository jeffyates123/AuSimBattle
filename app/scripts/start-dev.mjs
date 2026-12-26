import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const children = [];

function start(command, args) {
  const child = spawn(command, args, {
    cwd: appDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  children.push(child);
  child.on('exit', (code) => {
    for (const other of children) {
      if (other !== child && !other.killed) {
        other.kill();
      }
    }
    process.exit(code ?? 0);
  });
  return child;
}

function stop() {
  for (const child of children) {
    if (!child.killed) {
      child.kill();
    }
  }
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);

start('node', ['scripts/collection-api.mjs']);
start('npx', ['ng', 'serve', '--proxy-config', 'proxy.conf.json']);
