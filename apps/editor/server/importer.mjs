/**
 * editor:import — dựng timeline NHIỀU LỚP từ một dự án đã dựng xong trên chat, KHÔNG nhân đôi phụ đề/giọng/SFX.
 *
 * Mỗi hướng edit có 1 bộ chuyển đổi (server/adapters/*.mjs) cùng giao diện { id, label, detect(ctx), patch?(ctx), build(ctx) }:
 *   editorial-mascot  — EditorialMascotReel: hình sạch theo cảnh + phụ đề + giọng + nhạc + SFX của engine
 *   remotion-social   — MainVideo: nền sạch + chữ (title/subtitle) sửa được + lớp âm thanh của bước master
 *   talking-head      — chuỗi script cut-silence/zoom/sub/SFX: đoạn cắt thật trên footage gốc + keyframe zoom + sub/SFX gắn đoạn
 * Không bộ nào nhận → 1 clip "ĐÃ GỘP" (flattened) kèm lý do, không thêm track nào khác.
 * detect() trả { needPatch, switchName } khi engine cần thêm công tắc (mặc định tắt → render như cũ), hoặc { flatten: lý do }.
 * Không bao giờ ghi vào file gốc của dự án (trừ khi vá engine — có sao lưu); mọi thứ mới nằm trong projects/<du-an>/editor/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { projectDir, editorDir, suiteRoot } from './paths.mjs';
import { probe } from './media.mjs';
import { makeClip } from '../shared/timeline.mjs';
import { loadTimeline, saveTimeline } from './store.mjs';
import { rebase } from './rebase.mjs';
import { addAsset, timelineLike } from './adapters/kit.mjs';
import { editorialMascot } from './adapters/editorial-mascot.mjs';
import { remotionSocial } from './adapters/remotion-social.mjs';
import { talkingHead } from './adapters/talking-head.mjs';

export const ADAPTERS = [editorialMascot, remotionSocial, talkingHead];

function loadState(dir) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, 'pipeline.state.json'), 'utf8')); } catch { return {}; }
}

function baseCtx(project) {
  const dir = projectDir(project);
  const engine = path.join(dir, '04-build-render', 'engine');
  const props = path.join(dir, '04-build-render', 'props.json');
  const rendered = path.join(dir, '04-build-render', 'rendered.mp4');
  const info = { engine: fs.existsSync(path.join(engine, 'package.json')) ? engine : null, props: fs.existsSync(props) ? props : null, rendered: fs.existsSync(rendered) ? rendered : null };
  return { project, dir, ed: editorDir(project), info, state: loadState(dir), suiteRoot };
}

/** Bộ chuyển đổi nào nhận dự án này (lần lượt; bộ trả { flatten } thì dừng và ghi lý do) */
function pick(ctx) {
  for (const a of ADAPTERS) {
    const d = a.detect(ctx);
    if (d) return { adapter: a, det: d };
  }
  return { adapter: null, det: null };
}

export function engineInfo(project) {
  const ctx = baseCtx(project);
  const { adapter, det } = pick(ctx);
  const info = { ...ctx.info, track: ctx.state.track || null };
  info.template = adapter && !det.flatten ? adapter.id : null;
  info.adapter = adapter?.id || null;
  if (det?.flatten) info.flattenReason = det.flatten;
  if (info.template) { info.needPatch = !!det.needPatch; info.switchName = det.switchName || null; }
  // tương thích 3.1: cờ cũ của editorial-mascot
  if (info.template === 'editorial-mascot') info.hideCaptionsSupported = !det.needPatch;
  return info;
}

/**
 * Vá engine của dự án để có công tắc render hình sạch (editorial-mascot: hideCaptions; remotion-social: hideText).
 * Mặc định công tắc TẮT → engine render y như cũ. Sao lưu file gốc vào editor/engine-backup/ trước khi sửa.
 */
export function patchEngine(project) {
  const ctx = baseCtx(project);
  const { adapter, det } = pick(ctx);
  if (!adapter || det.flatten || !adapter.patch) throw new Error(`dự án này không có engine cần vá${det?.flatten ? ` (${det.flatten})` : ''}`);
  const backupDir = path.join(ctx.ed, 'engine-backup', new Date().toISOString().replace(/[:.]/g, '-'));
  const changed = adapter.patch({ ...ctx, backupDir });
  return { changed, backup: changed.length ? backupDir : null, adapter: adapter.id };
}
/** tên cũ (3.1) — giữ cho CLI/agent */
export const patchEngineHideCaptions = patchEngine;

