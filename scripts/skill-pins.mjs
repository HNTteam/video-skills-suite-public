#!/usr/bin/env node
/**
 * Skill bên thứ ba có link GitHub: xem ghim hiện tại, báo khi repo gốc có bản mới, và (chủ bộ) dời ghim.
 *
 *   npm run pins                    # bảng: link, giấy phép, commit ghim, chỗ cài; có bản mới hơn không
 *   npm run pins -- --offline       # chỉ in bảng, không lên mạng
 *   npm run pins:bump [-- --only <id>] [--dry-run]
 *       Chủ bộ dùng trước khi phát hành: với gói tải-theo-ghim (pinned-skills.json), tải commit mới nhất
 *       của repo gốc vào thư mục tạm, kiểm (đủ thư mục khai, SKILL.md có name/description, không có dấu hiệu
 *       nguy hiểm trong file hướng dẫn), đạt thì ghi commit mới vào pinned-skills.json rồi tải lại vào bộ.
 *       Không đạt thì giữ ghim cũ và in lý do. Không chạy file nào tải về.
 *       Skill nằm sẵn trong kho (sources.registry.json › skillsUpstream) được kéo bằng npm run skills:sync
 *       do chủ bộ tự chạy và rà; lệnh này chỉ báo chúng có bản mới hay không.
 *
 * Máy người dùng: bộ cài chỉ dùng đúng ghim đi kèm bộ (đã rà); --sync mới kéo bản mới nhất chưa rà.
 */
import { openSource,materialize,inspect,validateRegistry,validatePacks,inside } from './lib/safe-github.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const cmd = args[0] && !args[0].startsWith('--') ? args[0] : 'list';
const offline = args.includes('--offline');
const dry = args.includes('--dry-run');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const quiet = args.includes('--quiet');
const readJson = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch { return d; } };
const pinnedFile = path.join(root, 'pinned-skills.json');
const pinned = readJson(pinnedFile, { packs: [] });
const registry = readJson(path.join(root, 'sources.registry.json'), { skillsUpstream: [] });
validateRegistry(registry.skillsUpstream);
validatePacks(pinned.packs);
const localLock=readJson(path.join(root,'upstream.lock.json'),{}).skillsUpstream||{};
const ownerRepo = (u) => (u || '').replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/$/, '');
const UA = { 'User-Agent': 'video-skills-suite', Accept: 'application/vnd.github+json' };

// Mỗi nguồn: id, link, giấy phép, commit ghim, nhánh, đường dẫn trong repo (để hỏi commit mới nhất chạm vào đó), chỗ cài.
const pinnedIds = new Set(pinned.packs.map((p) => p.id));
const sources = [
  ...pinned.packs.map((p) => ({
    id: p.id, kind: 'tải theo ghim', repo: p.repo, url: p.url || `https://github.com/${p.repo}`, license: p.license || '?',
    commit: p.commit, branch: p.branch || 'main', paths: p.copy.map((c) => c.from), installTo: [...new Set(p.copy.map((c) => c.to.split('/')[0]))].map((g) => `${g}/ (${p.copy.filter((c) => c.to.startsWith(`${g}/`)).length} mục)`),
  })),
  ...registry.skillsUpstream.filter((s) => !pinnedIds.has(s.id)).map((s) => ({
    id: s.id, kind: 'có sẵn trong kho', repo: ownerRepo(s.repo), url: s.repo, license: s.license || '?',
    commit: localLock[s.id]?.commit || s.pinnedCommit || null, branch: s.branch || 'main', paths: s.syncRules.map((r) => r.sourceSubdir).filter(Boolean),
    installTo: [s.targetGroup],
  })),
];

async function gh(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(url, { headers: UA, redirect:'error', signal: ctl.signal });
    if (r.status === 403 || r.status === 429) throw new Error('GitHub giới hạn lượt hỏi (không đăng nhập: 60 lượt/giờ) — thử lại sau');
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}
// Commit mới nhất trên nhánh có chạm vào ít nhất một đường dẫn của nguồn.
async function latestFor(src) {
  let best = null;
  for (const p of [...new Set(src.paths.map((x) => x.split('/').slice(0, 2).join('/')))]) {
    const list = await gh(`https://api.github.com/repos/${src.repo}/commits?sha=${encodeURIComponent(src.branch)}&path=${encodeURIComponent(p)}&per_page=1`);
    const c = list[0];
    if (c && (!best || c.commit.committer.date > best.date)) best = { sha: c.sha, date: c.commit.committer.date };
  }
  return best;
}
async function aheadOf(src, newer) {
  if (!src.commit) return null;
  const cmp = await gh(`https://api.github.com/repos/${src.repo}/compare/${src.commit}...${newer}`);
  return cmp.status; // ahead | identical | behind | diverged
}

