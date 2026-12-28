/**
 * motion-regions — tìm VÙNG chuyển động (kể cả phần tử nhỏ 3–5% bề ngang khung) và ước lượng easing từng vùng
 * từ video mp4. Dùng bởi scripts/motion-compare.mjs (v2.8.0).
 *
 * Cách làm (1 lượt giải mã/stream, ít RAM):
 *   - Giải mã ở độ phân giải phân tích (cạnh ngắn 360 px), xám, cùng fps với lượt chính.
 *   - Mỗi khung: |Δ| giữa 2 khung liên tiếp (trừ ngưỡng nhiễu nén), cộng dồn theo ô 4×4 px → chuỗi năng lượng từng ô.
 *   - Bản đồ chuyển động = tổng năng lượng ô (bỏ khung cắt cảnh) → ngưỡng → nối ô liền kề (8 hướng) = vùng.
 *   - Mỗi vùng: chuỗi năng lượng + trọng tâm chuyển động (x, y) từng khung → sự kiện → easing.
 * Easing: nếu trọng tâm di chuyển rõ → theo VỊ TRÍ (tịnh tiến); nếu không → theo NĂNG LƯỢNG cộng dồn
 *   (mờ dần / phóng to). Khớp với bảng easing có tên (danh sách cubic-bezier lấy từ reanimate easing.ts —
 *   MIT License, Copyright (c) 2026 Niaz Morshed, xem 08-video-analysis-reverse/reanimate/LICENSE) + lò xo tắt dần.
 *   Kèm độ tin cậy; thấp → "không xác định". Đây là ƯỚC LƯỢNG từ điểm ảnh, không phải số đọc từ mã nguồn.
 */
import { spawn } from 'node:child_process';

// ------------------------------------------------------------------ bảng easing
const bez = (x1, y1, x2, y2) => (t) => {
  let lo = 0, hi = 1, u = t;
  for (let i = 0; i < 30; i++) {
    u = (lo + hi) / 2;
    const x = 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u ** 2 * x2 + u ** 3;
    if (x < t) lo = u; else hi = u;
  }
  return 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u ** 2 * y2 + u ** 3;
};
const springFn = (zeta) => {
  // lò xo khối lượng 1, tắt còn ≤ 1% ở τ = 1 (τ = thời gian / thời lượng)
  const w = zeta < 1 ? 4.6 / zeta : 6.64;
  if (zeta >= 1) return (t) => 1 - (1 + w * t) * Math.exp(-w * t);
  const wd = w * Math.sqrt(1 - zeta * zeta);
  return (t) => 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t));
};
export const EASINGS = [
  { name: 'linear', family: 'linear', fn: (t) => t, remotion: 'Easing.linear' },
  { name: 'ease-in (0.42,0,1,1)', family: 'ease-in', fn: bez(0.42, 0, 1, 1), remotion: 'Easing.bezier(0.42, 0, 1, 1)' },
  { name: 'easeInCubic (0.32,0,0.67,0)', family: 'ease-in', fn: bez(0.32, 0, 0.67, 0), remotion: 'Easing.bezier(0.32, 0, 0.67, 0)' },
  { name: 'easeInExpo (0.7,0,0.84,0)', family: 'ease-in', fn: bez(0.7, 0, 0.84, 0), remotion: 'Easing.bezier(0.7, 0, 0.84, 0)' },
  { name: 'ease-out (0,0,0.58,1)', family: 'ease-out', fn: bez(0, 0, 0.58, 1), remotion: 'Easing.bezier(0, 0, 0.58, 1)' },
  { name: 'easeOutQuad (0.5,1,0.89,1)', family: 'ease-out', fn: bez(0.5, 1, 0.89, 1), remotion: 'Easing.bezier(0.5, 1, 0.89, 1)' },
  { name: 'easeOutCubic (0.33,1,0.68,1)', family: 'ease-out', fn: bez(0.33, 1, 0.68, 1), remotion: 'Easing.bezier(0.33, 1, 0.68, 1)' },
  { name: 'easeOutQuart (0.25,1,0.5,1)', family: 'ease-out', fn: bez(0.25, 1, 0.5, 1), remotion: 'Easing.bezier(0.25, 1, 0.5, 1)' },
  { name: 'easeOutExpo (0.16,1,0.3,1)', family: 'ease-out', fn: bez(0.16, 1, 0.3, 1), remotion: 'Easing.bezier(0.16, 1, 0.3, 1)' },
  { name: 'ease (0.25,0.1,0.25,1)', family: 'ease-in-out', fn: bez(0.25, 0.1, 0.25, 1), remotion: 'Easing.bezier(0.25, 0.1, 0.25, 1)' },
  { name: 'ease-in-out (0.42,0,0.58,1)', family: 'ease-in-out', fn: bez(0.42, 0, 0.58, 1), remotion: 'Easing.bezier(0.42, 0, 0.58, 1)' },
  { name: 'easeInOutCubic (0.65,0,0.35,1)', family: 'ease-in-out', fn: bez(0.65, 0, 0.35, 1), remotion: 'Easing.bezier(0.65, 0, 0.35, 1)' },
  { name: 'easeInOutQuart (0.76,0,0.24,1)', family: 'ease-in-out', fn: bez(0.76, 0, 0.24, 1), remotion: 'Easing.bezier(0.76, 0, 0.24, 1)' },
  { name: 'material standard (0.4,0,0.2,1)', family: 'ease-in-out', fn: bez(0.4, 0, 0.2, 1), remotion: 'Easing.bezier(0.4, 0, 0.2, 1)' },
  { name: 'easeOutBack (0.34,1.56,0.64,1)', family: 'overshoot', fn: bez(0.34, 1.56, 0.64, 1), remotion: 'Easing.bezier(0.34, 1.56, 0.64, 1)' },
  ...[0.3, 0.45, 0.6, 0.8].map((z) => ({ name: `spring ζ=${z}`, family: 'spring', zeta: z, fn: springFn(z) })),
  { name: 'spring ζ=1 (không nảy)', family: 'ease-out', zeta: 1, fn: springFn(1) },
];

