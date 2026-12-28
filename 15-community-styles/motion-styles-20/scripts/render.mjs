#!/usr/bin/env node
// Render một mẫu motion (templates/<kiểu>/template.html) ra MP4 / lớp trong suốt (.mov ProRes 4444, .webm VP9) / ảnh PNG.
// Bản Node của render.py trong gói gốc "20 Claude Motion Styles" — dùng Playwright có sẵn trong kit/ của bộ skill (không cần pip).
// Mỗi template có window.renderFrame(t) vẽ tất định → từng khung chính xác, không phát thời gian thực.
//
//   node render.mjs <kiểu|template.html> <out.mp4|.mov|.webm|.png> [--w 1080 --h 1920 --fps 30 --dur 5]
//        [--text "CHỮ"] [--sub "dòng phụ"] [--set c1=ff2a1a ...] [--alpha] [--still 2.5] [--audio nhac.mp3] [--crf 16]
//        [--font vn|goc]   (mặc định: chữ có dấu → tự dùng Be Vietnam Pro)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const suite = path.resolve(here, '../../..');
const argv = process.argv.slice(2);
const pos = [];
const o = { w: 1080, h: 1920, fps: 30, crf: 16, set: [] };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) { pos.push(a); continue; }
  const k = a.slice(2);
  if (k === 'alpha') o.alpha = true;
  else if (k === 'set') o.set.push(argv[++i]);
  else o[k] = argv[++i];
}
if (pos.length < 2) {
  console.error('Cách dùng: node render.mjs <kiểu|template.html> <out.mp4|.mov|.webm|.png> [--text ..] [--sub ..] [--w --h --fps --dur] [--set c1=hex] [--alpha] [--still giây] [--audio file]');
  console.error('Kiểu có sẵn: ' + fs.readdirSync(path.join(here, '..', 'templates')).join(', '));
  process.exit(2);
}
let tpl = pos[0];
if (!fs.existsSync(tpl)) tpl = path.join(here, '..', 'templates', tpl.replace(/^motion-/, ''), 'template.html');
if (!fs.existsSync(tpl)) { console.error(`Không thấy mẫu: ${pos[0]}`); process.exit(2); }
const out = path.resolve(pos[1]);
const W = Number(o.w), H = Number(o.h), FPS = Number(o.fps);

// Playwright: lấy bản đã cài trong bộ skill (kit/ hoặc reanimate), trình duyệt: Chrome/Edge của máy hoặc Chromium của Playwright
let chromium;
for (const base of [path.join(suite, 'kit'), path.join(suite, '08-video-analysis-reverse/reanimate/scripts'), process.cwd()]) {
  try { ({ chromium } = createRequire(path.join(base, 'package.json'))('playwright')); break; } catch {}
}
if (!chromium) { console.error('Thiếu Playwright — chạy: npm run setup -- --offline (bộ skill cài sẵn trong kit/)'); process.exit(1); }
const exe = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));

