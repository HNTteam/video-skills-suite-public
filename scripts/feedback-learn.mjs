#!/usr/bin/env node
/**
 * Feedback Learning — Tự học sau MỖI lần feedback để lần sau không lặp lỗi (v2.6.0)
 *
 *   1. Nhận ghi chú feedback (theo timecode) → phân loại (nhịp, phụ đề, SFX, nhạc nền, LUFS, chuyển cảnh, màu, mascot, mật độ chữ, giọng...).
 *   2. Ghi bài học (có ngày, dự án, phiên bản demo; KHỬ TRÙNG LẶP) vào:
 *        - studio-library/learned/lessons.json        (CSDL gốc — không bị skills:sync xóa)
 *        - studio-library/LESSONS.md                  (sổ bài học chung — agent đọc ở intake)
 *        - <skill>/references/lessons.md              (bài học riêng của từng skill)
 *   3. Feedback đo được (nhịp cảnh, cỡ phụ đề, âm lượng SFX/BGM, LUFS, kiểu chuyển cảnh, màu HEX, số chữ/khung)
 *      → chỉnh thông số trong style-library/<style>.style.json (targetSpecs / motionRules / visualSystem) + pipeline.state.json
 *      của dự án, LUÔN giữ lịch sử paramHistory để hoàn tác.
 *   4. Bài học lặp lại >= 2 lần → nâng thành "Bài học bắt buộc" trong SKILL.md (giữa 2 marker, phần còn lại giữ nguyên).
 *
 * Lệnh:
 *   npm run feedback -- --project <du-an> --note "[00:12] nhạc nền to quá; [00:40] chuyển cảnh cứng" [--skill a,b] [--version v1] [--style <ma>]
 *   npm run feedback -- --project <du-an>            (không --note → đọc ghi chú trong feedback-vN.md mới nhất)
 *   npm run feedback -- --skill <ten> --rule "Luật cần nhớ"   (không cần dự án)
 *   npm run feedback:list -- [--skill <ten>]
 *   npm run feedback:reapply                          (ghi lại lessons.md + khối SKILL.md từ CSDL — tự chạy sau skills:sync)
 *   node scripts/feedback-learn.mjs remove --id <ma-bai-hoc>   (gỡ 1 bài học + hoàn tác thông số nó đã đổi)
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { loadConfig } from './lib/config.mjs';

const config = loadConfig();
const { suiteRoot } = config;
const projectsBase = path.resolve(suiteRoot, config.workspacePaths.projects);
const learnedDir = path.join(suiteRoot, 'studio-library', 'learned');
const dbPath = path.join(learnedDir, 'lessons.json');
const globalMd = path.join(suiteRoot, 'studio-library', 'LESSONS.md');
const styleLibDir = path.join(suiteRoot, 'style-library');
const PROMOTE_AT = 2;
const M_START = '<!-- lessons:start (tự sinh bởi feedback-learn — không sửa tay giữa 2 marker) -->';
const M_END = '<!-- lessons:end -->';

const argv = process.argv.slice(2);
const command = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'add';
const rest = argv[0] && !argv[0].startsWith('--') ? argv.slice(1) : argv;
const hasFlag = (f) => rest.includes(f);
const getArg = (flag, fallback = null) => {
  const idx = rest.indexOf(flag);
  return idx !== -1 && rest[idx + 1] !== undefined && !rest[idx + 1].startsWith('--') ? rest[idx + 1] : fallback;
};
const readJson = (p, fb) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : fb);
const writeJson = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8'); };
const today = () => new Date().toISOString().slice(0, 10);
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

// ---------------------------------------------------------------------------
// Bảng phân loại feedback → skill phụ trách + thông số đo được
// ---------------------------------------------------------------------------
const CATEGORIES = [
  { id: 'pacing', label: 'Nhịp dựng', re: /\b(nhip|cham|nhanh qua|gap|canh dai|cat (som|muon|tre)|pace|pacing|slow|too fast|lag|lê thê|le the|dai dong)\b/, skills: ['beat-sync-editing', 'reference-clone'] },
  { id: 'caption', label: 'Phụ đề / chữ', re: /\b(phu de|sub|subtitle|caption|karaoke|chu (nho|to|be)|co chu|font)\b/, skills: ['caption-animation', 'auto-subtitle'] },
  { id: 'text-density', label: 'Mật độ chữ (chống slide)', re: /\b(nhieu chu|qua nhieu chu|doan van|slide|powerpoint|chu dai|wall of text|nhoi chu)\b/, skills: ['video-pipeline-router'] },
  { id: 'sfx', label: 'SFX', re: /\b(sfx|hieu ung am|whoosh|pop|ting|ding|tieng dong|sound effect|on ao)\b/, skills: ['auto-sound-design', 'add-sfx'] },
  { id: 'bgm', label: 'Nhạc nền', re: /\b(nhac nen|nhac|bgm|music|beat)\b/, skills: ['auto-sound-design'] },
  { id: 'loudness', label: 'Âm lượng tổng / LUFS', re: /\b(lufs|am luong tong|nho tieng|to tieng|ro tieng|clip|meo tieng|re tieng|loudness|ve am)\b/, skills: ['ffmpeg-render-export'] },
  { id: 'transition', label: 'Chuyển cảnh', re: /\b(chuyen canh|transition|dissolve|hoa tan|match cut|cat cung|giat|cut on action|pop swap)\b/, skills: ['cross-dissolve-opacity', 'match-cut', 'cut-on-action', 'scale-pop-swap'] },
  { id: 'motion', label: 'Chuyển động / animation', re: /\b(chuyen dong|animation|anim|muot|giat lag|easing|spring|bat nay|khung hinh dung|tinh qua|dung hinh)\b/, skills: ['motion-animate', 'gsap-timeline'] },
  { id: 'color', label: 'Màu sắc', re: /(#[0-9a-f]{6}\b|\bmau (nen|nhan|chu)|\bcolor\b|\btong mau|\bmau sac)/, skills: ['video-pipeline-router'] },
  { id: 'mascot', label: 'Mascot / nhân vật', re: /\b(mascot|linh vat|nhan vat|chibi|nhep mieng|khop xuong|pose)\b/, skills: ['editorial-mascot-reel'] },
  { id: 'voice', label: 'Giọng đọc', re: /\b(giong (doc |noi )?(nhanh|cham|meo|robot|may|kho nghe|khong tu nhien|re|vap|ngat)|voice (robot|meo)|phat am|tts|doc sai|doc vap)\b/, skills: ['vieneu-tts-voice'] },
  { id: 'emoji', label: 'Emoji / icon rẻ tiền', re: /\b(emoji|icon re tien|sticker)\b/, skills: ['video-pipeline-router'] },
  { id: 'clone', label: 'Độ giống video gốc', re: /\b(khong giong|giong goc|video goc|video mau|clone|remake)\b/, skills: ['reference-clone'] },
];

const TRANSITION_SKILL = [[/dissolve|hoa tan/, 'cross-dissolve-opacity'], [/match cut/, 'match-cut'], [/cut on action|theo hanh dong/, 'cut-on-action'], [/pop|bat ra|thu nho/, 'scale-pop-swap']];

function classify(note) {
  const f = fold(note);
  let cats = CATEGORIES.filter((c) => c.re.test(f));
  // "giọng đọc nhanh quá" là lỗi giọng, không phải nhịp cắt cảnh
  if (cats.some((c) => c.id === 'voice') && /\bgiong\b/.test(f)) cats = cats.filter((c) => c.id !== 'pacing');
  // Chuyển cảnh: nêu đúng kiểu → chỉ giao cho skill của kiểu đó
  cats = cats.map((c) => {
    if (c.id !== 'transition') return c;
    const hit = TRANSITION_SKILL.filter(([re]) => re.test(f)).map(([, s]) => s);
    return hit.length ? { ...c, skills: hit } : c;
  });
  return cats.length ? cats : [{ id: 'general', label: 'Chung', skills: [] }];
}

// ---------------------------------------------------------------------------
// Thông số đo được → chỉnh style/dự án (có lịch sử)
// ---------------------------------------------------------------------------
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, d = 2) => Number(v.toFixed(d));
function direction(f) {
  if (/(to qua|lon qua|nhieu qua|dai qua|cham qua|cham|le the|loud|too (big|loud|long|slow)|giam|bot|nho lai|ngan lai)/.test(f)) return 'down';
  if (/(nho qua|be qua|it qua|ngan qua|nhanh qua|gap|qua nhanh|tang|to len|lon len|quiet|too (small|quiet|short|fast)|khong nghe)/.test(f)) return 'up';
  return null;
}

/** Trả về danh sách thay đổi { key, from, to } cho 1 ghi chú. obj là targetSpecs/motionRules/visualSystem gộp. */
function paramChanges(note, cats, specs) {
  const f = fold(note);
  const dir = direction(f);
  const out = [];
  const set = (key, to) => {
    const from = key.split('.').reduce((o, k) => (o ? o[k] : undefined), specs);
    if (JSON.stringify(from) !== JSON.stringify(to)) out.push({ key, from: from ?? null, to });
  };
  const ids = new Set(cats.map((c) => c.id));
  if (ids.has('bgm') && dir) {
    const cur = Number(specs.targetSpecs?.bgmVolume ?? 0.12);
    set('targetSpecs.bgmVolume', round(clamp(cur * (dir === 'down' ? 0.75 : 1.3), 0.05, 0.18)));
  }
  if (ids.has('sfx') && dir) {
    const cur = Number(specs.targetSpecs?.sfxGainDb ?? 0);
    set('targetSpecs.sfxGainDb', clamp(cur + (dir === 'down' ? -3 : 3), -12, 6));
  }
  if (ids.has('loudness') && dir) {
    const cur = Number(specs.targetSpecs?.masterLufs ?? -14);
    set('targetSpecs.masterLufs', clamp(cur + (dir === 'down' ? -1 : 1), -16, -13));
  }
  if (ids.has('pacing') && dir) {
    // "chậm / lê thê / cảnh dài" (down) → cảnh NGẮN lại; "nhanh quá / gấp" (up) → cảnh DÀI ra
    const cur = specs.targetSpecs?.sceneLengthSec || [2.5, 4.5];
    const k = dir === 'down' ? 0.85 : 1.15;
    set('targetSpecs.sceneLengthSec', [round(clamp(cur[0] * k, 0.8, 8), 1), round(clamp(cur[1] * k, 1.2, 12), 1)]);
    const vc = specs.targetSpecs?.visualChangeEverySec;
    if (Array.isArray(vc)) set('targetSpecs.visualChangeEverySec', [round(clamp(vc[0] * k, 0.5, 6), 1), round(clamp(vc[1] * k, 0.8, 8), 1)]);
  }
  if (ids.has('caption') && dir) {
    const cur = Number(specs.motionRules?.captionScale ?? 1);
    // "chữ to quá" → down → nhỏ lại; "chữ nhỏ quá" → up → to lên
    set('motionRules.captionScale', round(clamp(cur * (dir === 'down' ? 0.9 : 1.12), 0.7, 1.5)));
  }
  if (ids.has('text-density')) {
    const cur = Number(specs.targetSpecs?.maxBigWordsPerFrame ?? 10);
    set('targetSpecs.maxBigWordsPerFrame', clamp(cur - 2, 6, 10));
  }
  if (ids.has('transition')) {
    const map = [[/dissolve|hoa tan/, 'cross-dissolve'], [/match cut/, 'match-cut'], [/cut on action|theo hanh dong/, 'cut-on-action'], [/pop|bat ra/, 'scale-pop-swap'], [/cat cung|giat/, 'avoid-hard-cut']];
    const hit = map.find(([re]) => re.test(f));
    if (hit) {
      if (hit[1] === 'avoid-hard-cut') set('motionRules.avoidHardCut', true);
      else set('motionRules.preferredTransition', hit[1]);
    }
  }
  if (ids.has('color')) {
    const hex = note.match(/#[0-9a-fA-F]{6}\b/);
    if (hex) {
      if (/(nen|background|bg)/.test(f)) set('visualSystem.background', hex[0].toUpperCase());
      else if (/(chu|text|ink)/.test(f)) set('visualSystem.primaryInk', hex[0].toUpperCase());
      else set('visualSystem.accent', hex[0].toUpperCase());
    }
  }
  if (ids.has('emoji')) set('motionRules.noCheapEmoji', true);
  return out;
}

function applyChanges(obj, changes) {
  for (const c of changes) {
    const keys = c.key.split('.');
    let o = obj;
    for (const k of keys.slice(0, -1)) o = o[k] = o[k] && typeof o[k] === 'object' ? o[k] : {};
    o[keys.at(-1)] = c.to;
  }
}

// ---------------------------------------------------------------------------
// CSDL bài học
// ---------------------------------------------------------------------------
function loadDb() {
  return readJson(dbPath, { schemaVersion: 1, lessons: [] });
}
function normalizeLesson(t) {
  return fold(t).replace(/\[\d{1,2}:\d{2}(:\d{2})?\]/g, ' ').replace(/[^a-z0-9#]+/g, ' ').trim();
}
function similar(a, b) {
  const A = new Set(a.split(' ').filter((w) => w.length > 1));
  const B = new Set(b.split(' ').filter((w) => w.length > 1));
  if (!A.size || !B.size) return a === b;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter) >= 0.75;
}

function skillDirs() {
  const map = new Map();
  for (const g of config.skillGroups) {
    const gd = path.join(suiteRoot, g);
    if (!fs.existsSync(gd)) continue;
    for (const e of fs.readdirSync(gd, { withFileTypes: true })) {
      if (e.isDirectory() && fs.existsSync(path.join(gd, e.name, 'SKILL.md'))) map.set(e.name, path.join(gd, e.name));
    }
  }
  return map;
}

// ---------------------------------------------------------------------------
// Ghi ra Markdown
// ---------------------------------------------------------------------------
function renderGlobal(db) {
  const lines = [
    '# Sổ Bài Học Chung (tự học từ feedback — `npm run feedback`)',
    '',
    '> Agent BẮT BUỘC đọc file này ở bước Intake của mọi dự án và trước khi render lại sau feedback.',
    '> Bài học có `×N` với N >= 2 là **Bài học bắt buộc** (đã được chép vào SKILL.md của skill phụ trách).',
    '> File tự sinh từ `studio-library/learned/lessons.json` — sửa bằng lệnh `feedback`, không sửa tay.',
    '',
  ];
  if (!db.lessons.length) {
    lines.push('_Chưa có bài học nào._', '');
    return lines.join('\n');
  }
  const bySkill = new Map();
  for (const l of db.lessons) {
    const key = l.skill || '(chung)';
    if (!bySkill.has(key)) bySkill.set(key, []);
    bySkill.get(key).push(l);
  }
  for (const [skill, items] of [...bySkill.entries()].sort()) {
    lines.push(`## ${skill}`, '');
    for (const l of items.sort((a, b) => b.hits - a.hits)) {
      lines.push(`- ${l.hits >= PROMOTE_AT ? '**[BẮT BUỘC]** ' : ''}${l.text} _(×${l.hits} · ${l.category} · lần cuối ${l.lastSeen}${l.sources?.length ? ' · ' + l.sources.slice(-3).map((s) => `${s.project || '-'} ${s.version || ''}`.trim()).join(', ') : ''} · id \`${l.id}\`)_`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function renderSkillLessons(skill, items) {
  return [
    `# Bài học tự học của skill \`${skill}\``,
    '',
    '> Tự sinh bởi `npm run feedback`. Đọc trước khi dùng skill này. `×N` = số lần khách nhắc lại.',
    '',
    ...items.sort((a, b) => b.hits - a.hits).map((l) => `- ${l.hits >= PROMOTE_AT ? '**[BẮT BUỘC]** ' : ''}${l.text} _(×${l.hits} · ${l.category} · ${l.lastSeen} · id \`${l.id}\`)_`),
    '',
  ].join('\n');
}

function writeSkillMdBlock(skillMd, promoted) {
  let md = fs.readFileSync(skillMd, 'utf8');
  const re = new RegExp(`\\n*${M_START.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${M_END.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\n?`);
  md = md.replace(re, '\n');
  if (promoted.length) {
    const block = [
      M_START,
      '## Bài học bắt buộc (tự học từ feedback khách — lặp lại ≥ 2 lần)',
      '',
      ...promoted.map((l) => `- ${l.text} _(×${l.hits}, ${l.lastSeen})_`),
      '',
      `Chi tiết & lịch sử: \`references/lessons.md\` · Sổ chung: \`studio-library/LESSONS.md\``,
      M_END,
    ].join('\n');
    md = md.replace(/\s*$/, '\n\n') + block + '\n';
  } else {
    md = md.replace(/\s*$/, '\n');
  }
  fs.writeFileSync(skillMd, md, 'utf8');
}

function renderAll(db, onlySkills = null) {
  fs.writeFileSync(globalMd, renderGlobal(db) + '\n', 'utf8');
  const dirs = skillDirs();
  const bySkill = new Map();
  for (const l of db.lessons) if (l.skill) {
    if (!bySkill.has(l.skill)) bySkill.set(l.skill, []);
    bySkill.get(l.skill).push(l);
  }
  const targets = onlySkills ? new Set(onlySkills) : new Set([...bySkill.keys(), ...[...dirs.keys()].filter((n) => fs.existsSync(path.join(dirs.get(n), 'references', 'lessons.md')))]);
  for (const skill of targets) {
    const dir = dirs.get(skill);
    if (!dir) continue;
    const items = bySkill.get(skill) || [];
    const lp = path.join(dir, 'references', 'lessons.md');
    if (items.length) {
      fs.mkdirSync(path.dirname(lp), { recursive: true });
      fs.writeFileSync(lp, renderSkillLessons(skill, items), 'utf8');
    } else if (fs.existsSync(lp)) {
      fs.rmSync(lp);
      const refDir = path.dirname(lp);
      if (fs.existsSync(refDir) && fs.readdirSync(refDir).length === 0) fs.rmdirSync(refDir);
    }
    const skillMd = path.join(dir, 'SKILL.md');
    const promoted = items.filter((l) => l.hits >= PROMOTE_AT);
    const hasBlock = fs.readFileSync(skillMd, 'utf8').includes(M_START);
    if (promoted.length || hasBlock) writeSkillMdBlock(skillMd, promoted);
  }
}

// ---------------------------------------------------------------------------
// Đọc ghi chú từ feedback-vN.md
// ---------------------------------------------------------------------------
function notesFromFeedbackFile(projectDir, version) {
  const demoDir = path.join(projectDir, '05-client-demo');
  if (!fs.existsSync(demoDir)) return { notes: [], version };
  const files = fs.readdirSync(demoDir).filter((f) => /^feedback-v\d+\.md$/.test(f)).sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  const file = version ? `feedback-${version}.md` : files.at(-1);
  if (!file || !fs.existsSync(path.join(demoDir, file))) return { notes: [], version };
  const md = fs.readFileSync(path.join(demoDir, file), 'utf8');
  const sec = md.split(/^## Ghi chú chỉnh sửa[^\n]*$/m)[1] || '';
  const body = sec.split(/^## /m)[0];
  const notes = body.split(/\r?\n/).map((l) => l.replace(/^\s*[-*]\s*/, '').trim()).filter((l) => l && !/^\[00:00\]\s*\.\.\.$/.test(l) && l !== '...');
  return { notes, version: file.match(/v\d+/)[0] };
}

function splitNotes(s) {
  return String(s || '').split(/\s*;\s*|\r?\n|\s+(?=\[\d{1,2}:\d{2})/).map((x) => x.trim()).filter(Boolean);
}

// ---------------------------------------------------------------------------
// COMMAND: add
// ---------------------------------------------------------------------------
function add() {
  const project = getArg('--project');
  const projectDir = project ? path.join(projectsBase, project) : null;
  const statePath = projectDir ? path.join(projectDir, 'pipeline.state.json') : null;
  const state = statePath && fs.existsSync(statePath) ? readJson(statePath, null) : null;
  let version = getArg('--version') || (state ? `v${state.demoVersion || 1}` : null);
  const explicitSkills = (getArg('--skill', '') || '').split(',').map((s) => s.trim()).filter(Boolean);
  const rule = getArg('--rule');
  let notes = splitNotes(getArg('--note', ''));
  if (rule) notes.push(rule);
  if (!notes.length && projectDir) {
    const r = notesFromFeedbackFile(projectDir, getArg('--version'));
    notes = r.notes;
    version = r.version || version;
  }
  if (!notes.length) {
    console.error('Cách dùng: npm run feedback -- --project <du-an> --note "[00:12] ghi chú; [00:40] ghi chú" [--skill a,b]  (hoặc --skill <ten> --rule "luật")');
    process.exit(1);
  }

  const dirs = skillDirs();
  const bad = explicitSkills.filter((s) => !dirs.has(s));
  if (bad.length) console.warn(`Cảnh báo: không thấy skill ${bad.join(', ')} — vẫn ghi vào sổ chung.`);
  const trackSkills = state && config.tracks[state.track] ? config.tracks[state.track].skills.map((s) => s.split('/').pop()) : [];

  const styleId = getArg('--style') || state?.styleId || null;
  const stylePath = styleId ? path.join(styleLibDir, `${styleId}.style.json`) : null;
  const style = stylePath && fs.existsSync(stylePath) ? readJson(stylePath, null) : null;

  const db = loadDb();
  const touched = new Set();
  const report = [];
  for (const note of notes) {
    const cats = classify(note);
    let targets;
    if (explicitSkills.length) targets = explicitSkills;
    else {
      const fromCats = [...new Set(cats.flatMap((c) => c.skills))].filter((s) => dirs.has(s));
      const inTrack = fromCats.filter((s) => trackSkills.includes(s));
      targets = inTrack.length ? inTrack : fromCats.slice(0, 2);
    }
    if (!targets.length) targets = [null];
    const text = note.replace(/^\s*\[\d{1,2}:\d{2}(:\d{2})?\]\s*/, '').replace(/\s+/g, ' ').trim() || note.trim();
    const norm = normalizeLesson(text);

    // Thông số đo được
    let changes = [];
    if (style) {
      const specs = { targetSpecs: style.targetSpecs || {}, motionRules: style.motionRules || {}, visualSystem: style.visualSystem || {} };
      changes = paramChanges(text, cats, specs);
    }

    for (const skill of targets) {
      const existing = db.lessons.find((l) => (l.skill || null) === skill && similar(l.norm, norm));
      const source = { date: today(), project: project || null, version: version || null, note: note.trim() };
      let lesson;
      if (existing) {
        existing.hits += 1;
        existing.lastSeen = today();
        existing.sources = [...(existing.sources || []), source].slice(-10);
        lesson = existing;
      } else {
        lesson = {
          id: crypto.createHash('sha1').update(`${skill}|${norm}`).digest('hex').slice(0, 10),
          skill, category: cats.map((c) => c.id).join('+'), text, norm, hits: 1,
          firstSeen: today(), lastSeen: today(), sources: [source], paramChanges: [],
        };
        db.lessons.push(lesson);
      }
      if (changes.length && skill === targets[0]) lesson.paramChanges = [...(lesson.paramChanges || []), ...changes.map((c) => ({ ...c, date: today(), styleId, project: project || null }))];
      if (skill) touched.add(skill);
      report.push({ id: lesson.id, skill: skill || '(chung)', hits: lesson.hits, cat: lesson.category, text, promoted: lesson.hits >= PROMOTE_AT });
    }

    // Áp thông số vào style + dự án (có lịch sử)
    if (style && changes.length) {
      applyChanges(style, changes);
      style.paramHistory = [...(style.paramHistory || []), ...changes.map((c) => ({ date: new Date().toISOString(), ...c, reason: text, project: project || null }))];
      if (state) {
        state.paramOverrides = state.paramOverrides || {};
        for (const c of changes) state.paramOverrides[c.key] = c.to;
      }
      for (const c of changes) report.push({ param: c.key, from: c.from, to: c.to });
    }
    // Luật dạng chữ cho phong cách (tương thích library:feedback cũ)
    if (style) {
      style.clientFeedbackRules = style.clientFeedbackRules || [];
      if (!style.clientFeedbackRules.some((r) => similar(normalizeLesson(r.rule), norm))) style.clientFeedbackRules.push({ date: today(), rule: text, project: project || null });
    }
  }

  writeJson(dbPath, db);
  if (style) { style.updatedAt = new Date().toISOString(); writeJson(stylePath, style); }
  if (state) {
    state.feedbackLog = [...(state.feedbackLog || []), { date: new Date().toISOString(), version, notes }];
    writeJson(statePath, state);
  }
  renderAll(db, [...touched]);

  console.log(`=== ĐÃ HỌC TỪ FEEDBACK${project ? ` — ${project} ${version || ''}` : ''} ===`);
  for (const r of report) {
    if (r.param) console.log(`  ⚙  ${r.param}: ${JSON.stringify(r.from)} → ${JSON.stringify(r.to)}${styleId ? ` (style ${styleId})` : ''}`);
    else console.log(`  ${r.promoted ? '★ BẮT BUỘC' : '+ bài học '} [${r.skill}] ×${r.hits} (${r.cat}) ${r.text}  · id ${r.id}`);
  }
  console.log(`\nSổ chung: ${path.relative(suiteRoot, globalMd)} · Skill đã cập nhật: ${[...touched].join(', ') || '(chỉ sổ chung)'}`);
  console.log(JSON.stringify({ lessons: report.filter((r) => !r.param).map((r) => ({ id: r.id, skill: r.skill, hits: r.hits, promoted: r.promoted })), params: report.filter((r) => r.param) }));
}

// ---------------------------------------------------------------------------
// COMMAND: list / reapply / remove
// ---------------------------------------------------------------------------
function list() {
  const db = loadDb();
  const skill = getArg('--skill');
  const items = db.lessons.filter((l) => !skill || l.skill === skill).sort((a, b) => b.hits - a.hits);
  console.log(`=== BÀI HỌC TỰ HỌC (${items.length}) ===`);
  for (const l of items) console.log(`  ${l.hits >= PROMOTE_AT ? '★' : '·'} ×${l.hits} [${l.skill || 'chung'}] ${l.text} (id ${l.id})`);
}

function reapply() {
  const db = loadDb();
  renderAll(db);
  console.log(`Đã ghi lại ${db.lessons.length} bài học vào LESSONS.md, references/lessons.md và khối "Bài học bắt buộc" trong SKILL.md.`);
}

function remove() {
  const id = getArg('--id');
  const db = loadDb();
  const l = db.lessons.find((x) => x.id === id);
  if (!l) { console.error(`Không thấy bài học id ${id}`); process.exit(1); }
  // Hoàn tác thông số mà bài học này đã đổi (ngược thứ tự)
  for (const c of [...(l.paramChanges || [])].reverse()) {
    if (!c.styleId) continue;
    const sp = path.join(styleLibDir, `${c.styleId}.style.json`);
    if (!fs.existsSync(sp)) continue;
    const s = readJson(sp, {});
    applyChanges(s, [{ key: c.key, to: c.from }]);
    s.paramHistory = [...(s.paramHistory || []), { date: new Date().toISOString(), key: c.key, from: c.to, to: c.from, reason: `hoàn tác bài học ${id}` }];
    writeJson(sp, s);
  }
  db.lessons = db.lessons.filter((x) => x.id !== id);
  writeJson(dbPath, db);
  renderAll(db, l.skill ? [l.skill] : []);
  console.log(`Đã gỡ bài học ${id} [${l.skill || 'chung'}] và hoàn tác ${l.paramChanges?.length || 0} thông số.`);
}

if (command === 'add') add();
else if (command === 'list') list();
else if (command === 'reapply') reapply();
else if (command === 'remove') remove();
else { console.error('Lệnh: add | list | reapply | remove'); process.exit(1); }