// đường cộng dồn |e'| chuẩn hoá — để so với năng lượng cộng dồn (năng lượng không có dấu)
const N_SAMPLE = 400;
for (const e of EASINGS) {
  const v = Array.from({ length: N_SAMPLE + 1 }, (_, i) => e.fn(i / N_SAMPLE));
  const c = [0];
  for (let i = 1; i <= N_SAMPLE; i++) c.push(c[i - 1] + Math.abs(v[i] - v[i - 1]));
  const tot = c[N_SAMPLE] || 1;
  e.cum = (t) => {
    const x = Math.min(1, Math.max(0, t)) * N_SAMPLE;
    const i = Math.floor(x);
    const f = x - i;
    return i >= N_SAMPLE ? 1 : (c[i] + (c[i + 1] - c[i]) * f) / tot;
  };
  e.overshootPct = Math.max(0, Math.max(...v) - 1) * 100;
}

// ------------------------------------------------------------------ giải mã stream → năng lượng theo ô
export async function decodeBlocks(p, { fps, start, end, crop, shortSide = 360, block = 4, noise = 6, pixT = 26, maxFloats = 60e6 }) {
  return new Promise((resolve, reject) => {
    const vf = [`fps=${fps}`];
    if (crop) vf.push(`crop=iw*${crop[2]}:ih*${crop[3]}:iw*${crop[0]}:ih*${crop[1]}`);
    // giữ tỉ lệ khung, cạnh ngắn = shortSide, cả 2 cạnh chia hết cho block
    vf.push(`scale='if(lt(iw,ih),${shortSide},-1)':'if(lt(iw,ih),-1,${shortSide})':flags=area`, `crop=floor(iw/${block})*${block}:floor(ih/${block})*${block}:0:0`, 'format=gray');
    const a = ['-v', 'error'];
    if (start > 0) a.push('-ss', String(start));
    a.push('-i', p);
    if (end !== null && end > start) a.push('-t', String(end - start));
    a.push('-an', '-vf', vf.join(','), '-f', 'rawvideo', '-pix_fmt', 'gray', 'pipe:1');
    // kích thước sau lọc: tính từ ffprobe (cạnh ngắn = shortSide, làm tròn theo block)
    const dims = spawn('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', p]);
    let dout = '';
    dims.stdout.on('data', (d) => (dout += d));
    dims.on('close', () => {
      const [iw0, ih0] = dout.trim().split(',').map(Number);
      let iw = iw0, ih = ih0;
      if (crop) { iw = Math.floor(iw0 * crop[2]); ih = Math.floor(ih0 * crop[3]); }
      let w, h;
      if (iw < ih) { w = shortSide; h = Math.round((ih * shortSide) / iw / 2) * 2; } else { h = shortSide; w = Math.round((iw * shortSide) / ih / 2) * 2; }
      w = Math.floor(w / block) * block;
      h = Math.floor(h / block) * block;
      const bw = w / block, bh = h / block;
      const size = w * h;
      const proc = spawn('ffmpeg', a, { stdio: ['ignore', 'pipe', 'pipe'] });
      let err = '';
      proc.stderr.on('data', (d) => (err += d));
      let pending = Buffer.alloc(0);
      let prev = null;
      const series = []; // Float32Array(bw*bh) mỗi khung: năng lượng (cho easing, bắt cả mờ dần)
      const counts = []; // Uint16Array(bw*bh) mỗi khung: số điểm ảnh đổi > pixT (cho đo thời gian — bền với nén lại)
      let blockSize = block;
      proc.stdout.on('data', (chunk) => {
        pending = pending.length ? Buffer.concat([pending, chunk]) : chunk;
        while (pending.length >= size) {
          const f = pending.subarray(0, size);
          pending = pending.subarray(size);
          const e = new Float32Array(bw * bh);
          const cnt = new Uint16Array(bw * bh);
          if (prev) {
            // (a) điểm ảnh đổi rõ (trừ nhiễu nén) — bắt tịnh tiến/biến dạng
            // (b) độ sáng TRUNG BÌNH của ô đổi — bắt mờ dần/hiện dần chậm mà từng điểm ảnh đổi rất ít mỗi khung
            const dm = new Float32Array(bw * bh);
            for (let y = 0; y < h; y++) {
              const row = y * w;
              const brow = ((y / blockSize) | 0) * bw;
              for (let x = 0; x < w; x++) {
                const raw = f[row + x] - prev[row + x];
                const k = brow + ((x / blockSize) | 0);
                dm[k] += raw;
                const ad = Math.abs(raw);
                const d = ad - noise;
                if (d > 0) e[k] += d;
                if (ad > pixT) cnt[k]++;
              }
            }
            const nb = blockSize * blockSize;
            for (let k = 0; k < e.length; k++) {
              const m = Math.abs(dm[k]) / nb - 1;
              if (m > 0) e[k] += nb * m;
            }
          }
          series.push(e);
          counts.push(cnt);
          prev = Buffer.from(f);
          if (series.length * bw * bh > maxFloats) {
            proc.kill();
            break;
          }
        }
      });
      proc.on('error', reject);
      proc.on('close', (code) => {
        if (code !== 0 && code !== null && !series.length) return reject(new Error(`ffmpeg lỗi (${code}): ${err}`));
        resolve({ w, h, bw, bh, block, series, counts, truncated: series.length * bw * bh > maxFloats });
      });
    });
  });
}

