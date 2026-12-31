#!/usr/bin/env node
/**
 * Tìm & quản lý kho VFX Overlay / Lottie (local studio-library/vfx + Pixabay Video API).
 *
 * Cách dùng:
 *   npm run vfx:find -- list
 *   npm run -s vfx:find -- "light leak" --pick [--out studio-library/vfx/overlays/light-leak.mp4]
 *       --pick: có sẵn thì dùng, chưa có thì tải thử vài clip, đo độ tối của nền, giữ clip ghép được.
 *   npm run vfx:find -- "light leak" --online [--take 1 --out studio-library/vfx/overlays/light-leak.mp4]
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from './lib/config.mjs';
import { createHash } from 'node:crypto';
import { spawnCmd } from './lib/run-cmd.mjs';

const { suiteRoot } = loadConfig();
const envLocalPath = path.join(suiteRoot, '.env.local');
if (fs.existsSync(envLocalPath)) {
  for (const line of fs.readFileSync(envLocalPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    const val = m[2].replace(/^["']|["']$/g, '').trim();
    if (val && !process.env[m[1]]) process.env[m[1]] = val;
  }
}
const vfxRoot = path.join(suiteRoot, 'studio-library', 'vfx');
const argv = process.argv.slice(2);
const cmd = argv[0] || 'list';
const hasFlag = (f) => argv.includes(f);
const getArg = (f, fb = null) => {
  const i = argv.indexOf(f);
  return i !== -1 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fb;
};

if (cmd === 'list' && !hasFlag('--online')) {
  console.log('=== KHO VFX NỘI BỘ (studio-library/vfx/) ===');
  for (const sub of ['overlays', 'lottie']) {
    const dir = path.join(vfxRoot, sub);
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(mp4|webm|json|lottie|png)$/i.test(f)) : [];
    console.log(`  [${sub}] (${files.length} file): ${files.length ? files.join(', ') : '(trống)'}`);
  }
  console.log('\nTìm online (cần PIXABAY_API_KEY miễn phí): npm run vfx:find -- "smoke overlay" --online');
  process.exit(0);
}

const query = cmd === 'list' ? getArg('--query', 'smoke overlay') : cmd;
const auto = hasFlag('--pick');
if (auto) {
  // Tên file phải nằm trọn trong mô tả thì mới coi là có sẵn.
  const words = (s) => s.toLowerCase().match(/[a-z0-9]+/g)?.filter((w) => !['overlay', 'effect', 'video', 'comic'].includes(w)) ?? [];
  const want = new Set(words(query));
  const dir = path.join(vfxRoot, 'overlays');
  const hit = !hasFlag('--online') && fs.existsSync(dir) && fs.readdirSync(dir).filter((f) => /\.(mp4|webm)$/i.test(f))
    .find((f) => { const w = words(path.parse(f).name); return w.length && w.every((x) => want.has(x)); });
  if (hit) { console.log(`Có sẵn: studio-library/vfx/overlays/${hit}`); process.exit(0); }
}
const key = (process.env.PIXABAY_API_KEY || '').trim();
if (!key) {
  console.error('Thiếu biến môi trường PIXABAY_API_KEY (đăng ký miễn phí tại pixabay.com/api/docs/).');
  console.error('Hoặc tải file .mp4/.webm/.json từ Pixabay / LottieFiles rồi thả thẳng vào studio-library/vfx/overlays hoặc lottie.');
  process.exit(1);
}

// Không gọi process.exit khi mạng còn mở: Node trên Windows sẽ sập. Ghi mã lỗi rồi để chương trình tự kết thúc.
const stop = (msg) => { console.error(msg); process.exitCode = 1; };
const once = { headers: { connection: 'close' } };

// Kết quả tìm được giữ 24 giờ trên máy (Pixabay yêu cầu vậy), file lưu không có khóa.
async function search() {
  const per = auto ? 12 : 6;
  const cache = path.join(suiteRoot, 'workspace', 'cache', 'pixabay', createHash('sha1').update(`${query.toLowerCase()}|${per}`).digest('hex') + '.json');
  if (fs.existsSync(cache) && Date.now() - fs.statSync(cache).mtimeMs < 864e5) return JSON.parse(fs.readFileSync(cache, 'utf8'));
  const url = `https://pixabay.com/api/videos/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(query)}&per_page=${per}&safesearch=true`;
  for (let turn = 0; ; turn++) {
    let resp;
    try { resp = await fetch(url, once); } catch (e) { stop(`Không kết nối được Pixabay (${e.cause?.code || e.name}).`); return null; }
    if (resp.ok) {
      const { hits = [] } = await resp.json();
      fs.mkdirSync(path.dirname(cache), { recursive: true });
      fs.writeFileSync(cache, JSON.stringify(hits), 'utf8');
      return hits;
    }
    await resp.body?.cancel();
    if (resp.status === 429 && turn === 0) {
      const wait = Number(resp.headers.get('retry-after') || resp.headers.get('x-ratelimit-reset')) || 30;
      console.error(`Pixabay báo quá lượt, chờ ${Math.min(65, wait)} giây rồi thử lại một lần.`);
      await new Promise((ok) => setTimeout(ok, Math.min(65, wait) * 1000));
      continue;
    }
    stop(`Pixabay API lỗi HTTP ${resp.status}` + ({ 400: ': khóa sai hoặc mô tả không hợp lệ', 429: ': vẫn quá lượt. Dùng lớp có sẵn, đừng gọi lại liên tục' }[resp.status] || ''));
    return null;
  }
}

const license = (item) => JSON.stringify({ nguon: 'Pixabay Video API', id: item.id, user: item.user, tags: item.tags, pageURL: item.pageURL, license: 'Pixabay Content License (free commercial)' }, null, 2) + '\n';
async function download(item, file) {
  const src = item.videos?.medium?.url || item.videos?.small?.url;
  const dl = src && await fetch(src, once).catch(() => null);
  if (!dl?.ok) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(await dl.arrayBuffer()));
  return true;
}
// Lớp ghép kiểu screen cần nền gần đen: đo 4 góc và cả khung ở vài thời điểm.
function darkness(file) {
  const luma = (crop) => {
    const r = spawnCmd('ffmpeg', ['-v', 'error', '-i', file, '-vf', `fps=2,scale=160:90,${crop}signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-`, '-frames:v', '8', '-f', 'null', '-'], { encoding: 'utf8' });
    const v = [...(r.stdout || '').matchAll(/YAVG=([\d.]+)/g)].map((m) => Number(m[1]));
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN;
  };
  const edge = ['0:0', '136:0', '0:76', '136:76'].map((at) => luma(`crop=24:14:${at},`)).sort((a, b) => a - b);
  return { edge: (edge[1] + edge[2]) / 2, all: luma('') };
}
async function main() {
  const hits = await search();
  if (!hits) return;
  if (!hits.length) return stop('Không tìm thấy video phù hợp trên Pixabay.');
  if (auto) {
    const list = hits.filter((h) => h.duration <= 40).slice(0, 5);
    const out = path.resolve(getArg('--out') || path.join(vfxRoot, 'overlays', query.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.mp4'));
    const tmp = `${out}.part.mp4`;
    for (const item of list) {
      if (!await download(item, tmp)) continue;
      const d = darkness(tmp);
      if (!(d.edge <= 40 && d.all <= 110 && d.all > 17)) continue;
      // Lớp ghép chỉ cần đoạn đầu, bỏ tiếng cho nhẹ.
      const cut = item.duration > 10 && spawnCmd('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-t', '10', '-an', '-c', 'copy', '-movflags', '+faststart', out], { encoding: 'utf8' }).status === 0;
      if (cut) fs.rmSync(tmp, { force: true }); else fs.renameSync(tmp, out);
      fs.writeFileSync(`${out}.license.json`, license(item), 'utf8');
      console.log(`Đã tải: ${path.relative(suiteRoot, out).replaceAll('\\', '/')} · ${item.tags} — ${item.user} · Pixabay ${item.id} · ${cut ? '10s đầu' : item.duration + 's'} · nền tối ${d.edge.toFixed(0)}/255, ghép kiểu screen`);
      return;
    }
    fs.rmSync(tmp, { force: true });
    return stop(`Đã thử ${list.length} clip, không clip nào có nền đủ tối để ghép. Thêm "black background" vào mô tả hoặc dùng lớp có sẵn.`);
  }
  hits.forEach((h, i) => {
    const v = h.videos?.medium || h.videos?.small || {};
    console.log(`${i + 1}. [Pixabay] ${h.tags} — ${h.user} — ${h.duration}s (${v.width}x${v.height}) — ${h.pageURL}`);
  });

  const take = Number(getArg('--take', '0'));
  if (take > 0) {
    const item = hits[take - 1];
    if (!item) return stop(`Không có mục số ${take}`);
    const outPath = path.resolve(getArg('--out') || path.join(vfxRoot, 'overlays', `pixabay-${item.id}.mp4`));
    if (!await download(item, outPath)) return stop('Không tải được clip.');
    fs.writeFileSync(`${outPath}.license.json`, license(item), 'utf8');
    console.log(`→ Đã tải VFX: ${outPath} (+ .license.json)`);
  }
}
await main();
