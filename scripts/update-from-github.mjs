#!/usr/bin/env node
/**
 * Cập nhật 1 lệnh cho MÁY KHÁC: kéo bản mới của bộ Edit + bộ Content từ GitHub (gồm phần tự học của máy chính),
 * gộp với phần tự học riêng của máy này, rồi chạy lại bộ cài.
 *
 *   cap-nhat.cmd                     (Windows, nhấp đúp được): cập nhật bộ Edit rồi bộ Content
 *   npm run update                   chỉ bộ Edit (= --only-self)
 *   node scripts/update-from-github.mjs [--content "<thư mục bộ Content>"] [--only-self] [--only-content "<dir>"] [--skip-install]
 *
 * Hai bộ gọi nhau đúng một lần mỗi bộ:
 *   - Biến môi trường SUITE_UPDATE_RUNNING=1 (bộ Content đang cập nhật và gọi sang đây): chỉ cập nhật bộ Edit,
 *     để thư mục Content hoàn toàn cho bên gọi (không pull, không gộp, không chạy bộ cài, không gọi updater của nó).
 *   - Bộ Edit cập nhật bộ Content: có <Content>/scripts/update.mjs thì chạy `node scripts/update.mjs --only-self`
 *     kèm SUITE_UPDATE_RUNNING=1; không có thì làm các bước cũ (pull + gộp luật tự học + install.mjs --offline).
 *
 * An toàn: chỉ fast-forward; file skill máy này tự đổi được cất bằng `git stash` (không xoá);
 * file trùng tên với file mới được chép vào _cap-nhat-sao-luu/ trước khi ghi đè.
 */
import {approvedOrigin,fetchMain,scanRevision} from './lib/safe-github.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const editRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argvAll = process.argv.slice(2);
// Cờ sau `--` chuyển nguyên cho bộ cài của bộ Edit khi chạy lại (setup.mjs dùng để bộ cài chỉ chạy MỘT lần).
const dd = argvAll.indexOf('--');
const args = dd === -1 ? argvAll : argvAll.slice(0, dd);
const editInstallExtra = dd === -1 ? [] : argvAll.slice(dd + 1);
const argOf = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : null);
const readJson = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch { return d; } };

const calledByContent = process.env.SUITE_UPDATE_RUNNING === '1';
const onlySelf = args.includes('--only-self') || calledByContent;
const onlyContent = argOf('--only-content');

function findContent() {
  const given = onlyContent || argOf('--content');
  if (given) return path.resolve(given);
  const parent = path.dirname(editRoot);
  return fs.readdirSync(parent, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => path.join(parent, d.name))
    .find((d) => readJson(path.join(d, 'package.json'))?.name === 'hct-content-creator-suite') || null;
}