// ------------------------------------------------------------------ vùng chuyển động
export function findRegions(dec, { excludeFrames = new Set(), maxRegions = 8, minBlocks = 6 } = {}) {
  const { bw, bh, series } = dec;
  const map = new Float64Array(bw * bh);
  series.forEach((e, i) => {
    if (excludeFrames.has(i) || excludeFrames.has(i - 1) || excludeFrames.has(i + 1)) return;
    for (let k = 0; k < e.length; k++) map[k] += e[k];
  });
  const sorted = Array.from(map).sort((x, y) => x - y);
  const peak = sorted[sorted.length - 1] || 0;
  if (peak <= 0) return [];
  const median = sorted[Math.floor(sorted.length / 2)];
  // video thật hay động khắp khung (lia máy, nhiễu): ngưỡng theo trung vị nhưng không vượt 30% đỉnh
  const thr = Math.max(peak * 0.04, Math.min(median * 6, peak * 0.3), 40 * series.length * 0.002);
  const on = new Uint8Array(bw * bh);
  for (let k = 0; k < map.length; k++) if (map[k] > thr) on[k] = 1;
  // giãn 1 ô để nối các mảnh của cùng một vật
  const dil = new Uint8Array(bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    if (!on[y * bw + x]) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const yy = y + dy, xx = x + dx;
      if (yy >= 0 && yy < bh && xx >= 0 && xx < bw) dil[yy * bw + xx] = 1;
    }
  }
  const label = new Int32Array(bw * bh).fill(-1);
  const regions = [];
  for (let k = 0; k < dil.length; k++) {
    if (!dil[k] || label[k] >= 0) continue;
    const id = regions.length;
    const stack = [k];
    label[k] = id;
    const cells = [];
    let energy = 0, x0 = bw, y0 = bh, x1 = 0, y1 = 0;
    while (stack.length) {
      const c = stack.pop();
      const cx = c % bw, cy = (c / bw) | 0;
      if (on[c]) { cells.push(c); energy += map[c]; }
      x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = cx + dx, yy = cy + dy;
        if (xx < 0 || yy < 0 || xx >= bw || yy >= bh) continue;
        const n = yy * bw + xx;
        if (dil[n] && label[n] < 0) { label[n] = id; stack.push(n); }
      }
    }
    if (cells.length >= minBlocks) regions.push({ cells, energy, bbox: [x0, y0, x1 + 1, y1 + 1] });
  }
  regions.sort((a, b) => b.energy - a.energy);
  return regions.slice(0, maxRegions).map((r, i) => ({ ...r, id: i + 1 }));
}

