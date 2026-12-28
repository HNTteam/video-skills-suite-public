#!/usr/bin/env node
/**
 * Build a clean, portable release folder (and zip on Windows / tar.gz on macOS/Linux)
 * that can be copied to any other machine, directory, or AI platform.
 *
 * Excludes node_modules, projects, workspace.local.json, dist, and temporary outputs.
 * Usage: npm run pack:release
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const suiteRoot = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(suiteRoot, 'package.json'), 'utf8'));

const distDir = path.join(suiteRoot, 'dist');
const releaseName = `video-skills-suite-v${pkg.version}-portable`;
const releaseDir = path.join(distDir, releaseName);

const EXCLUDE_NAMES = new Set([
  'node_modules',
  'dist',
  'projects',
  'workspace',
  'workspace.local.json',
  'out',
  '.git',
  'package-lock.json',
  '.cache',
]);

// Giọng clone cá nhân (studio-library/voices/<ten>/) KHÔNG vào bản portable — chép riêng sang máy khác. Giữ README.md.
const voicesDir = path.join(suiteRoot, 'studio-library', 'voices');
function isPersonalVoice(src) {
  const rel = path.relative(voicesDir, src);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel) && rel !== 'README.md';
}

// SFX + nhạc nền tự sinh bằng scripts/sfx-synth.mjs: không đóng vào zip (~10 MB) — install.mjs sinh lại sau khi cài.
const GENERATED_AUDIO = new Set(['whoosh', 'whoosh-soft', 'swipe', 'pop', 'bubble', 'click', 'type', 'tick', 'thud', 'impact', 'ding', 'riser']
  .map((n) => path.join(suiteRoot, 'studio-library', 'sfx', `${n}.wav`))
  .concat(['bed-lofi-90bpm.wav', 'bed-chart-pulse-100bpm.wav'].map((n) => path.join(suiteRoot, 'studio-library', 'bgm', n))));
// Cài đặt mục đích dùng giọng của máy này (cá nhân / thương mại) là của riêng chủ máy: không đi theo bản portable.
// Máy mới không có file này → lệnh voice và pipeline coi là THƯƠNG MẠI (an toàn: chỉ VieNeu).
const PERSONAL_FILES = new Set([path.join(suiteRoot, 'studio-library', 'voice-use.json')]);
const isPersonalFile = (src) => PERSONAL_FILES.has(path.resolve(src));
const isGenerated = (src) => GENERATED_AUDIO.has(path.resolve(src)) || /[\\/]__pycache__([\\/]|$)/.test(src) || src.endsWith('.pyc');

if (fs.existsSync(releaseDir)) {
  fs.rmSync(releaseDir, { recursive: true, force: true });
}
fs.mkdirSync(releaseDir, { recursive: true });

for (const entry of fs.readdirSync(suiteRoot, { withFileTypes: true })) {
  if (EXCLUDE_NAMES.has(entry.name)) continue;
  const srcPath = path.join(suiteRoot, entry.name);
  const destPath = path.join(releaseDir, entry.name);
  fs.cpSync(srcPath, destPath, {
    recursive: true,
    filter: (src) => !EXCLUDE_NAMES.has(path.basename(src)) && !isPersonalVoice(src) && !isPersonalFile(src) && !isGenerated(src),
  });
}

console.log(`Portable folder ready: ${releaseDir}`);

if (process.platform === 'win32') {
  const zipPath = path.join(distDir, `${releaseName}.zip`);
  if (fs.existsSync(zipPath)) fs.rmSync(zipPath, { force: true });
  const res = spawnSync(
    'powershell',
    ['-NoProfile', '-Command', `$ProgressPreference = 'SilentlyContinue'; Compress-Archive -Path "${releaseDir}" -DestinationPath "${zipPath}" -Force`],
    { stdio: 'inherit' },
  );
  if (res.status === 0) {
    console.log(`Portable zip ready   : ${zipPath}`);
    // thư mục tạm để nén = bản sao của zip → xoá cho nhẹ dist/ (giải nén zip là có lại)
    if (!process.argv.includes('--keep-folder')) fs.rmSync(releaseDir, { recursive: true, force: true });
  }
} else {
  const tarPath = path.join(distDir, `${releaseName}.tar.gz`);
  const res = spawnSync('tar', ['-czf', tarPath, '-C', distDir, releaseName], { stdio: 'inherit' });
  if (res.status === 0) {
    console.log(`Portable archive     : ${tarPath}`);
  }
}