function git(dir, ...a) {
  const r = spawnSync('git', ['-c', 'core.quotepath=off', '-C', dir, ...a], { encoding: 'utf8', stdio: ['inherit', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || r.error?.message || '').trim() };
}

// ---- Phần tự học bộ Edit: gộp theo id (bài học) và theo mẫu + video (catalog) ----
const editFiles = ['studio-library/learned/lessons.json', 'studio-library/learned/catalog.json'].map((f) => path.join(editRoot, f));
function mergeEdit([oldLessons, oldCatalog]) {
  let added = 0;
  const db = readJson(editFiles[0]);
  if (db && oldLessons?.lessons) {
    const byId = new Map(db.lessons.map((l) => [l.id, l]));
    let changed = false;
    for (const mine of oldLessons.lessons) {
      const theirs = byId.get(mine.id);
      if (!theirs) { db.lessons.push(mine); added += 1; changed = true; }
      else if (mine.hits > theirs.hits) { Object.assign(theirs, mine); changed = true; }
    }
    if (changed) {
      fs.writeFileSync(editFiles[0], JSON.stringify(db, null, 2) + '\n', 'utf8');
      const r = spawnSync(process.execPath, [path.join(editRoot, 'scripts', 'feedback-learn.mjs'), 'reapply'], { cwd: editRoot, encoding: 'utf8' });
      if (r.status !== 0) throw new Error(`feedback:reapply lỗi: ${r.stderr}`);
    }
  }
  const cat = readJson(editFiles[1]);
  if (cat?.items && oldCatalog?.items) {
    const key = (i) => `${i.styleId}|${i.sourceVideo}`;
    const have = new Set(cat.items.map(key));
    const extra = oldCatalog.items.filter((i) => !have.has(key(i)));
    if (extra.length) { cat.items.push(...extra); added += extra.length; fs.writeFileSync(editFiles[1], JSON.stringify(cat, null, 2) + '\n', 'utf8'); }
  }
  return added;
}

// ---- Số đo/phong cách máy này tự học (file có trong kho): giữ bản của máy nếu GitHub không đổi file đó;
// GitHub cũng đổi thì phong cách (*.style.json) được gộp danh sách video mẫu, file khác lấy bản mới và
// chép bản của máy vào _cap-nhat-sao-luu/. lessons.json + catalog.json gộp riêng ở mergeEdit.
const LEARN_DIRS = ['style-library/', 'studio-library/learned/'];
const SKIP_LEARN = new Set(['studio-library/learned/lessons.json', 'studio-library/learned/catalog.json']);
function captureLearned(dir) {
  const out = new Map();
  const changed = git(dir, 'diff', '--name-only', 'HEAD', '--', ...LEARN_DIRS).out.split('\n').filter(Boolean);
  for (const f of changed) {
    if (SKIP_LEARN.has(f)) continue;
    const p = path.join(dir, f);
    if (fs.existsSync(p)) out.set(f, fs.readFileSync(p));
  }
  return out;
}
function restoreLearned(dir, saved, head, remote, backup) {
  if (!saved.size) return { kept: 0, merged: 0, backed: 0 };
  const theirs = new Set(git(dir, 'diff', '--name-only', head, remote, '--', ...LEARN_DIRS).out.split('\n').filter(Boolean));
  let kept = 0, merged = 0, backed = 0;
  for (const [f, buf] of saved) {
    const p = path.join(dir, f);
    if (!theirs.has(f)) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, buf); kept += 1; continue; }
    if (f.endsWith('.style.json') && fs.existsSync(p)) {
      try {
        const up = JSON.parse(fs.readFileSync(p, 'utf8'));
        const mine = JSON.parse(buf.toString('utf8'));
        const key = (r) => r.sourceVideo || JSON.stringify(r);
        const have = new Set((up.references || []).map(key));
        const extra = (mine.references || []).filter((r) => !have.has(key(r)));
        if (extra.length) { up.references = [...(up.references || []), ...extra]; fs.writeFileSync(p, JSON.stringify(up, null, 2) + '\n', 'utf8'); merged += 1; }
      } catch { /* không đọc được thì chỉ sao lưu */ }
    }
    const b = path.join(backup, 'tu-hoc-may-nay', f);
    fs.mkdirSync(path.dirname(b), { recursive: true });
    fs.writeFileSync(b, buf);
    backed += 1;
  }
  return { kept, merged, backed };
}

