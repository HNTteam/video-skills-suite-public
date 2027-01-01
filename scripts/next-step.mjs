#!/usr/bin/env node
/**
 * BƯỚC KẾ TIẾP: in đúng phần việc của bước đang đứng, để agent khỏi đọc lại cả bộ tài liệu.
 *   npm run -s pipe:next                         → bước khởi động + danh sách dự án
 *   npm run -s pipe:next -- --project <du-an>    → bước đang dở, luật, bài học và file cần đọc
 *   thêm --gon  → bỏ luật cứng và bài học (đã đọc trong phiên này)
 *   thêm --buoc 0..6 → xem một bước khác
 *   npm run -s pipe:next -- --muc B2   → chỉ in một mục lẻ: 0, B1..B16, C1..C4, D, E
 * Chỉ đọc. Không ghi trạng thái, không duyệt thay.
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from './lib/config.mjs';
import { refresh } from './lib/review-gates.mjs';
import { skillsOf } from './lib/lessons.mjs';
import { findStyle, loadCatalog } from './lib/style-catalog.mjs';

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const get = (f) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null; };
const config = loadConfig();
const { suiteRoot } = config;
const projectsDir = path.resolve(suiteRoot, config.workspacePaths.projects || 'projects');
const rel = (f) => path.relative(suiteRoot, f).replaceAll('\\', '/');
const read = (f) => { try { return fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').replaceAll('\r\n', '\n'); } catch { return ''; } };
const json = (f) => { try { return JSON.parse(read(f)); } catch { return null; } };

export const CARTOON = 'cartoon-edutainment';
// Skill chính của từng hướng: thứ duy nhất phải đọc trước khi viết dữ liệu và dựng.
const MAIN_SKILL = {
  'cartoon-edutainment': '11-viral-blueprints/cartoon-edutainment',
  'editorial-mascot': '11-viral-blueprints/editorial-mascot-reel',
  'trading-chart': 'trading-chart',
  'talking-head-vi': 'talking-head-remotion-edit',
  'youtube-hyperframes': 'ytb-kit-edit',
  'reference-remake': 'reference-clone',
  'remotion-social': 'remotion-best-practices',
  'motion-canvas-tech': 'motion-canvas-engine',
  '3d-cinematic': 'three-r3f-scene',
  'fast-media': 'beat-sync-editing',
};

/** Cắt khối ```text của Mục A thành từng bước. MASTER_PROMPT_VI.md là nguồn duy nhất. */
export function sections(md) {
  const a = md.slice(md.indexOf('\n## A.'));
  const body = a.match(/```text\n([\s\S]*?)\n```/)?.[1] || '';
  const out = {};
  const heads = [...body.matchAll(/^(BƯỚC (\d)|LUẬT CỨNG)[^\n]*$/gm)];
  heads.forEach((h, i) => { out[h[2] ?? 'luat'] = body.slice(h.index, heads[i + 1]?.index ?? body.length).trim(); });
  return out;
}

/** Một mục lẻ của tài liệu: dòng bảng B, đoạn C hoặc cả mục 0/D/E. */
export function item(md, id) {
  const key = id.toUpperCase();
  if (/^B\d+$/.test(key)) return md.match(new RegExp(`^\\| ${key} \\|[^\\n]*`, 'm'))?.[0] || null;
  if (/^C\d$/.test(key)) return md.match(new RegExp(`^\\*\\*${key}\\.[\\s\\S]*?(?=\\n\\n\\*\\*|\\n---)`, 'm'))?.[0] || null;
  if (/^[0DE]$/.test(key)) return md.match(new RegExp(`^## ${key}\\.[\\s\\S]*?(?=\\n---\\n|(?![\\s\\S]))`, 'm'))?.[0].trim() || null;
  return null;
}

/** Bước đang đứng, suy từ các bản ghi duyệt còn hiệu lực. */
export function stepOf(s) {
  const done = (x) => ['DONE', 'APPROVED'].includes(s.stages?.[x]?.status);
  if (!s.gates?.plan) return 1;
  if (!s.gates?.voice) return 2;
  if (!s.renderKey) return 3;
  if (!s.demoKey || !s.approved) return 4;
  return done('deliver') ? 6 : 5;
}

/** Bỏ phần của hướng khác khỏi văn bản một bước. */
export function forTrack(text, track) {
  if (track === CARTOON) return text;
  return text.replace(/^(2f\. Riêng `cartoon|- RIÊNG hướng `cartoon)[^\n]*\n(?: {2}[^\n]*(?:\n|$))*/gm, '');
}

function findSkill(name) {
  if (!name) return null;
  if (name.includes('/')) return fs.existsSync(path.join(suiteRoot, name, 'SKILL.md')) ? name : null;
  const groups = fs.readdirSync(suiteRoot, { withFileTypes: true }).filter((d) => d.isDirectory() && /^\d\d-/.test(d.name));
  const g = groups.find((d) => fs.existsSync(path.join(suiteRoot, d.name, name, 'SKILL.md')));
  return g ? `${g.name}/${name}` : null;
}

function lessonsFor(skills) {
  const all = json(path.join(suiteRoot, 'studio-library', 'learned', 'lessons.json'))?.lessons || [];
  const mine = all.filter((l) => { const s = skillsOf(l); return !s.length || s.some((x) => skills.includes(x) || x === 'auto-sound-design'); });
  const seen = new Set();
  return mine.sort((a, b) => (b.hits || 0) - (a.hits || 0) || String(b.lastSeen).localeCompare(String(a.lastSeen)))
    .filter((l) => !seen.has(l.norm) && seen.add(l.norm)).slice(0, 8)
    .map((l) => `- ${(l.hits || 0) >= 2 ? '[BẮT BUỘC] ' : ''}${l.text.replace(/\s+/g, ' ').slice(0, 220)}`);
}

