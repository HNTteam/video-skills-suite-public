/**
 * Chạy lệnh an toàn với đường dẫn có dấu cách / tiếng Việt (vd. "D:\Dự án mới\video-skills-suite").
 * Không ghép chuỗi qua shell khi không cần:
 *   - npm / npx trên Windows: chạy thẳng node + npm-cli.js / npx-cli.js đi kèm Node (không qua cmd.exe).
 *   - lệnh .exe (node, python, ffmpeg, git, winget...): spawn trực tiếp, không shell.
 *   - còn lại cần shell trên Windows (file .cmd/.bat): mỗi tham số được đặt trong ngoặc kép.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const isWin = process.platform === 'win32';
const CMD_SHIMS = new Set(['npm', 'npx', 'pnpm', 'yarn', 'bun', 'rea-video']);

function npmCli(name) {
  const candidates = [
    path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', `${name}-cli.js`),
    path.join(path.dirname(process.execPath), '..', 'lib', 'node_modules', 'npm', 'bin', `${name}-cli.js`),
  ];
  return candidates.find((c) => fs.existsSync(c)) || null;
}

export const quoteWin = (a) => (a === '' ? '""' : /[\s"&|<>^()%!,;=]/.test(a) ? `"${String(a).replace(/"/g, '""')}"` : String(a));

export function spawnCmd(cmd, args = [], opts = {}) {
  const base = cmd.replace(/\.(cmd|exe)$/i, '').toLowerCase();
  const { shell: _ignored, ...rest } = opts;
  if (base === 'npm' || base === 'npx') {
    const cli = npmCli(base);
    if (cli) return spawnSync(process.execPath, [cli, ...args], rest);
  }
  if (!isWin || !CMD_SHIMS.has(base)) return spawnSync(cmd, args, { ...rest, shell: false });
  return spawnSync([cmd, ...args].map(quoteWin).join(' '), { ...rest, shell: true });
}
