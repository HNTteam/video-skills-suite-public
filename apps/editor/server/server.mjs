#!/usr/bin/env node
/**
 * Xưởng Dựng — máy chủ cục bộ của trình dựng timeline.
 *   npm run editor [-- --project <du-an>] [--port 5180] [--no-open]
 * An toàn: chỉ nghe 127.0.0.1; mã phiên ngẫu nhiên (x-token / ?t=); kiểm Host + Origin; chỉ phục vụ file nằm
 * trong workspace; tư liệu kéo thả được CHÉP vào projects/<du-an>/editor/media (không sửa file gốc).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { appDir, suiteRoot, projectDir, editorDir, timelinePath, insideWorkspace, assetAbs, toProjectRel, libraryRoot, safeName } from './paths.mjs';
import { loadTimeline, saveTimeline, saveDraft, listHistory, readHistory, listProjects } from './store.mjs';
import { probe, ensureProxy, ensureThumbs, ensureWave, cacheDir } from './media.mjs';
import { importProject, engineInfo, patchEngineHideCaptions } from './importer.mjs';
import { exportTimeline } from './export.mjs';
import { uid } from '../shared/timeline.mjs';

const args = process.argv.slice(2);
const arg = (f, d = null) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const TOKEN = crypto.randomBytes(24).toString('hex');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
let PORT = Number(arg('--port', 5180));

// ------------------------------------------------------------------ sự kiện (SSE) + việc nền
const clients = new Set();
const emit = (type, data) => { const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`; for (const c of clients) c.res.write(msg); };
const jobs = new Map();
function startJob(kind, project, fn) {
  for (const j of jobs.values()) if (j.kind === kind && j.state === 'running') throw Object.assign(new Error(`đang có việc "${kind}" chạy — chờ xong hoặc huỷ`), { status: 409 });
  const job = { id: uid('j'), kind, project, state: 'running', progress: 0, log: [], startedAt: Date.now(), controller: new AbortController() };
  jobs.set(job.id, job);
  const pub = () => emit('job', { id: job.id, kind, project, state: job.state, progress: job.progress, log: job.log.slice(-8), result: job.result, error: job.error, elapsed: (Date.now() - job.startedAt) / 1000 });
  const ctx = { signal: job.controller.signal, controller: job.controller, onProgress: (p) => { job.progress = p; pub(); }, log: (m) => { job.log.push(m); pub(); } };
  Promise.resolve().then(() => fn(ctx)).then((r) => { job.state = 'done'; job.progress = 1; job.result = r; pub(); }).catch((e) => { job.state = job.controller.signal.aborted ? 'cancelled' : 'error'; job.error = e.message; job.code = e.code; pub(); });
  pub();
  return job;
}

// theo dõi timeline.json bị agent/CLI sửa từ bên ngoài
const watchers = new Map();
function watchProject(project) {
  if (watchers.has(project)) return;
  const dir = editorDir(project);
  fs.mkdirSync(dir, { recursive: true });
  let last = loadTimeline(project)?.revision ?? 0;
  const w = fs.watch(dir, (ev, f) => {
    if (f !== 'timeline.json') return;
    setTimeout(() => {
      try {
        const tl = loadTimeline(project);
        if (tl && tl.revision !== last) { last = tl.revision; emit('timeline', { project, revision: tl.revision, source: tl.lastSource }); }
      } catch { /* đang ghi dở */ }
    }, 120);
  });
  watchers.set(project, w);
}

