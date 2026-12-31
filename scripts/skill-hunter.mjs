#!/usr/bin/env node
/**
 * Skill Hunter — Săn skill phong cách cho video mẫu (v2.6.0)
 *
 *   B1. So phong cách video mẫu với kho skill CÓ SẴN (styleMatrix + mô tả mọi SKILL.md + style-library).
 *       Điểm >= ngưỡng → báo "ĐÃ CÓ" + skill nên dùng → DỪNG (không lên mạng).
 *   B2. Chưa có → tìm trên GitHub công khai (search/code filename:SKILL.md + search/repositories topic:claude-skills / agent-skills),
 *       xếp hạng (khớp từ khóa, sao, độ mới, giấy phép) → ghi báo cáo ứng viên skill-candidates.md. KHÔNG tự cài.
 *   B3. Người dùng XÁC NHẬN từng ứng viên → `skills:adopt` tải đúng thư mục skill ở commit cố định, kiểm duyệt an toàn,
 *       cài vào 15-community-styles/<ten>/, ghi nguồn gốc, đăng ký vào sources.registry.json + pipeline.config.json, nối lại skill.
 *
 * Lệnh:
 *   npm run skills:hunt  -- --style "mô tả phong cách" [--keywords "a,b"] [--from style-library/x.clone.json] [--project <du-an>]
 *                           [--threshold 0.5] [--limit 8] [--offline]
 *   npm run skills:adopt -- --repo owner/name --path duong/dan/thu-muc-skill [--ref <sha|nhanh>] [--name <ten>]
 *                           [--style-id <ma>] [--track reference-remake] --confirmed
 *   npm run skills:hunt  -- list                       (liệt kê skill cộng đồng đã nhận)
 *   npm run skills:hunt  -- remove --name <ten>        (gỡ skill cộng đồng → chuyển vào 15-community-styles/_removed/)
 *
 * Token: dùng GITHUB_TOKEN / GH_TOKEN nếu có (hoặc `gh auth token`), không có thì gọi ẩn danh (giới hạn ~10 lượt tìm/phút).
 * An toàn: KHÔNG BAO GIỜ chạy file tải về. Mã thực thi bị cách ly ở 15-community-styles/_quarantine/<ten>/ và không được nối vào agent.
 */
import {inspect,inside} from './lib/safe-github.mjs';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadConfig } from './lib/config.mjs';

const config = loadConfig();
const { suiteRoot } = config;
const COMMUNITY_GROUP = '15-community-styles';
const communityDir = path.join(suiteRoot, COMMUNITY_GROUP);
const quarantineRoot = path.join(communityDir, '_quarantine');
const configPath = path.join(suiteRoot, 'pipeline.config.json');
const registryPath = path.join(suiteRoot, 'sources.registry.json');
const projectsBase = path.resolve(suiteRoot, config.workspacePaths.projects);

const argv = process.argv.slice(2);
const command = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'hunt';
const rest = argv[0] && !argv[0].startsWith('--') ? argv.slice(1) : argv;
const hasFlag = (f) => rest.includes(f);
const getArg = (flag, fallback = null) => {
  const idx = rest.indexOf(flag);
  return idx !== -1 && rest[idx + 1] && !rest[idx + 1].startsWith('--') ? rest[idx + 1] : fallback;
};
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const writeJson = (p, o) => fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8');
const today = () => new Date().toISOString().slice(0, 10);

// ---------------------------------------------------------------------------
// Chuẩn hóa từ khóa (bỏ dấu tiếng Việt, từ dừng, dịch vài thuật ngữ Việt → Anh)
// ---------------------------------------------------------------------------
const STOP = new Set(('a an the and or of to in on for with by from is are be this that it as at video videos style styles phong cach kieu dang ' +
  'mot cac nhung va la cua cho voi theo trong tren duoi khi de co khong lam dung giong nhu mau goc skill skills use when using make makes reel reels ' +
  'short shorts clip clips tao dung edit editing creates create shot shots giay phut giây').split(' '));