export async function importProject(project, { onProgress, signal, log = () => {}, rerender = false } = {}) {
  const ctx = baseCtx(project);
  fs.mkdirSync(path.join(ctx.ed, 'media'), { recursive: true });
  const report = { mode: null, notes: [], counts: {} };
  const { adapter, det } = pick(ctx);
  const t0 = Date.now();

  if (adapter && !det.flatten) {
    if (det.needPatch) throw Object.assign(new Error(`Engine của dự án chưa có công tắc render hình sạch (${det.switchName}). Bấm "Vá engine" (có sao lưu, mặc định engine render y như cũ) rồi nhập lại.`), { code: 'NEED_PATCH' });
    report.adapter = adapter.id;
    const tl = await adapter.build({ ...ctx, report, log, onProgress, signal, rerender });
    report.importSec = Number(((Date.now() - t0) / 1000).toFixed(1));
    return finish(project, tl, report);
  }

  if (ctx.info.rendered) {
    const meta = probe(ctx.info.rendered);
    const fps = Math.round(meta.fps || 30);
    const tl = timelineLike(project, meta, fps);
    const reason = det?.flatten || (ctx.info.engine ? `Hướng "${ctx.state.track || '?'}" chưa có bộ tách lớp.` : 'Dự án không có engine để render lại hình sạch.');
    const v = addAsset(tl, project, ctx.info.rendered, { origin: 'flattened', note: `Video ĐÃ GỘP SẴN (chữ, giọng, SFX, nhạc nằm chung trong hình/tiếng) — không tách được lớp. Lý do: ${reason}` });
    tl.clips.push(makeClip('video', 'tV1', 0, Math.round(meta.durationSec * fps), { assetId: v.id, key: 'flattened' }));
    report.mode = 'flattened';
    report.adapter = adapter?.id || null;
    report.flattenReason = reason;
    report.notes.push(`Chỉ dùng được video đã gộp sẵn → 1 clip, giữ tiếng gốc, không thêm track phụ đề/giọng/SFX (tránh nhân đôi). ${reason}`);
    report.importSec = Number(((Date.now() - t0) / 1000).toFixed(1));
    return finish(project, tl, report);
  }
  throw new Error('Dự án chưa có bản dựng từ dây chuyền (thiếu engine + props.json và 04-build-render/rendered.mp4) — dựng trên chat trước (pipe:run … --stage render,demo) rồi mới mở để chỉnh.');
}

/** Timeline đã có chỉnh tay sau lần nhập gần nhất chưa (asset kéo vào cũng tính) */
export function hasHandEdits(project) {
  const cur = loadTimeline(project);
  return !!(cur && cur.importRevision != null && cur.revision > cur.importRevision);
}

function finish(project, tl, report) {
  const cur = loadTimeline(project);
  const ed = editorDir(project);
  const baseFile = path.join(ed, 'import-baseline.json');
  const newBase = JSON.parse(JSON.stringify(tl));
  let out = tl;
  if (cur && cur.importRevision != null && cur.revision > cur.importRevision && fs.existsSync(baseFile)) {
    // có chỉnh tay → mang sang bản mới, bản đang chỉnh vẫn nằm nguyên trong lịch sử (rev hiện tại)
    const r = rebase(JSON.parse(fs.readFileSync(baseFile, 'utf8')), cur, newBase);
    out = r.timeline;
    report.rebase = { fromRevision: cur.revision, carried: r.report.carried.length, carriedList: r.report.carried, addedByUser: r.report.addedByUser, notCarried: r.report.notCarried, dropped: r.report.dropped };
  }
  out.importReport = { ...report, at: new Date().toISOString() };
  // mốc "chưa chỉnh tay" = revision của chính lần lưu này
  // (còn chỉnh tay mang sang thì giữ mốc cũ → vẫn tính là "đang chỉnh")
  out.importRevision = report.rebase && (report.rebase.carried || report.rebase.addedByUser) ? cur.importRevision : (cur?.revision || 0) + 1;
  const r = saveTimeline(project, cur ? { ...out, revision: cur.revision } : out, { baseRevision: cur?.revision, source: 'import', force: true });
  if (!r.ok) throw new Error(`timeline nhập vào không hợp lệ: ${(r.errors || []).join('; ')}`);
  fs.writeFileSync(baseFile, JSON.stringify(newBase));
  return { timeline: r.timeline, report };
}