// ------------------------------------------------------------------ tiện ích HTTP
const send = (res, status, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const readBody = (req, limit = 50 * 1024 * 1024) => new Promise((resolve, reject) => {
  const chunks = []; let n = 0;
  req.on('data', (c) => { n += c.length; if (n > limit) { reject(new Error('quá lớn')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => resolve(Buffer.concat(chunks)));
  req.on('error', reject);
});
const json = async (req) => JSON.parse((await readBody(req, 50 << 20)).toString('utf8') || '{}');

function serveFile(req, res, file, type) {
  const st = fs.statSync(file);
  const mime = type || MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const range = req.headers.range;
  if (range) {
    const m = range.match(/bytes=(\d*)-(\d*)/);
    let start = m[1] ? Number(m[1]) : 0, end = m[2] ? Number(m[2]) : st.size - 1;
    if (!m[1] && m[2]) { start = st.size - Number(m[2]); end = st.size - 1; }
    end = Math.min(end, st.size - 1);
    res.writeHead(206, { 'Content-Type': mime, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1, 'Cache-Control': 'private, max-age=60' });
    fs.createReadStream(file, { start, end }).pipe(res);
  } else {
    res.writeHead(200, { 'Content-Type': mime, 'Content-Length': st.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=60' });
    fs.createReadStream(file).pipe(res);
  }
}

function hostOk(req) {
  const okHosts = [`127.0.0.1:${PORT}`, `localhost:${PORT}`];
  if (!okHosts.includes(req.headers.host)) return false;
  const o = req.headers.origin;
  if (o && !okHosts.map((h) => `http://${h}`).includes(o)) {
    // Ngoại lệ duy nhất: trình render Remotion (máy chủ bundle cục bộ ở cổng khác) nạp PHÔNG CHỮ qua fetch có Origin.
    // Chỉ GET /media/…, chỉ origin loopback, vẫn bắt buộc token phiên.
    if (req.method === 'GET' && req.url.startsWith('/media/') && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o)) return 'cors';
    return false;
  }
  return true;
}

function addAssetToTimeline(project, abs, extra = {}) {
  const tl = loadTimeline(project);
  const meta = probe(abs);
  if (meta.kind === 'unknown') throw new Error(`không nhận dạng được tư liệu ${path.basename(abs)}`);
  const id = uid('a');
  const asset = { id, kind: meta.kind, path: toProjectRel(project, abs), name: path.basename(abs), durationSec: meta.durationSec, width: meta.width, height: meta.height, hasAudio: meta.hasAudio, origin: 'import', ...(meta.rotation ? { rotation: meta.rotation } : {}), ...(meta.vfr ? { vfr: true } : {}), timelineFps: tl.settings.fps, ...extra };
  tl.assets[id] = asset;
  const r = saveTimeline(project, tl, { baseRevision: tl.revision, source: 'asset' });
  if (!r.ok) throw new Error((r.errors || []).join('; '));
  warmAsset(project, asset);
  return { asset, timeline: r.timeline };
}
function warmAsset(project, asset) {
  const abs = assetAbs(project, asset);
  ensureThumbs(project, asset, abs).catch(() => {});
  ensureWave(project, asset, abs).catch(() => {});
  ensureProxy(project, asset, abs).then((p) => p && emit('proxy', { project, assetId: asset.id })).catch(() => {});
}

function listLibrary() {
  const out = [];
  for (const sub of ['sfx', 'bgm']) {
    const d = path.join(libraryRoot, sub);
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d)) if (/\.(wav|mp3|m4a|ogg)$/i.test(f)) out.push({ kind: sub, name: f.replace(/\.\w+$/, ''), file: path.join(d, f) });
  }
  return out;
}

// ------------------------------------------------------------------ định tuyến
async function api(req, res, url) {
  const p = url.pathname;
  const project = url.searchParams.get('project') ? path.basename(projectDir(url.searchParams.get('project'))) : null;
  const needProject = () => { if (!project) throw Object.assign(new Error('thiếu ?project='), { status: 400 }); return project; };

  if (p === '/api/projects' && req.method === 'GET') return send(res, 200, { projects: listProjects() });
  if (p === '/api/cover' && req.method === 'GET') {
    // ảnh bìa: khung ở giây 1 của bản dựng từ dây chuyền
    needProject();
    const src = path.join(projectDir(project), '04-build-render', 'rendered.mp4');
    if (!fs.existsSync(src)) return send(res, 404, { error: 'chưa có bản dựng' });
    const out = path.join(cacheDir(project, 'thumbs'), 'cover.jpg');
    if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(src).mtimeMs) {
      spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', '1', '-i', src, '-frames:v', '1', '-vf', 'scale=-2:240', out]);
    }
    return fs.existsSync(out) ? serveFile(req, res, out) : send(res, 204, '');
  }
  if (p === '/api/timeline' && req.method === 'GET') {
    needProject();
    watchProject(project);
    const tl = loadTimeline(project);
    // chuẩn bị proxy/filmstrip/dạng sóng còn thiếu ở nền (có sẵn thì bỏ qua ngay)
    if (tl) for (const a of Object.values(tl.assets)) if (['video', 'image', 'audio'].includes(a.kind)) warmAsset(project, a);
    return send(res, 200, { timeline: tl, engine: engineInfo(project) });
  }
  if (p === '/api/timeline' && req.method === 'PUT') {
    needProject();
    const b = await json(req);
    const r = saveTimeline(project, b.timeline, { baseRevision: b.baseRevision, source: 'ui' });
    return send(res, r.ok ? 200 : r.conflict ? 409 : 422, r);
  }
  if (p === '/api/draft' && req.method === 'POST') { needProject(); const b = await json(req); return send(res, 200, { file: saveDraft(project, b.timeline) }); }
  if (p === '/api/history' && req.method === 'GET') {
    needProject();
    const f = url.searchParams.get('file');
    return send(res, 200, f ? { timeline: readHistory(project, f) } : { history: listHistory(project) });
  }
  if (p === '/api/upload' && req.method === 'POST') {
    needProject();
    const name = path.basename(url.searchParams.get('name') || 'file').replace(/[^\w.\- ()À-ỹ]/g, '_');
    const dir = path.join(editorDir(project), 'media');
    fs.mkdirSync(dir, { recursive: true });
    let dest = path.join(dir, name);
    if (fs.existsSync(dest)) dest = path.join(dir, `${Date.now()}-${name}`);
    // ghi thẳng ra đĩa (video lớn không nằm trong RAM)
    await new Promise((resolve, reject) => {
      const ws = fs.createWriteStream(dest);
      req.pipe(ws);
      ws.on('finish', resolve);
      ws.on('error', reject);
      req.on('error', reject);
    });
    try {
      return send(res, 200, addAssetToTimeline(project, dest));
    } catch (e) {
      fs.renameSync(dest, `${dest}.khong-doc-duoc`);
      throw e;
    }
  }
  if (p === '/api/library' && req.method === 'GET') return send(res, 200, { items: listLibrary().map(({ kind, name }) => ({ kind, name })) });
  if (p === '/api/library/add' && req.method === 'POST') {
    needProject();
    const b = await json(req);
    const it = listLibrary().find((x) => x.kind === b.kind && x.name === b.name);
    if (!it) throw Object.assign(new Error('không có trong thư viện'), { status: 404 });
    const tl = loadTimeline(project);
    const exist = Object.values(tl.assets).find((a) => assetAbs(project, a) === it.file);
    if (exist) return send(res, 200, { asset: exist, timeline: tl });
    return send(res, 200, addAssetToTimeline(project, it.file, { origin: 'library', name: `${b.kind === 'bgm' ? 'Nhạc' : 'SFX'} ${it.name}` }));
  }
  if (p === '/api/asset-file' && req.method === 'GET') {
    // thumbs / wave của một tư liệu
    needProject();
    const tl = loadTimeline(project);
    const a = tl?.assets?.[url.searchParams.get('asset')];
    if (!a) throw Object.assign(new Error('không có tư liệu'), { status: 404 });
    const abs = assetAbs(project, a);
    const what = url.searchParams.get('what');
    const f = what === 'wave' ? await ensureWave(project, a, abs) : await ensureThumbs(project, a, abs);
    if (!f) return send(res, 204, '');
    return serveFile(req, res, f);
  }
  if (p === '/api/import' && req.method === 'POST') {
    needProject();
    const b = await json(req);
    const job = startJob('import', project, async (ctx) => {
      let r;
      try { r = await importProject(project, { ...ctx, rerender: !!b.rerender }); }
      catch (e) {
        if (e.code !== 'NEED_PATCH') throw e;
        const pr = patchEngineHideCaptions(project); // sửa 2 chỗ vẽ phụ đề, có sao lưu; mặc định engine render như cũ
        ctx.log(`Đã vá engine (sao lưu: ${pr.backup})`);
        r = await importProject(project, { ...ctx, rerender: !!b.rerender });
      }
      for (const a of Object.values(r.timeline.assets)) warmAsset(project, a);
      return r.report;
    });
    return send(res, 200, { job: job.id });
  }
  if (p === '/api/patch-engine' && req.method === 'POST') { needProject(); return send(res, 200, patchEngineHideCaptions(project)); }
  if (p === '/api/export' && req.method === 'POST') {
    // bản XEM NHANH (nửa độ phân giải) — không đụng tới dây chuyền
    needProject();
    const b = await json(req);
    const tl = loadTimeline(project);
    const range = Array.isArray(b.range) && b.range.length === 2 ? b.range.map(Number) : null;
    const job = startJob('preview', project, (ctx) => exportTimeline({ project, timeline: tl, media: { base: `http://127.0.0.1:${PORT}`, token: TOKEN, project }, name: project, quick: true, range, ...ctx }));
    return send(res, 200, { job: job.id });
  }
  if (p === '/api/finalize' && req.method === 'POST') {
    // "Xuất hoàn thiện": NGƯỜI DÙNG bấm + xác nhận trong giao diện = duyệt đúng bản này.
    // Xuất timeline → master + QC + bàn giao qua pipeline.mjs (trạng thái ghi: bản chỉnh trong Xưởng Dựng).
    needProject();
    const b = await json(req);
    if (b.confirm !== 'xuat-hoan-thien' || req.headers['x-ui'] !== 'xuong-dung') throw Object.assign(new Error('cần người dùng xác nhận trong giao diện'), { status: 400 });
    const tl = loadTimeline(project);
    const job = startJob('finalize', project, async (ctx) => {
      const exp = await exportTimeline({ project, timeline: tl, media: { base: `http://127.0.0.1:${PORT}`, token: TOKEN, project }, name: `hoan-thien-rev${tl.revision}`, ...ctx, onProgress: (p) => ctx.onProgress?.(p * 0.85) });
      if (ctx.signal?.aborted) throw new Error('đã huỷ');
      ctx.log('Master + QC + bàn giao qua dây chuyền…');
      const r = await new Promise((resolve) => {
        const ch = spawn(process.execPath, [path.join(suiteRoot, 'scripts', 'pipeline.mjs'), 'finalize-edited', '--project', project, '--file', exp.file, '--revision', String(tl.revision)], { cwd: suiteRoot, env: { ...process.env, VSS_EDITOR_FINALIZE: '1' }, windowsHide: true });
        let out = '';
        ch.stdout.on('data', (d) => { out += d; ctx.log(String(d).trim().split('\n').pop()); });
        ch.stderr.on('data', (d) => { out += d; });
        ch.on('close', (code) => resolve({ code, out }));
      });
      ctx.onProgress?.(1);
      if (r.code !== 0) throw new Error(`master/QC/bàn giao lỗi: ${r.out.trim().split('\n').slice(-3).join(' ')}`);
      const qc = JSON.parse(fs.readFileSync(path.join(projectDir(project), '06-master-qa', 'qc-report.json'), 'utf8'));
      const delivered = (r.out.match(/ĐÃ BÀN GIAO: (.+)/) || [])[1]?.trim() || null;
      return { ...exp, final: true, qc: { passed: qc.passed, loudnessPassed: qc.loudnessPassed, lufs: qc.audio?.integratedLufs, truePeak: qc.audio?.truePeakDbfs, durationSec: qc.durationSec, pix: qc.video?.pix_fmt }, master: path.join(projectDir(project), '06-master-qa', 'master.mp4'), delivered, revision: tl.revision };
    });
    return send(res, 200, { job: job.id });
  }
  if (p.startsWith('/api/jobs/') && p.endsWith('/cancel') && req.method === 'POST') {
    const j = jobs.get(p.split('/')[3]);
    if (j && j.state === 'running') j.controller.abort();
    return send(res, 200, { ok: !!j });
  }
  if (p === '/api/reveal' && req.method === 'POST') {
    // mở thư mục chứa file (Explorer) — chỉ file trong workspace
    const b = await json(req);
    const f = path.resolve(String(b.file || ''));
    if (!insideWorkspace(f)) throw Object.assign(new Error('ngoài workspace'), { status: 403 });
    if (process.platform === 'win32') spawn('explorer.exe', [`/select,${f}`], { detached: true, stdio: 'ignore' }).unref();
    return send(res, 200, { ok: true });
  }
  if (p === '/api/events' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(': ok\n\n');
    const c = { res };
    clients.add(c);
    const ka = setInterval(() => res.write(': ka\n\n'), 20000);
    req.on('close', () => { clearInterval(ka); clients.delete(c); });
    return;
  }
  throw Object.assign(new Error(`không có API ${req.method} ${p}`), { status: 404 });
}

const server = http.createServer(async (req, res) => {
  try {
    const hk = hostOk(req);
    if (!hk) return send(res, 403, { error: 'Host/Origin không hợp lệ' });
    if (hk === 'cors') res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    const tok = req.headers['x-token'] || url.searchParams.get('t');
    // giao diện tĩnh
    if (url.pathname === '/' || url.pathname === '/index.html') {
      if (tok !== TOKEN) return send(res, 403, 'Thiếu mã phiên — mở bằng đường link máy chủ in ra (có ?t=…).', 'text/plain; charset=utf-8');
      return serveFile(req, res, path.join(appDir, 'public', 'index.html'));
    }
    if (/^\/(app\.js|app\.css|icon\.svg)$/.test(url.pathname)) return serveFile(req, res, path.join(appDir, 'public', url.pathname.slice(1)));
    if (tok !== TOKEN) return send(res, 401, { error: 'mã phiên sai' });
    if (url.pathname.startsWith('/media/')) {
      const [, , proj, assetId] = url.pathname.split('/').map(decodeURIComponent);
      const tl = loadTimeline(path.basename(projectDir(proj)));
      const a = tl?.assets?.[assetId];
      if (!a) return send(res, 404, { error: 'không có tư liệu' });
      let f = assetAbs(proj, a);
      if (url.searchParams.get('q') === 'proxy') {
        const px = path.join(cacheDir(proj, 'proxy'), `${a.id}.mp4`);
        if (fs.existsSync(px)) f = px;
      }
      if (!fs.existsSync(f)) return send(res, 404, { error: 'file đã bị dời/xoá' });
      if (!insideWorkspace(f)) return send(res, 403, { error: 'ngoài workspace' });
      return serveFile(req, res, f);
    }
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    return send(res, 404, { error: 'không có' });
  } catch (e) {
    send(res, e.status || 500, { error: e.message, code: e.code });
  }
});

function listen(port, tries = 20) {
  server.once('error', (e) => { if (e.code === 'EADDRINUSE' && tries > 0) listen(port + 1, tries - 1); else throw e; });
  server.listen(port, '127.0.0.1', () => {
    PORT = port;
    const proj = arg('--project');
    const link = `http://127.0.0.1:${PORT}/?t=${TOKEN}${proj ? `&project=${encodeURIComponent(safeName(proj))}` : ''}`;
    const info = path.join(appDir, '.cache', 'session.json');
    fs.mkdirSync(path.dirname(info), { recursive: true });
    fs.writeFileSync(info, JSON.stringify({ port: PORT, pid: process.pid, link, startedAt: new Date().toISOString() }));
    console.log(`\nXưởng Dựng đang chạy: ${link}\n(đóng cửa sổ này để tắt)`);
    if (!args.includes('--no-open') && process.platform === 'win32') spawn('explorer.exe', [link], { detached: true, stdio: 'ignore' }).unref();
  });
}
if (!fs.existsSync(path.join(appDir, 'public', 'app.js'))) {
  console.error('Chưa build giao diện: cd apps/editor && npm run build');
  process.exit(1);
}
listen(PORT);
