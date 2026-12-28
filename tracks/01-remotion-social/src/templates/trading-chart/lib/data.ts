// Nạp dữ liệu nến: CSV / JSON thật, hoặc nến MINH HOẠ sinh theo mô tả mẫu hình (có seed → luôn giống nhau).
import type { Candle, DataSpec, PatternSeg } from './types.ts';

export const mulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const ALIASES: Record<string, keyof Candle> = {
  time: 't', date: 't', datetime: 't', timestamp: 't', ngay: 't', 'ngày': 't', 'thời gian': 't', 'thoi gian': 't',
  open: 'o', o: 'o', 'mở': 'o', mo: 'o', 'mở cửa': 'o', 'giá mở cửa': 'o',
  high: 'h', h: 'h', cao: 'h', 'cao nhất': 'h', 'giá cao nhất': 'h',
  low: 'l', l: 'l', 'thấp': 'l', thap: 'l', 'thấp nhất': 'l', 'giá thấp nhất': 'l',
  close: 'c', c: 'c', 'đóng': 'c', dong: 'c', 'đóng cửa': 'c', 'giá đóng cửa': 'c', 'adj close': 'c',
  volume: 'v', vol: 'v', v: 'v', 'khối lượng': 'v', 'khoi luong': 'v', kl: 'v',
};

const num = (s: string): number => {
  let x = s.trim().replace(/^"|"$/g, '').replace(/\s/g, '');
  // 1.234,56 (kiểu Việt) → 1234.56 ; 1,234.56 → 1234.56
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(x)) x = x.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(x)) x = x.replace(/,/g, '');
  else x = x.replace(',', '.');
  const n = Number(x);
  if (!Number.isFinite(n)) throw new Error(`Không đọc được số "${s}"`);
  return n;
};

const validate = (c: Candle[], where: string): Candle[] => {
  if (c.length < 5) throw new Error(`${where}: cần ít nhất 5 nến, có ${c.length}`);
  c.forEach((x, i) => {
    for (const k of ['o', 'h', 'l', 'c'] as const) if (!Number.isFinite(x[k])) throw new Error(`${where}: nến ${i} thiếu ${k}`);
    if (x.h < Math.max(x.o, x.c) - 1e-9 || x.l > Math.min(x.o, x.c) + 1e-9) throw new Error(`${where}: nến ${i} có high/low không bao open/close`);
    if (!Number.isFinite(x.v) || x.v < 0) x.v = 0;
  });
  return c;
};

export const parseCSV = (text: string): Candle[] => {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) throw new Error('CSV trống');
  const sep = (lines[0].match(/;/g)?.length ?? 0) > (lines[0].match(/,/g)?.length ?? 0) ? ';' : lines[0].includes('\t') ? '\t' : ',';
  const head = lines[0].split(sep).map((h) => h.trim().replace(/^"|"$/g, '').toLowerCase());
  const map = head.map((h) => ALIASES[h]);
  for (const need of ['o', 'h', 'l', 'c'] as const) if (!map.includes(need)) throw new Error(`CSV thiếu cột ${need} (đầu cột: ${head.join(', ')})`);
  const out = lines.slice(1).map((ln) => {
    const cells = ln.split(sep);
    const c: Candle = { o: NaN, h: NaN, l: NaN, c: NaN, v: 0 };
    map.forEach((k, j) => {
      if (!k || cells[j] === undefined) return;
      if (k === 't') c.t = cells[j].trim().replace(/^"|"$/g, '');
      else c[k] = num(cells[j]);
    });
    return c;
  });
  return validate(out, 'CSV');
};

export const parseJSON = (rows: Candle[] | (number | string)[][]): Candle[] => {
  const out = rows.map((r) => {
    if (Array.isArray(r)) {
      // [t, o, h, l, c, v] hoặc [o, h, l, c, v]
      const a = r.length >= 6 ? r : [undefined, ...r];
      return { t: a[0] === undefined ? undefined : String(a[0]), o: Number(a[1]), h: Number(a[2]), l: Number(a[3]), c: Number(a[4]), v: Number(a[5] ?? 0) };
    }
    const o = r as unknown as Record<string, unknown>;
    const pick = (...k: string[]) => { for (const x of k) if (o[x] !== undefined) return o[x]; return undefined; };
    return {
      t: pick('t', 'time', 'date') === undefined ? undefined : String(pick('t', 'time', 'date')),
      o: Number(pick('o', 'open')), h: Number(pick('h', 'high')), l: Number(pick('l', 'low')), c: Number(pick('c', 'close')),
      v: Number(pick('v', 'volume') ?? 0),
    };
  });
  return validate(out, 'JSON');
};

