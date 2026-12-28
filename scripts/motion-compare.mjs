#!/usr/bin/env node
/**
 * motion-compare — So CHUYỂN ĐỘNG giữa video gốc và bản dựng, khung theo khung (v2.7.0, vùng + easing từ v2.8.0)
 *
 *   npm run library:motion -- --ref <video-goc.mp4> --video <ban-dung.mp4> [--out <thư-mục>]
 *        [--level motion|exact] [--fps 30] [--width 160] [--start 0] [--end <giây>]
 *        [--video-start <giây>] [--crop x,y,w,h] [--max-shift 3] [--per-scene auto|on|off]
 *        [--regions on|off] [--region-res 360]
 *
 * Cách đo (chạy bằng Node + ffmpeg của dây chuyền, KHÔNG cần Bun/Playwright):
 *   1. Chuẩn hoá cả hai video về cùng fps + cùng kích thước (ảnh xám nhỏ), cắt theo --start/--end/--crop.
 *   2. Đường hoạt động (activity curve): tỉ lệ điểm ảnh đổi giữa 2 khung liên tiếp — đo NHỊP và ĐỘ MƯỢT
 *      của chuyển động, không phụ thuộc màu sắc hay nội dung chữ.
 *   3. Căn lệch đầu (offset) bằng tương quan chéo 2 đường hoạt động.
 *   4. Sai số thời gian = độ trễ cục bộ lớn nhất: mỗi cửa sổ 1s (bước 0,25s) có nhịp rõ, tìm độ trễ ±0,5s
 *      khớp nhất 2 đường hoạt động (chỉ tính cửa sổ có độ giống r ≥ 0,7, lọc trung vị 3 cửa sổ liền kề).
 *      Kèm bảng "sự kiện chuyển động" (đoạn có hoạt động) gốc ↔ bản dựng: lệch bắt đầu/kết thúc/đỉnh (ms),
 *      và tỉ lệ sự kiện của gốc tìm thấy trong bản dựng.
 *   5. Lệch điểm ảnh trung bình giữa các khung đã căn (độ sáng, ngưỡng 10%).
 *   6. Nếu 2 video khác độ dài / khác số cảnh → so THEO TỪNG CẢNH ghép cặp (theo điểm cắt), không gộp
 *      thành một con số toàn cục vô nghĩa.
 *   7. (v2.8) VÙNG chuyển động: giải mã thêm 1 lượt ở cạnh ngắn 360px, chia ô 4px, tự tìm các vùng có chuyển
 *      động (nối ô liền kề) — bắt được phần tử nhỏ ~3% bề ngang khung mà lượt toàn khung bỏ sót, KHÔNG cần --crop.
 *      Mỗi vùng đo lệch thời gian riêng (số điểm ảnh đổi rõ, r ≥ 0,8, cần ≥ 2 cửa sổ liền kề đồng ý) và cộng
 *      vào sai số thời gian chung. Vùng ≥ 40% khung để lượt toàn khung lo.
 *   8. (v2.8) EASING từng chuyển động của từng vùng (scripts/lib/motion-regions.mjs): theo vị trí (trọng tâm)
 *      hoặc năng lượng (mờ dần/phóng to) → khớp bảng easing có tên + lò xo; báo bắt đầu, thời lượng, vượt đích,
 *      độ tin cậy (< 0,35 → "không xác định") và gợi ý Remotion interpolate/spring làm điểm xuất phát.
 *      Easing khác họ giữa gốc và bản dựng chỉ CẢNH BÁO, không tính vào ĐẠT/CHƯA ĐẠT.
 *   Lưu ý: nếu cả video chỉ có MỘT chuyển động, dời nó = dời cả video → được tính là lệch đầu (offset), không lỗi.
 * Mức đạt:
 *   motion (mặc định): sai số thời gian ≤ 80 ms và ≥ 60% sự kiện của gốc ghép được; lệch điểm ảnh CHỈ BÁO CÁO
 *                      (bản clone thường đổi nội dung/màu).
 *   exact            : như trên + lệch điểm ảnh trung bình ≤ 2%.
 * Giới hạn: easing đo từ ĐIỂM ẢNH là ước lượng (thời lượng sai ±15–20%); với trang web, dùng
 *   `npm run web:easing` (reanimate, đọc thẳng giá trị CSS) để có số chính xác. Quay thật/lia máy liên tục → "không xác định".
 *
 * Đầu ra (--out, mặc định <thư-mục bản dựng>/motion-vs-ref/): report.json, report.md, worst-N.jpg
 *   (ảnh ghép gốc trên / bản dựng dưới cho các đoạn lệch nhất).
 * Mã thoát: 0 = ĐẠT, 3 = CHƯA ĐẠT, 1 = lỗi dùng lệnh/đọc file.
 *
 * Ý tưởng đường hoạt động, cửa sổ chuyển động và ngưỡng 80 ms / 2% chuyển thể từ reanimate
 * (https://github.com/niazmorshed2007/reanimate — MIT License, Copyright (c) 2026 Niaz Morshed;
 *  toàn văn giấy phép: 08-video-analysis-reverse/reanimate/LICENSE). Mã ở đây viết lại cho Node/Windows.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import './lib/env.mjs';
import { decodeBlocks, findRegions, regionSeries, regionEvents, fitEasing } from './lib/motion-regions.mjs';

const args = process.argv.slice(2);
const getArg = (f, d = null) => {
  const i = args.indexOf(f);
  return i !== -1 && args[i + 1] !== undefined && !args[i + 1].startsWith('--') ? args[i + 1] : d;
};
const numArg = (f, d) => {
  const v = getArg(f);
  const n = Number(v);
  return v === null || !Number.isFinite(n) ? d : n;
};

const refPath = getArg('--ref');
// --easing-only: chỉ đọc vùng + easing của video GỐC (trước khi dựng) — so gốc với chính nó
const easingOnly = args.includes('--easing-only');
const clonePath = easingOnly ? refPath : getArg('--video');
if (!refPath || !clonePath) {
  console.error('Cách dùng: npm run library:motion -- --ref <video-goc.mp4> --video <ban-dung.mp4> [--out <thư-mục>] [--level motion|exact]');
  console.error('           [--fps 30] [--width 160] [--start s] [--end s] [--video-start s] [--crop x,y,w,h] [--per-scene auto|on|off]');
  console.error('           [--regions on|off] [--region-res 360]');
  console.error('       hoặc: npm run library:motion -- --ref <video-goc.mp4> --easing-only [--out <thư-mục>]   (bảng easing từng vùng của gốc)');
  process.exit(1);
}
for (const p of [refPath, clonePath]) {
  if (!fs.existsSync(p)) {
    console.error(`Không thấy file: ${p}`);
    process.exit(1);
  }
}
const level = getArg('--level', 'motion') === 'exact' ? 'exact' : 'motion';
const FPS = numArg('--fps', 30);
const W = Math.max(32, Math.round(numArg('--width', 160) / 2) * 2);
const startRef = numArg('--start', 0);
const endRef = numArg('--end', null);
const startClone = numArg('--video-start', startRef);
const maxShiftS = numArg('--max-shift', 3);
const perSceneMode = getArg('--per-scene', 'auto');
const regionsMode = getArg('--regions', 'on'); // on | off — tìm vùng chuyển động nhỏ + easing từng vùng
const REGION_SIDE = numArg('--region-res', 360);
const outDir = path.resolve(getArg('--out', path.join(path.dirname(path.resolve(clonePath)), easingOnly ? 'motion-easing' : 'motion-vs-ref')));
const TIMING_LIMIT_MS = numArg('--timing-ms', 80);
const MISMATCH_LIMIT = numArg('--mismatch', 0.02);
const PIX_T = 26; // ngưỡng đổi điểm ảnh ≈ 10% độ sáng (lọc nhiễu nén)
const ACT_FLOOR = 0.002; // ≥ 0,2% điểm ảnh đổi mới tính là "có chuyển động" (như reanimate)
const CUT_T = 0.45; // ≥ 45% điểm ảnh đổi trong 1 khung = điểm cắt cảnh
const frameMs = 1000 / FPS;

fs.mkdirSync(outDir, { recursive: true });

// ---------------------------------------------------------------- đọc video
function probe(p) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', p], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffprobe lỗi với ${p}: ${r.stderr || r.error}`);
  const j = JSON.parse(r.stdout);
  return { width: j.streams?.[0]?.width, height: j.streams?.[0]?.height, duration: Number(j.format?.duration || 0) };
}
function parseCrop(v, mw, mh) {
  if (!v) return null;
  const p = String(v).split(',').map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isFinite(n))) throw new Error(`--crop sai "${v}" (cần x,y,w,h — tỉ lệ 0..1 hoặc điểm ảnh của video gốc)`);
  return p.every((n) => n <= 1) ? p : [p[0] / mw, p[1] / mh, p[2] / mw, p[3] / mh];
}
const refMeta = probe(refPath);
const cloneMeta = probe(clonePath);
const crop = parseCrop(getArg('--crop'), refMeta.width, refMeta.height);
const aspect = crop ? (crop[3] * refMeta.height) / (crop[2] * refMeta.width) : refMeta.height / refMeta.width;
const H = Math.max(32, Math.round((W * aspect) / 2) * 2);
const warnings = [];
const cloneAspect = cloneMeta.height / cloneMeta.width;
if (!crop && Math.abs(cloneAspect - refMeta.height / refMeta.width) > 0.02) {
  warnings.push(`Tỉ lệ khung khác nhau (gốc ${refMeta.width}x${refMeta.height}, bản dựng ${cloneMeta.width}x${cloneMeta.height}) — bản dựng bị co giãn về khung gốc để so; lệch điểm ảnh kém tin cậy.`);
}

function decode(p, start, end) {
  const vf = [`fps=${FPS}`];
  if (crop) vf.push(`crop=iw*${crop[2]}:ih*${crop[3]}:iw*${crop[0]}:ih*${crop[1]}`);
  vf.push(`scale=${W}:${H}:flags=area`, 'format=gray');
  const a = ['-v', 'error'];
  if (start > 0) a.push('-ss', String(start));
  a.push('-i', p);
  if (end !== null && end > start) a.push('-t', String(end - start));
  a.push('-an', '-vf', vf.join(','), '-f', 'rawvideo', '-pix_fmt', 'gray', 'pipe:1');
  const r = spawnSync('ffmpeg', a, { maxBuffer: 2 ** 31 - 1 });
  if (r.status !== 0) throw new Error(`ffmpeg không giải mã được ${p}: ${String(r.stderr || r.error)}`);
  const size = W * H;
  const n = Math.floor(r.stdout.length / size);
  const frames = [];
  for (let i = 0; i < n; i++) frames.push(r.stdout.subarray(i * size, (i + 1) * size));
  return frames;
}

function diffFrac(a, b) {
  let c = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > PIX_T) c++;
  return c / a.length;
}
function activity(frames) {
  const out = [0];
  for (let i = 1; i < frames.length; i++) out.push(diffFrac(frames[i - 1], frames[i]));
  return out;
}

// ---------------------------------------------------------------- phân tích
function bestLag(a, b, aFrom, aTo, bBase, maxShift, minOverlap) {
  // lag k: khung gốc i ↔ khung bản dựng bBase + (i - aFrom) + k
  let best = { k: 0, r: -Infinity };
  for (let k = -maxShift; k <= maxShift; k++) {
    const xs = [];
    const ys = [];
    let inside = 0;
    for (let i = aFrom; i < aTo; i++) {
      const j = bBase + (i - aFrom) + k;
      xs.push(a[i]);
      ys.push(j < 0 || j >= b.length ? 0 : b[j]); // ngoài biên = không chuyển động → tránh khớp nhầm 2 chuyển động giống nhau ở xa
      if (j >= 0 && j < b.length) inside++;
    }
    if (inside < minOverlap) continue;
    const mx = xs.reduce((s, v) => s + v, 0) / xs.length;
    const my = ys.reduce((s, v) => s + v, 0) / ys.length;
    let sxy = 0, sxx = 0, syy = 0;
    for (let t = 0; t < xs.length; t++) {
      sxy += (xs[t] - mx) * (ys[t] - my);
      sxx += (xs[t] - mx) ** 2;
      syy += (ys[t] - my) ** 2;
    }
    // lệch càng xa càng bị trừ nhẹ (0,01 mỗi giây) → khi 2 cách căn ngang nhau, ưu tiên lệch nhỏ
    const r = (sxx > 1e-12 && syy > 1e-12 ? sxy / Math.sqrt(sxx * syy) : -1) - (0.01 * Math.abs(k)) / FPS;
    if (r > best.r + 1e-9 || (Math.abs(r - best.r) <= 1e-9 && Math.abs(k) < Math.abs(best.k))) best = { k, r };
  }
  return best;
}

function cutsOf(act) {
  const cuts = [];
  for (let i = 1; i < act.length; i++) {
    if (act[i] >= CUT_T && act[i] >= (act[i - 1] || 0) && act[i] >= (act[i + 1] || 0)) {
      if (!cuts.length || i - cuts[cuts.length - 1] > Math.round(FPS * 0.25)) cuts.push(i);
    }
  }
  return cuts;
}

function eventsOf(act, from, to) {
  // đoạn liên tục có hoạt động ≥ ngưỡng; gộp khoảng nghỉ ≤ 2 khung; bỏ khung cắt cảnh
  const ev = [];
  let cur = null;
  let gap = 0;
  for (let i = from; i < to; i++) {
    const on = act[i] > ACT_FLOOR && act[i] < CUT_T;
    if (on) {
      if (!cur) cur = { first: i, last: i, peak: i, area: 0 };
      cur.last = i;
      if (act[i] > act[cur.peak]) cur.peak = i;
      cur.area += act[i];
      gap = 0;
    } else if (cur) {
      gap++;
      if (gap > 2) {
        ev.push(cur);
        cur = null;
        gap = 0;
      }
    }
  }
  if (cur) ev.push(cur);
  return ev.filter((e) => e.last - e.first >= 1 || e.area > ACT_FLOOR * 3);
}

function matchEvents(refEv, cloneEv, toRef, windowF) {
  // toRef(j) chuyển chỉ số khung bản dựng về trục thời gian gốc
  const used = new Set();
  const pairs = [];
  const unmatchedRef = [];
  const covered = [];
  for (const e of refEv) {
    let best = null;
    cloneEv.forEach((c, idx) => {
      if (used.has(idx)) return;
      const d = Math.abs(toRef(c.first) - e.first);
      if (d <= windowF && (!best || d < best.d)) best = { idx, d, c };
    });
    if (!best) {
      // không ghép được theo mép bắt đầu: vẫn tính là "có" nếu bản dựng chuyển động ≥ 50% thời gian của đoạn này
      // (video thật hay tách/gộp đoạn khi chuyển động lơ lửng quanh ngưỡng)
      const len = e.last - e.first + 1;
      let ov = 0;
      for (const c of cloneEv) ov += Math.max(0, Math.min(e.last, toRef(c.last)) - Math.max(e.first, toRef(c.first)) + 1);
      if (ov >= 0.5 * len) covered.push(e);
      else unmatchedRef.push(e);
      continue;
    }
    used.add(best.idx);
    const c = best.c;
    pairs.push({
      ref: e,
      clone: c,
      startMs: Math.round((toRef(c.first) - e.first) * frameMs),
      endMs: Math.round((toRef(c.last) - e.last) * frameMs),
      peakMs: Math.round((toRef(c.peak) - e.peak) * frameMs),
      durationMs: Math.round((c.last - c.first - (e.last - e.first)) * frameMs),
    });
  }
  const extraClone = cloneEv.filter((_, idx) => !used.has(idx));
  return { pairs, unmatchedRef, extraClone, covered };
}

// ---------------------------------------------------------------- chạy
console.log(`[motion] Giải mã ${FPS} fps, ${W}x${H} (xám)…`);
const refFrames = decode(refPath, startRef, endRef);
const cloneEnd = endRef !== null ? startClone + (endRef - startRef) + maxShiftS : null;
const cloneFrames = decode(clonePath, startClone, cloneEnd);
if (refFrames.length < 3 || cloneFrames.length < 3) {
  console.error('Video quá ngắn hoặc không đọc được khung hình.');
  process.exit(1);
}
const refAct = activity(refFrames);
const cloneAct = activity(cloneFrames);
const refCuts = cutsOf(refAct);
const cloneCuts = cutsOf(cloneAct);
const refDur = refFrames.length / FPS;
const cloneDur = cloneFrames.length / FPS;
const durDiff = Math.abs(cloneDur - refDur) / Math.max(0.01, refDur);

let perScene;
let perSceneReason = '';
if (perSceneMode === 'on') {
  perScene = true;
  perSceneReason = 'bật bằng --per-scene on';
} else if (perSceneMode === 'off') {
  perScene = false;
} else {
  perScene = refCuts.length !== cloneCuts.length || (durDiff > 0.1 && refCuts.length > 0); // 1 cảnh liền → căn toàn cục (±--max-shift)
  if (perScene) {
    perSceneReason =
      refCuts.length !== cloneCuts.length
        ? `số cảnh khác nhau (gốc ${refCuts.length + 1}, bản dựng ${cloneCuts.length + 1})`
        : `độ dài khác nhau ${(durDiff * 100).toFixed(0)}% (gốc ${refDur.toFixed(2)}s, bản dựng ${cloneDur.toFixed(2)}s)`;
  }
}

// Ghép cặp cảnh: [refFrom, refTo) ↔ cloneBase (+ lag)
const segments = [];
if (!perScene) {
  const maxShift = Math.round(maxShiftS * FPS);
  const lag = bestLag(refAct, cloneAct, 0, refAct.length, 0, maxShift, Math.min(refAct.length, Math.max(10, Math.round(refAct.length * 0.5))));
  segments.push({ scene: null, refFrom: 0, refTo: refAct.length, cloneBase: 0, lag: lag.k, corr: lag.r });
} else {
  const rb = [0, ...refCuts, refAct.length];
  const cb = [0, ...cloneCuts, cloneAct.length];
  const n = Math.min(rb.length, cb.length) - 1;
  for (let s = 0; s < n; s++) {
    const refFrom = rb[s] + (s > 0 ? 1 : 0);
    const refTo = rb[s + 1];
    const cloneBase = cb[s] + (s > 0 ? 1 : 0);
    const cloneLen = cb[s + 1] - cloneBase;
    if (refTo - refFrom < 3 || cloneLen < 3) continue;
    const lag = bestLag(refAct, cloneAct, refFrom, refTo, cloneBase, Math.round(0.5 * FPS), Math.max(3, Math.round(Math.min(refTo - refFrom, cloneLen) * 0.5)));
    segments.push({
      scene: s + 1,
      refFrom,
      refTo,
      cloneBase,
      cloneLen,
      lag: lag.k,
      corr: lag.r,
      lengthDiffMs: Math.round((cloneLen - (refTo - refFrom)) * frameMs),
    });
  }
}

const allPairs = [];
const allUnmatched = [];
const allExtra = [];
const allWindows = [];
let coveredCount = 0;
let mismatchSum = 0;
let mismatchN = 0;
const perFrame = []; // { i, t, mismatch, actRef, actClone }
for (const seg of segments) {
  const toClone = (i) => seg.cloneBase + (i - seg.refFrom) + seg.lag;
  const toRef = (j) => j - seg.cloneBase - seg.lag + seg.refFrom;
  const cloneFrom = Math.max(0, toClone(seg.refFrom));
  const cloneTo = Math.min(cloneAct.length, seg.cloneLen !== undefined ? seg.cloneBase + seg.cloneLen : cloneAct.length);
  const refEv = eventsOf(refAct, seg.refFrom + (seg.scene ? 1 : 1), seg.refTo);
  const cloneEv = eventsOf(cloneAct, cloneFrom + 1, cloneTo).filter((e) => toRef(e.first) >= seg.refFrom - FPS && toRef(e.first) < seg.refTo + FPS);
  const m = matchEvents(refEv, cloneEv, toRef, Math.round(0.5 * FPS));
  for (const p of m.pairs) allPairs.push({ scene: seg.scene, ...p });
  for (const e of m.unmatchedRef) allUnmatched.push({ scene: seg.scene, ...e });
  coveredCount += m.covered.length;
  for (const e of m.extraClone) allExtra.push({ scene: seg.scene, first: toRef(e.first), last: toRef(e.last) });
  let segSum = 0;
  let segN = 0;
  for (let i = seg.refFrom; i < seg.refTo; i++) {
    const j = toClone(i);
    if (j < 0 || j >= cloneFrames.length) continue;
    const mm = diffFrac(refFrames[i], cloneFrames[j]);
    segSum += mm;
    segN++;
    perFrame.push({ i, j, mismatch: mm, actRef: refAct[i], actClone: cloneAct[j] });
  }
  seg.meanMismatch = segN ? segSum / segN : null;
  seg.events = m.pairs.length;
  seg.unmatched = m.unmatchedRef.length;
  // Lệch thời gian cục bộ: cửa sổ 1s (bước 0,25s), tìm độ trễ ±0,5s khớp nhất 2 đường hoạt động.
  // Bền hơn việc so mép sự kiện (mép đổi khi chuyển động lơ lửng quanh ngưỡng trên video thật).
  const win = Math.max(6, Math.round(FPS));
  const stepW = Math.max(2, Math.round(FPS / 4));
  seg.windows = [];
  for (let w = seg.refFrom + 1; w + win <= seg.refTo; w += stepW) {
    const sl = refAct.slice(w, w + win).map((v) => Math.min(v, CUT_T));
    const mean = sl.reduce((a, v) => a + v, 0) / sl.length;
    const sd = Math.sqrt(sl.reduce((a, v) => a + (v - mean) ** 2, 0) / sl.length);
    if (Math.max(...sl) < ACT_FLOOR * 2 || sd < 0.0015) continue; // không có nhịp chuyển động rõ để đo
    const lg = bestLag(refAct, cloneAct, w, w + win, toClone(w), Math.round(FPS / 2), Math.round(win * 0.6));
    if (lg.r < 0.7) continue; // không đủ giống để tin độ trễ
    seg.windows.push({ from: w, to: w + win - 1, k: lg.k, lagMs: Math.round(lg.k * frameMs), r: Number(lg.r.toFixed(2)) });
  }
  // Lọc trung vị 3 cửa sổ liền kề: một cửa sổ lẻ loi vắt qua điểm đổi nhịp không được quyết định kết quả
  const rawK = seg.windows.map((x) => x.k);
  seg.windows.forEach((x, i) => {
    const nb = [i - 1, i, i + 1].filter((t) => t >= 0 && t < rawK.length && Math.abs(seg.windows[t].from - x.from) <= stepW * 1.01);
    if (nb.length === 3) {
      const med = nb.map((t) => rawK[t]).sort((a, b) => a - b)[1];
      x.rawLagMs = x.lagMs;
      x.lagMs = Math.round(med * frameMs);
    }
    delete x.k;
  });
  for (const wd of seg.windows) allWindows.push({ scene: seg.scene, ...wd });
  seg.timingErrMs = seg.windows.length ? Math.max(...seg.windows.map((x) => Math.abs(x.lagMs))) : null;
  mismatchSum += segSum;
  mismatchN += segN;
}

// ---------------------------------------------------------------- v2.8: VÙNG chuyển động + easing từng vùng
const regionReport = [];
const regionWindows = [];
let regionUnmatched = 0;
let regionTotal = 0;
let regionMs = 0;
if (regionsMode !== 'off') {
  const t0 = Date.now();
  console.log(`[motion] Tìm vùng chuyển động (cạnh ngắn ${REGION_SIDE}px, ô 4px)…`);
  const decR = await decodeBlocks(refPath, { fps: FPS, start: startRef, end: endRef, crop, shortSide: REGION_SIDE });
  const decC = await decodeBlocks(clonePath, { fps: FPS, start: startClone, end: cloneEnd, crop, shortSide: REGION_SIDE });
  if (decR.bw !== decC.bw || decR.bh !== decC.bh) warnings.push(`Lưới vùng gốc ${decR.bw}x${decR.bh} khác bản dựng ${decC.bw}x${decC.bh} (khác tỉ lệ) — so vùng theo vị trí tương đối.`);
  const exR = new Set(refCuts);
  const exC = new Set(cloneCuts);
  const toCloneAny = (i) => {
    const sg = segments.find((x) => i >= x.refFrom && i < x.refTo) || segments[0];
    return sg.cloneBase + (i - sg.refFrom) + sg.lag;
  };
  const toRefAny = (j) => {
    for (const sg of segments) {
      const i = j - sg.cloneBase - sg.lag + sg.refFrom;
      if (i >= sg.refFrom - FPS && i < sg.refTo + FPS) return i;
    }
    return j;
  };
  const regsR = findRegions(decR, { excludeFrames: exR });
  const regsC = findRegions(decC, { excludeFrames: exC });
  const toFrac = (dec, bb) => {
    const f = [bb[0] / dec.bw, bb[1] / dec.bh, (bb[2] - bb[0]) / dec.bw, (bb[3] - bb[1]) / dec.bh];
    return crop ? [crop[0] + f[0] * crop[2], crop[1] + f[1] * crop[3], f[2] * crop[2], f[3] * crop[3]] : f;
  };
  const mapCells = (cells, from, to) => cells.map((c) => {
    const x = Math.min(to.bw - 1, Math.round(((c % from.bw) / from.bw) * to.bw));
    const y = Math.min(to.bh - 1, Math.round((((c / from.bw) | 0) / from.bh) * to.bh));
    return y * to.bw + x;
  });
  const win = Math.max(6, Math.round(FPS));
  const stepW = Math.max(2, Math.round(FPS / 4));
  for (const rg of regsR) {
    const rsR = regionSeries(decR, rg.cells);
    const areaFrac = rg.cells.length / (decR.bw * decR.bh);
    // bản dựng: cùng vị trí (giãn 1 ô); nếu ở đó gần như không động → tìm vùng của bản dựng có nhịp giống nhất
    // cùng một tập ô (vùng + 1 ô viền) cho cả 2 bên, để so thời gian công bằng (nội dung lặp lại sẽ lệch nếu khác tập ô)
    const dil = new Set();
    for (const c of rg.cells) {
      const cx = c % decR.bw, cy = (c / decR.bw) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = cx + dx, yy = cy + dy;
        if (xx >= 0 && yy >= 0 && xx < decR.bw && yy < decR.bh) dil.add(yy * decR.bw + xx);
      }
    }
    const rsRT = regionSeries(decR, [...dil]);
    let rsC = regionSeries(decC, [...new Set(mapCells([...dil], decR, decC))]);
    const sum = (A) => A.reduce((x, v) => x + v, 0);
    let placement = 'cùng vị trí';
    if (sum(rsC.E) < 0.15 * sum(rsR.E)) {
      let best = null;
      for (const rc of regsC) {
        const cand = regionSeries(decC, rc.cells);
        const lg = bestLag(rsR.E, cand.E, 0, rsR.E.length, toCloneAny(0), Math.round(FPS / 2), Math.round(rsR.E.length * 0.5));
        if (!best || lg.r > best.r) best = { r: lg.r, rs: cand, rc };
      }
      if (best && best.r >= 0.6) {
        rsC = best.rs;
        placement = `khác vị trí (khớp vùng bản dựng ${best.rc.id}, r=${best.r.toFixed(2)})`;
      } else placement = 'bản dựng KHÔNG có chuyển động tương ứng';
    }
    // lệch thời gian cục bộ của vùng — đo trên SỐ điểm ảnh đổi rõ (> ngưỡng như lượt chính), bền với nén lại;
    // vùng chỉ có thay đổi nhẹ (mờ dần) thì dùng năng lượng. Vùng ≥ 40% khung đã được lượt toàn khung đo → bỏ qua.
    const sumC = rsRT.C.reduce((x, v) => x + v, 0);
    const TS = sumC >= rg.cells.length * 16 * 2 ? [rsRT.C, rsC.C] : [rsRT.E, rsC.E];
    const wins = [];
    for (let w = 1; w + win <= TS[0].length && areaFrac < 0.4; w += stepW) {
      const sl = Array.from(TS[0].slice(w, w + win));
      const mx = Math.max(...sl);
      if (mx <= 0) continue;
      const mean = sl.reduce((a2, v) => a2 + v, 0) / sl.length;
      const sd = Math.sqrt(sl.reduce((a2, v) => a2 + (v - mean) ** 2, 0) / sl.length);
      if (sd < mx * 0.15) continue; // không có nhịp rõ trong cửa sổ
      const lg = bestLag(TS[0], TS[1], w, w + win, toCloneAny(w), Math.round(FPS / 2), Math.round(win * 0.6));
      if (lg.r < 0.8) continue; // vùng nhỏ nhiễu hơn toàn khung → đòi độ giống nhịp cao hơn (0,8 thay vì 0,7)
      wins.push({ from: w, to: w + win - 1, k: lg.k, r: Number(lg.r.toFixed(2)) });
    }
    const rawK = wins.map((x) => x.k);
    wins.forEach((x, i) => {
      const nb = [i - 1, i, i + 1].filter((t) => t >= 0 && t < rawK.length && Math.abs(wins[t].from - x.from) <= stepW * 1.01);
      x.lagMs = Math.round((nb.length === 3 ? nb.map((t) => rawK[t]).sort((p, q) => p - q)[1] : x.k) * frameMs);
      delete x.k;
    });
    // cửa sổ đứng một mình (không có cửa sổ kề) dễ là trùng hợp → không tính lệch cho nó
    for (let i = wins.length - 1; i >= 0; i--) {
      const nbr = wins.filter((y) => y !== wins[i] && Math.abs(y.from - wins[i].from) <= stepW * 1.01 && Math.abs(y.lagMs - wins[i].lagMs) <= frameMs * 1.01);
      if (!nbr.length) wins.splice(i, 1);
    }
    const fr = toFrac(decR, rg.bbox);
    for (const x of wins) regionWindows.push({ region: rg.id, bbox: fr, ...x });
    // sự kiện + easing
    const evR = regionEvents(rsR.E, { exclude: exR });
    const evC = regionEvents(rsC.E, { exclude: exC });
    const events = [];
    const used = new Set();
    for (const e of evR) {
      let m = null;
      evC.forEach((c, idx) => {
        if (used.has(idx)) return;
        const d = Math.abs(toRefAny(c.first) - e.first);
        if (d <= FPS / 2 && (!m || d < m.d)) m = { d, c, idx };
      });
      regionTotal++;
      const easeR = fitEasing(rsR, e, FPS, decR.block);
      let easeC = null;
      if (m) {
        used.add(m.idx);
        easeC = fitEasing(rsC, m.c, FPS, decC.block);
      } else if (placement !== 'bản dựng KHÔNG có chuyển động tương ứng') {
        // có thể bị gộp/tách — coi là có nếu bản dựng động ≥ 50% thời gian đoạn đó
        let on = 0;
        for (let i = e.first; i <= e.last; i++) if (rsC.E[toCloneAny(i)] > 0) on++;
        if (on < 0.5 * (e.last - e.first + 1)) regionUnmatched++;
      } else regionUnmatched++;
      const sameFamily = easeC && easeR.label !== 'không xác định' && easeC.label !== 'không xác định' ? easeR.family === easeC.family : null;
      events.push({
        refSec: [Number((startRef + e.first / FPS).toFixed(2)), Number((startRef + (e.last + 1) / FPS).toFixed(2))],
        from: e.first, to: e.last,
        startMs: m ? Math.round((toRefAny(m.c.first) - e.first) * frameMs) : null,
        easingRef: easeR,
        easingClone: easeC,
        sameEasingFamily: sameFamily,
      });
    }
    regionReport.push({
      id: rg.id,
      bbox: fr.map((v) => Number(v.toFixed(3))),
      bboxPx: [Math.round(fr[0] * refMeta.width), Math.round(fr[1] * refMeta.height), Math.round(fr[2] * refMeta.width), Math.round(fr[3] * refMeta.height)],
      areaPct: Number(((rg.cells.length / (decR.bw * decR.bh)) * 100).toFixed(2)),
      placement,
      timingErrMs: wins.length ? Math.max(...wins.map((x) => Math.abs(x.lagMs))) : null,
      windows: wins.length,
      events,
    });
  }
  regionMs = Date.now() - t0;
  console.log(`[motion] ${regsR.length} vùng chuyển động (${(regionMs / 1000).toFixed(1)}s)`);
}

const foundEvents = allPairs.length + coveredCount + (regionTotal - regionUnmatched);
const totalRefEvents = allPairs.length + coveredCount + allUnmatched.length + regionTotal;
const matchedRatio = totalRefEvents ? foundEvents / totalRefEvents : 1;
const globalTimingErrMs = allWindows.length ? Math.max(...allWindows.map((x) => Math.abs(x.lagMs))) : null;
const regionTimingErrMs = regionWindows.length ? Math.max(...regionWindows.map((x) => Math.abs(x.lagMs))) : null;
const timingErrMs = globalTimingErrMs === null && regionTimingErrMs === null ? null : Math.max(globalTimingErrMs ?? 0, regionTimingErrMs ?? 0);
const medianStart = (() => {
  const v = allPairs.map((p) => Math.abs(p.startMs)).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : null;
})();
const meanMismatch = mismatchN ? mismatchSum / mismatchN : null;

const pass = {
  timing: timingErrMs !== null ? timingErrMs <= TIMING_LIMIT_MS : totalRefEvents === 0,
  coverage: matchedRatio >= 0.6,
  pixels: level === 'exact' ? meanMismatch !== null && meanMismatch <= MISMATCH_LIMIT : null,
};
const ok = pass.timing && pass.coverage && (level !== 'exact' || pass.pixels);
if (totalRefEvents > 0 && timingErrMs === null) warnings.push('Không có đoạn nào đủ giống nhịp (r ≥ 0,7) để đo độ trễ — bản dựng chuyển động khác hẳn gốc, hoặc cần --crop vào đúng vùng chuyển động.');
{
  const diff = regionReport.flatMap((r) => r.events.filter((e) => e.sameEasingFamily === false).map((e) => `vùng ${r.id} @${e.refSec[0]}s: gốc ${e.easingRef.family}, bản dựng ${e.easingClone.family}`));
  if (diff.length) warnings.push(`Easing khác họ (chỉ cảnh báo, không tính vào ĐẠT/CHƯA ĐẠT): ${diff.slice(0, 5).join('; ')}`);
}
if (totalRefEvents === 0) warnings.push('Video gốc gần như không có chuyển động trong đoạn đo — sai số thời gian không có ý nghĩa.');

// ---------------------------------------------------------------- đoạn lệch nhất
const ranges = [];
// 0) vùng nhỏ lệch thời gian lớn nhất (kèm khung vùng để cắt ảnh so sánh)
for (const wd of [...regionWindows].sort((x, y) => Math.abs(y.lagMs) - Math.abs(x.lagMs))) {
  if (ranges.length >= 3 || Math.abs(wd.lagMs) <= TIMING_LIMIT_MS) break;
  if (ranges.some((r) => r.region === wd.region && !(wd.to < r.from || wd.from > r.to))) continue;
  const rr = regionReport.find((x) => x.id === wd.region);
  ranges.push({ kind: `vùng ${wd.region} lệch thời điểm`, region: wd.region, bbox: wd.bbox, scene: null, from: wd.from, to: wd.to, detail: `vùng ${wd.region} (x ${rr.bboxPx[0]}, y ${rr.bboxPx[1]}, ${rr.bboxPx[2]}x${rr.bboxPx[3]} px, ${rr.areaPct}% khung): bản dựng ${wd.lagMs > 0 ? 'MUỘN' : 'SỚM'} ${Math.abs(wd.lagMs)} ms (r=${wd.r})`, score: Math.abs(wd.lagMs) });
}
// 1) cửa sổ lệch thời gian lớn nhất (gộp cửa sổ chồng nhau)
for (const wd of [...allWindows].sort((x, y) => Math.abs(y.lagMs) - Math.abs(x.lagMs))) {
  if (ranges.length >= 3 || Math.abs(wd.lagMs) <= frameMs * 1.01) break;
  if (ranges.some((r) => !(wd.to < r.from || wd.from > r.to))) continue;
  const ev = allPairs.filter((p) => !(p.ref.last < wd.from || p.ref.first > wd.to)).sort((x, y) => Math.abs(y.startMs) - Math.abs(x.startMs))[0];
  ranges.push({ kind: 'lệch thời điểm', scene: wd.scene, from: wd.from, to: wd.to, detail: `bản dựng ${wd.lagMs > 0 ? 'MUỘN' : 'SỚM'} ${Math.abs(wd.lagMs)} ms so với gốc (độ giống nhịp r=${wd.r})${ev ? `; sự kiện gần nhất: bắt đầu ${ev.startMs >= 0 ? '+' : ''}${ev.startMs} ms, đỉnh ${ev.peakMs >= 0 ? '+' : ''}${ev.peakMs} ms` : ''}`, score: Math.abs(wd.lagMs) });
}
// 2) chuyển động của gốc không có trong bản dựng
for (const e of allUnmatched.slice(0, Math.max(0, 3 - ranges.length))) {
  ranges.push({ kind: 'bản dựng thiếu chuyển động này', scene: e.scene, from: e.first, to: e.last, detail: `gốc có chuyển động ${((e.last - e.first + 1) * frameMs / 1000).toFixed(2)}s, bản dựng không có chuyển động tương ứng (±0,5s)`, score: Infinity });
}
if (ranges.length < 3 && perFrame.length) {
  // cửa sổ 0,5s có lệch điểm ảnh cao nhất
  const win = Math.max(2, Math.round(FPS / 2));
  const wins = [];
  for (let s = 0; s + win <= perFrame.length; s += win) {
    const slice = perFrame.slice(s, s + win);
    wins.push({ from: slice[0].i, to: slice[slice.length - 1].i, mm: slice.reduce((a, f) => a + f.mismatch, 0) / slice.length });
  }
  wins.sort((a, b) => b.mm - a.mm);
  for (const w of wins) {
    if (ranges.length >= 3) break;
    if (w.mm < 0.005) break; // dưới 0,5% coi như trùng hình
    if (ranges.some((r) => !(w.to < r.from || w.from > r.to))) continue;
    ranges.push({ kind: 'lệch hình nhiều nhất', scene: null, from: w.from, to: w.to, detail: `lệch điểm ảnh TB ${(w.mm * 100).toFixed(1)}%`, score: w.mm });
  }
}

function sheet(range, idx) {
  const segOf = segments.find((s) => range.from >= s.refFrom && range.from < s.refTo) || segments[0];
  const pad = Math.round(FPS * 0.2);
  const a = Math.max(0, range.from - pad);
  const b = Math.min(refAct.length - 1, range.to + pad);
  const tRef = startRef + a / FPS;
  const dur = Math.max(0.2, (b - a + 1) / FPS);
  const cloneIdx = segOf.cloneBase + (a - segOf.refFrom) + segOf.lag;
  const tClone = Math.max(0, startClone + cloneIdx / FPS);
  const out = path.join(outDir, `worst-${idx + 1}.jpg`);
  const tmpA = path.join(outDir, `_w${idx}_a.jpg`);
  const tmpB = path.join(outDir, `_w${idx}_b.jpg`);
  let cropF = '';
  if (range.bbox) {
    // cắt quanh vùng (nới 50%, tối thiểu 20% khung) để thấy rõ phần tử nhỏ
    const [fx, fy, fw, fh] = range.bbox;
    const cw = Math.min(1, Math.max(0.2, fw * 1.5)), ch = Math.min(1, Math.max(0.2, fh * 1.5));
    const cx = Math.min(1 - cw, Math.max(0, fx + fw / 2 - cw / 2)), cy = Math.min(1 - ch, Math.max(0, fy + fh / 2 - ch / 2));
    cropF = `crop=iw*${cw.toFixed(4)}:ih*${ch.toFixed(4)}:iw*${cx.toFixed(4)}:ih*${cy.toFixed(4)},`;
  }
  const tile = `${cropF}fps=${(6 / dur).toFixed(4)},scale=-2:240,pad=ceil(iw/2)*2:240,tile=6x1`;
  for (const [v, t, o] of [[refPath, tRef, tmpA], [clonePath, tClone, tmpB]]) {
    spawnSync('ffmpeg', ['-y', '-v', 'error', '-ss', t.toFixed(3), '-i', v, '-t', dur.toFixed(3), '-vf', tile, '-frames:v', '1', '-update', '1', o]);
  }
  if (fs.existsSync(tmpA) && fs.existsSync(tmpB)) {
    spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', tmpA, '-i', tmpB, '-filter_complex', '[1][0]scale2ref=w=iw:h=ih[b][a];[a][b]vstack', out]);
  }
  for (const f of [tmpA, tmpB]) if (fs.existsSync(f)) fs.unlinkSync(f);
  return fs.existsSync(out) ? out : null;
}
ranges.forEach((r, i) => {
  r.sheet = sheet(r, i);
  r.refSec = [Number((startRef + r.from / FPS).toFixed(2)), Number((startRef + (r.to + 1) / FPS).toFixed(2))];
});

// ---------------------------------------------------------------- báo cáo
const r2 = (v) => (v === null ? null : Number(v.toFixed(4)));
const report = {
  tool: 'motion-compare v2.8.0',
  reference: path.resolve(refPath),
  clone: path.resolve(clonePath),
  level,
  fps: FPS,
  size: [W, H],
  range: { start: startRef, end: endRef, cloneStart: startClone },
  crop,
  mode: perScene ? 'per-scene' : 'global',
  perSceneReason: perSceneReason || undefined,
  durations: { referenceSec: Number(refDur.toFixed(2)), cloneSec: Number(cloneDur.toFixed(2)) },
  cuts: { reference: refCuts.length, clone: cloneCuts.length },
  startOffsetMs: segments.length && !perScene ? Math.round(segments[0].lag * frameMs) : undefined,
  timingErrorMs: timingErrMs,
  globalTimingErrorMs: globalTimingErrMs,
  regionTimingErrorMs: regionTimingErrMs,
  regionAnalysisSec: Number((regionMs / 1000).toFixed(1)),
  regions: regionReport.map((r) => ({ ...r, events: r.events.map(({ from, to, ...e }) => e) })),
  windowsMeasured: allWindows.length,
  medianStartErrorMs: medianStart,
  events: { reference: totalRefEvents, found: foundEvents, pairedByOnset: allPairs.length, coveredByOverlap: coveredCount, unmatchedReference: allUnmatched.length, extraInClone: allExtra.length, matchedRatio: Number(matchedRatio.toFixed(2)) },
  meanMismatch: r2(meanMismatch),
  thresholds: { timingMs: TIMING_LIMIT_MS, minMatchedRatio: 0.6, meanMismatch: level === 'exact' ? MISMATCH_LIMIT : 'chỉ báo cáo (mức motion)' },
  pass,
  verdict: ok ? 'ĐẠT' : 'CHƯA ĐẠT',
  warnings,
  scenes: perScene
    ? segments.map((s) => ({ scene: s.scene, refSec: [Number((startRef + s.refFrom / FPS).toFixed(2)), Number((startRef + s.refTo / FPS).toFixed(2))], lengthDiffMs: s.lengthDiffMs, lagMs: Math.round(s.lag * frameMs), events: s.events, unmatched: s.unmatched, timingErrMs: s.timingErrMs, meanMismatch: r2(s.meanMismatch) }))
    : undefined,
  windows: allWindows.map((w) => ({ scene: w.scene, refSec: [Number((startRef + w.from / FPS).toFixed(2)), Number((startRef + (w.to + 1) / FPS).toFixed(2))], lagMs: w.lagMs, r: w.r })),
  pairs: allPairs.map((p) => ({ scene: p.scene, refSec: [Number((startRef + p.ref.first / FPS).toFixed(3)), Number((startRef + (p.ref.last + 1) / FPS).toFixed(3))], startMs: p.startMs, endMs: p.endMs, peakMs: p.peakMs, durationMs: p.durationMs })),
  unmatched: allUnmatched.map((e) => ({ scene: e.scene, refSec: [Number((startRef + e.first / FPS).toFixed(3)), Number((startRef + (e.last + 1) / FPS).toFixed(3))] })),
  worstRanges: ranges.map((r) => ({ kind: r.kind, region: r.region, bbox: r.bbox, scene: r.scene, refSec: r.refSec, detail: r.detail, sheet: r.sheet })),
  activity: { reference: refAct.map((v) => Number(v.toFixed(4))), clone: cloneAct.map((v) => Number(v.toFixed(4))) },
};
fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');

const fmtMs = (v) => (v === null ? '—' : `${v >= 0 ? '+' : ''}${v} ms`);
const md = [
  `# So chuyển động: bản dựng vs video gốc — ${report.verdict}`,
  '',
  `- Gốc: \`${report.reference}\``,
  `- Bản dựng: \`${report.clone}\``,
  `- Mức: **${level}** · ${FPS} fps · khung đo ${W}x${H} (xám)${crop ? ` · crop ${crop.map((v) => v.toFixed(3)).join(',')}` : ''}`,
  `- Cách so: ${perScene ? `**THEO TỪNG CẢNH** — ${perSceneReason}; mỗi cảnh căn riêng theo điểm cắt, không gộp số toàn cục` : `toàn video, lệch đầu ${fmtMs(report.startOffsetMs)} (đã căn)`}`,
  `- **Sai số thời gian** (độ trễ cục bộ lớn nhất, cửa sổ 1s, ${allWindows.length} cửa sổ đo được): **${timingErrMs === null ? '—' : `${timingErrMs} ms`}** (ngưỡng ${TIMING_LIMIT_MS} ms) → ${pass.timing ? 'ĐẠT' : 'CHƯA ĐẠT'}; trung vị lệch bắt đầu sự kiện ${medianStart ?? '—'} ms`,
  `- Sự kiện chuyển động: gốc ${totalRefEvents}, bản dựng có ${foundEvents} (${(matchedRatio * 100).toFixed(0)}%, cần ≥ 60%; ${allPairs.length} ghép theo mép bắt đầu, ${coveredCount} theo vùng chồng) → ${pass.coverage ? 'ĐẠT' : 'CHƯA ĐẠT'}; bản dựng thừa ${allExtra.length}`,
  `- Lệch điểm ảnh trung bình: **${meanMismatch === null ? '—' : `${(meanMismatch * 100).toFixed(2)}%`}** ${level === 'exact' ? `(ngưỡng ${(MISMATCH_LIMIT * 100).toFixed(0)}%) → ${pass.pixels ? 'ĐẠT' : 'CHƯA ĐẠT'}` : '(chỉ báo cáo — bản clone thường đổi nội dung/màu)'}`,
  ...warnings.map((w) => `- **Cảnh báo:** ${w}`),
  '',
  '> Đo trên video: đây là nhịp chuyển động của cả khung hình trong từng đoạn, KHÔNG phải easing của từng phần tử. "Đỉnh" dương = bản dựng dồn chuyển động muộn hơn gốc (easing chậm đầu hơn), âm = dồn sớm hơn.',
  '',
  ...(perScene
    ? ['## Theo từng cảnh', '', '| Cảnh | Gốc (s) | Lệch độ dài | Lệch đầu | Sự kiện | Thiếu | Sai số thời gian | Lệch điểm ảnh |', '|---|---|---|---|---|---|---|---|',
       ...report.scenes.map((s) => `| ${s.scene} | ${s.refSec[0]}–${s.refSec[1]} | ${fmtMs(s.lengthDiffMs)} | ${fmtMs(s.lagMs)} | ${s.events} | ${s.unmatched} | ${s.timingErrMs === null ? '—' : `${s.timingErrMs} ms`} | ${s.meanMismatch === null ? '—' : `${(s.meanMismatch * 100).toFixed(1)}%`} |`), '']
    : []),
  '## Sự kiện chuyển động (bản dựng − gốc)',
  '',
  '| Cảnh | Gốc (s) | Bắt đầu | Kết thúc | Đỉnh | Thời lượng |',
  '|---|---|---|---|---|---|',
  ...report.pairs.map((p) => `| ${p.scene ?? '—'} | ${p.refSec[0]}–${p.refSec[1]} | ${fmtMs(p.startMs)} | ${fmtMs(p.endMs)} | ${fmtMs(p.peakMs)} | ${fmtMs(p.durationMs)} |`),
  ...report.unmatched.map((e) => `| ${e.scene ?? '—'} | ${e.refSec[0]}–${e.refSec[1]} | THIẾU trong bản dựng | | | |`),
  '',
  ...(regionReport.length
    ? ['## Vùng chuyển động (tự tìm, kể cả phần tử nhỏ) + easing ước lượng', '',
       `Phân tích ${(regionMs / 1000).toFixed(1)}s. Easing là ƯỚC LƯỢNG từ điểm ảnh; độ tin cậy < 0,35 → "không xác định". Gợi ý Remotion chỉ là điểm xuất phát — thay START/from/to bằng giá trị của cảnh.`, '',
       '| Vùng | Vị trí (px gốc) | % khung | Bản dựng | Lệch thời gian | Sự kiện (s) | Easing gốc (tin cậy) | Easing bản dựng (tin cậy) |', '|---|---|---|---|---|---|---|---|',
       ...regionReport.flatMap((r) => (r.events.length ? r.events : [null]).map((e, k) => `| ${k ? '' : r.id} | ${k ? '' : `${r.bboxPx[0]},${r.bboxPx[1]} ${r.bboxPx[2]}x${r.bboxPx[3]}`} | ${k ? '' : r.areaPct} | ${k ? '' : r.placement} | ${k ? '' : r.timingErrMs === null ? '—' : `${r.timingErrMs} ms`} | ${e ? `${e.refSec[0]}–${e.refSec[1]}${e.startMs !== null ? ` (${e.startMs >= 0 ? '+' : ''}${e.startMs} ms)` : ''}` : '—'} | ${e ? `${e.easingRef.label} · ${e.easingRef.durationMs ?? '—'} ms${e.easingRef.overshootPct ? ` · vượt ${e.easingRef.overshootPct}%` : ''} (${e.easingRef.confidence})` : '—'} | ${e?.easingClone ? `${e.easingClone.label} · ${e.easingClone.durationMs ?? '—'} ms (${e.easingClone.confidence})${e.sameEasingFamily === false ? ' **KHÁC HỌ**' : ''}` : '—'} |`)),
       '',
       ...regionReport.flatMap((r) => r.events.filter((e) => e.easingRef.remotion).map((e) => `- Vùng ${r.id} ${e.refSec[0]}s (${e.easingRef.mode}): \`${e.easingRef.remotion}\``)),
       '']
    : []),
  '## Đoạn lệch nhất (sửa cái lớn nhất trước)',
  '',
  ...(report.worstRanges.length
    ? report.worstRanges.map((r, i) => `${i + 1}. **${r.refSec[0]}s–${r.refSec[1]}s** (${r.kind}${r.scene ? `, cảnh ${r.scene}` : ''}): ${r.detail}${r.sheet ? ` — ảnh: \`${path.basename(r.sheet)}\` (trên = gốc, dưới = bản dựng)` : ''}`)
    : ['- Không có đoạn lệch đáng kể.']),
  '',
].join('\n');
fs.writeFileSync(path.join(outDir, 'report.md'), md, 'utf8');

console.log(`[motion] ${report.verdict} — sai số thời gian ${timingErrMs ?? '—'} ms (≤ ${TIMING_LIMIT_MS}), có ${foundEvents}/${totalRefEvents} sự kiện của gốc, lệch điểm ảnh ${meanMismatch === null ? '—' : (meanMismatch * 100).toFixed(2) + '%'}${perScene ? ' [so theo từng cảnh]' : ''}`);
if (ranges[0]) console.log(`[motion] Lệch nhất: ${ranges[0].refSec[0]}s–${ranges[0].refSec[1]}s — ${ranges[0].detail}`);
console.log(`[motion] Báo cáo: ${path.join(outDir, 'report.md')}`);
process.exit(ok ? 0 : 3);
