/** Đọc/ghi timeline.json có số revision + lịch sử (editor/history/rev-NNNNNN.json, giữ 200 bản gần nhất). */
import fs from 'node:fs';
import path from 'node:path';
import { timelinePath, editorDir, projectDir, projectsBase } from './paths.mjs';
import { validate, emptyTimeline } from '../shared/timeline.mjs';

export function loadTimeline(project) {
  const p = timelinePath(project);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

const pad = (n) => String(n).padStart(6, '0');
export const historyDir = (project) => path.join(editorDir(project), 'history');

export function listHistory(project) {
  const d = historyDir(project);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => /^rev-\d+.*\.json$/.test(f)).sort().reverse().slice(0, 200).map((f) => {
    const st = fs.statSync(path.join(d, f));
    return { file: f, rev: Number(f.match(/rev-(\d+)/)[1]), draft: f.includes('draft'), at: st.mtime.toISOString(), size: st.size };
  });
}

/**
 * Lưu timeline. baseRevision phải khớp revision hiện tại (chống ghi đè thay đổi từ agent/CLI).
 * Trả { ok, timeline } hoặc { ok:false, conflict:true, current } hoặc { ok:false, errors }.
 */
export function saveTimeline(project, tl, { baseRevision, source = 'ui', force = false } = {}) {
  const cur = loadTimeline(project);
  if (cur && !force && baseRevision !== undefined && baseRevision !== cur.revision) return { ok: false, conflict: true, current: cur };
  const v = validate(tl);
  if (!v.ok) return { ok: false, errors: v.errors, warnings: v.warnings };
  const next = { ...tl, revision: (cur?.revision || 0) + 1, updatedAt: new Date().toISOString(), lastSource: source };
  fs.mkdirSync(historyDir(project), { recursive: true });
  const p = timelinePath(project);
  const tmp = `${p}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 1));
  fs.renameSync(tmp, p);
  fs.writeFileSync(path.join(historyDir(project), `rev-${pad(next.revision)}.json`), JSON.stringify(next));
  pruneHistory(project);
  return { ok: true, timeline: next, warnings: v.warnings };
}

/** Lưu bản nháp chưa lưu của giao diện khi có thay đổi từ bên ngoài — không mất công sửa */
export function saveDraft(project, tl) {
  fs.mkdirSync(historyDir(project), { recursive: true });
  const f = `rev-${pad(tl.revision || 0)}-draft-${Date.now()}.json`;
  fs.writeFileSync(path.join(historyDir(project), f), JSON.stringify(tl));
  return f;
}

export function readHistory(project, file) {
  if (!/^rev-[\w-]+\.json$/.test(file)) throw new Error('tên file lịch sử không hợp lệ');
  return JSON.parse(fs.readFileSync(path.join(historyDir(project), file), 'utf8'));
}

function pruneHistory(project) {
  const d = historyDir(project);
  const files = fs.readdirSync(d).filter((f) => /^rev-\d+\.json$/.test(f)).sort();
  for (const f of files.slice(0, Math.max(0, files.length - 200))) {
    const old = path.join(d, '_old');
    fs.mkdirSync(old, { recursive: true });
    fs.renameSync(path.join(d, f), path.join(old, f)); // không xoá hẳn, dồn vào _old
  }
}

/**
 * Chỉ các dự án ĐÃ DỰNG qua dây chuyền (có 04-build-render/rendered.mp4), mới nhất trước.
 * Trạng thái: chờ chỉnh (timeline vừa chuẩn bị) · đang chỉnh (có chỉnh tay) · đã xuất (đã "Xuất hoàn thiện" đúng bản hiện tại)
 */
export function listProjects() {
  if (!fs.existsSync(projectsBase)) return [];
  return fs.readdirSync(projectsBase, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.') && !d.name.startsWith('_')).flatMap((d) => {
    const dir = path.join(projectsBase, d.name);
    const rendered = path.join(dir, '04-build-render', 'rendered.mp4');
    if (!fs.existsSync(rendered)) return [];
    let st = {};
    try { st = JSON.parse(fs.readFileSync(path.join(dir, 'pipeline.state.json'), 'utf8')); } catch {}
    let tl = null;
    try { tl = JSON.parse(fs.readFileSync(path.join(dir, 'editor', 'timeline.json'), 'utf8')); } catch {}
    const et = st.editorTimeline || {};
    const status = !tl ? 'chưa chuẩn bị'
      : et.useEdited && et.revision === tl.revision ? 'đã xuất'
      : tl.importRevision != null && tl.revision > tl.importRevision ? 'đang chỉnh' : 'chờ chỉnh';
    const builtAt = fs.statSync(rendered).mtime.toISOString();
    return [{
      name: d.name, title: st.title || d.name, demoVersion: st.demoVersion || 0, track: st.track || null,
      approved: !!st.approved, status, hasTimeline: !!tl, revision: tl?.revision ?? null,
      mode: tl?.importReport?.mode || (fs.existsSync(path.join(dir, '04-build-render', 'props.json')) ? 'layered' : 'flattened'),
      outdated: !!(tl && st.demoVersion && et.preparedForDemo != null && et.preparedForDemo !== st.demoVersion),
      builtAt, updatedAt: tl?.updatedAt || builtAt,
    }];
  }).sort((a, b) => (b.updatedAt > b.builtAt ? b.updatedAt : b.builtAt).localeCompare(a.updatedAt > a.builtAt ? a.updatedAt : a.builtAt));
}

