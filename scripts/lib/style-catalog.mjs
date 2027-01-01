/** Danh mục phong cách: gộp styleMatrix + style-library, kiểm máy này làm được không, đọc lịch sử đã giao. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadConfig } from './config.mjs';
import { pythonBin } from './env.mjs';
import { LEVELS } from './style-match.mjs';

const config = loadConfig();
const { suiteRoot } = config;
const projectsBase = path.resolve(suiteRoot, config.workspacePaths.projects);
const styleDir = path.join(suiteRoot, 'style-library');
export const historyFile = path.join(suiteRoot, 'studio-library', 'learned', 'style-history.json');
const read = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch { return d; } };
const exists = (...p) => fs.existsSync(path.join(suiteRoot, ...p));
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };

const aliases = () => read(path.join(styleDir, 'aliases.json'), {});
const oldNames = (id) => [].concat(aliases()[id] || []);
/** Mã trong danh mục → tên file thật trong style-library của máy này. */
export function resolveStyleAlias(id) {
  if (!id) return id;
  const file = (x) => fs.existsSync(path.join(styleDir, `${x}.style.json`));
  return file(id) ? id : oldNames(id).find(file) || id;
}

export function loadHistory() {
  const h = read(historyFile, null);
  return Array.isArray(h?.items) ? h.items : [];
}

export function loadCatalog() {
  const m = config.styleMatrix || {};
  const out = [];
  for (const [id, v] of Object.entries(m)) {
    if (id.startsWith('_') || id.includes('*')) continue;
    const e = { ...(m[v?.extends] || {}), ...v, id };
    if (!e.track) continue;
    delete e.extends;
    out.push({ label: id, ratios: [], cast: [], needs: [], inputs: [], scriptRules: [], cannot: [], fit: {}, ...e });
  }
  const known = new Set(out.flatMap((e) => [e.id, e.styleId, ...oldNames(e.id), ...oldNames(e.styleId)]).filter(Boolean));
  for (const f of fs.existsSync(styleDir) ? fs.readdirSync(styleDir).filter((x) => x.endsWith('.style.json')).sort() : []) {
    const s = read(path.join(styleDir, f));
    if (!s?.id || known.has(s.id)) continue;
    out.push({ id: s.id, styleId: s.id, label: s.name || s.id, track: config.tracks[s.recommendedTrack] ? s.recommendedTrack : 'reference-remake', keywords: s.tags || [], bestFor: [].concat(s.goodFor || []).join('; '),
      ratios: [], cast: [], needs: ['ffmpeg', 'style-file'], inputs: [], scriptRules: [], cannot: [].concat(s.notFor || []), fit: {}, learned: true });
  }
  const hist = loadHistory();
  const tried = projectStyles(out);
  for (const e of out) {
    const mine = hist.filter((h) => h.style === e.id);
    e.delivered = mine.length;
    e.status = mine.length ? 'da-giao' : tried.has(e.id) ? 'moi-thu' : 'chua-thu';
    if (mine.length) e.avgDemos = Number((mine.reduce((s, h) => s + (h.demos || 0), 0) / mine.length).toFixed(1));
  }
  return out;
}

export function findStyle(catalog, id) {
  if (!id) return null;
  return catalog.find((e) => e.id === id) || catalog.find((e) => e.styleId === id || [...oldNames(e.id), ...oldNames(e.styleId)].includes(id)) || null;
}
/** Phong cách của một dự án, kể cả dự án cũ chỉ ghi styleId hoặc hướng. */
export function styleOfProject(catalog, state) {
  return findStyle(catalog, state.styleKey) || findStyle(catalog, state.styleId) || catalog.find((e) => e.id === state.track) || null;
}
function projectStyles(catalog) {
  const used = new Set();
  if (!isDir(projectsBase)) return used;
  for (const n of fs.readdirSync(projectsBase)) {
    const s = read(path.join(projectsBase, n, 'pipeline.state.json'));
    if (s?.demoVersion > 0) { const e = styleOfProject(catalog, s); if (e) used.add(e.id); }
  }
  return used;
}
export const statusText = (e) => (e.status === 'da-giao' ? `đã giao ${e.delivered} tập, trung bình ${String(e.avgDemos).replace('.', ',')} bản demo` : e.status === 'moi-thu' ? 'mới thử trên máy' : 'chưa thử trên máy');