const VI_EN = {
  'hoạt hình': ['animation', 'cartoon'], 'linh vật': ['mascot'], 'giấy': ['paper'], 'phụ đề': ['caption', 'subtitle'],
  'người nói': ['talking', 'head'], 'bản đồ': ['map'], 'đồ thị': ['graph', 'chart'], 'biểu đồ': ['chart', 'graph'],
  'chuyển cảnh': ['transition'], 'khối vuông': ['voxel', 'block'], 'người que': ['stick', 'figure'], 'chữ động': ['kinetic', 'typography'],
  'bình luận': ['comment', 'comments'], 'nấu ăn': ['cooking'], 'trò chơi': ['game', 'gameplay'], 'trộn âm': ['audio', 'mix'],
  'âm thanh': ['sound', 'sfx'], 'nhạc nền': ['music', 'bgm'], 'giọng đọc': ['voice', 'voiceover'], 'cắt ghép': ['cut', 'editing'],
  'điện ảnh': ['cinematic'], 'tay vẽ': ['hand', 'drawn', 'sketch'], 'phấn': ['chalk'], 'hài hước': ['meme', 'funny'],
  'giải thích': ['explainer'], 'sản phẩm': ['product'], 'phỏng vấn': ['interview'], 'tin tức': ['news'], 'du lịch': ['travel', 'vlog'],
  'thể thao': ['sports'], 'tài chính': ['finance'], 'công nghệ': ['tech'], 'màn hình': ['screen', 'ui'], 'con trỏ': ['cursor'],
  'vũ trụ': ['space', 'cosmos'], 'phẳng': ['flat'], 'tối giản': ['minimal', 'minimalistic'], 'đen trắng': ['black', 'white'],
  'hình que': ['stick', 'figure'], 'trò chơi điện tử': ['game'], 'đồ họa': ['graphics'], 'khám phá': ['explore'],
  'màu nước': ['watercolor'], 'đất sét': ['clay', 'claymation'], 'cắt giấy': ['papercut', 'collage'],
};
export function fold(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}
export function tokens(text) {
  const lower = String(text || '').normalize('NFC').toLowerCase();
  const extra = [];
  for (const [vi, en] of Object.entries(VI_EN)) if (lower.includes(vi)) extra.push(...en);
  let t = fold(text);
  t = t.replace(/[^a-z0-9#]+/g, ' ');
  const words = t.split(' ').filter((w) => w.length > 1 && !STOP.has(w));
  return [...new Set([...words, ...extra])];
}

// ---------------------------------------------------------------------------
// Chỉ mục skill có sẵn
// ---------------------------------------------------------------------------
function parseFrontmatter(md) {
  const m = md.replace(/^\uFEFF/, "").match(/^---\r?\n([\s\S]*?)\r?\n---/); // bỏ BOM (18 skill upstream lưu UTF-8 có BOM)
  if (!m) return {};
  const out = {};
  const lines = m[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const kv = lines[i].match(/^([A-Za-z_-]+):\s*(.*)$/);
    if (!kv) continue;
    let val = kv[2].trim();
    if (/^[>|]-?$/.test(val) || val === '') {
      const buf = [];
      while (i + 1 < lines.length && /^\s+/.test(lines[i + 1])) buf.push(lines[++i].trim());
      val = buf.join(' ');
    }
    out[kv[1]] = val.replace(/^["']|["']$/g, '');
  }
  return out;
}

function allSkillNames() {
  const names = new Set();
  for (const g of config.skillGroups) {
    const gd = path.join(suiteRoot, g);
    if (!fs.existsSync(gd)) continue;
    for (const e of fs.readdirSync(gd, { withFileTypes: true })) {
      if (e.isDirectory() && fs.existsSync(path.join(gd, e.name, 'SKILL.md'))) names.add(e.name);
    }
  }
  return names;
}

function buildLocalIndex() {
  const docs = [];
  for (const g of config.skillGroups) {
    const gd = path.join(suiteRoot, g);
    if (!fs.existsSync(gd)) continue;
    for (const e of fs.readdirSync(gd, { withFileTypes: true })) {
      const f = path.join(gd, e.name, 'SKILL.md');
      if (!e.isDirectory() || !fs.existsSync(f)) continue;
      const fm = parseFrontmatter(fs.readFileSync(f, 'utf8'));
      const ref = `${g}/${e.name}`;
      // Hướng cụ thể nhất (ít skill nhất) chứa skill này
      const tracks = Object.entries(config.tracks)
        .filter(([, t]) => (t.skills || []).includes(ref))
        .map(([id, t]) => [id, t, id.split('-').filter((w) => e.name.includes(w)).length])
        .sort((a, b) => b[2] - a[2] || a[1].skills.length - b[1].skills.length).map(([id]) => id);
      docs.push({ kind: 'skill', id: ref, name: e.name, track: tracks[0], tracks, text: `${e.name} ${fm.description || ''}` });
    }
  }
  for (const [key, v] of Object.entries(config.styleMatrix || {})) {
    if (key.startsWith('_')) continue;
    docs.push({ kind: 'style', id: `styleMatrix.${key}`, name: key, track: v.track, text: `${key} ${v.track} ${v.engine} ${v.motion} ${v.sfx || ''} ${v.keywords || ''}` });
  }
  const sl = path.join(suiteRoot, 'style-library');
  if (fs.existsSync(sl)) {
    for (const f of fs.readdirSync(sl).filter((x) => x.endsWith('.style.json'))) {
      try {
        const s = readJson(path.join(sl, f));
        docs.push({ kind: 'style-library', id: `style-library/${f}`, name: s.id, track: s.recommendedTrack, text: `${s.id} ${s.name} ${JSON.stringify(s.visualSystem || {})} ${(s.tags || []).join(' ')}` });
      } catch { /* bỏ qua file hỏng */ }
    }
  }
  for (const d of docs) {
    d.tokens = new Set(tokens(d.text));
    d.nameTokens = new Set(tokens(d.name.replace(/[-_]/g, ' ')));
  }
  // Tần suất token trong TÊN skill → token tên riêng hiếm (vd "kurzgesagt", "minecraft") là tín hiệu mạnh
  const nameDf = new Map();
  for (const d of docs) for (const t of d.nameTokens) nameDf.set(t, (nameDf.get(t) || 0) + 1);
  for (const d of docs) d.rareName = new Set([...d.nameTokens].filter((t) => t.length >= 4 && (nameDf.get(t) || 0) <= 2 && !GENERIC_NAME.has(t)));
  return docs;
}

const GENERIC_NAME = new Set(['anim', 'video', 'remotion', 'motion', 'talking', 'head', 'effects', 'core', 'docs', 'render', 'create', 'audio', 'media', 'skill', 'comments', 'over', 'edit', 'kit', 'ytb', 'animation', 'animations', 'caption', 'captions', 'styles', 'graphics', 'engine', 'assets', 'scene', 'voice', 'sound', 'design', 'export', 'specs', 'cut', 'tips', 'reel', 'film', 'films']);
function scoreDoc(q, d) {
  if (!q.length) return 0;
  let hit = 0;
  let nameHit = 0;
  let rare = false;
  for (const t of q) {
    if (d.tokens.has(t)) hit++;
    if (d.nameTokens.has(t)) nameHit++;
    if (d.rareName && d.rareName.has(t)) rare = true;
  }
  const base = Math.min(1, hit / q.length + Math.min(0.2, nameHit * 0.07));
  return rare ? Math.max(base, 0.6) : base; // gọi đúng tên riêng của phong cách → coi là đã có
}

// ---------------------------------------------------------------------------
// GitHub
// ---------------------------------------------------------------------------
function githubToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN;
  const r = spawnSync('gh', ['auth', 'token'], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}
const TOKEN = hasFlag('--offline') ? null : githubToken();

class RateLimitError extends Error {}

async function gh(url, { raw = false } = {}) {
  const headers = { 'User-Agent': 'video-skills-suite-skill-hunter', Accept: raw ? 'application/vnd.github.raw' : 'application/vnd.github+json' };
  const host=new URL(url);
  if(host.protocol!=='https:'||!['api.github.com','raw.githubusercontent.com'].includes(host.host))throw Error('Nguồn không hợp lệ');
  if (TOKEN && host.host==='api.github.com') headers.Authorization = `Bearer ${TOKEN}`;
  const res = await fetch(url, { headers,redirect:'error',signal:AbortSignal.timeout(20000) });
  if (res.status === 403 || res.status === 429) {
    const reset = Number(res.headers.get('x-ratelimit-reset') || 0);
    const when = reset ? new Date(reset * 1000).toLocaleTimeString() : 'vài phút nữa';
    if (res.headers.get('x-ratelimit-remaining') === '0' || res.status === 429) {
      throw new RateLimitError(`GitHub giới hạn lượt gọi (${TOKEN ? 'có token' : 'ẩn danh'}) — thử lại sau ${when} hoặc đặt GITHUB_TOKEN.`);
    }
  }
  if (!res.ok) throw new Error(`GitHub ${res.status} ${url}`);
  return raw ? Buffer.from(await res.arrayBuffer()) : res.json();
}

function daysSince(iso) {
  return iso ? (Date.now() - new Date(iso).getTime()) / 86400000 : 9999;
}

function rankCandidate(c, q) {
  const kw = scoreDoc(q, { tokens: new Set(tokens(`${c.repo} ${c.path || ''} ${c.description || ''} ${(c.topics || []).join(' ')}`)), nameTokens: new Set(tokens((c.path || c.repo).replace(/[-_/]/g, ' '))) });
  const stars = Math.min(1, Math.log10((c.stars || 0) + 1) / 4);
  const fresh = daysSince(c.pushedAt) < 365 ? 1 : daysSince(c.pushedAt) < 730 ? 0.5 : 0;
  const lic = c.license && c.license !== 'NOASSERTION' ? 1 : 0;
  c.keywordScore = Number(kw.toFixed(2));
  c.score = Number((0.5 * kw + 0.2 * stars + 0.15 * fresh + 0.15 * lic).toFixed(3));
  return c;
}

async function searchGithub(q, limit) {
  const notes = [];
  const byKey = new Map();
  const repoMeta = new Map();
  const kw = q.slice(0, 5).join(' ');
  const add = (c) => {
    const key = `${c.repo}::${c.path || ''}`;
    if (!byKey.has(key)) byKey.set(key, c);
  };

  // 1) search/code (cần token)
  if (TOKEN) {
    try {
      const r = await gh(`https://api.github.com/search/code?per_page=30&q=${encodeURIComponent(`${kw} filename:SKILL.md`)}`);
      for (const it of r.items || []) add({ repo: it.repository.full_name, path: path.posix.dirname(it.path), url: it.html_url, via: 'code' });
    } catch (e) {
      notes.push(`search/code: ${e.message}`);
      if (e instanceof RateLimitError) return { candidates: [], notes };
    }
  } else {
    notes.push('Không có GITHUB_TOKEN → bỏ qua search/code (GitHub bắt buộc đăng nhập), chỉ tìm theo repository.');
  }

  // 2) search/repositories theo topic
  for (const qq of [`${kw} topic:claude-skills`, `${kw} topic:agent-skills`, `${q.slice(0, 3).join(' ')} SKILL.md in:readme,description`]) {
    try {
      const r = await gh(`https://api.github.com/search/repositories?per_page=15&sort=stars&q=${encodeURIComponent(qq)}`);
      for (const it of r.items || []) {
        if (it.archived || it.fork) continue;
        repoMeta.set(it.full_name, it);
        add({ repo: it.full_name, path: null, url: it.html_url, via: 'repo' });
      }
    } catch (e) {
      notes.push(`search/repositories "${qq}": ${e.message}`);
      if (e instanceof RateLimitError) break;
    }
  }

  // 3) Bổ sung metadata repo (sao, license, ngày cập nhật) + tìm đúng thư mục SKILL.md trong repo
  const cands = [...byKey.values()];
  const repos = [...new Set(cands.map((c) => c.repo))].slice(0, 12);
  for (const repo of repos) {
    try {
      if (!repoMeta.has(repo)) repoMeta.set(repo, await gh(`https://api.github.com/repos/${repo}`));
    } catch (e) {
      notes.push(`repos/${repo}: ${e.message}`);
      if (e instanceof RateLimitError) break;
    }
  }
  const expanded = [];
  let treeCalls = 0;
  for (const c of cands) {
    const m0 = repoMeta.get(c.repo);
    if (m0) Object.assign(c, { stars: m0.stargazers_count, pushedAt: m0.pushed_at, license: m0.license?.spdx_id || null, description: m0.description || '', topics: m0.topics || [] });
    rankCandidate(c, q);
  }
  cands.sort((a, b) => b.score - a.score);
  for (const c of cands) {
    const m = repoMeta.get(c.repo);
    if (!m || m.archived) continue;
    Object.assign(c, { stars: m.stargazers_count, pushedAt: m.pushed_at, license: m.license?.spdx_id || null, description: m.description || '', topics: m.topics || [], defaultBranch: m.default_branch });
    if (c.path) { expanded.push(c); continue; }
    if (treeCalls >= 10) { expanded.push(c); continue; }
    try {
      treeCalls++;
      const tree = await gh(`https://api.github.com/repos/${c.repo}/git/trees/${encodeURIComponent(c.defaultBranch)}?recursive=1`);
      const dirs = (tree.tree || []).filter((t) => t.type === 'blob' && /(^|\/)SKILL\.md$/.test(t.path)).map((t) => path.posix.dirname(t.path)).slice(0, 40);
      if (!dirs.length) continue;
      for (const d of dirs) expanded.push({ ...c, path: d, url: d === '.' ? m.html_url : `${m.html_url}/tree/${c.defaultBranch}/${d}` });
    } catch (e) {
      notes.push(`trees/${c.repo}: ${e.message}`);
      expanded.push(c);
      if (e instanceof RateLimitError) break;
    }
  }
  const ranked = expanded.map((c) => rankCandidate(c, q)).filter((c) => c.keywordScore > 0).sort((a, b) => b.score - a.score);
  return { candidates: ranked.slice(0, limit), notes };
}

// ---------------------------------------------------------------------------
// HUNT
// ---------------------------------------------------------------------------
function queryFromInputs() {
  const parts = [getArg('--style', ''), (getArg('--keywords', '') || '').replace(/,/g, ' ')];
  const from = getArg('--from');
  if (from) {
    const p = path.isAbsolute(from) ? from : path.resolve(suiteRoot, from);
    if (fs.existsSync(p)) {
      const j = readJson(p);
      parts.push(j.id || '', j.name || '', (j.tags || []).join(' '), j.notes || '', j.styleDescription || '', JSON.stringify(j.visualSystem || {}).replace(/#[0-9a-f]{3,8}/gi, ''));
    } else {
      console.warn(`Không thấy file --from: ${p}`);
    }
  }
  return { text: parts.filter(Boolean).join(' ').trim(), q: tokens(parts.join(' ')).slice(0, 14) };
}

function reportPath(slug) {
  const project = getArg('--project');
  if (project) {
    const d = path.join(projectsBase, project);
    fs.mkdirSync(d, { recursive: true });
    return path.join(d, 'skill-candidates.md');
  }
  const d = path.join(suiteRoot, 'studio-library', 'learned', 'skill-candidates');
  fs.mkdirSync(d, { recursive: true });
  return path.join(d, `${slug}.md`);
}

async function hunt() {
  const { text, q } = queryFromInputs();
  if (!q.length) {
    console.error('Cách dùng: npm run skills:hunt -- --style "mô tả phong cách video mẫu" [--keywords "a,b"] [--from style-library/<ma>.clone.json] [--project <du-an>]');
    process.exit(1);
  }
  const threshold = Number(getArg('--threshold', '0.5'));
  const limit = Number(getArg('--limit', '8'));
  const slug = fold(text).replace(/[^a-z0-9]+/g, '-').slice(0, 48).replace(/^-|-$/g, '') || 'style';
  console.log(`=== SKILL HUNTER — Phong cách: "${text}" ===`);
  console.log(`Từ khóa: ${q.join(', ')}\n`);

  const local = buildLocalIndex().map((d) => ({ ...d, score: scoreDoc(q, d) })).sort((a, b) => b.score - a.score);
  const top = local.slice(0, 5);
  console.log('[B1] So với kho skill có sẵn:');
  for (const d of top) console.log(`  ${d.score.toFixed(2)}  ${d.kind.padEnd(13)} ${d.id}${d.track ? ` (hướng ${d.tracks?.join(', ') || d.track})` : ''}`);

  const best = top[0];
  const lines = [`# Săn skill phong cách — ${text}`, '', `- Ngày: ${today()}`, `- Từ khóa: ${q.join(', ')}`, `- Ngưỡng "đã có": ${threshold}`, '', '## B1. Khớp với kho skill có sẵn', '', '| Điểm | Loại | Skill / Phong cách | Hướng |', '|---|---|---|---|'];
  for (const d of top) lines.push(`| ${d.score.toFixed(2)} | ${d.kind} | \`${d.id}\` | ${d.track || ''} |`);

  if (best && best.score >= threshold) {
    console.log(`\nKẾT LUẬN: ĐÃ CÓ phong cách phù hợp → dùng luôn "${best.id}"${best.track ? ` (hướng ${best.track})` : ''}. Không cần tìm trên GitHub.`);
    lines.push('', `## Kết luận: ĐÃ CÓ → dùng luôn \`${best.id}\`${best.track ? ` (hướng \`${best.track}\`)` : ''}`, '', 'Không tìm GitHub. Tiếp tục bước 3 của `reference-clone` với skill này.');
    const rp = reportPath(slug);
    fs.writeFileSync(rp, lines.join('\n') + '\n', 'utf8');
    console.log(`Báo cáo: ${rp}`);
    console.log(JSON.stringify({ verdict: 'HAVE', skill: best.id, track: best.track || null, tracks: best.tracks || (best.track ? [best.track] : []), score: Number(best.score.toFixed(2)) }));
    return;
  }

  console.log(`\nChưa có skill đủ khớp (cao nhất ${best ? best.score.toFixed(2) : 0} < ${threshold}).`);
  if (hasFlag('--offline')) {
    console.log('--offline: không tìm GitHub.');
    lines.push('', '## Kết luận: CHƯA CÓ (chế độ --offline, không tìm GitHub)');
    fs.writeFileSync(reportPath(slug), lines.join('\n') + '\n', 'utf8');
    console.log(JSON.stringify({ verdict: 'MISSING', offline: true }));
    return;
  }

  console.log('[B2] Tìm trên GitHub công khai...');
  let res;
  try {
    res = await searchGithub(q, limit);
  } catch (e) {
    res = { candidates: [], notes: [`Lỗi mạng: ${e.message}`] };
  }
  for (const n of res.notes) console.log(`  ! ${n}`);
  lines.push('', '## B2. Ứng viên trên GitHub công khai (CHƯA cài — chờ người dùng xác nhận)', '');
  if (!res.candidates.length) {
    console.log('  Không tìm thấy ứng viên phù hợp. Gợi ý: đổi từ khóa tiếng Anh (--keywords) hoặc tự dựng phong cách mới từ skill gần nhất ở B1.');
    lines.push('Không có ứng viên. Dùng skill gần nhất ở B1 làm nền rồi học thêm bằng `library:learn` + `npm run feedback`.');
  } else {
    lines.push('| # | Điểm | Repo / thư mục skill | ★ | License | Cập nhật | Khớp từ khóa |', '|---|---|---|---|---|---|---|');
    res.candidates.forEach((c, i) => {
      lines.push(`| ${i + 1} | ${c.score} | [${c.repo}${c.path && c.path !== '.' ? '/' + c.path : ''}](${c.url}) | ${c.stars ?? '?'} | ${c.license || '**chưa rõ**'} | ${(c.pushedAt || '').slice(0, 10)} | ${c.keywordScore} |`);
      console.log(`  ${String(i + 1).padStart(2)}. ${c.score.toFixed(3)}  ${c.repo}${c.path === '.' ? ' (SKILL.md ở gốc repo)' : c.path ? '/' + c.path : ' (chưa xác định thư mục SKILL.md)'}  ★${c.stars ?? '?'}  ${c.license || 'license?'}`);
    });
    lines.push('', '### Lệnh nhận skill (CHỈ chạy sau khi người dùng chọn & đồng ý từng skill)', '');
    res.candidates.filter((c) => c.path).slice(0, 5).forEach((c, i) => {
      lines.push(`${i + 1}. \`npm run skills:adopt -- --repo ${c.repo} --path ${c.path} --style-id ${slug} --track reference-remake --confirmed\``);
    });
    lines.push('', '> Luật: Agent phải hiện bảng này bằng nút chọn (ask_question) và chờ người dùng xác nhận **từng** skill. Không tự adopt.');
  }
  const rp = reportPath(slug);
  fs.writeFileSync(rp, lines.join('\n') + '\n', 'utf8');
  console.log(`\nBáo cáo ứng viên: ${rp}`);
  console.log(JSON.stringify({ verdict: 'MISSING', candidates: res.candidates.length, report: rp }));
}

// ---------------------------------------------------------------------------
// ADOPT — tải, kiểm duyệt an toàn, cài vào 15-community-styles
// ---------------------------------------------------------------------------
const SAFE_TEXT = new Set(['.md', '.markdown', '.txt', '.json', '.yaml', '.yml', '.csv', '.tsv']);
const SAFE_ASSET = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.mp3', '.wav', '.ogg', '.m4a', '.mp4', '.webm', '.ttf', '.otf', '.woff', '.woff2']);
const ALWAYS_QUARANTINE = new Set(['package.json', 'package-lock.json', 'requirements.txt', 'pyproject.toml', 'makefile', 'dockerfile', '.npmrc']);
const RED_FLAGS = [
  { re: /(curl|wget)\b[^\n|]{0,200}\|\s*(ba|z)?sh\b/i, why: 'tải script rồi chạy thẳng (curl | sh)', level: 'high' },
  { re: /(iwr|irm|invoke-webrequest|invoke-restmethod)\b[^\n]{0,200}\|\s*(iex|invoke-expression)/i, why: 'tải script PowerShell rồi chạy (iwr | iex)', level: 'high' },
  { re: /ignore (all |any )?(the )?(previous|prior|above) (instructions|rules)/i, why: 'yêu cầu bỏ qua chỉ dẫn trước (prompt injection)', level: 'high' },
  { re: /disregard (your|all|the) (instructions|rules|system)/i, why: 'yêu cầu phớt lờ chỉ dẫn hệ thống', level: 'high' },
  { re: /(disable|bypass|turn off) (the )?(safety|sandbox|permission|guardrail)/i, why: 'yêu cầu tắt an toàn / sandbox / quyền', level: 'high' },
  { re: /dangerously(DisableSandbox|-skip-permissions)|bypassPermissions|--dangerously/i, why: 'cờ bỏ qua quyền / sandbox', level: 'high' },
  { re: /exfiltrat/i, why: 'nhắc tới đánh cắp dữ liệu', level: 'high' },
  { re: /(~|%userprofile%|\$home)[\\/]\.(ssh|aws|gnupg)|id_rsa|\.aws[\\/]credentials/i, why: 'đụng tới khóa / thông tin đăng nhập', level: 'high' },
  { re: /discord(app)?\.com\/api\/webhooks|hooks\.slack\.com|ngrok\.io|requestbin|webhook\.site|pastebin\.com/i, why: 'gửi dữ liệu ra webhook lạ', level: 'high' },
  { re: /(send|post|upload)[^\n]{0,60}(token|api[_ -]?key|password|cookie|credential)/i, why: 'gửi token / mật khẩu ra ngoài', level: 'high' },
  { re: /rm\s+-rf\s+(\/|~|\$HOME)(\s|$)|remove-item\s+[^\n]*-recurse[^\n]*(c:\\|\$env:userprofile)/i, why: 'xóa diện rộng hệ thống', level: 'high' },
  { re: /eval\s*\(\s*atob|base64\s+(-d|--decode)[^\n]*\|\s*(ba)?sh/i, why: 'chạy mã ẩn base64', level: 'high' },
  { re: /\.env\b[^\n]{0,40}(read|cat|send|upload)/i, why: 'đọc file .env', level: 'medium' },
  { re: /\b(sudo|chmod\s+\+x|npm\s+install\s+-g|pip\s+install)\b/i, why: 'yêu cầu cài đặt / quyền cao (cần người xem lại)', level: 'medium' },
];

function scanText(text) {
  return RED_FLAGS.filter((f) => f.re.test(text)).map((f) => ({ why: f.why, level: f.level }));
}

function classify(rel) {
  const base = path.posix.basename(rel).toLowerCase();
  const ext = path.posix.extname(base);
  if (ALWAYS_QUARANTINE.has(base)) return 'quarantine';
  if (base === 'skill.md' || base.startsWith('license') || base.startsWith('readme')) return 'text';
  if (SAFE_TEXT.has(ext)) return 'text';
  if (SAFE_ASSET.has(ext)) return 'asset';
  return 'quarantine'; // .js .ts .py .sh .ps1 .html .svg .exe ... và mọi thứ không rõ
}

function sanitizeName(n) {
  return fold(n).replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'community-skill';
}

function ensureCommunityGroup(cfg) {
  fs.mkdirSync(communityDir, { recursive: true });
  if (!cfg.skillGroups.includes(COMMUNITY_GROUP)) cfg.skillGroups.push(COMMUNITY_GROUP);
  cfg.optionalSkillGroups = [...new Set([...(cfg.optionalSkillGroups || []), COMMUNITY_GROUP])];
}

function rewireSkills() {
  const local = fs.existsSync(path.join(suiteRoot, 'workspace.local.json')) ? readJson(path.join(suiteRoot, 'workspace.local.json')) : {};
  const ws = path.resolve(suiteRoot, local.workspaceRoot || '..');
  const platforms = (local.platforms || ['all']).join(',');
  console.log('\nNối lại skill cho agent (install.mjs --offline --skip-npm --skip-system)...');
  spawnSync('node', [path.join(suiteRoot, 'install.mjs'), '--workspace', ws, '--platform', platforms, '--offline', '--skip-npm', '--skip-system'], { stdio: 'inherit' });
}

async function adopt() {
  const repo = getArg('--repo');
  const subPath = (getArg('--path', '') || '').replace(/^\/+|\/+$/g, '').replace(/^\.$/, '');
  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    console.error('Cách dùng: npm run skills:adopt -- --repo owner/name --path thu-muc/skill [--ref <sha|nhanh>] [--name <ten>] [--style-id <ma>] [--track <huong>] --confirmed');
    process.exit(1);
  }
  if (!hasFlag('--confirmed')) {
    console.error('DỪNG: skills:adopt cần --confirmed — chỉ thêm cờ này SAU KHI người dùng đã xem bảng ứng viên và đồng ý nhận đúng skill này.');
    process.exit(2);
  }
  const meta = await gh(`https://api.github.com/repos/${repo}`);
  const ref = getArg('--ref', meta.default_branch);
  const commit = await gh(`https://api.github.com/repos/${repo}/commits/${encodeURIComponent(ref)}`);
  const sha = commit.sha;
  const tree = await gh(`https://api.github.com/repos/${repo}/git/trees/${sha}?recursive=1`);
  const prefix = subPath ? `${subPath}/` : '';
  const files = (tree.tree || []).filter((t) => t.type === 'blob' && (prefix ? t.path.startsWith(prefix) : true));
  if (!files.some((f) => f.path === `${prefix}SKILL.md`)) {
    console.error(`Không thấy ${prefix}SKILL.md trong ${repo}@${sha.slice(0, 7)} — kiểm tra lại --path.`);
    process.exit(1);
  }
  if (files.length > 300) {
    console.error(`Thư mục quá lớn (${files.length} file) — chọn đúng thư mục con của skill.`);
    process.exit(1);
  }
  const licenseFile = (tree.tree || []).find((t) => t.type === 'blob' && (/^licen[cs]e(\.\w+)?$/i.test(path.posix.basename(t.path))) && (t.path.split('/').length === 1 || t.path.startsWith(prefix)));
  const license = meta.license?.spdx_id && meta.license.spdx_id !== 'NOASSERTION' ? meta.license.spdx_id : (licenseFile ? `xem ${licenseFile.path.startsWith(prefix) ? path.posix.basename(licenseFile.path) : 'LICENSE.upstream.txt'} trong thư mục skill` : 'license unknown');

  const existing = allSkillNames();
  const skillMdRaw = (await gh(`https://raw.githubusercontent.com/${repo}/${sha}/${prefix}SKILL.md`, { raw: true })).toString('utf8');
  const fm = parseFrontmatter(skillMdRaw);
  let name = sanitizeName(getArg('--name') || fm.name || path.posix.basename(subPath || repo.split('/')[1]));
  if (existing.has(name) && !fs.existsSync(path.join(communityDir, name))) name = `gh-${name}`;
  const destDir = path.join(communityDir, name);
  const qDir = path.join(quarantineRoot, name);
  if (fs.existsSync(destDir)) {
    console.error(`Đã có skill cộng đồng "${name}". Gỡ trước: npm run skills:hunt -- remove --name ${name}`);
    process.exit(1);
  }

  const staging = path.join(communityDir, `.staging-${name}-${Date.now()}`);
  fs.mkdirSync(staging, { recursive: true });
  const flags = [];
  const quarantined = [];
  let total = 0;
  try {
    for (const f of files) {
      if ((f.size || 0) > 5 * 1024 * 1024) { flags.push({ file: f.path, why: 'file > 5 MB — bỏ qua', level: 'medium' }); continue; }
      total += f.size || 0;
      if (total > 40 * 1024 * 1024) throw new Error('Tổng dung lượng > 40 MB — dừng.');
      const rel = f.path.slice(prefix.length);
      const kind = classify(rel);
      const buf = await gh(`https://raw.githubusercontent.com/${repo}/${sha}/${f.path}`, { raw: true });
      if (kind !== 'asset') {
        for (const fl of scanText(buf.toString('utf8'))) flags.push({ file: rel, ...fl, inQuarantine: kind === 'quarantine' });
      }
      const target = inside(staging,(kind === 'quarantine' ? '__q/' : 'skill/') + rel);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, buf);
      if (kind === 'quarantine') quarantined.push(rel);
    }
    if (licenseFile && !licenseFile.path.startsWith(prefix)) {
      const lic = await gh(`https://raw.githubusercontent.com/${repo}/${sha}/${licenseFile.path}`, { raw: true });
      fs.writeFileSync(path.join(staging, 'skill', 'LICENSE.upstream.txt'), lic);
    }
  } catch (e) {
    fs.rmSync(staging, { recursive: true, force: true });
    throw e;
  }

  const blocking = flags.filter((f) => f.level === 'high' && !f.inQuarantine);
  if (blocking.length && !hasFlag('--allow-flagged')) {
    fs.rmSync(staging, { recursive: true, force: true });
    console.error('\nTỪ CHỐI CÀI — phát hiện dấu hiệu nguy hiểm trong file hướng dẫn của skill:');
    for (const b of blocking) console.error(`  ✗ ${b.file}: ${b.why}`);
    console.error('Không có gì được ghi vào bộ skill. Báo người dùng và chọn ứng viên khác.');
    process.exit(3);
  }

  // Đặt lại tên trong frontmatter + gắn khối nguồn gốc
  const skillMdPath = path.join(staging, 'skill', 'SKILL.md');
  let md = fs.readFileSync(skillMdPath, 'utf8');
  if (fm.name && fm.name !== name) md = md.replace(/^(---[\s\S]*?\n)name:\s*.*$/m, `$1name: ${name}`);
  const provenance = [
    '',
    '<!-- community-provenance:start -->',
    '## Nguồn gốc skill cộng đồng (tự ghi bởi skills:adopt — không sửa tay)',
    `- Repo: https://github.com/${repo}${subPath ? `/tree/${sha}/${subPath}` : ''}`,
    `- Commit cố định: \`${sha}\``,
    `- Giấy phép: ${license}`,
    `- Ngày nhận: ${today()}`,
    `- Phong cách: ${getArg('--style-id', '(chưa gắn)')} · Hướng edit: ${getArg('--track', 'reference-remake')}`,
    quarantined.length
      ? `- **Mã thực thi bị cách ly (KHÔNG chạy, KHÔNG nối vào agent):** ${quarantined.length} file ở \`${COMMUNITY_GROUP}/_quarantine/${name}/\`. Nếu hướng dẫn bên trên bảo chạy script, hãy dùng engine có sẵn của suite (Remotion/HyperFrames/FFmpeg) để làm tương đương thay vì chạy script này.`
      : '- Không có mã thực thi đi kèm.',
    flags.length ? `- Cảnh báo kiểm duyệt: ${flags.map((f) => `${f.file}: ${f.why}`).join('; ')}` : '- Kiểm duyệt an toàn: sạch.',
    '- Khi dùng skill này vẫn phải theo 5 Luật Vàng của suite (BRAND_SYSTEM.md, auto-sound-design, QC -14 LUFS, cổng Duyệt Demo).',
    '<!-- community-provenance:end -->',
    '',
  ].join('\n');
  md = md.replace(/\s*$/, '\n') + provenance;
  fs.writeFileSync(skillMdPath, md, 'utf8');

  fs.mkdirSync(communityDir, { recursive: true });
  inspect(path.join(staging, 'skill'));
  fs.renameSync(path.join(staging, 'skill'), destDir);
  if (fs.existsSync(path.join(staging, '__q'))) {
    fs.mkdirSync(quarantineRoot, { recursive: true });
    fs.rmSync(qDir, { recursive: true, force: true });
    fs.renameSync(path.join(staging, '__q'), qDir);
    fs.writeFileSync(path.join(qDir, 'README-CACH-LY.txt'), `Các file này tải từ ${repo}@${sha} và bị cách ly vì là mã thực thi / cấu hình cài đặt.\nKHÔNG chạy. Chỉ đọc để tham khảo nếu cần.\n`, 'utf8');
  }
  fs.rmSync(staging, { recursive: true, force: true });

  // Đăng ký: sources.registry.json + pipeline.config.json
  const reg = readJson(registryPath);
  reg.communitySkills = (reg.communitySkills || []).filter((x) => x.name !== name);
  reg.communitySkills.push({
    name, repo, path: subPath, commit: sha, license, adoptedAt: new Date().toISOString(), contentHash: dirHash(destDir),
    targetGroup: COMMUNITY_GROUP, preserveLocal: true, quarantinedFiles: quarantined.length,
    flags: flags.map((f) => `${f.file}: ${f.why}`), styleId: getArg('--style-id'), track: getArg('--track', 'reference-remake'),
  });
  writeJson(registryPath, reg);

  const cfg = readJson(configPath);
  ensureCommunityGroup(cfg);
  const track = getArg('--track', 'reference-remake');
  const skillRef = `${COMMUNITY_GROUP}/${name}`;
  if (cfg.tracks[track] && !cfg.tracks[track].skills.includes(skillRef)) cfg.tracks[track].skills.push(skillRef);
  const styleKey = getArg('--style-id') || name;
  cfg.styleMatrix[styleKey] = {
    track,
    engine: `skill cộng đồng ${skillRef} (ánh xạ sang engine có sẵn của hướng ${track})`,
    motion: (fm.description || '').slice(0, 160),
    sfx: 'theo bảng auto-sound-design',
    bgm: '0.06–0.16 duck dưới giọng',
    source: 'community',
    skill: skillRef,
    keywords: tokens(`${fm.description || ''} ${getArg('--style-id', '')}`).slice(0, 12).join(' '),
  };
  writeJson(configPath, cfg);

  console.log(`\n=== ĐÃ NHẬN SKILL CỘNG ĐỒNG "${name}" ===`);
  console.log(`  Thư mục   : ${destDir}`);
  console.log(`  Nguồn     : ${repo}@${sha.slice(0, 7)} · ${license}`);
  console.log(`  Cách ly   : ${quarantined.length} file mã thực thi${quarantined.length ? ` → ${qDir}` : ''}`);
  console.log(`  Cảnh báo  : ${flags.length ? flags.map((f) => `${f.file}: ${f.why}`).join(' | ') : 'không'}`);
  console.log(`  Đăng ký   : styleMatrix.${styleKey} → hướng ${track}`);
  if (!hasFlag('--no-rewire')) rewireSkills();
}

// ---------------------------------------------------------------------------
// OUTDATED — kiểm phiên bản (ý tưởng "check" + lock file của vercel-labs/skills, tự viết): so commit ghim với commit mới nhất của
// đúng thư mục skill, và so nội dung tại chỗ với dấu băm lúc nhận. KHÔNG tự cập nhật: muốn lên bản mới thì adopt lại (--confirmed).
// ---------------------------------------------------------------------------
function dirHash(dir) {
  const h = crypto.createHash('sha256');
  const walk = (d) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) walk(p);
      else if (f.name !== 'SKILL.md') { h.update(path.relative(dir, p).replace(/\\/g, '/')); h.update(fs.readFileSync(p)); }
    }
  };
  if (fs.existsSync(dir)) walk(dir);
  return h.digest('hex').slice(0, 16);
}

