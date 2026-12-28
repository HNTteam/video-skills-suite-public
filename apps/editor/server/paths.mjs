import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../../../scripts/lib/config.mjs';

export const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = loadConfig();
export const suiteRoot = config.suiteRoot;
export const workspaceRoot = path.resolve(config.workspaceRoot || path.join(suiteRoot, '..'));
export const projectsBase = path.resolve(suiteRoot, config.workspacePaths.projects);
export const libraryRoot = path.join(suiteRoot, 'studio-library');
export const cacheRoot = path.join(appDir, '.cache');

export const safeName = (n) => String(n || '').replace(/[^a-zA-Z0-9_-]/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
export const projectDir = (p) => {
  const n = safeName(p);
  if (!n) throw new Error('tên dự án không hợp lệ');
  return path.join(projectsBase, n);
};
export const editorDir = (p) => path.join(projectDir(p), 'editor');
export const timelinePath = (p) => path.join(editorDir(p), 'timeline.json');

/** Chỉ cho đọc file nằm TRONG workspace (thư mục cha của suite) — chặn ../ và liên kết trỏ ra ngoài */
export function insideWorkspace(p) {
  try {
    const real = fs.realpathSync(p);
    const root = fs.realpathSync(workspaceRoot);
    const rel = path.relative(root, real);
    return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
  } catch {
    return false;
  }
}

/** Đường dẫn tư liệu: tuyệt đối, hoặc tương đối với thư mục dự án */
export const assetAbs = (project, asset) => (path.isAbsolute(asset.path) ? asset.path : path.join(projectDir(project), asset.path));
export const toProjectRel = (project, abs) => {
  const rel = path.relative(projectDir(project), abs);
  return rel.startsWith('..') ? abs : rel.replace(/\\/g, '/');
};
