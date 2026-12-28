#!/usr/bin/env node
/**
 * Kiểm một dự án chép từ máy khác (hoặc từ thư mục khác) sang máy này.
 *
 *   npm run project -- check <ma-du-an | đường-dẫn-thư-mục> [--fix]
 *   npm run project -- list
 *
 * Tìm trong các file chữ của dự án (json, md, txt, ts/tsx/js, srt/ass/vtt, csv, yaml):
 *   - Đường dẫn tuyệt đối trỏ về chỗ cũ: .../projects/<ma>/... (đổi về thư mục dự án ở đây) và
 *     .../video-skills-suite/... (đổi về bộ cài ở đây). --fix sửa các đường dẫn này; mỗi file sửa được
 *     chép nguyên bản vào <dự án>/_cap-nhat-sao-luu/project-check-<giờ>/ trước khi ghi.
 *   - Đường dẫn tuyệt đối ra ngoài (brief, video gốc...): chỉ báo còn hay mất, không sửa.
 *   - Giọng đã clone ("giong": "<ten>") chưa có ở studio-library/voices/<ten>: báo cần chép thư mục đó sang.
 * Không đụng file ảnh, âm thanh, video. Mã thoát 0 = dùng được ngay; 1 = còn mục cần xử lý.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const suiteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch { return d; } };
const config = readJson(path.join(suiteRoot, 'pipeline.config.json'), {});
const local = readJson(path.join(suiteRoot, 'workspace.local.json'), {});
const projectsBase = path.resolve(suiteRoot, local.workspacePaths?.projects || config.defaultWorkspacePaths?.projects || './projects');
const voicesDir = path.join(suiteRoot, 'studio-library', 'voices');

const [cmd, target, ...rest] = process.argv.slice(2);
const fix = rest.includes('--fix') || target === '--fix';
const posix = (p) => p.replace(/\\/g, '/');

if (cmd === 'list') {
  if (!fs.existsSync(projectsBase)) { console.log(`Chưa có dự án nào (${projectsBase}).`); process.exit(0); }
  for (const d of fs.readdirSync(projectsBase, { withFileTypes: true })) if (d.isDirectory() && !d.name.startsWith('_')) console.log(`  ${d.name}`);
  process.exit(0);
}
if (cmd !== 'check' || !target || target.startsWith('--')) {
  console.log('Cách dùng: npm run project -- check <ma-du-an | thư-mục> [--fix]   |   npm run project -- list');
  process.exit(2);
}

const projectDir = fs.existsSync(path.join(projectsBase, target)) ? path.join(projectsBase, target) : path.resolve(target);
if (!fs.existsSync(projectDir) || !fs.statSync(projectDir).isDirectory()) {
  console.log(`Không thấy dự án "${target}". Chép thư mục dự án vào ${projectsBase}${path.sep}<ma-du-an> rồi chạy lại.`);
  process.exit(2);
}
const projectId = path.basename(projectDir);
if (path.dirname(projectDir) !== projectsBase) console.log(`Lưu ý: dự án đang nằm ngoài ${projectsBase}. Lệnh pipe:* chỉ thấy dự án trong thư mục đó.`);

const TEXT = /\.(json|md|txt|ts|tsx|js|mjs|cjs|jsx|srt|ass|vtt|csv|ya?ml|html|css)$/i;
const SKIP_DIRS = new Set(['node_modules', '.git', '_cap-nhat-sao-luu', '.cache', 'out', 'dist', 'build']);
const MAX = 20 * 1024 * 1024;
function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) yield* walk(p); }
    else if (TEXT.test(e.name) && e.name !== 'package-lock.json') { try { if (fs.statSync(p).size <= MAX) yield p; } catch { /* bỏ qua */ } }
  }
}

// Đường dẫn tuyệt đối: ổ đĩa Windows (cả dạng JSON "D:\\a\\b") hoặc /Users, /home, /mnt, /Volumes.
const ABS = /(?<![A-Za-z0-9])(?:[A-Za-z]:(?:\\\\|\\|\/)|\/(?:Users|home|mnt|Volumes|media)\/)[^"'`<>|\r\n*?]*/g;
const clean = (s) => s.replace(/\\\\/g, '\\').replace(/[\s,;)\]}]+$/, '');
function mapPath(abs) {
  const p = posix(abs);
  const proj = p.match(new RegExp(`/projects/${projectId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(/.*)?$`, 'i'));
  if (proj) return path.join(projectDir, ...(proj[1] || '').split('/').filter(Boolean));
  const suite = p.match(/\/video-skills-suite(-public)?(\/.*)?$/i);
  if (suite) return path.join(suiteRoot, ...(suite[2] || '').split('/').filter(Boolean));
  return null;
}
// Đường dẫn của công cụ trên máy cũ (cache, Python, node_modules) không phải dữ liệu dự án: không báo.
const TOOL_PATH = /\/(AppData|\.cache|site-packages|node_modules|Program Files[^/]*|Library\/Caches)\//i;
const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupRoot = path.join(projectDir, '_cap-nhat-sao-luu', `project-check-${stamp}`);
const fixable = new Map(); // file -> [[raw, mapped]]
const external = new Map(); // path -> files
const brokenAfterMap = new Map();
const voices = new Map(); // name -> files
let filesScanned = 0;