// chuỗi năng lượng + trọng tâm của một tập ô (hoặc của bbox) trên một video đã giải mã
export function regionSeries(dec, cellsOrBbox) {
  const { bw, series, counts } = dec;
  const list = cellsOrBbox;
  const C = new Float64Array(series.length); // danh sách chỉ số ô
  const E = new Float64Array(series.length);
  const CX = new Float64Array(series.length);
  const CY = new Float64Array(series.length);
  series.forEach((e, i) => {
    let s = 0, sx = 0, sy = 0;
    for (const c of list) {
      const v = e[c];
      if (v <= 0) continue;
      s += v;
      sx += v * (c % bw);
      sy += v * ((c / bw) | 0);
    }
    E[i] = s;
    let cc = 0;
    for (const c of list) cc += counts[i][c];
    C[i] = cc;
    CX[i] = s > 0 ? sx / s : NaN;
    CY[i] = s > 0 ? sy / s : NaN;
  });
  return { E, C, CX, CY };
}
export function bboxCells(dec, bbox, pad = 1) {
  const [x0, y0, x1, y1] = bbox;
  const cells = [];
  for (let y = Math.max(0, y0 - pad); y < Math.min(dec.bh, y1 + pad); y++) for (let x = Math.max(0, x0 - pad); x < Math.min(dec.bw, x1 + pad); x++) cells.push(y * dec.bw + x);
  return cells;
}

// sự kiện trong một chuỗi năng lượng vùng
export function regionEvents(E, { exclude = new Set(), minFrames = 3 } = {}) {
  const vals = Array.from(E).filter((_, i) => !exclude.has(i));
  const peak = Math.max(0, ...vals);
  if (peak <= 0) return [];
  const floor = peak * 0.04;
  const ev = [];
  let cur = null, gap = 0;
  for (let i = 0; i < E.length; i++) {
    const on = !exclude.has(i) && E[i] > floor;
    if (on) {
      if (!cur) cur = { first: i, last: i, peak: i, energy: 0 };
      cur.last = i;
      if (E[i] > E[cur.peak]) cur.peak = i;
      cur.energy += E[i];
      gap = 0;
    } else if (cur && ++gap > 3) {
      ev.push(cur);
      cur = null;
      gap = 0;
    }
  }
  if (cur) ev.push(cur);
  return ev.filter((e) => e.last - e.first + 1 >= minFrames && e.energy > peak * 0.5);
}

