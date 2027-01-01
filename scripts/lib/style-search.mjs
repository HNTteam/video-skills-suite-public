/** Nhật ký "tìm trước, nghĩ sau": 01-research-style/style-search.json. Cổng 1 đọc file này ở dự án mới. */
import fs from 'node:fs';
import path from 'node:path';

const REL = '01-research-style/style-search.json';
const KINDS = ['co-san', 'cong-dong', 'tu-thiet-ke'];
export const searchFile = (dir) => path.join(dir, REL);
export function readSearch(dir) {
  const f = searchFile(dir);
  if (!fs.existsSync(f)) return null;
  const d = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
  return d && typeof d === 'object' && !Array.isArray(d) ? d : null;
}
/** Ghi thêm một phần; mô tả đổi thì bỏ kết quả và lựa chọn của mô tả cũ. */
export function updateSearch(dir, patch) {
  let cur = null;
  try { cur = readSearch(dir); } catch { /* file hỏng: ghi lại từ đầu */ }
  if (cur && patch.moTa && cur.moTa !== patch.moTa) cur = null;
  const next = { schemaVersion: 1, ...(cur || {}), ...patch, tang: { ...(cur?.tang || {}), ...(patch.tang || {}) }, capNhat: new Date().toISOString() };
  fs.mkdirSync(path.dirname(searchFile(dir)), { recursive: true });
  fs.writeFileSync(searchFile(dir), JSON.stringify(next, null, 2) + '\n', 'utf8');
  return next;
}
/** null = hợp lệ, chuỗi = lý do chưa duyệt kế hoạch được. */
export function searchProblem(dir, project = path.basename(dir)) {
  const cmd = `npm run -s style:find -- "<mô tả phong cách>" --project ${project}`;
  let s;
  try { s = readSearch(dir); } catch { return `${REL} bị hỏng. Chạy lại: ${cmd}`; }
  if (!s) return `Chưa tìm phong cách có sẵn. Chạy: ${cmd}`;
  const c = s.chon;
  if (!c || !KINDS.includes(c.loai)) return `Đã tìm nhưng chưa ghi lựa chọn. Chạy: ${cmd} --chon <mã> --ly-do "..."`;
  if (!String(c.lyDo || '').trim()) return 'Lựa chọn phong cách thiếu lý do.';
  if (c.loai !== 'tu-thiet-ke' && !c.id) return 'Lựa chọn phong cách thiếu mã.';
  if (c.loai === 'tu-thiet-ke') {
    if (!s.tang?.coSan) return `Tự thiết kế phải tìm trong bộ trước. Chạy: ${cmd}`;
    const g = s.tang?.github;
    if (!g) return `Tự thiết kế phải tìm trên GitHub trước. Chạy: npm run skills:hunt -- --style "<mô tả>" --project ${project}`;
    if (!g.daTim && !c.boQuaGithub) return 'Chưa tìm được trên GitHub. Tìm lại khi có mạng, hoặc hỏi người dùng rồi ghi --bo-qua-github "<lời người dùng>".';
  }
  return null;
}
