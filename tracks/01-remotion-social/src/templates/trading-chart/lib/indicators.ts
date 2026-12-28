// Chỉ báo kỹ thuật viết lại từ định nghĩa chuẩn (không chép mã nguồn bên ngoài).
// Giá trị chưa đủ dữ liệu = NaN để vẽ bỏ qua.
import type { Candle } from './types.ts';

export const sma = (v: number[], n: number): number[] => {
  const out = new Array(v.length).fill(NaN);
  let sum = 0;
  for (let i = 0; i < v.length; i++) {
    sum += v[i];
    if (i >= n) sum -= v[i - n];
    if (i >= n - 1) out[i] = sum / n;
  }
  return out;
};

/** EMA khởi tạo bằng SMA của n giá trị hợp lệ đầu tiên (bỏ qua NaN đứng đầu). */
export const ema = (v: number[], n: number): number[] => {
  const out = new Array(v.length).fill(NaN);
  const k = 2 / (n + 1);
  let first = v.findIndex((x) => !Number.isNaN(x));
  if (first < 0 || v.length - first < n) return out;
  let seed = 0;
  for (let i = first; i < first + n; i++) seed += v[i];
  let prev = seed / n;
  out[first + n - 1] = prev;
  for (let i = first + n; i < v.length; i++) {
    prev = v[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
};

/** RSI kiểu Wilder: trung bình đầu = trung bình cộng n thay đổi, sau đó làm mượt (n-1)/n. */
export const rsi = (closes: number[], n = 14): number[] => {
  const out = new Array(closes.length).fill(NaN);
  if (closes.length <= n) return out;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) g += d; else l -= d;
  }
  let ag = g / n, al = l / n;
  const val = () => (al === 0 ? (ag === 0 ? 50 : 100) : 100 - 100 / (1 + ag / al));
  out[n] = val();
  for (let i = n + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    ag = (ag * (n - 1) + Math.max(d, 0)) / n;
    al = (al * (n - 1) + Math.max(-d, 0)) / n;
    out[i] = val();
  }
  return out;
};

export const macd = (closes: number[], fast = 12, slow = 26, signal = 9) => {
  const ef = ema(closes, fast), es = ema(closes, slow);
  const line = closes.map((_, i) => (Number.isNaN(ef[i]) || Number.isNaN(es[i]) ? NaN : ef[i] - es[i]));
  const sig = ema(line, signal);
  const hist = line.map((x, i) => (Number.isNaN(x) || Number.isNaN(sig[i]) ? NaN : x - sig[i]));
  return { line, signal: sig, hist };
};

/** True range trung bình (Wilder). */
export const atr = (c: Candle[], n = 14): number[] => {
  const tr = c.map((x, i) => (i === 0 ? x.h - x.l : Math.max(x.h - x.l, Math.abs(x.h - c[i - 1].c), Math.abs(x.l - c[i - 1].c))));
  const out = new Array(c.length).fill(NaN);
  if (c.length < n) return out;
  let a = 0;
  for (let i = 0; i < n; i++) a += tr[i];
  a /= n; out[n - 1] = a;
  for (let i = n; i < c.length; i++) { a = (a * (n - 1) + tr[i]) / n; out[i] = a; }
  return out;
};

export type VolumeProfile = {
  lo: number; hi: number; step: number;
  bins: number[];
  poc: number; vah: number; val: number;
  pocIndex: number;
};

/**
 * Volume profile theo khoảng nến [from, to]: khối lượng mỗi nến chia đều trên dải high–low của nến.
 * POC = mức giá có khối lượng lớn nhất; vùng giá trị (VA) 70% mở rộng từ POC, mỗi bước lấy phía có khối lượng lớn hơn.
 */
export const volumeProfile = (c: Candle[], from: number, to: number, rows = 24, valueArea = 0.7): VolumeProfile => {
  const seg = c.slice(Math.max(0, from), Math.min(c.length, to + 1));
  if (!seg.length) throw new Error(`volumeProfile: khoảng nến ${from}–${to} trống`);
  const lo = Math.min(...seg.map((x) => x.l)), hi = Math.max(...seg.map((x) => x.h));
  const step = (hi - lo) / rows || 1;
  const bins = new Array(rows).fill(0);
  for (const x of seg) {
    const span = x.h - x.l;
    for (let r = 0; r < rows; r++) {
      const bl = lo + r * step, bh = bl + step;
      if (span <= 0) { if (x.c >= bl && (x.c < bh || r === rows - 1)) bins[r] += x.v; continue; }
      const ov = Math.min(bh, x.h) - Math.max(bl, x.l);
      if (ov > 0) bins[r] += (x.v * ov) / span;
    }
  }
  let pocIndex = 0;
  bins.forEach((b, r) => { if (b > bins[pocIndex]) pocIndex = r; });
  const total = bins.reduce((a, b) => a + b, 0);
  let lo_i = pocIndex, hi_i = pocIndex, acc = bins[pocIndex];
  while (acc < total * valueArea && (lo_i > 0 || hi_i < rows - 1)) {
    const up = hi_i < rows - 1 ? bins[hi_i + 1] : -1;
    const dn = lo_i > 0 ? bins[lo_i - 1] : -1;
    if (up >= dn) { hi_i++; acc += bins[hi_i]; } else { lo_i--; acc += bins[lo_i]; }
  }
  return {
    lo, hi, step, bins, pocIndex,
    poc: lo + (pocIndex + 0.5) * step,
    vah: lo + (hi_i + 1) * step,
    val: lo + lo_i * step,
  };
};
