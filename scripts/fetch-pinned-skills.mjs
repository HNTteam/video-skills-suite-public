#!/usr/bin/env node
/**
 * Tải skill bên thứ ba không nằm sẵn trong kho (danh sách: pinned-skills.json) từ repo gốc, đúng commit ghim.
 *
 *   node scripts/fetch-pinned-skills.mjs            # chỉ tải gói còn thiếu
 *   node scripts/fetch-pinned-skills.mjs --check    # chỉ báo gói nào thiếu, không tải
 *
 * An toàn: chỉ lấy cây Git của đúng commit (codeload.github.com), giải nén vào thư mục tạm,
 * chép đúng thư mục đã khai; KHÔNG chạy file nào trong gói. Thư mục đã có thì giữ nguyên, không ghi đè.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {inside,openSource,materialize,inspect,validatePacks} from './lib/safe-github.mjs';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const list = JSON.parse(fs.readFileSync(path.join(root, 'pinned-skills.json'), 'utf8'));
const checkOnly = process.argv.includes('--check');
validatePacks(list.packs);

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
    const p = inside(root,c.to);
    if (!fs.existsSync(p)) return true;
    if (!fs.statSync(p).isDirectory()) return false;
    const s = stampOf(p);
    if (s) return s.repo !== pack.repo || s.commit !== pack.commit || !fs.existsSync(path.join(p,"SKILL.md"));
    return !tracked(`${c.to}/SKILL.md`) && !tracked(c.to);
  });
  // Mục nằm trong thư mục sắp tải lại cũng phải chép lại (vd. LICENSE trong thư mục skill).
  return pack.copy.filter((c) => need.includes(c) || need.some((n) => c.to.startsWith(`${n.to}/`)));
}
function fetchPack(pack,todo) {
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'hct-pin-'));
  const checkout=path.join(temp,'git');
  const stage=path.join(temp,'package');
  const backup=inside(root,'_cap-nhat-sao-luu/pinned-'+randomUUID());
  const done=[];
  try {
    openSource(checkout,'https://github.com/'+pack.repo+'.git',pack.commit);
    materialize(checkout,pack.commit,todo.map(c=>c.from));
    for(const c of todo) {
      const source=inside(checkout,c.from);
      const target=inside(stage,c.to);
      fs.mkdirSync(path.dirname(target),{recursive:true});
      fs.cpSync(source,target,{recursive:true});
      if(fs.statSync(target).isDirectory()){
        const md=inside(target,'SKILL.md');
        if(!fs.existsSync(md))throw Error('Thiếu SKILL.md: '+c.from);
        if(c.name) fs.writeFileSync(md,fs.readFileSync(md,'utf8').replace(/^name:.*$/m,'name: '+c.name));
        fs.writeFileSync(path.join(target,STAMP),JSON.stringify({repo:pack.repo,commit:pack.commit})+'\n');
      }
    }
    inspect(stage);
    for(const c of todo.filter(c=>!todo.some(other=>c.to.startsWith(other.to+'/')))) {
      const dest=inside(root,c.to);
      const pending=dest+'.'+randomUUID()+'.tmp';
      const saved=inside(backup,c.to);
      fs.mkdirSync(path.dirname(dest),{recursive:true});
      try{
        fs.cpSync(inside(stage,c.to),pending,{recursive:true,errorOnExist:true,force:false});
        if(fs.existsSync(dest)){
          fs.mkdirSync(path.dirname(saved),{recursive:true});
          fs.renameSync(dest,saved);
        }
        done.push({dest,saved});
        fs.renameSync(pending,dest);
      } finally {fs.rmSync(pending,{force:true,recursive:true})}
    }
  } catch(e) {
    for(const {dest,saved} of done.reverse()) {
      if(fs.existsSync(dest))fs.renameSync(dest,dest+'.failed-'+randomUUID());
      if(fs.existsSync(saved))fs.renameSync(saved,dest);
    }
    throw e;
  } finally {fs.rmSync(temp,{force:true,recursive:true,maxRetries:4,retryDelay:250})}
}


let fail = 0;
for (const pack of list.packs) {
  const todo = missingOf(pack);
  if (!todo.length) { console.log(`  OK    ${pack.id} (đã có)`); continue; }
  if (checkOnly) { fail++; console.log(`  THIẾU ${pack.id}: ${todo.length} mục — chạy: node scripts/fetch-pinned-skills.mjs`); continue; }
  try {
    await fetchPack(pack, todo);
    console.log(`  OK    ${pack.id}: tải ${todo.length} mục từ ${pack.repo}@${pack.commit.slice(0, 7)} (${pack.why})`);
  } catch (e) {
    fail += 1;
    console.log(`  LỖI   ${pack.id}: ${e.message} — các skill khác vẫn dùng được; thử lại: node scripts/fetch-pinned-skills.mjs`);
  }
}
process.exitCode = fail ? 1 : 0;