/**
 * Nến minh hoạ theo từng đoạn mẫu hình. Giá đi theo đường mục tiêu + nhiễu có seed,
 * khối lượng lớn hơn ở nến thân dài và ở cú bứt phá.
 */
export const illustrative = (pattern: PatternSeg[], seed = 7, startPrice = 100): Candle[] => {
  if (!pattern?.length) throw new Error('Dữ liệu minh hoạ cần "pattern" (danh sách đoạn up/down/range...)');
  const r = mulberry32(seed);
  const out: Candle[] = [];
  let price = startPrice;
  let rangeMid = price;
  for (const seg of pattern) {
    const bars = Math.max(1, Math.round(seg.bars));
    const move = (seg.move ?? (seg.kind.startsWith('spike') ? 6 : seg.kind.startsWith('pullback') ? 3 : 8)) / 100;
    const vol = (seg.vol ?? 1) / 100;
    const dir = seg.kind === 'up' || seg.kind === 'spike-up' || seg.kind === 'pullback-up' ? 1 : seg.kind === 'range' ? 0 : -1;
    const start = price;
    if (seg.kind === 'range') rangeMid = price;
    for (let b = 0; b < bars; b++) {
      const p = (b + 1) / bars;
      let target: number;
      if (seg.kind === 'range') target = rangeMid * (1 + Math.sin((b + r() * 0.6) * 1.9) * vol * 1.6);
      else target = start * (1 + dir * move * p);
      const o = price;
      const noise = (r() - 0.5) * vol * price * 0.9;
      let c = target + noise;
      if (seg.kind === 'spike-up' || seg.kind === 'spike-down') c = target + noise * 0.3;
      const body = Math.abs(c - o);
      const h = Math.max(o, c) + r() * vol * price * 0.8 + body * 0.05;
      const l = Math.min(o, c) - r() * vol * price * 0.8 - body * 0.05;
      const big = body / (price * Math.max(vol, 0.002));
      const v = Math.round((800 + r() * 500) * (1 + big * 0.6) * (seg.kind.startsWith('spike') ? 2.2 : seg.kind === 'range' ? 1.25 : 1));
      out.push({ o: round(o), h: round(h), l: round(l), c: round(c), v });
      price = c;
    }
  }
  return out;
};

const round = (x: number) => Math.round(x * 10000) / 10000;

export const loadCandles = (d: DataSpec): Candle[] => {
  if (d.source === 'illustrative') return illustrative(d.pattern ?? [], d.seed ?? 7, d.startPrice ?? 100);
  if (d.source === 'csv') {
    if (!d.csvText) throw new Error('data.source = csv nhưng chưa có csvText (CLI build tự đọc từ data.file)');
    return parseCSV(d.csvText);
  }
  if (d.source === 'json') {
    if (!d.candles) throw new Error('data.source = json nhưng chưa có data.candles');
    return parseJSON(d.candles);
  }
  throw new Error(`data.source không hợp lệ: ${(d as DataSpec).source}`);
};

/** Số lẻ hiển thị theo độ lớn giá. */
export const autoDecimals = (c: Candle[]) => {
  const p = c[c.length - 1]?.c ?? 100;
  return p >= 1000 ? 0 : p >= 10 ? 2 : p >= 1 ? 3 : 5;
};

/** Định dạng giá kiểu Việt Nam: 1.234,56 (tự viết để mọi máy ra cùng chữ). */
export const fmtPrice = (x: number, dec: number) => {
  const neg = x < 0; const s = Math.abs(x).toFixed(dec);
  const [int, frac] = s.split('.');
  const g = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + g + (frac ? ',' + frac : '');
};
