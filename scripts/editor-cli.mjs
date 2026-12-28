#!/usr/bin/env node
/**
 * editor-cli — cho agent đọc/sửa timeline của Xưởng Dựng (projects/<du-an>/editor/timeline.json) an toàn.
 *
 *   Hướng dùng: dựng trên chat (pipe:run … render,demo) → pipe:demo TỰ gọi "prepare" → người dùng mở trình edit
 *   (npm run pipe:edit) chỉnh các điểm muốn sửa → bấm "Xuất hoàn thiện" (master + QC + bàn giao). Không dựng từ đầu ở đây.
 *
 *   npm run editor:import   -- --project <du-an> [--rerender] [--patch-engine]
 *   node scripts/editor-cli.mjs prepare --project <du-an>   # như import, tự vá engine (có sao lưu), mang chỉnh tay sang bản mới
 *   node scripts/editor-cli.mjs open    --project <du-an>   # prepare nếu cần rồi mở trình edit đúng dự án
 *   npm run editor:cli -- show      --project <du-an> [--json]
 *   npm run editor:cli -- validate  --project <du-an> [--file ban-nhap.json]
 *   npm run editor:cli -- apply     --project <du-an> --ops ops.json [--dry-run]
 *   npm run editor:cli -- history   --project <du-an>
 *   npm run editor:cli -- restore   --project <du-an> --rev <số>
 *
 * apply: KIỂM TRA trước (validate sau khi áp ops), hợp lệ mới ghi; mỗi lần ghi tăng revision + lưu lịch sử.
 * Giao diện đang mở tự tải lại thay đổi (bản người dùng đang sửa dở được cất thành bản nháp, không mất).
 * ops.json = mảng thao tác, xem apps/editor/shared/timeline.mjs › applyOps (add-clip, update-clip, delete-clip,
 * move-clip, split-clip, duplicate-clip, add-track, update-track, set-settings, add-asset, set-caption-words).
 * Thời gian tính bằng KHUNG HÌNH (frame) theo settings.fps.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate, applyOps, clipEnd, totalFrames } from '../apps/editor/shared/timeline.mjs';

process.on('uncaughtException', (e) => { console.error(`LỖI: ${e.stack || e.message}`); process.exit(1); });
process.on('unhandledRejection', (e) => { console.error(`LỖI: ${e?.stack || e}`); process.exit(1); });
const argv = process.argv.slice(2);
const cmd = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'show';
const arg = (f, d = null) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const has = (f) => argv.includes(f);

const project = arg('--project');
if (!project) { console.error('Thiếu --project <du-an>'); process.exit(1); }

// nạp module máy chủ (cần node_modules của apps/editor cho import)
const store = await import('../apps/editor/server/store.mjs');
const { projectDir } = await import('../apps/editor/server/paths.mjs');
const name = path.basename(projectDir(project));

function show(tl) {
  const fps = tl.settings.fps;
  console.log(`Dự án ${name} · rev ${tl.revision} · ${tl.settings.aspect} ${tl.settings.width}x${tl.settings.height} @${fps} · ${(totalFrames(tl) / fps).toFixed(2)}s`);
  if (tl.importReport) console.log(`Nhập: ${tl.importReport.mode}${tl.importReport.mode === 'flattened' ? ' (video đã gộp sẵn — không tách lớp)' : ''}`);
  for (const t of tl.tracks) {
    const cs = tl.clips.filter((c) => c.trackId === t.id).sort((a, b) => a.start - b.start);
    console.log(`\n[${t.id}] ${t.name} (${t.kind}${t.role ? `/${t.role}` : ''})${t.muted ? ' TẮT TIẾNG' : ''}${t.hidden ? ' ẨN' : ''}${t.locked ? ' KHOÁ' : ''} — ${cs.length} clip`);
    for (const c of cs.slice(0, 40)) {
      const label = c.type === 'caption' ? c.caption.words.map((w) => w.w).join(' ') : c.type === 'text' ? c.text.content : tl.assets[c.assetId]?.name;
      console.log(`  ${c.id}  ${String(c.start).padStart(5)}–${String(clipEnd(c)).padStart(5)}f  ${c.type.padEnd(7)} ${label || ''}`.slice(0, 160));
    }
    if (cs.length > 40) console.log(`  … ${cs.length - 40} clip nữa (dùng --json để xem hết)`);
  }
}

async function doImport({ patch, rerender, quiet }) {
  const { importProject, patchEngineHideCaptions, engineInfo } = await import('../apps/editor/server/importer.mjs');
  const say = quiet ? () => {} : (m) => console.log(m);
  if (patch) {
    const r = patchEngineHideCaptions(name);
    if (r.changed.length) console.log(`Đã vá engine (${r.adapter}) để render được hình sạch: ${r.changed.join(', ')} — sao lưu ở ${r.backup} (mặc định engine vẫn render như cũ)`);
  }
  say(`Engine: ${JSON.stringify(engineInfo(name))}`);
  const t0 = Date.now();
  const r = await importProject(name, { log: say, onProgress: quiet ? null : (p) => process.stdout.write(`\r  ${Math.round(p * 100)}%   `), rerender });
  const rep = r.report;
  const sec = ((Date.now() - t0) / 1000).toFixed(1);
  if (rep.mode === 'flattened') console.log(`Timeline: 1 clip ĐÃ GỘP — ${rep.flattenReason || 'dự án không có engine tách lớp'} — ${sec}s`);
  else console.log(`Timeline [${rep.adapter}]: ${rep.summary || `${rep.counts.scenes} cảnh · ${rep.counts.captions} phụ đề · ${rep.counts.sfx} SFX · giọng + nhạc tách track`} — ${sec}s${rep.cleanReused === undefined ? '' : ` (${rep.cleanReused ? 'dùng lại hình sạch, dữ liệu cảnh không đổi' : `render hình sạch ${rep.cleanRenderSec}s`})`}`);
  if (rep.layers?.inPicture?.length) console.log(`  Còn nằm sẵn trong hình: ${rep.layers.inPicture.join(' · ')}`);
  for (const n of rep.notes || []) say(`  • ${n}`);
  if (rep.rebase) {
    console.log(`Có chỉnh tay từ trước (rev ${rep.rebase.fromRevision}, vẫn nằm trong lịch sử): mang sang ${rep.rebase.carried} phần + ${rep.rebase.addedByUser} clip tự thêm.`);
    for (const n of rep.rebase.notCarried) console.log(`  KHÔNG mang sang được: ${n.what} — ${n.reason}`);
    for (const d of rep.rebase.dropped) console.log(`  Bỏ vì đè lên clip mới: ${d}`);
  }
  // ghi vào trạng thái dây chuyền: timeline đã khớp với demo hiện tại
  const sf = path.join(projectDir(name), 'pipeline.state.json');
  try {
    const st = JSON.parse(fs.readFileSync(sf, 'utf8'));
    st.editorTimeline = { ...(st.editorTimeline || {}), preparedForDemo: st.demoVersion || 0, preparedAt: new Date().toISOString() };
    fs.writeFileSync(sf, JSON.stringify(st, null, 2) + '\n');
  } catch {}
  return r;
}

if (cmd === 'import' || cmd === 'prepare') {
  try {
    const r = await doImport({ patch: has('--patch-engine'), rerender: has('--rerender'), quiet: has('--quiet') });
    if (cmd === 'import' && !has('--quiet')) show(r.timeline);
  } catch (e) {
    if (e.code === 'NEED_PATCH' && cmd === 'prepare') {
      try { await doImport({ patch: true, rerender: has('--rerender'), quiet: has('--quiet') }); }
      catch (e2) { console.error(`LỖI: ${e2.message}`); process.exit(1); }
    } else {
      console.error(`\nLỖI: ${e.message}`);
      if (e.code === 'NEED_PATCH') console.error('→ chạy lại với --patch-engine (thêm công tắc render hình sạch, có sao lưu, mặc định render như cũ).');
      process.exit(1);
    }
  }
} else if (cmd === 'open') {
  const tl = store.loadTimeline(name);
  let st = {};
  try { st = JSON.parse(fs.readFileSync(path.join(projectDir(name), 'pipeline.state.json'), 'utf8')); } catch {}
  const outdated = tl && st.demoVersion && st.editorTimeline?.preparedForDemo !== st.demoVersion;
  if (!tl || outdated) {
    console.log(outdated ? `Bản dựng mới từ chat (demo v${st.demoVersion}) — cập nhật timeline, giữ chỉnh tay cũ ở lịch sử...` : 'Chuẩn bị timeline lần đầu...');
    try { await doImport({ patch: true, rerender: false, quiet: false }); }
    catch (e) { console.error(`LỖI: ${e.message}`); process.exit(1); }
  }
  const { spawn } = await import('node:child_process');
  const child = spawn(process.execPath, [fileURLToPath(new URL('../apps/editor/launch.mjs', import.meta.url)), '--project', name, ...argv.filter((x) => x === '--no-open')], { stdio: 'inherit' });
  child.on('exit', (c) => process.exit(c ?? 0));
} else if (cmd === 'show') {
  const tl = store.loadTimeline(name);
  if (!tl) { console.error('Chưa có timeline — chạy npm run editor:import hoặc tạo trong giao diện.'); process.exit(1); }
  has('--json') ? console.log(JSON.stringify(tl, null, 2)) : show(tl);
} else if (cmd === 'validate') {
  const f = arg('--file');
  const tl = f ? JSON.parse(fs.readFileSync(f, 'utf8')) : store.loadTimeline(name);
  const v = validate(tl);
  for (const e of v.errors) console.log(`LỖI  ${e}`);
  for (const w of v.warnings) console.log(`CẢNH BÁO  ${w}`);
  console.log(v.ok ? 'HỢP LỆ' : 'KHÔNG HỢP LỆ');
  process.exit(v.ok ? 0 : 3);
} else if (cmd === 'apply') {
  const cur = store.loadTimeline(name);
  if (!cur) { console.error('Chưa có timeline.'); process.exit(1); }
  const ops = JSON.parse(fs.readFileSync(arg('--ops'), 'utf8'));
  let res;
  try { res = applyOps(cur, Array.isArray(ops) ? ops : ops.ops); } catch (e) { console.error(`LỖI: ${e.message}`); process.exit(3); }
  const v = validate(res.timeline);
  for (const l of res.log) console.log(`  · ${l}`);
  for (const w of v.warnings) console.log(`CẢNH BÁO  ${w}`);
  if (!v.ok) { for (const e of v.errors) console.log(`LỖI  ${e}`); console.log('KHÔNG GHI (timeline sau khi áp không hợp lệ).'); process.exit(3); }
  if (has('--dry-run')) { console.log('HỢP LỆ (dry-run, chưa ghi).'); process.exit(0); }
  const r = store.saveTimeline(name, res.timeline, { baseRevision: cur.revision, source: 'cli' });
  if (!r.ok) { console.error(r.conflict ? 'Xung đột: timeline vừa đổi — chạy lại.' : (r.errors || []).join('; ')); process.exit(3); }
  console.log(`Đã ghi rev ${r.timeline.revision}.`);
} else if (cmd === 'history') {
  for (const h of store.listHistory(name)) console.log(`${h.file}  ${h.at}${h.draft ? '  (nháp của giao diện)' : ''}`);
} else if (cmd === 'restore') {
  const rev = String(arg('--rev')).padStart(6, '0');
  const old = store.readHistory(name, `rev-${rev}.json`);
  const cur = store.loadTimeline(name);
  const r = store.saveTimeline(name, { ...old, revision: cur.revision }, { baseRevision: cur.revision, source: 'cli-restore' });
  console.log(r.ok ? `Đã khôi phục nội dung rev ${Number(rev)} thành rev ${r.timeline.revision}.` : (r.errors || []).join('; '));
} else {
  console.error(`Không biết lệnh "${cmd}"`);
  process.exit(1);
}