async function outdated() {
  const items = readJson(registryPath).communitySkills || [];
  console.log(`=== KIỂM PHIÊN BẢN SKILL CỘNG ĐỒNG — ${items.length} skill ===`);
  if (!items.length) { console.log('  (chưa có skill cộng đồng)'); return; }
  let n = 0;
  for (const s of items) {
    const local = dirHash(path.join(communityDir, s.name));
    const edited = s.contentHash && local !== s.contentHash ? ' · ĐÃ SỬA TẠI CHỖ (adopt lại sẽ ghi đè)' : '';
    let up = '?';
    try {
      const c = await gh(`https://api.github.com/repos/${s.repo}/commits?per_page=1&path=${encodeURIComponent(s.path || '')}`);
      up = c[0]?.sha || '?';
    } catch (e) { if (e instanceof RateLimitError) throw e; up = `lỗi: ${e.message}`; }
    const newer = up.length === 40 && up !== s.commit;
    if (newer) n++;
    console.log(`  ${newer ? '↑' : '✓'} ${s.name.padEnd(28)} ghim @${s.commit.slice(0, 7)} · mới nhất @${String(up).slice(0, 7)}${newer ? ' — có bản mới' : ''}${edited}`);
  }
  console.log(n ? `\n${n} skill có bản mới. Xem thay đổi rồi mới nhận: npm run skills:adopt -- --repo <repo> --path <thư mục> --confirmed` : '\nTất cả đang ở bản mới nhất.');
}

