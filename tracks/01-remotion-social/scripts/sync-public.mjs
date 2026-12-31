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
const bgmDir = path.join(suiteRoot, 'studio-library', 'bgm');
const bgmDest = path.join(pub, 'audio', 'bgm.wav');
fs.mkdirSync(path.join(pub, 'audio', 'bgm', 'vibes'), { recursive: true });
if (fs.existsSync(bgmDir)) {
  const bgmFiles = fs.readdirSync(bgmDir).filter((f) => /\.(wav|mp3)$/i.test(f));
  for (const f of bgmFiles) {
    const outName = f.replace(/\.(mp3)$/i, '.wav');
    const dest = path.join(pub, 'audio', 'bgm', outName);
    if (!fs.existsSync(dest)) {
      if (f.toLowerCase().endsWith('.wav')) fs.copyFileSync(path.join(bgmDir, f), dest);
      else spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', path.join(bgmDir, f), '-ar', '48000', dest]);
      n++;
    }
  }
  const vibesDir = path.join(bgmDir, 'vibes');
  if (fs.existsSync(vibesDir)) {
    for (const f of fs.readdirSync(vibesDir).filter((x) => /\.(wav|mp3)$/i.test(x))) {
      const outName = f.replace(/\.(mp3)$/i, '.wav');
      const dest = path.join(pub, 'audio', 'bgm', 'vibes', outName);
      if (!fs.existsSync(dest)) {
        if (f.toLowerCase().endsWith('.wav')) fs.copyFileSync(path.join(vibesDir, f), dest);
        else spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', path.join(vibesDir, f), '-ar', '48000', dest]);
        n++;
      }
    }
  }
  if (!fs.existsSync(bgmDest) && bgmFiles[0]) {
    const first = path.join(pub, 'audio', 'bgm', bgmFiles[0].replace(/\.(mp3)$/i, '.wav'));
    if (fs.existsSync(first)) { fs.copyFileSync(first, bgmDest); n++; }
  }
}

// Đồng bộ thêm SFX cartoon subfolder & VFX overlays/lottie (Gói A)
const cartoonSfx = path.join(sfxSrc, 'cartoon');
if (fs.existsSync(cartoonSfx)) {
  fs.mkdirSync(path.join(pub, 'sfx', 'cartoon'), { recursive: true });
  // Tiếng tải về to nhỏ rất khác nhau và hay có khoảng lặng ở đầu: đưa về cùng đỉnh -1 dB, cắt phần lặng.
  const markFile = path.join(pub, 'sfx', 'cartoon', '.can-muc.json');
  const mark = fs.existsSync(markFile) ? JSON.parse(fs.readFileSync(markFile, 'utf8')) : {};
  for (const f of fs.readdirSync(cartoonSfx)) {
    if (!/\.(wav|mp3)$/i.test(f)) continue;
    const src = path.join(cartoonSfx, f);
    const outName = f.replace(/\.(mp3)$/i, '.wav');
    const dest = path.join(pub, 'sfx', 'cartoon', outName);
    const stamp = Math.round(fs.statSync(src).mtimeMs);
    if (fs.existsSync(dest) && mark[f] === stamp) continue;
    const probe = spawnSync('ffmpeg', ['-hide_banner', '-i', src, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
    const peak = Number(/max_volume: (-?[\d.]+) dB/.exec(probe.stderr || '')?.[1]);
    const gain = Number.isFinite(peak) ? Math.min(30, -1 - peak) : 0;
    const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', src, '-af', `volume=${gain.toFixed(1)}dB,silenceremove=start_periods=1:start_threshold=-35dB:start_silence=0.01`, '-ar', '48000', dest]);
    if (r.status === 0) { mark[f] = stamp; n++; }
  }
  fs.writeFileSync(markFile, JSON.stringify(mark) + '\n');
}
for (const sub of ['overlays', 'lottie']) {
  const vfxSrc = path.join(suiteRoot, 'studio-library', 'vfx', sub);
  if (fs.existsSync(vfxSrc)) {
    const vfxDest = path.join(pub, 'vfx', sub);
    fs.mkdirSync(vfxDest, { recursive: true });
    for (const f of fs.readdirSync(vfxSrc)) {
      if (!/\.(mp4|webm|json|lottie|png)$/i.test(f)) continue;
      const dest = path.join(vfxDest, f);
      if (!fs.existsSync(dest)) { fs.copyFileSync(path.join(vfxSrc, f), dest); n++; }
    }
  }
}
console.log(`[sync-public] public/sfx + public/audio + public/vfx sẵn sàng (${n} file mới).`);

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