// ---- Phần tự học bộ Content: các dòng luật giữa 2 marker trong SKILL.md, gộp theo key ----
const BLOCK = /<!-- lessons:start -->[\s\S]*?<!-- lessons:end -->/;
const keyOf = (line) => line.match(/_\(key ([^;]+);/)?.[1];
const ruleLines = (text) => (text.match(BLOCK)?.[0] || '').split(/\r?\n/).filter((l) => keyOf(l));
function readContentRules(dir) {
  const out = new Map();
  for (const group of fs.readdirSync(dir).filter((n) => /^\d\d-/.test(n))) {
    for (const skill of fs.readdirSync(path.join(dir, group))) {
      const f = path.join(dir, group, skill, 'SKILL.md');
      if (!fs.existsSync(f)) continue;
      const lines = ruleLines(fs.readFileSync(f, 'utf8'));
      if (lines.length) out.set(f, lines);
    }
  }
  return out;
}
function mergeContent(old) {
  const added = new Set();
  for (const [f, lines] of old) {
    if (!fs.existsSync(f)) continue;
    const text = fs.readFileSync(f, 'utf8');
    if (!BLOCK.test(text)) continue;
    const have = new Set(ruleLines(text).map(keyOf));
    const extra = lines.filter((l) => !have.has(keyOf(l)));
    if (!extra.length) continue;
    extra.forEach((l) => added.add(keyOf(l)));
    fs.writeFileSync(f, text.replace(BLOCK, (b) => b.replace(/^_Chưa có\._\r?\n/m, '').replace('<!-- lessons:end -->', () => `${extra.join('\n')}\n<!-- lessons:end -->`)), 'utf8');
  }
  return added.size;
}

// Thư mục riêng không bao giờ bị cất, chuyển hay ghi đè khi cập nhật.
const KEEP_OUT = ['private', 'ice-workspace'];
const outside = (f) => !KEEP_OUT.some((k) => f === k || f.startsWith(`${k}/`));
const pathspec = ['--', '.', ...KEEP_OUT.map((k) => `:(exclude)${k}`)];

// Dữ liệu riêng cần chép tay khi chuyển sang kho có lịch sử khác (ví dụ kho công khai mới).
const PRIVATE_DATA = {
  'Bộ Edit': ['projects/', 'studio-library/private/', 'studio-library/voices/', 'studio-library/BRAND_SYSTEM.md', 'studio-library/voice-use.json', 'studio-library/learned/', 'studio-library/LESSONS.md', 'style-library/'],
  'Bộ Content': ['private/', 'ice-workspace/'],
};
function unrelatedSteps(name, dir) {
  const url = git(dir, 'remote', 'get-url', 'origin').out || '<địa chỉ kho mới>';
  const base = path.basename(dir);
  console.log('  DỪNG: kho trên GitHub có lịch sử khác hẳn bản trên máy này (thường do đã chuyển sang kho mới). Không đổi gì, không gộp, không xoá.');
  console.log('  Cách chuyển, giữ nguyên dữ liệu riêng:');
  console.log(`    1. Đóng Claude Code. Đổi tên thư mục "${base}" thành "${base}-cu" (không xoá).`);
  console.log(`    2. git clone -c core.longpaths=true ${url} "${dir}"`);
  console.log(`    3. Chép từ "${base}-cu" sang thư mục mới (nếu có): ${(PRIVATE_DATA[name] || []).join(', ')}`);
  console.log('    4. Chạy lại bộ cài trong thư mục mới (Windows: install.cmd --yes; macOS/Linux: bash install.sh --yes).');
  console.log(`    5. Dùng ổn rồi mới tự xoá "${base}-cu".`);
}

function update(name, dir, capture, merge) {
  console.log(`\n=== ${name}: ${dir}`);
  if (!fs.existsSync(path.join(dir, '.git'))) { console.log('  LỖI: thư mục này không phải bản tải bằng git clone.'); return false; }
  const url=git(dir,'remote','get-url','origin').out;
  let remote;
  try {
    const mode=approvedOrigin(dir,name==='Bộ Edit'?'video-skills':'content-creator',url,argvAll.includes('--offline'));
    if(mode==='owner') {
      console.log('Máy chính dùng kho riêng. Giữ mọi thay đổi trên máy.');
      if(!argvAll.includes('--offline') && !args.includes('--skip-install')) {
        const r=spawnSync(process.execPath,[path.join(dir,'scripts','sync-upstream.mjs'),'auto'],{cwd:dir,stdio:'inherit'});
        if(r.status!==0)return false;
      }
      return true;
    }
    if(mode!=='local'&&argvAll.includes('--offline'))return true;
    remote=fetchMain(dir,url,mode==='local');
  } catch(e){console.error('DỪNG:',e.message);return false}
  const head=git(dir,'rev-parse','HEAD').out;
  if (head === remote) { console.log('  Đã là bản mới nhất.'); return true; }
  const base = git(dir, 'merge-base', head, remote);
  if (!base.ok || !base.out) { unrelatedSteps(name, dir); return false; }
  if (!git(dir, 'merge-base', '--is-ancestor', head, remote).ok) {
    console.log('  DỪNG: máy này có commit riêng chưa có trên GitHub. Không đổi gì. Nhờ Claude trên máy này gộp giúp.');
    return false;
  }
  try {
    scanRevision(dir,head,remote,argvAll.includes('--reviewed-commit')?argvAll[argvAll.indexOf('--reviewed-commit')+1]:null);
  } catch(e) {console.error('DỪNG:',e.message);return false}
  const learned = capture();
  const ownLearned = name === 'Bộ Edit' ? captureLearned(dir) : new Map();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  let stashed = false;
  if (git(dir, 'status', '--porcelain', '--untracked-files=no', ...pathspec).out) {
    const s = git(dir, 'stash', 'push', '-m', `cap-nhat ${stamp}`, ...pathspec);
    if (!s.ok) { console.log(`  LỖI: không cất được thay đổi riêng, chưa cập nhật gì.\n  ${s.err}`); return false; }
    stashed = true;
  }
  const clash = git(dir, 'diff', '--name-only', '--no-renames', '--diff-filter=A', head, remote).out.split('\n').filter((f) => f && outside(f) && fs.existsSync(path.join(dir, f)));
  const backup = path.join(dir, '_cap-nhat-sao-luu', stamp);
  for (const f of clash) {
    fs.mkdirSync(path.dirname(path.join(backup, f)), { recursive: true });
    fs.renameSync(path.join(dir, f), path.join(backup, f));
  }
  const merged = git(dir, 'merge', '--ff-only', remote);
  if (!merged.ok) {
    for (const f of clash) if (!fs.existsSync(path.join(dir, f))) fs.renameSync(path.join(backup, f), path.join(dir, f));
    if (stashed) git(dir, 'stash', 'pop');
    const hit = merged.err.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !outside(l.replace(/\\/g, '/')));
    if (hit.length) console.log(`  DỪNG: bản mới đụng tới file trong ${KEEP_OUT.join('/ hoặc ')}/ mà máy này đang có (${hit.join(', ')}). Không động vào các thư mục đó, đã trả lại như cũ. Tự chuyển các file đó đi chỗ khác rồi chạy lại.`);
    else console.log(`  LỖI: chưa cập nhật được, đã trả lại như cũ. Đóng Claude Code rồi thử lại.\n  ${merged.err}`);
    return false;
  }
  const own = restoreLearned(dir, ownLearned, head, remote, backup);
  const kept = merge(learned);
  console.log(`  Đã cập nhật ${head.slice(0, 7)} -> ${remote.slice(0, 7)}, gồm phần tự học của máy chính.`);
  console.log(git(dir, 'log', '--format=  - %s', `${head}..${remote}`).out);
  if (kept) console.log(`  Giữ lại ${kept} bài học/mẫu riêng của máy này.`);
  if (own.kept || own.merged) console.log(`  Giữ ${own.kept} file tự học của máy này; gộp video mẫu vào ${own.merged} phong cách.`);
  if (own.backed) console.log(`  ${own.backed} file tự học bị bản mới thay: bản của máy này chép ở ${path.join(backup, 'tu-hoc-may-nay')}`);
  if (stashed) console.log(`  File skill máy này tự đổi đã được cất (xem: git -C "${dir}" stash list).`);
  if (clash.length) console.log(`  ${clash.length} file trùng tên đã chép vào ${backup}`);
  return true;
}

