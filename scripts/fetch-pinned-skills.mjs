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
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const list = JSON.parse(fs.readFileSync(path.join(root, 'pinned-skills.json'), 'utf8'));
const checkOnly = process.argv.includes('--check');
const SHA = /^[0-9a-f]{40}$/;

// Thư mục do lệnh này tải có dấu .pinned.json (repo + commit). Thiếu → tải; dấu khác commit ghim → tải lại
// (bản cũ chuyển vào _cap-nhat-sao-luu/, không xoá). Thư mục không có dấu: nếu git đang theo dõi (bản có sẵn
// trong kho riêng) thì giữ nguyên; không thì coi là bản chép dở → tải lại.
const STAMP = '.pinned.json';
function stampOf(dir) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, STAMP), 'utf8')); } catch { return null; }
}
const tracked = (rel) => fs.existsSync(path.join(root, '.git'))
  && spawnSync('git', ['-C', root, 'ls-files', '--error-unmatch', '--', rel], { encoding: 'utf8' }).status === 0;
function missingOf(pack) {
  const need = pack.copy.filter((c) => {
    const p = path.join(root, c.to);
    if (!fs.existsSync(p)) return true;
    if (!fs.statSync(p).isDirectory()) return false;
    const s = stampOf(p);
    if (s) return s.commit !== pack.commit;
    return !tracked(`${c.to}/SKILL.md`) && !tracked(c.to);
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

// Đọc file tar (ustar + pax/GNU tên dài) trong bộ nhớ. Trả [{ name, type: file|dir|symlink|other, data }].
function untar(buf) {
  const out = [];
  let off = 0; let longName = null; let paxPath = null;
  const str = (b) => { const i = b.indexOf(0); return (i === -1 ? b : b.subarray(0, i)).toString('utf8'); };
  while (off + 512 <= buf.length) {
    const h = buf.subarray(off, off + 512);
    if (h.every((x) => x === 0)) break;
    const size = parseInt(str(h.subarray(124, 136)).trim() || '0', 8);
    const flag = String.fromCharCode(h[156] || 48);
    const pre = str(h.subarray(345, 500));
    let name = (pre ? `${pre}/` : '') + str(h.subarray(0, 100));
    const data = buf.subarray(off + 512, off + 512 + size);
    off += 512 + Math.ceil(size / 512) * 512;
    if (flag === 'L') { longName = str(data); continue; }
    if (flag === 'x') { const m = data.toString('utf8').match(/\d+ path=([^\n]*)\n/); paxPath = m ? m[1] : null; continue; }
    if (flag === 'g') continue;
    if (paxPath) { name = paxPath; paxPath = null; }
    if (longName) { name = longName; longName = null; }
    const type = flag === '0' || flag === '\0' || flag === '7' ? 'file' : flag === '5' ? 'dir' : flag === '2' ? 'symlink' : 'other';
    out.push({ name: name.replace(/\/$/, ''), type, data: Buffer.from(data) });
  }
  return out;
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
    // Giải nén bằng chính Node (không dùng tar của hệ thống), chỉ lấy FILE THẬT nằm trong các mục đã khai.
    // Repo gốc có thể chứa symlink (vd. .claude/skills/hypit → ../../skills/hypit): tar có sẵn của Windows
    // không tạo được symlink và báo lỗi "Invalid argument"; ở đây symlink bị bỏ qua. Mỗi file được kiểm
    // kích thước sau khi ghi; thiếu một file là cả gói thất bại, không có gì được chép vào bộ.
    const prefix = `${pack.repo.split('/')[1]}-${pack.commit}`;
    const want = todo.map((c) => `${prefix}/${c.from}`);
    const inside = (n) => want.some((w) => n === w || n.startsWith(`${w}/`));
    const out = path.join(tmp, 'x');
    fs.mkdirSync(out);
    const entries = untar(zlib.gunzipSync(fs.readFileSync(tgz)));
    const files = entries.filter((e) => e.type === 'file' && inside(e.name));
    if (!files.length) throw new Error(`không thấy ${todo.map((c) => c.from).join(', ')} trong ${pack.repo}@${pack.commit.slice(0, 7)}`);
    for (const e of files) {
      const dest = path.resolve(out, e.name);
      if (!dest.startsWith(out + path.sep)) throw new Error(`đường dẫn lạ trong gói: ${e.name}`);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, e.data);
      if (fs.statSync(dest).size !== e.data.length) throw new Error(`ghi thiếu ${e.name}`);
    }
    const skipped = entries.filter((e) => e.type === 'symlink' && inside(e.name)).length;
    if (skipped) console.log(`  (${pack.id}: bỏ ${skipped} liên kết tắt trong gói, chỉ chép file thật)`);
    for (const c of todo) {
      const src = path.resolve(out, prefix, c.from);
      if (!src.startsWith(out + path.sep) || !fs.existsSync(src)) throw new Error(`không thấy ${c.from} trong ${pack.repo}@${pack.commit.slice(0, 7)}`);
      const dest = path.join(root, c.to);
      // Chép vào thư mục tạm cạnh đích, ghi dấu, rồi mới đổi tên: không bao giờ để lại bản chép dở mang tên thật.
      const stage = `${dest}.tai-${process.pid}`;
      fs.rmSync(stage, { recursive: true, force: true });
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.cpSync(src, stage, { recursive: true, dereference: false, filter: (p) => !fs.lstatSync(p).isSymbolicLink() });
      if (fs.statSync(stage).isDirectory()) {
        if (c.name) {
          const sk = path.join(stage, 'SKILL.md');
          if (fs.existsSync(sk)) fs.writeFileSync(sk, fs.readFileSync(sk, 'utf8').replace(/^name:\s*.*$/m, `name: ${c.name}`));
        }
        fs.writeFileSync(path.join(stage, STAMP), JSON.stringify({ repo: pack.repo, commit: pack.commit }) + '\n');
      }
      if (fs.existsSync(dest)) console.log(`  Bản cũ của ${c.to} chuyển vào ${moveAside(dest)}`);
      fs.renameSync(stage, dest);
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
