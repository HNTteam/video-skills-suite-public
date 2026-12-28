#!/usr/bin/env node
/**
 * Gộp thư viện trùng giữa các engine bằng HARD LINK (cùng ổ đĩa):
 * file giống hệt nhau (cùng kích thước + cùng SHA-256) trong node_modules của track 01/02/03, Xưởng Dựng, kit, reanimate…
 * chỉ lưu 1 bản trên đĩa. Bố cục thư mục, đường dẫn và cách Node/Remotion tìm thư viện KHÔNG đổi.
 *
 *   npm run deps:dedupe              → gộp, in số MB lấy lại
 *   npm run deps:dedupe -- --dry-run → chỉ đo
 *
 * An toàn: bỏ qua junction/symlink, .bin, bộ nhớ đệm (.cache, .vite), file < 4 KB. Trình duyệt render (.remotion) mỗi engine cũng được gộp.
 * `npm install` lại một track chỉ làm file đó thành bản riêng như cũ — chạy lại lệnh này để gộp tiếp.
 * Explorer vẫn hiện "Size" mỗi thư mục như trước (hard link được tính ở mọi nơi); dung lượng ổ đĩa trống mới là số thật.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const suiteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dry = process.argv.includes('--dry-run');
const SKIP = new Set(['.bin', '.cache', '.vite', '.package-lock.json']); // .remotion (trình duyệt render tải về mỗi engine) cũng được gộp
const MIN = 4096;

const roots = [];
const findNm = (dir, depth) => {
  if (depth > 4) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name === 'projects' || e.name === 'dist' || e.name.startsWith('.git')) continue;
    const p = path.join(dir, e.name);
    if (fs.lstatSync(p).isSymbolicLink()) continue;
    if (e.name === 'node_modules') roots.push(p);
    else findNm(p, depth + 1);
  }
};
findNm(suiteRoot, 0);

const bySize = new Map();
const walk = (dir) => {
  let list;
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of list) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) { walk(p); continue; }
    if (!e.isFile()) continue;
    const st = fs.statSync(p, { bigint: true });
    if (st.size < MIN) continue;
    const k = Number(st.size) + "|" + e.name; // cùng kích thước + cùng tên file → mới băm (nhanh hơn nhiều)
    (bySize.get(k) ?? bySize.set(k, []).get(k)).push({ p, ino: st.ino, dev: st.dev });
  }
};
for (const r of roots) walk(r);

const hash = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
let saved = 0, linked = 0, already = 0;
for (const [key, files] of bySize) {
  const size = Number(String(key).split("|")[0]);
  if (files.length < 2) continue;
  const groups = new Map();
  for (const f of files) { const h = hash(f.p); (groups.get(h) ?? groups.set(h, []).get(h)).push(f); }
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const master = g[0];
    for (const f of g.slice(1)) {
      if (f.dev !== master.dev) continue;
      if (f.ino === master.ino && f.ino !== 0n) { already++; continue; }
      saved += size; linked++;
      if (dry) continue;
      const tmp = f.p + '.dedupe-tmp';
      try {
        fs.linkSync(master.p, tmp);
        fs.renameSync(tmp, f.p);
      } catch (err) {
        try { fs.rmSync(tmp, { force: true }); } catch {}
        saved -= size; linked--;
        console.warn(`  bỏ qua ${path.relative(suiteRoot, f.p)}: ${err.code ?? err.message}`);
      }
    }
  }
}
console.log(`[deps:dedupe] ${roots.length} thư mục node_modules · ${dry ? 'có thể gộp' : 'đã gộp'} ${linked} file · lấy lại ${(saved / 1048576).toFixed(0)} MB${already ? ` · ${already} file đã gộp từ trước` : ''}`);
for (const r of roots) console.log('  ' + path.relative(suiteRoot, r));