const contentRoot = onlySelf ? null : findContent();
let ok = true;
const done = [];
let contentOwn = null; // bộ Content tự cập nhật bằng updater của nó
if (!onlyContent) {
  const sysFlag = args.includes('--skip-system') ? ['--skip-system'] : [];
  if (update('Bộ Edit', editRoot, () => editFiles.map((f) => readJson(f)), mergeEdit)) done.push([editRoot, ['--yes', ...new Set([...sysFlag, ...editInstallExtra,...(args.includes('--offline')?['--offline']:[])])]]); else ok = false;
}
if (calledByContent) console.log('\n(Bộ Content gọi sang: chỉ cập nhật bộ Edit, bộ Content do bên gọi tự lo.)');
else if (onlySelf) { /* npm run update: chỉ bộ Edit */ }
else if (!contentRoot) console.log('\nKhông thấy bộ Content nằm cạnh bộ Edit, bỏ qua (chỉ định bằng --content "<thư mục>").');
else if (fs.existsSync(path.join(contentRoot, 'scripts', 'update.mjs'))) contentOwn = contentRoot;
else if (update('Bộ Content', contentRoot, () => readContentRules(contentRoot), mergeContent)) done.push([contentRoot, ['--offline', ...(args.includes('--skip-system') ? ['--skip-system'] : [])]]); else ok = false;

if (!args.includes('--skip-install')) {
  for (const [dir, flags] of done) {
    console.log(`\n=== Chạy lại bộ cài: ${dir}`);
    if (spawnSync(process.execPath, [path.join(dir, 'install.mjs'), ...flags], { cwd: dir, stdio: 'inherit' }).status !== 0) { ok = false; console.log('  LỖI: bộ cài báo lỗi ở trên.'); }
  }
}
if (contentOwn) {
  console.log(`\n=== Bộ Content: ${contentOwn} (updater của bộ Content)`);
  const r = spawnSync(process.execPath, [path.join(contentOwn, 'scripts', 'update.mjs'), '--only-self', ...(argvAll.includes('--offline')?['--offline']:[]), ...(args.includes('--skip-install') ? ['--skip-install'] : [])], { cwd: contentOwn, stdio: 'inherit', env: { ...process.env, SUITE_UPDATE_RUNNING: '1' } });
  if (r.status !== 0) { ok = false; console.log('  LỖI: updater của bộ Content báo lỗi ở trên.'); }
}
console.log(ok ? '\nXONG. Mở lại Claude Code để nạp skill mới.' : '\nCHƯA XONG HẾT. Xem dòng LỖI hoặc DỪNG ở trên.');
process.exit(ok ? 0 : 1);
