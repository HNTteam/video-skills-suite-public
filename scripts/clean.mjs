#!/usr/bin/env node
/**
 * Dọn file thừa của bộ Edit. Mặc định CHỈ LIỆT KÊ.
 *   npm run clean                                       liệt kê mọi dự án đã giao + phần dùng chung
 *   npm run clean -- --project <dự án> [--chi-tiet]     chỉ một dự án, in từng file
 *   ... --cac-nhom demo-cu,cache                        chỉ các nhóm này
 *   ... --project <dự án>|--tat-ca --apply              chuyển vào _thung-cho/<ngày>/ (chưa xóa)
 *   npm run clean -- --khoi-phuc <ngày>                 trả một lô về chỗ cũ
 *   npm run clean -- --thung-cho                        xem các lô đang chờ
 *   npm run clean -- --xoa-han [--xac-nhan <ngày,...>]   xóa lô quá 30 ngày; không có --xac-nhan thì chỉ liệt kê
 */
import fs from 'node:fs';
import path from 'node:path';
import { GROUPS, gateMark, home, projectItems, projectsBase, roots, sharedItems } from './lib/cleanup.mjs';
import { batches, HOLD_DAYS, human, moveToTrash, purge, restore } from './lib/trash.mjs';

const args = process.argv.slice(2);
const VAL = ['--project', '--cac-nhom', '--khoi-phuc', '--xac-nhan']; const FLAG = ['--tat-ca', '--apply', '--chi-tiet', '--thung-cho', '--xoa-han', '--json'];
const o = {};
for (let i = 0; i < args.length; i++) {
  if (VAL.includes(args[i])) { const v = args[i + 1]; if (!v || v.startsWith('--')) die(`Thiếu giá trị sau ${args[i]}`); o[args[i]] = v; i++; } else if (FLAG.includes(args[i])) o[args[i]] = true; else die(`Không có tùy chọn ${args[i]}`);
}
function die(m, c = 1) { console.error(m); process.exit(c); }

try {
  if (o['--khoi-phuc']) {
    const r = restore(home, o['--khoi-phuc']); console.log(`Đã trả ${r.files} file (${human(r.bytes)}) về chỗ cũ.`);
  } else if (o['--thung-cho'] || o['--xoa-han']) {
    const list = batches(home);
    if (o['--xoa-han'] && o['--xac-nhan']) {
      const r = purge(home, o['--xac-nhan'].split(',').map((x) => x.trim()).filter(Boolean)); console.log(`Đã xóa hẳn ${r.batches} lô, ${human(r.bytes)}.`);
    } else {
      const show = o['--xoa-han'] ? list.filter((b) => b.expired) : list;
      for (const b of show) console.log(`${b.batch} · ${b.files} file · ${human(b.bytes)} · ${b.ageDays} ngày${b.expired ? ' · quá hạn' : ''}`);
      if (!show.length) console.log(o['--xoa-han'] ? `Không có lô nào quá ${HOLD_DAYS} ngày.` : 'Thùng chờ trống.');
      else if (o['--xoa-han']) console.log(`Chưa xóa gì. Xóa hẳn, không lấy lại được: npm run clean -- --xoa-han --xac-nhan ${show.map((b) => b.batch).join(',')}`);
    }
  } else {
    const groups = o['--cac-nhom']?.split(',').map((x) => x.trim()).filter(Boolean);
    const bad = groups?.filter((g) => !GROUPS[g]);
    if (bad?.length) die(`Không có nhóm ${bad.join(', ')}. Các nhóm: ${Object.keys(GROUPS).join(', ')}`);
    const one = o['--project'];
    if (one && (path.basename(one) !== one || !fs.existsSync(path.join(projectsBase, one, 'pipeline.state.json')))) die(`Không có dự án "${one}".`);
    if (o['--apply'] && !one && !o['--tat-ca']) die('--apply cần --project <dự án> hoặc --tat-ca.');
    const names = one ? [one] : fs.existsSync(projectsBase) ? fs.readdirSync(projectsBase).filter((n) => fs.existsSync(path.join(projectsBase, n, 'pipeline.state.json'))) : [];
    const items = []; const skipped = []; const owners = new Set();
    for (const n of names) {
      const r = projectItems(path.join(projectsBase, n));
      if (r.skip) skipped.push(`${n}: ${r.skip}`);
      for (const i of r.items) items.push({ ...i, owner: n });
    }
    if (!one) { const r = sharedItems(); skipped.push(...r.skip); items.push(...r.items.map((i) => ({ ...i, owner: 'dùng chung' }))); }
    const use = items.filter((i) => !groups || groups.includes(i.group));
    const total = use.reduce((s, i) => s + i.size, 0);
    if (o['--json']) { console.log(JSON.stringify({ total, files: use.length, items: use.map((i) => ({ ...i, file: path.relative(home, i.file).split(path.sep).join('/') })), skipped }, null, 2)); if (!o['--apply']) process.exit(0); }
    else {
      for (const [g, d] of Object.entries(GROUPS)) {
        const mine = use.filter((i) => i.group === g);
        if (!mine.length) continue;
        console.log(`\n${d.label} (${g}): ${human(mine.reduce((s, i) => s + i.size, 0))}, ${mine.length} file\n  Cần lại thì: ${d.redo}`);
        const by = new Map(); for (const i of mine) by.set(i.owner, [...(by.get(i.owner) || []), i]);
        for (const [who, l] of by) {
          console.log(`  - ${who}: ${human(l.reduce((s, i) => s + i.size, 0))}`);
          const top = o['--chi-tiet'] ? l : one ? [...l].sort((a, b) => b.size - a.size).slice(0, 6) : [];
          for (const i of top) console.log(`      ${path.relative(home, i.file).split(path.sep).join('/')} · ${human(i.size)}`);
          if (top.length && top.length < l.length) console.log(`      và ${l.length - top.length} file nhỏ hơn (thêm --chi-tiet để xem hết)`);
        }
      }
      console.log(`\nTổng có thể dọn: ${human(total)}, ${use.length} file.`);
      if (skipped.length) console.log(`Không đụng tới:\n${skipped.map((s) => `  - ${s}`).join('\n')}`);
    }
    if (!o['--apply']) { if (use.length) console.log('Chưa dọn gì. Muốn chuyển vào thùng chờ (lấy lại được): thêm --project <dự án> hoặc --tat-ca, và --apply'); }
    else if (!use.length) console.log('Không có gì để dọn.');
    else {
      for (const i of use) if (i.owner !== 'dùng chung') owners.add(i.owner);
      const before = new Map([...owners].map((n) => [n, gateMark(path.join(projectsBase, n))]));
      const r = moveToTrash(home, roots, use, { verify: () => { const n = [...before].find(([k, v]) => gateMark(path.join(projectsBase, k)) !== v); return n ? `Dọn làm đổi trạng thái duyệt của ${n[0]}.` : null; } });
      console.log(`Đã chuyển ${r.files} file (${human(r.bytes)}) vào ${r.dir}\nLấy lại: npm run clean -- --khoi-phuc ${r.batch}`);
    }
  }
} catch (e) { die(`Lỗi: ${e.message}`); }
