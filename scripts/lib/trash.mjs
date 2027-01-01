/**
 * Thùng chờ: chuyển file thừa vào <thư mục chung>/_thung-cho/<ngày>/ kèm manifest, khôi phục, xóa lô quá hạn.
 * Hai bộ Edit và Content dùng chung một cách làm: bộ Content giữ bản chép y nguyên của file này.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const TRASH = '_thung-cho';
export const HOLD_DAYS = 30;
const slash = (p) => p.split(path.sep).join('/');
const inside = (base, p) => { const r = path.relative(base, p); return r !== '' && !r.startsWith('..') && !path.isAbsolute(r); };

export function sha(file) {
  const fd = fs.openSync(file, 'r'); const h = createHash('sha256'); const b = Buffer.allocUnsafe(1 << 20);
  try { let n; while ((n = fs.readSync(fd, b)) > 0) h.update(b.subarray(0, n)); return h.digest('hex'); } finally { fs.closeSync(fd); }
}
/** Mọi file thường dưới dir. Không đi theo symlink hay junction. */
export function walk(dir, skip = () => false) {
  const out = [];
  let st; try { st = fs.lstatSync(dir); } catch { return out; }
  if (!st.isDirectory()) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isSymbolicLink() || skip(p, e)) continue;
    if (e.isDirectory()) out.push(...walk(p, skip)); else if (e.isFile()) out.push(p);
  }
  return out;
}
/** Đường dẫn thật phải nằm trong gốc cho phép và không đi qua liên kết nào. */
export function safeInside(roots, file) {
  const abs = path.resolve(file);
  let real; try { real = fs.realpathSync.native(abs); } catch { return false; }
  return roots.some((r) => {
    const base = path.resolve(r); let realBase; try { realBase = fs.realpathSync.native(base); } catch { return false; }
    return inside(base, abs) && path.relative(realBase, real).toLowerCase() === path.relative(base, abs).toLowerCase();
  });
}

function batchDir(home, now) {
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  let name = day;
  for (let i = 2; fs.existsSync(path.join(home, TRASH, name)); i++) name = `${day}-${i}`;
  return name;
}
/** items: [{file, group, redo}]. Chuyển bằng rename cùng ổ; lỗi giữa chừng thì trả lại hết. */
export function moveToTrash(home, roots, items, { now = new Date(), verify = null } = {}) {
  for (const i of items) if (!safeInside(roots, i.file) || !fs.lstatSync(i.file).isFile()) throw new Error(`Không được chuyển: ${i.file}`);
  const name = batchDir(home, now); const dir = path.join(home, TRASH, name);
  const rows = items.map((i) => ({ from: slash(path.relative(home, path.resolve(i.file))), group: i.group, redo: i.redo, size: fs.statSync(i.file).size, sha256: sha(i.file) }));
  if (rows.some((r) => r.from.startsWith('..'))) throw new Error('File nằm ngoài thư mục chung của hai bộ.');
  fs.mkdirSync(dir, { recursive: true });
  const manifest = { schemaVersion: 1, batch: name, createdAt: now.toISOString(), files: rows };
  const save = () => fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  save(); // ghi trước khi chuyển: mất điện giữa chừng vẫn biết file nào từ đâu
  const done = [];
  const rollback = () => {
    for (const r of done.reverse()) fs.renameSync(path.join(dir, r.from), path.join(home, r.from));
    fs.rmSync(dir, { recursive: true, force: true });
  };
  try {
    for (const r of rows) { const to = path.join(dir, r.from); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.renameSync(path.join(home, r.from), to); done.push(r); }
    const bad = verify?.();
    if (bad) throw new Error(bad);
  } catch (e) { rollback(); throw new Error(`Đã trả lại toàn bộ file. ${e.message}`); }
  return { batch: name, dir, files: rows.length, bytes: rows.reduce((s, r) => s + r.size, 0) };
}

const readBatch = (home, name) => {
  if (!/^\d{4}-\d{2}-\d{2}(-\d+)?$/.test(name || '')) throw new Error('Tên lô có dạng 2027-01-31 hoặc 2027-01-31-2.');
  const dir = path.join(home, TRASH, name);
  if (!fs.existsSync(path.join(dir, 'manifest.json')) || !safeInside([path.join(home, TRASH)], dir)) throw new Error(`Không có lô ${name} trong thùng chờ.`);
  return { dir, m: JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) };
};
export function restore(home, name) {
  const { dir, m } = readBatch(home, name);
  const todo = m.files.filter((r) => fs.existsSync(path.join(dir, r.from)));
  const wrong = [];
  for (const r of todo) {
    const to = path.join(home, r.from);
    if (!inside(home, to) || !inside(dir, path.join(dir, r.from))) wrong.push(`${r.from}: đường dẫn sai`);
    else if (fs.existsSync(to)) wrong.push(`${r.from}: chỗ cũ đã có file khác`);
    else if (sha(path.join(dir, r.from)) !== r.sha256) wrong.push(`${r.from}: nội dung trong thùng chờ đã đổi`);
  }
  if (wrong.length) throw new Error(`Chưa khôi phục file nào.\n  ${wrong.join('\n  ')}`);
  for (const r of todo) { const to = path.join(home, r.from); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.renameSync(path.join(dir, r.from), to); }
  if (!walk(dir).some((f) => path.basename(f) !== 'manifest.json')) fs.rmSync(dir, { recursive: true, force: true });
  return { files: todo.length, bytes: todo.reduce((s, r) => s + r.size, 0) };
}
export function batches(home, now = new Date()) {
  const base = path.join(home, TRASH);
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base).sort().flatMap((n) => {
    try {
      const { m } = readBatch(home, n); const age = (now - new Date(m.createdAt)) / 86400000;
      return [{ batch: n, files: m.files.length, bytes: m.files.reduce((s, r) => s + r.size, 0), ageDays: Math.floor(age), expired: age > HOLD_DAYS }];
    } catch { return []; }
  });
}
/** Chỉ xóa lô quá hạn mà người gọi nêu đúng tên. */
export function purge(home, names, now = new Date()) {
  const old = new Map(batches(home, now).filter((b) => b.expired).map((b) => [b.batch, b]));
  const bad = names.filter((n) => !old.has(n));
  if (!names.length || bad.length) throw new Error(`Chỉ xóa được lô quá ${HOLD_DAYS} ngày${bad.length ? `, không phải: ${bad.join(', ')}` : ''}.`);
  let bytes = 0;
  for (const n of names) { bytes += old.get(n).bytes; fs.rmSync(path.join(home, TRASH, n), { recursive: true, force: true }); }
  return { batches: names.length, bytes };
}
export const human = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)} GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.ceil(n / 1e3)} KB`).replace('.', ',');