async function list() {
  let newer = 0, failed = 0;
  const rows = [];
  for (const s of sources) {
    const row = { ...s, state: offline ? '—' : '' };
    if (!offline) {
      try {
        const l = await latestFor(s);
        if (!l) row.state = 'không thấy đường dẫn trên nhánh';
        else if (!s.commit) row.state = `mới nhất ${l.sha.slice(0, 7)} (${l.date.slice(0, 10)}); chưa ghi ghim`;
        else if (l.sha === s.commit) row.state = 'đang là bản mới nhất';
        else {
          const st = await aheadOf(s, l.sha);
          if (st === 'ahead') { row.state = `CÓ BẢN MỚI ${l.sha.slice(0, 7)} (${l.date.slice(0, 10)})`; newer += 1; row.latest = l.sha; }
          else row.state = st === 'identical' || st === 'behind' ? 'đang là bản mới nhất' : `khác nhánh (${st})`;
        }
      } catch (e) { row.state = `không hỏi được: ${e.message}`; failed += 1; }
    }
    rows.push(row);
  }
  if (!quiet) {
    console.log('Skill bên thứ ba (link · giấy phép · commit ghim · chỗ cài · tình trạng):');
    for (const r of rows) console.log(`  ${r.id.padEnd(24)} ${r.url}\n  ${''.padEnd(24)} ${r.license} · ${r.commit ? r.commit.slice(0, 7) : 'chưa ghim'} · ${r.kind} → ${r.installTo.join(', ')} · ${r.state}`);
  }
  if (newer) console.log(`  ${newer} skill bên thứ ba có bản mới hơn ghim. Máy này vẫn dùng bản ghim đã rà; bản mới phải được rà trước khi dời ghim. Chủ bộ dời ghim: npm run pins:bump`);
  else if (!offline && !failed && quiet) console.log('  OK  skill bên thứ ba: ghim đang là bản mới nhất');
  return rows;
}

// ---- dời ghim (chủ bộ) ----
const DANGER = [
  /curl[^\n|]*\|\s*(ba|z)?sh/i, /\b(iwr|irm|invoke-webrequest|invoke-restmethod)\b[^\n]*\|\s*iex/i,
  /ignore (all )?(previous|prior) instructions/i, /disable[^\n]{0,30}(sandbox|permission|safety)/i,
  /--dangerously-skip-permissions/i, /~\/\.ssh|\.aws\/credentials|id_rsa/i, /rm\s+-rf\s+\/(\s|$)/,
  /(discord(app)?\.com\/api\/webhooks|hooks\.slack\.com)/i,
];
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
async function bump() {
  const rows = await list();
  const todo = rows.filter((r) => r.kind === 'tải theo ghim' && r.latest && (!only || r.id === only));
  const vendored = rows.filter((r) => r.kind === 'có sẵn trong kho' && /CÓ BẢN MỚI/.test(r.state));
  if (vendored.length) console.log(`\nCó sẵn trong kho, có bản mới: ${vendored.map((r) => r.id).join(', ')} — chủ bộ kéo bằng npm run skills:sync rồi rà và chạy test.`);
  if (!todo.length) { console.log('\nKhông có gói tải-theo-ghim nào cần dời.'); return 0; }
  let moved = 0;
  for (const r of todo) {
    const pack = pinned.packs.find((p) => p.id === r.id);
    console.log(`\n=== ${pack.id}: ${pack.commit.slice(0, 7)} -> ${r.latest.slice(0, 7)}`);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `vss-bump-${pack.id}-`));
    try {
      const repo=path.join(tmp,'source'),out=path.join(tmp,'package');
      openSource(repo,'https://github.com/'+pack.repo+'.git',r.latest);
      materialize(repo,r.latest,pack.copy.map(c=>c.from));
      for(const c of pack.copy)fs.cpSync(inside(repo,c.from),inside(out,c.from),{recursive:true});
      inspect(out);
      const problems = [];
      for (const c of pack.copy) {
        const src = path.resolve(out, c.from);
        if (!fs.existsSync(src)) { problems.push(`thiếu ${c.from}`); continue; }
        if (!fs.statSync(src).isDirectory()) continue;
        const sk = path.join(src, 'SKILL.md');
        if (!fs.existsSync(sk)) problems.push(`${c.from}: không có SKILL.md`);
        else if (!/^---[\s\S]*?\bname:\s*\S[\s\S]*?\bdescription:\s*\S[\s\S]*?---/m.test(fs.readFileSync(sk, 'utf8'))) problems.push(`${c.from}: SKILL.md thiếu name/description`);
        for (const f of walk(src).filter((f) => /\.(md|txt|json|ya?ml)$/i.test(f))) {
          const text = fs.readFileSync(f, 'utf8');
          const hit = DANGER.find((re) => re.test(text));
          if (hit) problems.push(`${path.relative(out, f)}: dấu hiệu nguy hiểm ${hit}`);
        }
      }
      if (problems.length) { console.log(`  GIỮ GHIM CŨ — chưa đạt:\n    ${problems.join('\n    ')}`); continue; }
      console.log(`  ĐẠT: ${pack.copy.length} mục có đủ, SKILL.md hợp lệ, không có dấu hiệu nguy hiểm.`);
      if (dry) { console.log('  (--dry-run: không ghi)'); continue; }
      if(!only || !args.includes('--reviewed-commit') || args[args.indexOf('--reviewed-commit')+1]!==r.latest) {
        console.log('  Giữ ghim. Rà thay đổi trước khi chỉ định --reviewed-commit '+r.latest);
        continue;
      }
      pack.commit = r.latest;
      moved += 1;
    } catch (e) { console.log(`  GIỮ GHIM CŨ — ${e.message}`); }
    finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  if (moved) {
    fs.writeFileSync(pinnedFile, JSON.stringify(pinned, null, 2) + '\n', 'utf8');
    console.log(`\nĐã dời ${moved} ghim trong pinned-skills.json. Tải lại vào bộ và kiểm:`);
    const f = spawnSync(process.execPath, [path.join(root, 'scripts', 'fetch-pinned-skills.mjs')], { stdio: 'inherit' });
    const d = spawnSync(process.execPath, [path.join(root, 'scripts', 'doctor.mjs')], { stdio: 'inherit' });
    if (f.status !== 0 || d.status !== 0) { console.log('  Có lỗi ở trên: xem lại trước khi phát hành (git diff pinned-skills.json để trả lại).'); return 1; }
  }
  return 0;
}

const code = cmd === 'bump' ? await bump() : (await list(), 0);
process.exitCode = code;
