/** Chọn file thừa của bộ Edit. Chỉ liệt kê; việc chuyển do scripts/clean.mjs làm qua lib/trash.mjs. */
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from './config.mjs';
import { refresh } from './review-gates.mjs';
import { sha, walk } from './trash.mjs';

const config = loadConfig();
const { suiteRoot } = config;
export const home = path.resolve(suiteRoot, '..');
export const projectsBase = path.resolve(suiteRoot, config.workspacePaths.projects);
const deliveryBase = path.resolve(suiteRoot, config.workspacePaths.delivery);
export const roots = [suiteRoot, projectsBase];
const DAY = 86400000;
const slash = (p) => p.split(path.sep).join('/');
const MEDIA = /\.(mp4|mov|mkv|webm|wav|mp3|m4a|png|jpe?g|webp)$/i;
const IMAGE = /\.(png|jpe?g|webp)$/i;
const VIDEO = /\.(mp4|mov|mkv|webm|wav)$/i;

export const GROUPS = {
  'demo-cu': { label: 'Demo của vòng cũ, đã có bản mới được duyệt', redo: 'Không cần lại; bản duyệt vẫn giữ' },
  'phim-trung': { label: 'Bản chép giống hệt một phim đang giữ', redo: 'Chép lại từ bản đang giữ' },
  'dung-tam': { label: 'Bản dựng trung gian và ảnh tự soi', redo: 'Bản cuối dựng lại được: npm run pipe:run -- --project <dự án> --stage render. Bản của vòng cũ thì không dựng lại y hệt được' },
  'editor-media': { label: 'Hình nháp của trình chỉnh tay', redo: 'Mở lại: npm run editor:import -- --project <dự án>' },
  cache: { label: 'Bộ nhớ đệm khi dựng hình', redo: 'Tự sinh ở lần dựng sau, lần đó chậm hơn' },
  'nhap-thu': { label: 'Thư mục thử quá 7 ngày', redo: 'Không cần lại' },
};

/** Không bao giờ dọn, dù nhóm nào chọn trúng. rel tính từ gốc dự án, dùng dấu /. */
export function isProtected(rel, state = {}) {
  const v = state.demoVersion || 0;
  if (!MEDIA.test(rel)) return true; // dữ liệu, chữ, giấy phép, trạng thái
  if (/(^|\/)(00-intake|01-research-style|02-assets|03-audio-voice|06-master-qa|07-delivery)\//.test(rel)) return true;
  if (/^04-build-render\/(rendered\.[^/]+$|engine\/|cartoon-public\/|hyperframes\/|talking-head\/)/.test(rel)) return true;
  if (/(^|\/)voice[^/]*\.(wav|mp3|m4a)$/i.test(rel)) return true;
  if (new RegExp(`^05-client-demo/(demo-v${v}\\.|mix-v${v}\\.|qc-v${v}/)`).test(rel)) return true;
  if (/^editor\//.test(rel) && rel !== 'editor/media/clean-picture.mp4') return true; // file người dùng kéo vào trình chỉnh tay
  return [state.reviewSource, state.editorTimeline?.useEdited && state.editorTimeline.file].filter(Boolean).includes(rel);
}
const readState = (dir) => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'pipeline.state.json'), 'utf8').replace(/^\uFEFF/, '')); } catch { return null; } };

