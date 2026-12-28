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

// Thư mục do lệnh này tải có dấu .pinned.json (repo + commit). Thiếu → tải; dấu khác commit ghim → tải lại
// (bản cũ chuyển vào _cap-nhat-sao-luu/, không xoá). Thư mục không có dấu (bản có sẵn trong kho) giữ nguyên.
const STAMP = '.pinned.json';
function stampOf(dir) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, STAMP), 'utf8')); } catch { return null; }
}
function missingOf(pack) {
  const need = pack.copy.filter((c) => {
    const p = path.join(root, c.to);
    if (!fs.existsSync(p)) return true;
    const s = fs.statSync(p).isDirectory() ? stampOf(p) : null;
    return Boolean(s && s.commit !== pack.commit);
  });
  // Mục nằm trong thư mục sắp tải lại cũng phải chép lại (vd. LICENSE trong thư mục skill).
  return pack.copy.filter((c) => need.includes(c) || need.some((n) => c.to.startsWith(`${n.to}/`)));
}
function moveAside(p) {
  const dest = path.join(root, '_cap-nhat-sao-luu', `pinned-${new Date().toISOString().replace(/[:.]/g, '-')}`, path.relative(root, p));
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.renameSync(p, dest);
  return dest;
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
      if (fs.existsSync(dest)) console.log(`  Bản ghim cũ của ${c.to} chuyển vào ${moveAside(dest)}`);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.cpSync(src, dest, { recursive: true, dereference: false, filter: (p) => !fs.lstatSync(p).isSymbolicLink() });
      if (fs.statSync(dest).isDirectory()) fs.writeFileSync(path.join(dest, STAMP), JSON.stringify({ repo: pack.repo, commit: pack.commit }) + '\n');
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
