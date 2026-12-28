#!/usr/bin/env node
// npm run editor [-- --project <du-an>] [--no-open] [--port 5180]
// Kiểm tra phụ thuộc → build giao diện nếu mã nguồn mới hơn bản build → chạy máy chủ cục bộ (127.0.0.1).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { spawnCmd } from '../../scripts/lib/run-cmd.mjs';
const dir = path.dirname(fileURLToPath(import.meta.url));
if (!fs.existsSync(path.join(dir, 'node_modules', '@remotion', 'player'))) {
  console.log('Xưởng Dựng: cài phụ thuộc lần đầu (npm, ~1 phút)...');
  const r = spawnCmd('npm', ['--prefix', dir, 'install', '--no-audit', '--no-fund'], { stdio: 'inherit' });
  if (r.status !== 0) { console.error('Cài phụ thuộc lỗi — chạy lại: npm --prefix apps/editor install'); process.exit(1); }
}
const newest = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((m, e) => Math.max(m, e.isDirectory() ? newest(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).mtimeMs), 0);
const bundle = path.join(dir, 'public', 'app.js');
const src = Math.max(newest(path.join(dir, 'ui')), newest(path.join(dir, 'comp')), newest(path.join(dir, 'shared')));
if (!fs.existsSync(bundle) || fs.statSync(bundle).mtimeMs < src) {
  const r = spawnSync(process.execPath, [path.join(dir, 'build.mjs')], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(1);
}
const child = spawn(process.execPath, [path.join(dir, 'server', 'server.mjs'), ...process.argv.slice(2)], { stdio: 'inherit' });
child.on('exit', (c) => process.exit(c ?? 0));
