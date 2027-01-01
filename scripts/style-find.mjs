#!/usr/bin/env node
/**
 * Tìm phong cách edit trong danh mục chung (pipeline.config.json › styleMatrix + style-library). Không cần mạng.
 *   npm run -s style:find                                   danh mục gọn
 *   npm run -s style:find -- "<mô tả>" [--ratio 9:16] [--cast 0|1|2|quay] [--json]
 *   npm run -s style:find -- --id <mã> [--json]             xem một phong cách: luật viết, thứ cần, việc không làm được
 *   ... --project <dự án>                                   ghi kết quả vào 01-research-style/style-search.json
 *   ... --project <dự án> --chon <mã> --ly-do "..."          chốt phong cách có sẵn hoặc vừa nhận
 *   ... --project <dự án> --tu-thiet-ke --ly-do "..." [--bo-qua-github "<lời người dùng>"]
 *   --xuat <file>        ghi bản chụp danh mục cho bộ Content
 *   --nap-lich-su        nạp lại lịch sử từ các dự án đã giao
 */
import fs from 'node:fs';
import path from 'node:path';
import { card, findStyle, loadCatalog, projectsBase, readiness, statusText } from './lib/style-catalog.mjs';
import { CASTS, LEVELS, matchStyles, parseCast } from './lib/style-match.mjs';
import { readSearch, searchFile, searchProblem, updateSearch } from './lib/style-search.mjs';

const args = process.argv.slice(2);
const VALUED = new Set(['--ratio', '--cast', '--id', '--project', '--chon', '--ly-do', '--bo-qua-github', '--xuat', '--limit']);
const FLAGS = new Set(['--json', '--tu-thiet-ke', '--nap-lich-su']);
const opt = {}; const text = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (VALUED.has(a)) { const v = args[++i]; if (v == null || v.startsWith('--')) fail(`Thiếu giá trị sau ${a}`); opt[a] = v; }
  else if (FLAGS.has(a)) opt[a] = true;
  else if (a.startsWith('--')) fail(`Không có tùy chọn ${a}`);
  else text.push(a);
}
function fail(msg, code = 1) { console.error(msg); process.exit(code); }
const print = (o) => console.log(JSON.stringify(o, null, 2));
const levelText = (c) => c.level + (c.missing.length ? `: ${c.missing.join('; ')}` : '');

function show(c) {
  console.log(`${c.label} (${c.id})\n  Mức: ${levelText(c)}\n  Hướng: ${c.track}${c.skill ? ` · skill ${c.skill}` : ''} · ${c.status}`);
  console.log(`  Khung: ${c.ratios.join(', ') || 'theo mẫu'} · Người nói: ${c.cast.map((x) => CASTS[x]).join(' hoặc ') || 'theo mẫu'}${c.seconds ? ` · ${c.seconds[0] === c.seconds[1] ? c.seconds[0] : c.seconds.join(' đến ')} giây` : ''}`);
  if (c.bestFor) console.log(`  Hợp với: ${c.bestFor}`);
  if (c.inputs.length) console.log(`  Cần đưa vào: ${c.inputs.join('; ')}`);
  if (c.scriptRules.length) console.log(`  Luật viết: ${c.scriptRules.join('; ')}`);
  if (c.cannot.length) console.log(`  Không làm được: ${c.cannot.join('; ')}`);
}

