/**
 * Nạp đường dẫn công cụ máy này (ffmpeg/ffprobe/python) mà install.mjs đã ghi vào workspace.local.json.
 * Import file này ở đầu mọi script để `spawnSync('ffmpeg')` / `python` luôn chạy được, kể cả khi
 * ffmpeg được cài bằng winget (PATH chưa nạp lại) hoặc dùng bản dự phòng ffmpeg-static trong node_modules.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const suiteRoot = path.resolve(__dirname, '..', '..');

export function readLocalConfig() {
  const p = path.join(suiteRoot, 'workspace.local.json');
  try {
    return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {};
  } catch {
    return {};
  }
}

const local = readLocalConfig();
// Optional local CLI. Append the venv last to preserve the selected Python.
const reaDir = path.resolve(suiteRoot, '..', '.tools', 'rea-video-env', process.platform === 'win32' ? 'Scripts' : 'bin');
const extraDirs = [...(local.binPaths || [])].filter((d) => d && fs.existsSync(d));
if (fs.existsSync(reaDir)) extraDirs.push(reaDir);
if (extraDirs.length) {
  const sep = process.platform === 'win32' ? ';' : ':';
  const key = Object.keys(process.env).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
  const current = (process.env[key] || '').split(sep);
  const add = extraDirs.filter((d) => !current.includes(d));
  if (add.length) process.env[key] = [...add, ...current].join(sep);
}

/** Lệnh Python của máy này (python / python3 / đường dẫn tuyệt đối do installer ghi lại). */
export const pythonBin = local.pythonBin || (process.platform === 'win32' ? 'python' : 'python3');