for (const file of walk(projectDir)) {
  filesScanned += 1;
  const text = fs.readFileSync(file, 'utf8');
  const rel = posix(path.relative(projectDir, file));
  for (const m of text.matchAll(ABS)) {
    const raw = m[0].replace(/[\s,;)\]}]+$/, '');
    const abs = clean(raw);
    if (abs.length < 4) continue;
    const mapped = mapPath(abs);
    if (mapped) {
      if (same(mapped, abs)) continue; // đã đúng chỗ
      if (!fixable.has(file)) fixable.set(file, []);
      fixable.get(file).push([raw, mapped]);
      if (!fs.existsSync(mapped)) { if (!brokenAfterMap.has(mapped)) brokenAfterMap.set(mapped, new Set()); brokenAfterMap.get(mapped).add(rel); }
    } else if (!TOOL_PATH.test(posix(abs)) && /\.[A-Za-z0-9]{2,5}$/.test(abs) && abs.length <= 260 && !/\s{2}|: /.test(abs) && !fs.existsSync(abs)) {
      if (!external.has(abs)) external.set(abs, new Set());
      external.get(abs).add(rel);
    }
  }
  if (file.endsWith('.json')) {
    for (const m of text.matchAll(/"giong"\s*:\s*"([^"]+)"/g)) {
      if (!fs.existsSync(path.join(voicesDir, m[1]))) { if (!voices.has(m[1])) voices.set(m[1], new Set()); voices.get(m[1]).add(rel); }
    }
  }
}

console.log(`Dự án: ${projectDir}\nĐã đọc ${filesScanned} file chữ.`);
const nFix = [...fixable.values()].reduce((a, l) => a + l.length, 0);
let fixedFiles = 0;
if (nFix) {
  console.log(`\nĐường dẫn cũ trỏ về máy/thư mục trước: ${nFix} chỗ trong ${fixable.size} file${fix ? '' : ' (chạy lại với --fix để sửa)'}`);
  for (const [file, list] of fixable) {
    console.log(`  ${posix(path.relative(projectDir, file))}: ${list.length} chỗ, ví dụ ${clean(list[0][0])} -> ${list[0][1]}`);
    if (!fix) continue;
    let text = fs.readFileSync(file, 'utf8');
    const isJson = file.endsWith('.json');
    for (const [raw, mapped] of list.sort((a, b) => b[0].length - a[0].length)) {
      const keepSep = /\\/.test(raw) && !/\//.test(raw.slice(3));
      let out = keepSep ? mapped : posix(mapped);
      if (isJson && raw.includes('\\\\')) out = mapped.replace(/\\/g, '\\\\');
      text = text.split(raw).join(out);
    }
    if (isJson) { try { JSON.parse(text.replace(/^\uFEFF/, '')); } catch { console.log('    BỎ QUA: sửa xong file không còn là JSON hợp lệ, giữ nguyên.'); continue; } }
    const b = path.join(backupRoot, path.relative(projectDir, file));
    fs.mkdirSync(path.dirname(b), { recursive: true });
    fs.copyFileSync(file, b);
    fs.writeFileSync(file, text, 'utf8');
    fixedFiles += 1;
  }
  if (fix) console.log(`  Đã sửa ${fixedFiles} file. Bản gốc: ${backupRoot}`);
}
if (brokenAfterMap.size) {
  console.log(`\nFile dự án nhắc tới nhưng chưa có ở đây (${brokenAfterMap.size}) — chép thiếu?`);
  for (const [p, fs_] of [...brokenAfterMap].slice(0, 20)) console.log(`  THIẾU ${p}  (nhắc trong ${[...fs_].slice(0, 2).join(', ')})`);
}
if (external.size) {
  console.log(`\nFile ngoài dự án không có trên máy này (${external.size}) — thường là video gốc/brief; chép sang nếu cần dựng lại bước đó:`);
  for (const [p, fs_] of [...external].slice(0, 20)) console.log(`  NGOÀI ${p}  (nhắc trong ${[...fs_].slice(0, 2).join(', ')})`);
}
if (voices.size) {
  console.log('\nGiọng đã clone dự án cần mà máy này chưa có:');
  for (const [n, fs_] of voices) console.log(`  GIỌNG ${n}: chép thư mục studio-library/voices/${n} từ máy cũ sang ${path.join(voicesDir, n)}  (dùng trong ${[...fs_].slice(0, 2).join(', ')})`);
}
const pending = (nFix && !fix ? 1 : 0) + brokenAfterMap.size + voices.size;
console.log(pending ? '\nKẾT QUẢ: CẦN XỬ LÝ — xem các dòng trên.' : `\nKẾT QUẢ: OK — dự án dùng được trên máy này${external.size ? ' (file ngoài chỉ cần khi dựng lại từ đầu)' : ''}.`);
process.exit(pending ? 1 : 0);
