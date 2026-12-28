#!/usr/bin/env node
/**
 * Lệnh đầu vào một bước cho người dùng và AI Agent (chạy bao nhiêu lần cũng được):
 *   Windows     : setup.cmd [--with-content] [các cờ của install.mjs]
 *   macOS/Linux : bash setup.sh [--with-content] [...]
 *
 * - Chưa cài trên máy này (không có workspace.local.json) → cài: install.mjs --yes.
 * - Đã cài và là bản git clone → cập nhật bộ này (giữ dữ liệu riêng, gộp phần tự học) rồi chạy lại bộ cài.
 * - Bản tải zip (không có .git) → chỉ cài lại; báo là không tự cập nhật được.
 * - --with-content: thêm bộ Content Creator nằm cạnh (clone nếu chưa có, cập nhật nếu đã có).
 * Dòng cuối luôn là: KẾT QUẢ: CÀI MỚI OK | CẬP NHẬT OK | CẦN XỬ LÝ: ...
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const installed = fs.existsSync(path.join(root, 'workspace.local.json'));
const isGit = fs.existsSync(path.join(root, '.git'));
const run = (file, a, extraEnv = {}) => spawnSync(process.execPath, [path.join(root, file), ...a], { cwd: root, stdio: 'inherit', env: { ...process.env, ...extraEnv } }).status ?? 1;

const version = (() => { try { return JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version; } catch { return '?'; } })();
console.log(`video-skills-suite ${version} — ${root}`);

let mode;
let status;
let note = '';
if (!installed) {
  mode = 'CÀI MỚI';
  console.log('Máy này chưa cài bộ dựng video: cài mới.\n');
  status = run('install.mjs', ['--yes', ...args]);
} else if (!isGit) {
  mode = 'CÀI LẠI';
  note = ' (bản tải zip: không tự cập nhật được; muốn cập nhật thì tải bằng git clone)';
  console.log('Đã cài, nhưng thư mục không phải bản git clone: chỉ chạy lại bộ cài.\n');
  status = run('install.mjs', ['--yes', ...args]);
} else {
  mode = 'CẬP NHẬT';
  console.log('Đã cài: cập nhật từ GitHub, giữ dữ liệu riêng của máy này.\n');
  const skipSys = args.includes('--skip-system');
  status = run('scripts/update-from-github.mjs', ['--only-self', ...(skipSys ? ['--skip-system'] : [])]);
  // Cờ thêm (vd. --with-content, --tracks) cần bộ cài chạy lại với đúng cờ đó.
  if (status === 0 && args.some((a) => a !== '--skip-system')) status = run('install.mjs', ['--yes', ...args]);
}

const doctorHint = 'xem các dòng FAIL/MISS/DỪNG/LỖI ở trên (doctor gợi ý cách sửa từng dòng)';
console.log(status === 0 ? `\nKẾT QUẢ: ${mode} OK${note}` : `\nKẾT QUẢ: CẦN XỬ LÝ: ${mode.toLowerCase()} chưa xong — ${doctorHint}`);
process.exit(status);