// ------------------------------------------------------------------ easing của một sự kiện
export function fitEasing(rs, ev, fps, block) {
  const { E, CX, CY } = rs;
  const n = ev.last - ev.first + 1;
  if (n < 4) return { label: 'không xác định', reason: 'quá ngắn (< 4 khung)', confidence: 0 };
  if (n > fps * 4) return { label: 'không xác định', reason: 'chuyển động liên tục > 4s (quay thật / lia máy) — không phải 1 lần chuyển động có easing', confidence: 0, durationMs: Math.round((n / fps) * 1000), overshootPct: 0 };
  // trọng tâm đầu/cuối (trung bình 2 khung có năng lượng)
  const act = [];
  for (let i = ev.first; i <= ev.last; i++) if (Number.isFinite(CX[i])) act.push(i);
  const avg = (ids, A) => ids.reduce((s, i) => s + A[i], 0) / ids.length;
  const head = act.slice(0, 2), tail = act.slice(-2);
  const dx = avg(tail, CX) - avg(head, CX), dy = avg(tail, CY) - avg(head, CY);
  const travel = Math.hypot(dx, dy); // đơn vị ô
  const mode = travel >= 2.5 ? 'position' : 'energy';
  const a = Math.max(0, ev.first - 2);
  const b = Math.min(E.length - 1, ev.last + Math.max(3, Math.round(n * 0.6)));
  const pts = [];
  if (mode === 'position') {
    // trọng tâm |Δ| ở khung i nằm giữa vị trí khung i-1 và i → mốc thời gian i - 0,5;
    // vị trí thật đầu/cuối = trọng tâm đầu/cuối lùi/tiến nửa bước
    const ux = dx / travel, uy = dy / travel;
    const proj = (i) => CX[i] * ux + CY[i] * uy;
    const f0 = act[0], f1 = act[1] ?? act[0], l0 = act[act.length - 1], l1 = act[act.length - 2] ?? l0;
    const p0 = proj(f0) - (proj(f1) - proj(f0)) / 2;
    const p1 = proj(l0) + (proj(l0) - proj(l1)) / 2;
    const span = p1 - p0 || 1;
    for (let i = a; i < ev.first; i++) pts.push([i, 0]);
    for (const i of act) pts.push([i - 0.5, (proj(i) - p0) / span]);
    pts.push([ev.last, 1]);
    for (let i = ev.last + 1; i <= b; i++) pts.push([i, 1]);
  } else {
    let tot = 0;
    for (let i = a; i <= b; i++) tot += E[i];
    let c = 0;
    for (let i = a; i <= b; i++) { c += E[i]; pts.push([i, tot > 0 ? c / tot : 0]); }
  }
  const results = [];
  for (const e of EASINGS) {
    const f = mode === 'position' ? e.fn : e.cum;
    let best = { rmse: Infinity };
    for (let s = ev.first - 2; s <= ev.first + 0.5; s += 0.25) {
      for (let k = 0.85; k <= 2.2; k += 0.05) {
        const D = n * k;
        let err = 0;
        for (const [i, y] of pts) {
          // năng lượng ở khung i = thay đổi giữa i-1 và i → điểm thời gian là i
          const v = f(Math.min(1, Math.max(0, (i - s) / D)));
          err += (v - y) ** 2;
        }
        err = Math.sqrt(err / pts.length);
        if (err < best.rmse) best = { rmse: err, start: s, D };
      }
    }
    results.push({ e, ...best });
  }
  results.sort((x, y) => x.rmse - y.rmse);
  const top = results[0];
  const other = results.find((r) => r.e.family !== top.e.family);
  const gap = other ? other.rmse - top.rmse : 0.05;
  const conf = Math.max(0, Math.min(1, (0.07 - top.rmse) / 0.05)) * Math.max(0, Math.min(1, gap / 0.012));
  const startMs = Math.round((top.start / fps) * 1000);
  const durationMs = Math.round((top.D / fps) * 1000);
  const out = {
    mode: mode === 'position' ? 'vị trí (tịnh tiến)' : 'năng lượng (mờ dần/phóng to/biến dạng)',
    travelPx: Math.round(travel * block),
    best: top.e.name,
    family: top.e.family,
    rmse: Number(top.rmse.toFixed(4)),
    runnerUp: other ? `${other.e.name} (rmse ${other.rmse.toFixed(4)})` : null,
    startMs,
    durationMs,
    overshootPct: Number(top.e.overshootPct.toFixed(1)),
    confidence: Number(conf.toFixed(2)),
  };
  out.label = conf >= 0.35 ? `${top.e.family} — ${top.e.name}` : 'không xác định';
  if (conf < 0.35) out.reason = top.rmse >= 0.05 ? 'không đường easing nào khớp tốt (chuyển động nhiều bước, bị che, hoặc không phải 1 vật)' : 'nhiều họ easing khớp gần bằng nhau';
  out.remotion = conf >= 0.35 ? remotionHint(top.e, durationMs, fps) : null;
  return out;
}

function remotionHint(e, durationMs, fps) {
  const frames = Math.max(1, Math.round((durationMs / 1000) * fps));
  if (e.zeta !== undefined) {
    // lò xo: x'' = -k x - c x' (m = 1). Ước lượng từ thời lượng tắt dần (≤1%) và hệ số tắt ζ.
    const D = durationMs / 1000;
    const w = (e.zeta < 1 ? 4.6 / e.zeta : 6.64) / D;
    const stiffness = Math.round(w * w);
    const damping = Number((2 * e.zeta * w).toFixed(1));
    return `spring({ frame: frame - START, fps, config: { mass: 1, stiffness: ${stiffness}, damping: ${damping} } })  // ≈ ${frames} khung`;
  }
  return `interpolate(frame, [START, START + ${frames}], [from, to], { easing: ${e.remotion}, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })`;
}