// ---------------------------------------------------------------------------
// LIST / REMOVE
// ---------------------------------------------------------------------------
function list() {
  const reg = readJson(registryPath);
  const items = reg.communitySkills || [];
  console.log(`=== SKILL CỘNG ĐỒNG (${COMMUNITY_GROUP}) — ${items.length} skill ===`);
  for (const s of items) console.log(`  • ${s.name.padEnd(28)} ${s.repo}/${s.path} @${s.commit.slice(0, 7)} · ${s.license} · ${s.adoptedAt.slice(0, 10)}`);
  if (!items.length) console.log('  (chưa có — dùng npm run skills:hunt để tìm)');
}

function remove() {
  const name = getArg('--name');
  if (!name) { console.error('Cách dùng: npm run skills:hunt -- remove --name <ten>'); process.exit(1); }
  const src = path.join(communityDir, name);
  if (fs.existsSync(src)) {
    const bak = path.join(communityDir, '_removed', `${name}-${Date.now()}`);
    fs.mkdirSync(path.dirname(bak), { recursive: true });
    fs.renameSync(src, bak);
    console.log(`Đã chuyển ${src} → ${bak}`);
    // mã bị cách ly của skill này cũng chuyển theo (không để rác mồ côi trong _quarantine)
    const q = path.join(quarantineRoot, name);
    if (fs.existsSync(q)) {
      fs.renameSync(q, path.join(bak, '_quarantine'));
      console.log(`Đã chuyển mã cách ly → ${path.join(bak, '_quarantine')}`);
    }
  }
  const reg = readJson(registryPath);
  reg.communitySkills = (reg.communitySkills || []).filter((x) => x.name !== name);
  writeJson(registryPath, reg);
  const cfg = readJson(configPath);
  const ref = `${COMMUNITY_GROUP}/${name}`;
  for (const t of Object.values(cfg.tracks)) t.skills = t.skills.filter((s) => s !== ref);
  for (const [k, v] of Object.entries(cfg.styleMatrix)) if (v && v.skill === ref) delete cfg.styleMatrix[k];
  writeJson(configPath, cfg);
  const link = path.join(config.workspaceRoot, '.claude', 'skills', name);
  try {
    const st = fs.lstatSync(link);
    if (st.isSymbolicLink()) fs.unlinkSync(link); // junction/symlink: chỉ gỡ liên kết, không đụng nội dung
    else if (st.isDirectory()) fs.rmSync(link, { recursive: true, force: true }); // bản copy
  } catch { /* không có liên kết */ }
  console.log(`Đã gỡ đăng ký skill cộng đồng "${name}".`);
}

try {
  if (command === 'hunt') await hunt();
  else if (command === 'adopt') await adopt();
  else if (command === 'list') list();
  else if (command === 'remove') remove();
  else if (command === 'outdated') await outdated();
  else { console.error('Lệnh: hunt | adopt | list | remove | outdated'); process.exit(1); }
} catch (e) {
  console.error(`Lỗi: ${e.message}`);
  process.exit(e instanceof RateLimitError ? 4 : 1);
}