// ---- Kiểm máy: mỗi mã trả về null (đủ) hoặc thứ còn thiếu kèm cách bổ sung ----
const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const runs = (cmd, a) => { const r = spawnSync(cmd, a, { stdio: 'ignore', timeout: 15000, windowsHide: true }); return !r.error && r.status === 0; };
const ANIM = ['kit'];
function npxHas(name, version) {
  const base = process.env.npm_config_cache || (process.platform === 'win32' ? path.join(process.env.LOCALAPPDATA || os.homedir(), 'npm-cache') : path.join(os.homedir(), '.npm'));
  const dir = path.join(base, '_npx');
  if (!isDir(dir)) return false;
  return fs.readdirSync(dir).some((d) => read(path.join(dir, d, 'node_modules', name, 'package.json'))?.version === version);
}
const CHECKS = {
  ffmpeg: () => (runs('ffmpeg', ['-version']) && runs('ffprobe', ['-version']) ? null : 'FFmpeg (chạy npm run setup)'),
  python: () => (runs(pythonBin, ['--version']) ? null : 'Python (chạy npm run setup)'),
  'node-track1': () => (exists('tracks/01-remotion-social/node_modules/remotion') ? null : 'thư viện Remotion (chạy npm run setup)'),
  'node-track2': () => (exists('tracks/02-motion-canvas-tech/node_modules/@motion-canvas/core') ? null : 'thư viện Motion Canvas (npm run track:init)'),
  'node-track3': () => (exists('tracks/03-3d-r3f-cinematic/node_modules/three') ? null : 'thư viện 3D (npm run track:init)'),
  mascot: () => {
    const d = path.join(suiteRoot, 'tracks/01-remotion-social/public/mascots');
    return isDir(d) && fs.readdirSync(d).some((n) => fs.existsSync(path.join(d, n, 'rig-manifest.json'))) ? null : 'bộ tranh hai nhân vật đã tách lớp (npm run mascot:pack)';
  },
  'anim-kit': () => (exists(...ANIM, 'node_modules/playwright') && exists(...ANIM, 'node_modules/three') && exists(...ANIM, 'vendor/gsap.min.js') ? null : 'bộ dựng hoạt hình bằng mã (chạy kit/setup)'),
  'anim-voice': () => (exists(...ANIM, '.venv') && exists(...ANIM, 'models') ? null : 'giọng và căn lời của bộ hoạt hình (kit/setup --voice, khoảng 1 GB)'),
  'cel-story': () => (['three', 'playwright'].every((n) => exists('15-community-styles/cel-story-viet/node_modules', n)) ? null : 'Playwright, Chromium và three.js cho kiểu kể chuyện 3D'),
  hyperframes: () => (npxHas('hyperframes', '0.8.179') ? null : 'HyperFrames 0.8.179 (tải ở lần dựng đầu, cần mạng)'),
};
export function readiness(e) {
  const missing = [];
  for (const k of e.needs || []) {
    const r = k === 'style-file' ? (fs.existsSync(path.join(styleDir, `${resolveStyleAlias(e.styleId)}.style.json`)) ? null : 'hồ sơ phong cách trong style-library')
      : CHECKS[k] ? once(k, CHECKS[k]) : `không rõ mã yêu cầu "${k}"`;
    if (r) missing.push(r);
  }
  if (e.skill && !exists(e.skill, 'SKILL.md')) missing.push(`skill ${e.skill}`);
  return { level: missing.length ? LEVELS.partial : LEVELS.ready, missing };
}

/** Phần gọn gửi sang bộ Content hoặc ghi vào bản bàn giao. */
export function card(e, { check = true } = {}) {
  const r = check ? readiness(e) : { level: LEVELS.unknown, missing: [] };
  return { id: e.id, label: e.label, track: e.track, skill: e.skill || null, styleId: e.styleId || null, ratios: e.ratios, cast: e.cast, ...(e.seconds ? { seconds: e.seconds } : {}), bestFor: e.bestFor || '',
    level: r.level, missing: r.missing, needs: e.needs, inputs: e.inputs, scriptRules: e.scriptRules, cannot: e.cannot, fit: e.fit, status: statusText(e), delivered: e.delivered, keywords: e.keywords };
}
export { suiteRoot, projectsBase, config };
