#!/usr/bin/env node
/**
 * Tự động thiết lập môi trường VFX / SFX / Dynamic BGM cho máy mới (idempotent, chạy nhanh).
 * Được gọi tự động trong `node install.mjs` (bước 5b3) — KHÔNG bao giờ chặn cài offline.
 *
 * Việc script làm:
 *   1. Tạo đủ cây thư mục `studio-library/{sfx/cartoon,bgm/vibes,vfx/overlays,vfx/lottie}`.
 *   2. Tự tạo 2 VFX overlay studio mặc định (`paper-grain.mp4`, `comic-light-leak.mp4`) bằng FFmpeg nếu chưa có.
 *   3. Đảm bảo `.env.local.example` tồn tại và `.env.local` nằm trong `.gitignore` (an toàn key).
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from './lib/config.mjs';
import { spawnCmd } from './lib/run-cmd.mjs';

const { suiteRoot } = loadConfig();
const lib = path.join(suiteRoot, 'studio-library');

for (const rel of ['sfx/cartoon', 'bgm/vibes', 'vfx/overlays', 'vfx/lottie']) {
  fs.mkdirSync(path.join(lib, rel), { recursive: true });
}

// 1. Sinh 2 VFX overlay mặc định nếu máy mới chưa có (0 network, chỉ dùng FFmpeg local)
const overlaysDir = path.join(lib, 'vfx', 'overlays');
const paperGrain = path.join(overlaysDir, 'paper-grain.mp4');
const lightLeak = path.join(overlaysDir, 'comic-light-leak.mp4');

if (!fs.existsSync(paperGrain)) {
  const r = spawnCmd('ffmpeg', [
    '-y', '-v', 'error', '-f', 'lavfi',
    '-i', 'color=c=0xF5EFE0:s=540x960:d=4:r=15,noise=alls=14:allf=t+u,format=yuv420p',
    '-c:v', 'libx264', '-crf', '24', '-movflags', '+faststart', paperGrain,
  ], { encoding: 'utf8' });
  if (r.status === 0) console.log('  OK  Đã tạo VFX mặc định: studio-library/vfx/overlays/paper-grain.mp4');
}

if (!fs.existsSync(lightLeak)) {
  const r = spawnCmd('ffmpeg', [
    '-y', '-v', 'error', '-f', 'lavfi',
    '-i', "color=c=black:s=540x960:d=4:r=30,geq=r='min(255,220*exp(-((X-270-120*sin(T*1.6))^2+(Y-280-80*cos(T*1.2))^2)/42000))':g='min(255,165*exp(-((X-270-120*sin(T*1.6))^2+(Y-280-80*cos(T*1.2))^2)/42000))':b='min(255,55*exp(-((X-270-120*sin(T*1.6))^2+(Y-280-80*cos(T*1.2))^2)/42000))',format=yuv420p",
    '-c:v', 'libx264', '-crf', '22', '-movflags', '+faststart', lightLeak,
  ], { encoding: 'utf8' });
  if (r.status === 0) console.log('  OK  Đã tạo VFX mặc định: studio-library/vfx/overlays/comic-light-leak.mp4');
}

// 2. Đảm bảo .env.local.example & .gitignore an toàn trên máy mới
const envExample = path.join(suiteRoot, '.env.local.example');
if (!fs.existsSync(envExample)) {
  fs.writeFileSync(envExample, [
    '# Sao chép thành `.env.local` và dán API key miễn phí (KHÔNG đẩy lên GitHub)',
    'FREESOUND_API_KEY=',
    'PIXABAY_API_KEY=',
    '# Tùy chọn (chỉ dùng nếu có Gemini API trả phí cho Lyria 4):',
    'GEMINI_API_KEY=',
    '',
  ].join('\n'), 'utf8');
}
const gitignore = path.join(suiteRoot, '.gitignore');
if (fs.existsSync(gitignore)) {
  const gi = fs.readFileSync(gitignore, 'utf8');
  if (!/^\.env\.local$/m.test(gi)) {
    fs.appendFileSync(gitignore, '\n.env.local\n', 'utf8');
  }
}

console.log('  OK  Môi trường VFX / SFX / Dynamic BGM đã sẵn sàng.');