function main() {
  const project = get('--project');
  const master = read(path.join(suiteRoot, 'MASTER_PROMPT_VI.md'));
  const parts = sections(master);
  if (!parts[0] || !parts.luat) throw Error('Không đọc được Mục A trong MASTER_PROMPT_VI.md.');
  if (has('--muc')) {
    const text = item(master, get('--muc') || '');
    if (!text) throw Error('--muc nhận: 0, B1..B16, C1..C4, D, E.');
    console.log(text);
    return;
  }
  const out = [];
  const files = [];
  let step = 0, track = null;

  if (!project) {
    const list = (fs.existsSync(projectsDir) ? fs.readdirSync(projectsDir) : [])
      .map((n) => json(path.join(projectsDir, n, 'pipeline.state.json'))).filter(Boolean)
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, 6);
    if (list.length) out.push(`DỰ ÁN GẦN ĐÂY\n${list.map((s) => `- ${s.projectName} · ${s.track} · ${String(s.updatedAt).slice(0, 10)}`).join('\n')}`);
    files.push('00-orchestrator/video-pipeline-router/SKILL.md');
  } else {
    if (path.basename(project) !== project) throw Error('Tên dự án không hợp lệ.');
    const dir = path.join(projectsDir, project);
    const state = json(path.join(dir, 'pipeline.state.json'));
    if (!state) throw Error(`Chưa có dự án "${project}". Chạy: npm run -s pipe:next`);
    const warn = console.warn; console.warn = () => {};
    let why;
    try { why = refresh(dir, state); } finally { console.warn = warn; }  // chỉ tính trong bộ nhớ
    step = stepOf(state);
    track = state.track;
    out.push(`DỰ ÁN ${project} · hướng ${track}${state.styleId ? ` · phong cách ${state.styleId}` : ''} · demo v${state.demoVersion || 0}${why ? `\nCẦN CHÚ Ý: ${why}` : ''}`);

    const lib = path.join(suiteRoot, 'studio-library');
    const brief = (() => { const d = path.join(dir, '00-intake', 'script'); const f = fs.existsSync(d) && fs.readdirSync(d).find((x) => x.endsWith('-video-edit-brief.json')); return f ? path.join(d, f) : null; })();
    const profile = brief && json(brief)?.profile;
    const chosen = state.styleKey ? findStyle(loadCatalog(), state.styleKey) : null;
    const main = chosen?.skill && findSkill(chosen.skill) ? chosen.skill : track === '3d-cinematic' && /^cel-story/.test(state.styleId || '') ? '15-community-styles/cel-story-viet' : findSkill(MAIN_SKILL[track]);
    const pv = [path.join(lib, 'private', 'episodes', `${project}.md`), profile && path.join(lib, 'private', 'channels', `${profile}.md`)].filter(Boolean);
    if (step === 1) files.push(...(brief ? [rel(brief)] : []), rel(path.join(lib, 'BRAND_SYSTEM.md')), ...pv.map(rel));
    if (step === 2) files.push(...(main ? [`${main}/SKILL.md`] : []), ...(brief ? [rel(brief)] : []), ...pv.map(rel));
    if (step === 3) files.push(...(main ? [`${main}/SKILL.md`] : []), rel(path.join(dir, '01-research-style', 'bang-canh.md')), ...pv.map(rel));
    if (step === 3 && track !== CARTOON) files.push('07-audio-media-render/auto-sound-design/SKILL.md');
    if (step === 4 && track === CARTOON) files.push('11-viral-blueprints/cartoon-edutainment/references/mistakes-qa.md');
    if (!has('--gon') && step >= 1 && step <= 4) {
      const l = lessonsFor([...(state.activeSkills || []), path.basename(main || '')]);
      if (l.length) out.push(`BÀI HỌC CỦA HƯỚNG NÀY\n${l.join('\n')}`);
    }
  }
  const want = get('--buoc') ?? String(step);
  if (!parts[want] || want === 'luat') throw Error('--buoc nhận số 0 đến 6.');
  out.push(track ? forTrack(parts[want], track) : parts[want]);
  if (want === '2' && !(project && fs.existsSync(path.join(projectsDir, project, '03-audio-voice', 'voice.wav')))) {
    const v = master.match(/\n(B\. ĐỌC KỊCH BẢN\n[\s\S]*?)\n```/)?.[1];
    if (v) out.push(`GIỌNG (Mục 0, phần B; cần clone giọng thì đọc phần A)\n${v}`);
  }
  if (!has('--gon')) out.push(parts.luat);
  if (want === String(step)) {
    const seen = [...new Set(files)].filter((f) => fs.existsSync(path.join(suiteRoot, f)));
    out.push(`CẦN ĐỌC Ở BƯỚC NÀY (file nào đã đọc trong phiên thì thôi)\n${seen.map((f) => `- ${f} (${(fs.statSync(path.join(suiteRoot, f)).size / 1024).toFixed(0)} KB)`).join('\n') || '- Không có.'}`);
  }
  out.push('Xong bước thì chạy lại lệnh này với --gon để nhận bước sau. Không cần đọc cả MASTER_PROMPT_VI.md, SYSTEM_GUIDE_VI.md hay LESSONS.md.');
  console.log(out.join('\n\n'));
}

if (process.argv[1] && path.basename(process.argv[1]) === 'next-step.mjs') {
  try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
