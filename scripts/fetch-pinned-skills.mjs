#!/usr/bin/env node
/**
 * Tải skill bên thứ ba không nằm sẵn trong kho (danh sách: pinned-skills.json) từ repo gốc, đúng commit ghim.
 *
 *   node scripts/fetch-pinned-skills.mjs            # chỉ tải gói còn thiếu
 *   node scripts/fetch-pinned-skills.mjs --check    # chỉ báo gói nào thiếu, không tải
 *
 * An toàn: chỉ tải file nén mã nguồn của đúng commit (codeload.github.com), giải nén vào thư mục tạm,
 * chép đúng thư mục đã khai; KHÔNG chạy file nào trong gói. Thư mục đã có thì giữ nguyên, không ghi đè.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const list = JSON.parse(fs.readFileSync(path.join(root, 'pinned-skills.json'), 'utf8'));
const checkOnly = process.argv.includes('--check');
const SHA = /^[0-9a-f]{40}$/;

function missingOf(pack) {
  return pack.copy.filter((c) => !fs.existsSync(path.join(root, c.to)));
}

async function fetchPack(pack, todo) {
  if (!SHA.test(pack.commit) || !/^[\w.-]+\/[\w.-]+$/.test(pack.repo)) throw new Error(`khai báo sai: ${pack.id}`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `vss-${pack.id}-`));
  try {
    const url = `https://codeload.github.com/${pack.repo}/tar.gz/${pack.commit}`;
    const res = await fetch(url, { headers: { 'User-Agent': 'video-skills-suite' } });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
    const tgz = path.join(tmp, 'src.tgz');
    fs.writeFileSync(tgz, Buffer.from(await res.arrayBuffer()));
    const out = path.join(tmp, 'x');
    fs.mkdirSync(out);
    // Đường dẫn tương đối (không có "C:"), để tar của Git Bash không hiểu nhầm là máy từ xa.
    const t = spawnSync('tar', ['-xzf', '../src.tgz', '--strip-components=1'], { cwd: out, encoding: 'utf8' });
    if (t.status !== 0) throw new Error(`giải nén lỗi: ${t.stderr || t.error?.message}`);
    for (const c of todo) {
      const src = path.resolve(out, c.from);
      if (!src.startsWith(out + path.sep) || !fs.existsSync(src)) throw new Error(`không thấy ${c.from} trong ${pack.repo}@${pack.commit.slice(0, 7)}`);
      const dest = path.join(root, c.to);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.cpSync(src, dest, { recursive: true, dereference: false, filter: (p) => !fs.lstatSync(p).isSymbolicLink() });
      if (c.name) {
        const sk = path.join(dest, 'SKILL.md');
        if (fs.existsSync(sk)) fs.writeFileSync(sk, fs.readFileSync(sk, 'utf8').replace(/^name:\s*.*$/m, `name: ${c.name}`));
      }
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

let fail = 0;
for (const pack of list.packs) {
  const todo = missingOf(pack);
  if (!todo.length) { console.log(`  OK    ${pack.id} (đã có)`); continue; }
  if (checkOnly) { console.log(`  THIẾU ${pack.id}: ${todo.length} mục — chạy: node scripts/fetch-pinned-skills.mjs`); continue; }
  try {
    await fetchPack(pack, todo);
    console.log(`  OK    ${pack.id}: tải ${todo.length} mục từ ${pack.repo}@${pack.commit.slice(0, 7)} (${pack.why})`);
  } catch (e) {
    fail += 1;
    console.log(`  LỖI   ${pack.id}: ${e.message} — các skill khác vẫn dùng được; thử lại: node scripts/fetch-pinned-skills.mjs`);
  }
}
process.exitCode = fail ? 1 : 0;