try {
  const catalog = loadCatalog();
  const dir = opt['--project'] ? path.join(projectsBase, opt['--project']) : null;
  if (dir && !fs.existsSync(path.join(dir, 'pipeline.state.json'))) fail(`Không có dự án "${opt['--project']}".`);
  const query = text.join(' ').trim();

  if (opt['--nap-lich-su']) {
    const { rebuildHistory } = await import('./lib/style-history.mjs');
    const n = rebuildHistory(); console.log(`Đã nạp lịch sử ${n} dự án đã giao.`);
  } else if (opt['--xuat']) {
    // Bản chụp không mang phong cách học riêng của máy, lịch sử hay mức sẵn sàng.
    const styles = catalog.filter((e) => !e.learned && e.source !== 'community').map((e) => { const c = card(e, { check: false }); delete c.status; delete c.delivered; return c; });
    fs.writeFileSync(path.resolve(opt['--xuat']), JSON.stringify({ schemaVersion: 1, snapshotDate: new Date().toISOString().slice(0, 10), styles }, null, 2) + '\n', 'utf8');
    console.log(`Đã ghi ${styles.length} phong cách → ${opt['--xuat']}`);
  } else if (opt['--chon'] || opt['--tu-thiet-ke']) {
    if (!dir) fail('Ghi lựa chọn cần --project <dự án>.');
    if (!opt['--ly-do']?.trim()) fail('Ghi lựa chọn cần --ly-do "...".');
    let chon;
    if (opt['--tu-thiet-ke']) {
      chon = { loai: 'tu-thiet-ke', lyDo: opt['--ly-do'], ...(opt['--bo-qua-github'] ? { boQuaGithub: opt['--bo-qua-github'] } : {}) };
    } else {
      const e = findStyle(catalog, opt['--chon']);
      if (!e) fail(`Danh mục không có "${opt['--chon']}". Xem: npm run -s style:find`);
      const state = JSON.parse(fs.readFileSync(path.join(dir, 'pipeline.state.json'), 'utf8'));
      if (state.track !== e.track && state.track !== 'reference-remake') fail(`Phong cách ${e.id} thuộc hướng ${e.track}, dự án đang ở hướng ${state.track}. Tạo dự án đúng hướng: npm run pipe:new -- --name <tên> --track ${e.track} --style ${e.id}`, 2);
      const r = readiness(e);
      chon = { loai: e.source === 'community' ? 'cong-dong' : 'co-san', id: e.id, label: e.label, muc: r.level, thieu: r.missing, lyDo: opt['--ly-do'] };
      if (!readSearch(dir)?.tang?.coSan) updateSearch(dir, { moTa: query || e.label, tang: { coSan: { ketQua: e.id, ungVien: [{ id: e.id, diem: 1 }] } } });
    }
    updateSearch(dir, { ...(query ? { moTa: query } : {}), chon });
    const p = searchProblem(dir);
    console.log(p ? `Đã ghi nhưng CHƯA ĐỦ: ${p}` : `Đã ghi lựa chọn: ${searchFile(dir)}`);
    if (p) process.exit(2);
  } else if (opt['--id']) {
    const e = findStyle(catalog, opt['--id']);
    if (!e) { if (opt['--json']) print({ level: LEVELS.none, id: opt['--id'] }); else console.log(`${LEVELS.none}: danh mục không có mã "${opt['--id']}".`); process.exit(3); }
    if (opt['--json']) print(card(e)); else show(card(e));
  } else if (!query) {
    const list = catalog.map((e) => card(e));
    if (opt['--json']) print({ styles: list });
    else {
      for (const c of list) console.log(`${c.level === LEVELS.ready ? '✓' : '△'} ${c.id} · ${c.label} · ${c.ratios.join('/') || 'theo mẫu'} · ${c.status}${c.missing.length ? ` · thiếu ${c.missing.join('; ')}` : ''}`);
      console.log('✓ làm được ngay, △ cần bổ sung. Chi tiết: npm run -s style:find -- --id <mã>');
    }
  } else {
    const r = matchStyles(query, catalog, { cast: parseCast(opt['--cast']), ratio: opt['--ratio'] || null });
    const near = r.results.filter((x) => x.id !== r.match && x.score > 0.1).slice(0, 2);
    const best = r.match ? card(catalog.find((e) => e.id === r.match)) : null;
    const level = best?.level || LEVELS.none;
    if (dir) updateSearch(dir, { moTa: query, tang: { coSan: { ketQua: r.match, muc: level, ungVien: r.results.slice(0, 3).map((x) => ({ id: x.id, diem: x.score })), chuaKhop: r.missing } } });
    if (opt['--json']) print({ query, level, style: best, score: best ? r.results[0].score : 0, notes: best ? r.results[0].notes : [], missingWords: r.missing, near: near.map((x) => ({ id: x.id, label: catalog.find((e) => e.id === x.id).label, score: x.score, notes: x.notes })) });
    else {
      if (best) { show(best); if (r.results[0].notes.length) console.log(`  Lưu ý: ${r.results[0].notes.join('; ')}`); }
      else console.log(`${LEVELS.none} trong bộ Edit.`);
      if (r.missing.length) console.log(`  Từ chưa khớp: ${r.missing.join(', ')}`);
      if (near.length) console.log(`  Gần nhất: ${near.map((x) => `${catalog.find((e) => e.id === x.id).label} (${x.id})${x.notes.length ? ` ${x.notes.join(', ')}` : ''}`).join(' | ')}`);
      if (!best) console.log(`  Bước sau: npm run skills:hunt -- --style "${query}"${dir ? ` --project ${opt['--project']}` : ''}`);
      else if (dir) console.log(`  Chốt: npm run -s style:find -- --project ${opt['--project']} --chon ${best.id} --ly-do "..."`);
    }
  }
} catch (e) { fail(`Lỗi: ${e.message}`); }
