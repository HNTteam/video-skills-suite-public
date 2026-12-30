#!/usr/bin/env node
/**
 * Chép bộ SFX + nhạc nền mặc định từ studio-library/ vào public/ của engine để Remotion dùng staticFile().
 * Tự dò ngược thư mục cha để tìm studio-library (chạy được cả ở tracks/ lẫn projects/<du-an>/04-build-render/engine).
 * Nếu studio-library/sfx còn trống → tự gọi scripts/sfx-synth.mjs sinh bộ SFX/BGM chuẩn.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const engineDir = process.cwd();
let dir = engineDir;
let suiteRoot = null;
for (let i = 0; i < 8; i++) {
  if (fs.existsSync(path.join(dir, 'studio-library')) && fs.existsSync(path.join(dir, 'scripts', 'sfx-synth.mjs'))) {
    suiteRoot = dir;
    break;
  }
  dir = path.dirname(dir);
}
if (!suiteRoot) {
  console.warn('[sync-public] Không tìm thấy studio-library — bỏ qua (render không có SFX/BGM mặc định).');
  process.exit(0);
}
const sfxSrc = path.join(suiteRoot, 'studio-library', 'sfx');
const hasWav = (d) => fs.existsSync(d) && fs.readdirSync(d).some((f) => f.endsWith('.wav'));
if (!hasWav(sfxSrc)) spawnSync('node', [path.join(suiteRoot, 'scripts', 'sfx-synth.mjs')], { stdio: 'inherit' });

const pub = path.join(engineDir, 'public');
fs.mkdirSync(path.join(pub, 'sfx'), { recursive: true });
fs.mkdirSync(path.join(pub, 'audio'), { recursive: true });
let n = 0;
for (const f of fs.readdirSync(sfxSrc)) {
  if (!/\.(wav|mp3)$/i.test(f)) continue;
  const name = f.replace(/\.(mp3)$/i, '.wav');
  const dest = path.join(pub, 'sfx', name);
  if (!fs.existsSync(dest)) {
    if (f.toLowerCase().endsWith('.mp3')) spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', path.join(sfxSrc, f), '-ar', '48000', dest]);
    else fs.copyFileSync(path.join(sfxSrc, f), dest);
    n++;
  }
}
const bgmDest = path.join(pub, 'audio', 'bgm.wav');
if (!fs.existsSync(bgmDest)) {
  const bgmDir = path.join(suiteRoot, 'studio-library', 'bgm');
  const pick = fs.existsSync(bgmDir) ? fs.readdirSync(bgmDir).find((f) => /\.(wav|mp3)$/i.test(f)) : null;
  if (pick) {
    if (pick.toLowerCase().endsWith('.wav')) fs.copyFileSync(path.join(bgmDir, pick), bgmDest);
    else spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', path.join(bgmDir, pick), '-ar', '48000', bgmDest]);
    n++;
  }
}
console.log(`[sync-public] public/sfx + public/audio sẵn sàng (${n} file mới).`);

// Tự động đồng bộ kho Mascot Reference (incremental: chỉ cắt khi có ảnh mới/sửa trong Phòng Edit/Reference Mascot/Mascot)
const packerScript = path.join(suiteRoot, 'scripts', 'mascot-packer.py');
if (fs.existsSync(packerScript)) {
  const pubMascot = path.join(pub, 'mascots', 'hai-nhan-vat');
  const res = spawnSync('python', [packerScript, '--public', pubMascot], { stdio: 'inherit' });
  if (res.status !== 0) {
    if (process.argv.includes('--cartoon') || process.env.npm_lifecycle_event?.startsWith('prerender:cartoon')) {
      if (!fs.existsSync(path.join(pubMascot,'rig-manifest.json'))) process.exit(1);
      console.warn('[sync-public] Đang dùng kho Mascot đã đóng gói từ trước.');
    }
    console.warn('[sync-public] Bỏ qua đồng bộ mascot (chưa tìm thấy thư mục Ref hoặc thiếu Python/PIL).');
  }
}