/** Trả về {items, skip}. skip là lý do bỏ qua cả dự án. */
export function projectItems(dir, { now = Date.now(), ignoreRecent = false } = {}) {
  const state = readState(dir);
  if (!state) return { items: [], skip: 'không có trạng thái dự án' };
  if (state.stages?.deliver?.status !== 'DONE') return { items: [], skip: 'chưa giao phim' };
  const all = walk(dir, (p, e) => e.isDirectory() && e.name === 'node_modules');
  const stat = new Map(all.map((f) => [f, fs.statSync(f)]));
  if (!ignoreRecent && [...stat.values()].some((s) => now - s.mtimeMs < DAY)) return { items: [], skip: 'có file đổi trong 24 giờ qua' };
  const rel = new Map(all.map((f) => [f, slash(path.relative(dir, f))]));
  const picked = new Map();
  const pick = (f, group) => { if (!picked.has(f) && !isProtected(rel.get(f), state)) picked.set(f, { file: f, group, redo: GROUPS[group].redo.replace('<dự án>', path.basename(dir)), size: stat.get(f).size }); };
  const handEdited = (() => { try { const t = JSON.parse(fs.readFileSync(path.join(dir, 'editor', 'timeline.json'), 'utf8')); return t.importRevision == null || t.revision > t.importRevision; } catch { return true; } })();
  const approved = Boolean(state.approved && state.demoVersion);
  for (const f of all) {
    const r = rel.get(f);
    const old = /^05-client-demo\/[^/]*v(\d+)(?:-[a-z]+)?\.(?:mp4|mov)$/i.exec(r);
    if (approved && old && Number(old[1]) < state.demoVersion) pick(f, 'demo-cu');
    if (/^04-build-render\/(rendered?-[^/]+$|ra\/|chk\/)/.test(r) || (/^chk(\/|-)/.test(r) && IMAGE.test(r))) pick(f, 'dung-tam');
    if (!handEdited && !state.editorTimeline?.useEdited && r === 'editor/media/clean-picture.mp4') pick(f, 'editor-media');
  }
  // Phim trùng: cùng cỡ thì mới băm. Luôn còn lại ít nhất một bản không bị dọn.
  const delivered = fs.existsSync(deliveryBase) ? fs.readdirSync(deliveryBase).map((n) => path.join(deliveryBase, n)).filter((f) => VIDEO.test(f) && fs.lstatSync(f).isFile()) : [];
  const bySize = new Map();
  const add = (f, size) => bySize.set(size, [...(bySize.get(size) || []), f]);
  for (const f of all) if (VIDEO.test(f) && stat.get(f).size > 1e6) add(f, stat.get(f).size);
  for (const f of delivered) add(f, fs.statSync(f).size);
  for (const same of bySize.values()) {
    if (same.length < 2) continue;
    const byHash = new Map();
    for (const f of same) { const h = sha(f); byHash.set(h, [...(byHash.get(h) || []), f]); }
    for (const g of byHash.values()) {
      if (g.length < 2) continue;
      const rank = (f) => (!rel.has(f) || isProtected(rel.get(f), state) ? 0 : picked.has(f) ? 3 : /06-master-qa/.test(rel.get(f)) ? 1 : 2);
      const order = [...g].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
      for (const f of order.slice(1)) if (rel.has(f)) pick(f, 'phim-trung');
    }
  }
  return { items: [...picked.values()], skip: null };
}

export function sharedItems({ now = Date.now() } = {}) {
  const out = [];
  const item = (f, group) => { try { out.push({ file: f, group, redo: GROUPS[group].redo, size: fs.statSync(f).size }); } catch { /* file vừa mất */ } };
  const skip = [];
  const tracks = path.join(suiteRoot, 'tracks');
  for (const t of fs.existsSync(tracks) ? fs.readdirSync(tracks) : []) {
    const files = walk(path.join(tracks, t, 'node_modules', '.cache'));
    if (files.some((f) => now - fs.statSync(f).mtimeMs < 3600000)) { skip.push(`bộ nhớ đệm ${t}: vừa dùng trong 1 giờ qua`); continue; }
    for (const f of files) item(f, 'cache');
  }
  const ws = path.join(suiteRoot, 'workspace');
  for (const n of fs.existsSync(ws) ? fs.readdirSync(ws) : []) {
    const m = /^thu-(\d{4})(\d{2})(\d{2})$/.exec(n);
    if (!m) continue;
    const files = walk(path.join(ws, n));
    if (now - new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00`).getTime() < 7 * DAY || files.some((f) => now - fs.statSync(f).mtimeMs < 7 * DAY)) { skip.push(`workspace/${n}: chưa quá 7 ngày`); continue; }
    for (const f of files) item(f, 'nhap-thu');
  }
  return { items: out, skip };
}

/** Dấu các cổng duyệt còn hiệu lực, để chắc chắn việc dọn không làm mất lời duyệt nào. */
export function gateMark(dir) {
  const s = readState(dir);
  if (!s) return '';
  const w = console.warn; console.warn = () => {};
  try { const why = refresh(dir, s); return JSON.stringify([why || null, s.gates, s.renderKey, s.demoKey, s.masterKey, s.approved]); } finally { console.warn = w; }
}
export function cleanHint(dir) {
  const { items } = projectItems(dir, { ignoreRecent: true });
  const bytes = items.reduce((t, i) => t + i.size, 0);
  return bytes > 20e6 ? `[Dọn] Dự án này có thể dọn khoảng ${(bytes / 1e9).toFixed(2).replace('.', ',')} GB file trung gian sau 24 giờ. Xem trước: npm run clean -- --project ${path.basename(dir)}` : null;
}