const q = new URLSearchParams({ render: '1', w: String(W), h: String(H) });
if (o.dur) q.set('dur', o.dur);
if (o.text !== undefined) q.set('text', o.text);
if (o.sub !== undefined) q.set('sub', o.sub);
if (o.alpha) q.set('alpha', '1');
for (const kv of o.set) { const [k, v] = kv.split('='); q.set(k, v.replace(/^#/, '')); }
const url = pathToFileURL(path.resolve(tpl)).href + '?' + q.toString();

// Chữ tiếng Việt: Inter không có trên máy và Arial đậm (Arial Black) thiếu dấu → chữ bị lẫn phông serif.
// Có ký tự ngoài ASCII (hoặc --font vn) thì ánh xạ các phông sans của mẫu sang Be Vietnam Pro (OFL) có sẵn trong bộ skill.
const needVn = o.font === 'vn' || (o.font !== 'goc' && /[^\x00-\x7f]/.test(`${o.text || ''}${o.sub || ''}`));
const fontFiles = { 700: 'BeVietnamPro-Bold.ttf', 800: 'BeVietnamPro-ExtraBold.ttf', 900: 'BeVietnamPro-Black.ttf' };
const fontDirs = [path.join(suite, 'studio-library/fonts'), path.join(suite, '10-talking-head-automation/before-after-compare/assets/font')];
const findFont = (f) => fontDirs.map((d) => path.join(d, f)).find((p) => fs.existsSync(p));
let fontCss = '';
if (needVn) {
  const faces = [];
  for (const fam of ['Inter', 'Helvetica Neue', 'Arial', 'Arial Black', 'Comic Sans MS']) {
    for (const [wt, f] of Object.entries(fontFiles)) {
      const file = findFont(f) || findFont(fontFiles[800]);
      if (!file) continue;
      const range = Number(wt) === 700 ? '100 749' : Number(wt) === 800 ? '750 849' : '850 1000';
      faces.push(`@font-face{font-family:"${fam}";src:url("${pathToFileURL(file).href}");font-weight:${range};}`);
    }
  }
  fontCss = faces.join('');
  if (!fontCss) console.warn('Không thấy phông Be Vietnam Pro trong studio-library/fonts — chữ có dấu có thể lẫn phông.');
}

const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--disable-gpu-vsync'] });
const page = await browser.newPage({ viewport: { width: Math.min(W, 1920), height: Math.min(H, 1920) } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
if (fontCss) await page.addInitScript((css) => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = css; document.head.prepend(st); }); }, fontCss);
await page.goto(url);
if (fontCss) {
  // canvas không tự tải webfont → nạp trước mọi họ/độ đậm đã ánh xạ
  const st = await page.evaluate(async () => {
    const fams = ['Inter', 'Helvetica Neue', 'Arial', 'Arial Black', 'Comic Sans MS'];
    const r = await Promise.all(fams.flatMap((f) => [400, 700, 800, 900].map((w) => document.fonts.load(`${w} 40px "${f}"`, 'ƯƠỐ').then((x) => x.length))));
    return r.reduce((a, b) => a + b, 0);
  });
  if (!st) console.warn('Không nạp được phông Be Vietnam Pro.');
}
await page.waitForFunction('typeof window.renderFrame === "function"', null, { timeout: 20000 });
await page.evaluate('document.fonts ? document.fonts.ready.then(()=>1) : 1');
if (errs.length) { console.error('Lỗi template: ' + errs[0]); await browser.close(); process.exit(1); }
const dur = Number(o.dur) || (await page.evaluate('window.__dur'));
const fmt = o.alpha || o.still !== undefined ? 'image/png' : 'image/jpeg';
const grab = ([t, f]) => { window.renderFrame(t); return document.getElementById('c').toDataURL(f, 0.95); };
const b64 = (d) => Buffer.from(d.split(',', 2)[1], 'base64');
fs.mkdirSync(path.dirname(out), { recursive: true });

if (o.still !== undefined) {
  fs.writeFileSync(out, b64(await page.evaluate(grab, [Number(o.still), 'image/png'])));
  console.log('Đã ghi', out);
  await browser.close();
  process.exit(0);
}
const n = Math.round(dur * FPS);
const ext = path.extname(out).toLowerCase();
const cmd = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', fmt === 'image/png' ? 'png' : 'mjpeg', '-framerate', String(FPS), '-i', '-'];
if (o.audio) cmd.push('-i', o.audio, '-map', '0:v', '-map', '1:a', '-shortest', '-c:a', 'aac', '-b:a', '192k');
if (o.alpha && ext === '.webm') cmd.push('-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '24');
else if (o.alpha) cmd.push('-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le');
else cmd.push('-c:v', 'libx264', '-preset', 'slow', '-crf', String(o.crf), '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-movflags', '+faststart');
const ff = spawn('ffmpeg', [...cmd, out], { stdio: ['pipe', 'inherit', 'inherit'] });
const done = new Promise((res) => ff.on('close', res));
for (let i = 0; i < n; i++) {
  const buf = b64(await page.evaluate(grab, [i / FPS, fmt]));
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if (i % FPS === 0) process.stdout.write(`\rkhung ${i}/${n}`);
}
ff.stdin.end();
const code = await done;
await browser.close();
if (code !== 0) { console.error('\nffmpeg lỗi'); process.exit(1); }
console.log(`\rĐã ghi ${out}  (${n} khung, ${dur}s @ ${FPS}fps, ${W}x${H}${o.alpha ? ', nền trong suốt' : ''})`);
