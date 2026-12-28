import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import https from 'node:https';
import { spawn } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const releaseRoot = path.join(repoRoot, 'release', 'AuSimBattle');
const appDir = path.join(repoRoot, 'app');
const serverDir = path.join(repoRoot, 'server');
const appDist = path.join(appDir, 'dist', 'ausim-battle', 'browser');
const runtimeDir = path.join(releaseRoot, 'runtime');
const releaseAppDir = path.join(releaseRoot, 'app');
const releaseServerDir = path.join(releaseRoot, 'server');
const releaseDataDir = path.join(releaseRoot, 'data', 'battles');
const launcherSource = path.join(repoRoot, 'scripts', 'windows', 'Start AuSim.bat');
const launcherTarget = path.join(releaseRoot, 'Start AuSim.bat');
const updateNotePath = path.join(releaseRoot, 'UPDATE.txt');

if (process.platform !== 'win32') {
  throw new Error('scripts/pack-windows.mjs only runs on Windows.');
}

async function main() {
  await run('npm', ['--prefix', appDir, 'run', 'build']);
  await run('npm', ['--prefix', serverDir, 'ci', '--omit=dev']);

  await mkdir(releaseRoot, { recursive: true });
  await cleanReleaseArtifacts();

  await cp(appDist, releaseAppDir, { recursive: true });
  await copyServer();
  await mkdir(releaseDataDir, { recursive: true });

  await downloadPortableNode(runtimeDir);
  await cp(launcherSource, launcherTarget);
  await writeUpdateNote();

  console.log(`Windows package ready: ${releaseRoot}`);
}

async function cleanReleaseArtifacts() {
  await rm(releaseAppDir, { recursive: true, force: true });
  await rm(releaseServerDir, { recursive: true, force: true });
  await rm(runtimeDir, { recursive: true, force: true });
  await rm(launcherTarget, { force: true });
  await rm(updateNotePath, { force: true });
}

async function copyServer() {
  await mkdir(releaseServerDir, { recursive: true });
  await cp(path.join(serverDir, 'src'), path.join(releaseServerDir, 'src'), { recursive: true });
  await cp(path.join(serverDir, 'node_modules'), path.join(releaseServerDir, 'node_modules'), { recursive: true });
  await cp(path.join(serverDir, 'package.json'), path.join(releaseServerDir, 'package.json'));
  await cp(path.join(serverDir, 'package-lock.json'), path.join(releaseServerDir, 'package-lock.json'));
}

async function downloadPortableNode(targetDir) {
  const nodeVersion = normalizeVersion(process.env.NODE_VERSION ?? process.versions.node);
  const archiveName = `node-v${nodeVersion}-win-x64.zip`;
  const url = `https://nodejs.org/dist/v${nodeVersion}/${archiveName}`;

  const tempDir = path.join(releaseRoot, '.runtime-temp');
  const zipPath = path.join(releaseRoot, archiveName);
  const extractRoot = path.join(tempDir, `node-v${nodeVersion}-win-x64`);

  await rm(tempDir, { recursive: true, force: true });
  await mkdir(tempDir, { recursive: true });
  await downloadFile(url, zipPath);

  await run('powershell', [
    '-NoLogo',
    '-NoProfile',
    '-ExecutionPolicy',
    'Bypass',
    '-Command',
    `Expand-Archive -Path "${zipPath}" -DestinationPath "${tempDir}" -Force`,
  ]);

  await rm(targetDir, { recursive: true, force: true });
  await cp(extractRoot, targetDir, { recursive: true });
  await rm(zipPath, { force: true });
  await rm(tempDir, { recursive: true, force: true });
}

function normalizeVersion(version) {
  return String(version).replace(/^v/, '').trim();
}

function downloadFile(url, outputPath) {
  return new Promise((resolve, reject) => {
    const out = createWriteStream(outputPath);
    https
      .get(url, (response) => {
        if (response.statusCode !== 200) {
          out.close();
          reject(new Error(`Download failed: ${url} (${response.statusCode})`));
          return;
        }
        response.pipe(out);
        out.on('finish', () => {
          out.close();
          resolve();
        });
      })
      .on('error', (error) => {
        out.close();
        reject(error);
      });
  });
}

async function readAppVersion() {
  const text = await readFile(path.join(appDir, 'src', 'app', 'app-version.ts'), 'utf8');
  const match = text.match(/APP_VERSION = '([^']+)'/);
  return match?.[1] ?? '0.1';
}

async function writeUpdateNote() {
  const launcherText = await readFile(launcherSource, 'utf8');
  const note = [
    'AuSimBattle Windows package',
    '',
    `Version ${await readAppVersion()}`,
    '',
    'Run "Start AuSim.bat" to launch AuSim in Chrome.',
    'Save SIM writes Excel files under Austerlitz-Sim-Battle-Turns, next to Start AuSim.bat.',
    '',
    'Update steps:',
    '- Replace runtime, app, server, Start AuSim.bat, and UPDATE.txt with newer files.',
    '- Leave the data folder in place so your archived battles remain available.',
    '',
    `Launcher template size: ${launcherText.length} bytes`,
    '',
  ].join('\n');
  await writeFile(updateNotePath, note, 'utf8');
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: 'inherit',
      shell: true,
      cwd: repoRoot,
    });
    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`Command failed (${code}): ${command} ${args.join(' ')}`));
    });
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
