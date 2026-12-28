#!/usr/bin/env node
/**
 * web-capture — Bọc skill `reanimate` (quay trang web / Lottie / GIF UI khung-theo-khung) cho Windows/macOS/Linux.
 * KHÔNG sửa file upstream đã ghim (08-video-analysis-reverse/reanimate) — mọi chỉnh cho Windows nằm ở đây.
 *
 *   npm run web:setup                                   # cài phụ thuộc 1 lần (~250 MB: playwright, pngjs, pixelmatch, ffmpeg-static + Chromium)
 *   npm run web:capture -- --url <url|file.html> --out <thư-mục> [tham số capture.ts]
 *   npm run web:compare -- --ref <frames gốc> --clone <frames bản dựng> --out <thư-mục>
 *   npm run web:easing  -- --track <track.json> --selector "#box" --prop translateX
 *   node scripts/web-capture.mjs <capture|compare|easing|frames|sheet|gl> ...   # chạy thẳng script tương ứng của reanimate
 *
 * Chỉnh cho Windows (đã thử trên Windows 11, Bun 1.4.4, Git Bash):
 *   - setup.sh gọi `bunx` — Bun trên Windows không có lệnh này → dùng `bun x playwright install chromium`.
 *   - Chạy bằng Node, không cần bash.
 * Đường dẫn ffmpeg không đuôi `.exe` trong lib.ts vẫn chạy được trên Windows (đã thử) nên không cần vá.
 * reanimate: MIT License, Copyright (c) 2026 Niaz Morshed — 08-video-analysis-reverse/reanimate/LICENSE.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { suiteRoot } from './lib/env.mjs';

const SCRIPTS = path.join(suiteRoot, '08-video-analysis-reverse', 'reanimate', 'scripts');
const isWin = process.platform === 'win32';
const [cmd, ...rest] = process.argv.slice(2);

function bun(args, opts = {}) {
  return spawnSync('bun', args, { cwd: opts.cwd || process.cwd(), stdio: 'inherit', shell: false });
}
function hasBun() {
  const r = spawnSync('bun', ['--version'], { encoding: 'utf8', shell: false });
  return r.status === 0 ? r.stdout.trim() : null;
}
function chromiumReady() {
  const r = spawnSync('bun', ['-e', 'const {chromium}=await import("playwright");const b=await chromium.launch();await b.close();console.log("ok")'], { cwd: SCRIPTS, encoding: 'utf8', shell: false });
  return r.status === 0 && /ok/.test(r.stdout);
}
export function webCaptureStatus() {
  const bunV = hasBun();
  const deps = ['playwright', 'pngjs', 'pixelmatch', 'ffmpeg-static'].every((m) => fs.existsSync(path.join(SCRIPTS, 'node_modules', m)));
  return { bun: bunV, deps };
}

if (!fs.existsSync(path.join(SCRIPTS, 'capture.ts'))) {
  console.error(`Không thấy skill reanimate tại ${SCRIPTS} — chạy: npm run skills:sync -- --only reanimate`);
  process.exit(1);
}
const bunV = hasBun();
if (!bunV) {
  console.error('Cần Bun ≥ 1.1 (https://bun.sh). Windows: winget install Oven-sh.Bun · macOS/Linux: curl -fsSL https://bun.sh/install | bash');
  process.exit(2);
}

if (cmd === 'setup') {
  console.log(`[web-capture] Bun ${bunV} — cài phụ thuộc reanimate vào ${path.relative(suiteRoot, SCRIPTS)}/node_modules ...`);
  let r = bun(['install', '--silent'], { cwd: SCRIPTS });
  if (r.status !== 0) process.exit(r.status || 1);
  if (!chromiumReady()) {
    console.log('[web-capture] Tải Chromium cho Playwright (~150 MB, 1 lần)...');
    r = bun(['x', 'playwright', 'install', 'chromium'], { cwd: SCRIPTS });
    if (r.status !== 0) process.exit(r.status || 1);
  }
  console.log(chromiumReady() ? '[web-capture] SẴN SÀNG (Chromium chạy được).' : '[web-capture] Đã cài nhưng Chromium chưa mở được — chạy lại: npm run web:setup');
  process.exit(0);
}

const map = { capture: 'capture.ts', compare: 'compare.ts', easing: 'easing.ts', frames: 'frames.ts', sheet: 'sheet.ts', gl: 'gl.ts' };
if (!map[cmd]) {
  console.error('Cách dùng: node scripts/web-capture.mjs <setup|capture|compare|easing|frames|sheet|gl> [tham số của reanimate]');
  process.exit(1);
}
if (!webCaptureStatus().deps) {
  console.error('Chưa cài phụ thuộc web-capture — chạy: npm run web:setup  (hoặc node install.mjs --with-web-capture)');
  process.exit(2);
}
// Đường dẫn tương đối của người dùng giữ nguyên vì chạy ở thư mục hiện tại; script reanimate tự resolve()
const r = bun([path.join(SCRIPTS, map[cmd]), ...rest]);
process.exit(r.status ?? 1);
