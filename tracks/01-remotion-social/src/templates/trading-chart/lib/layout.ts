// Bố cục + camera + nến mọc dần: hàm thuần, dùng chung cho Remotion và bộ kiểm tra
// (để bộ kiểm tra đo đúng vị trí chữ mà video sẽ vẽ).
import type { Candle, Format, Overlay, ResolvedEpisode, ROverlay, RScene } from './types.ts';
import { FONT_METRICS } from './fontMetrics.ts';

export type Rect = { x: number; y: number; w: number; h: number };
export type Geo = {
  W: number; H: number; s: number;
  title: Rect; panel: Rect; caption: Rect; stats: Rect;
  corner: { cx: number; cy: number; r: number };
  axisW: number;
  /** 9:16: ô phụ dưới biểu đồ (số liệu, RSI/MACD hoặc khối lượng) để không bỏ trống */
  lower?: Rect;
};

export const geometry = (f: Format, cornerPos: 'br' | 'bl' = 'br', hasCorner = true): Geo => {
  if (f === '1:1') {
    const g: Geo = { W: 1080, H: 1080, s: 1, title: { x: 30, y: 20, w: 1020, h: 90 }, panel: { x: 30, y: 118, w: 1020, h: 690 }, caption: { x: 30, y: 900, w: 760, h: 100 }, stats: { x: 30, y: 818, w: 760, h: 74 }, corner: { cx: 935, cy: 935, r: 115 }, axisW: 104 };
    return cornerPos === 'bl' ? mirror(g) : g;
  }
  if (f === '16:9') {
    const g: Geo = { W: 1920, H: 1080, s: 1, title: { x: 40, y: 22, w: 1400, h: 82 }, panel: { x: 40, y: 112, w: 1400, h: 780 }, caption: { x: 40, y: 916, w: 1400, h: 120 }, stats: { x: 1480, y: 560, w: 400, h: 330 }, corner: { cx: 1680, cy: 320, r: 190 }, axisW: 110 };
    return g;
  }
  // ô phụ chạy hết bề ngang (thẳng hàng với nến); người nói ở góc nằm cạnh phụ đề
  const lower: Rect = hasCorner ? { x: 40, y: 1314, w: 1000, h: 266 } : { x: 40, y: 1314, w: 1000, h: 340 };
  const g: Geo = { W: 1080, H: 1920, s: 1, title: { x: 40, y: 48, w: 1000, h: 160 }, panel: { x: 40, y: 226, w: 1000, h: 1070 },
    caption: hasCorner ? { x: 40, y: 1640, w: 730, h: 210 } : { x: 50, y: 1690, w: 980, h: 130 },
    stats: { x: 40, y: lower.y, w: 1000, h: lower.h }, corner: { cx: 914, cy: 1742, r: 126 }, axisW: 112, lower };
  return cornerPos === 'bl' ? mirror(g) : g;
};

const mirror = (g: Geo): Geo => ({ ...g, corner: { ...g.corner, cx: g.W - g.corner.cx }, stats: g.lower ? g.stats : { ...g.stats, x: g.W - g.stats.x - g.stats.w }, caption: g.caption.w < g.W - 120 ? { ...g.caption, x: g.W - g.caption.x - g.caption.w } : g.caption });

export type LowerUse = 'stats' | 'panes' | 'volume' | 'none';
/** 9:16: ô phụ dưới biểu đồ dùng cho gì trong cảnh này (số liệu > RSI/MACD > khối lượng). */
export const lowerUse = (g: Geo, s: { overlays: { type: string; t0?: number }[]; panes?: string[]; chart?: string; lower?: string } | undefined, t?: number): LowerUse => {
  if (!g.lower || !s) return 'none';
  // có t: ô số liệu chỉ chiếm chỗ từ lúc số liệu đầu tiên hiện ra (trước đó ô dưới vẫn có khối lượng / chỉ báo)
  if (s.overlays.some((o) => o.type === 'stat' && (t === undefined || o.t0 === undefined || t >= o.t0))) return 'stats';
  if (s.chart === 'line' || s.lower === 'none') return 'none';
  if ((s.panes ?? []).some((p) => p === 'rsi' || p === 'macd')) return 'panes';
  return 'volume';
};

/** Chia khung: biểu đồ giá (trên) + các ô chỉ báo RSI/MACD (dưới). Volume nằm trong đáy ô giá,
 *  hoặc (9:16) chuyển xuống ô phụ dưới biểu đồ. */
export const plotAreas = (g: Geo, panes: string[] = [], use: LowerUse = 'none') => {
  const inner: Rect = { x: g.panel.x + 18, y: g.panel.y + 70, w: g.panel.w - 36 - g.axisW, h: g.panel.h - 90 };
  const sub = panes.filter((p) => p === 'rsi' || p === 'macd');
  if (g.lower && (use === 'panes' || use === 'volume')) {
    const L = g.lower; const li: Rect = { x: inner.x, y: L.y + 52, w: inner.w, h: L.h - 66 };
    const price: Rect = { ...inner };
    const subs: Record<string, Rect> = {};
    if (use === 'panes') { const n = sub.length; const h = (li.h - 14 * (n - 1)) / n; sub.forEach((p, k) => { subs[p] = { x: li.x, y: li.y - 12 + k * (h + 14), w: li.w, h }; }); }
    const volIn = use === 'volume' ? li : null;
    const volH = !volIn && panes.includes('volume') ? Math.round(price.h * 0.17) : 0;
    return { inner, price, vol: volIn ?? { x: inner.x, y: price.y + price.h - volH, w: inner.w, h: volH }, subs, lower: L, volInLower: Boolean(volIn) };
  }
  const paneH = sub.length ? Math.round(inner.h * 0.22) : 0;
  const priceH = inner.h - paneH * sub.length - (sub.length ? 14 * sub.length : 0);
  const price: Rect = { ...inner, h: priceH };
  const volH = panes.includes('volume') ? Math.round(priceH * 0.17) : 0;
  const subs: Record<string, Rect> = {};
  sub.forEach((p, k) => { subs[p] = { x: inner.x, y: inner.y + priceH + 14 + k * (paneH + 14), w: inner.w, h: paneH }; });
  return { inner, price, vol: { x: inner.x, y: price.y + price.h - volH, w: inner.w, h: volH }, subs, lower: null as Rect | null, volInLower: false };
};

export const easeInOut = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

/** Giá cần nằm trong khung cho cảnh này (nến trong view + mức giá do lớp phủ vẽ). */
const priceRangeFor = (c: Candle[], from: number, to: number, ov: Overlay[]) => {
  let lo = Infinity, hi = -Infinity;
  for (let i = Math.max(0, Math.floor(from)); i <= Math.min(c.length - 1, Math.ceil(to)); i++) { lo = Math.min(lo, c[i].l); hi = Math.max(hi, c[i].h); }
  for (const o of ov) {
    const ps: number[] = [];
    if (o.type === 'level') ps.push(o.price);
    if (o.type === 'zone') ps.push(o.top, o.bottom);
    if (o.type === 'position') ps.push(o.entry, o.sl, o.tp);
    for (const p of ps) { lo = Math.min(lo, p); hi = Math.max(hi, p); }
  }
  if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
  const pad = (hi - lo) * 0.1 || 1;
  return { lo: lo - pad, hi: hi + pad * 1.4 };
};

export type Cam = { from: number; to: number; lo: number; hi: number };

const sceneView = (e: ResolvedEpisode, s: RScene, prev: { from: number; to: number }) => s.view ?? prev;

/** Camera tại thời điểm t: chuyển mượt 0,8 s sang view của cảnh mới. */
export const cameraAt = (e: ResolvedEpisode, t: number): Cam => {
  const n = e.candles.length;
  let prevV = { from: 0, to: n - 1 };
  const keys = e.scenes.map((s) => { const v = sceneView(e, s, prevV); prevV = v; return { t: s.t0, v, r: priceRangeFor(e.candles, v.from, v.to, s.overlays) }; });
  let k = 0;
  for (let j = 0; j < keys.length; j++) if (t >= keys[j].t) k = j;
  const cur = keys[k], prev = keys[Math.max(0, k - 1)];
  const p = k === 0 ? 1 : easeInOut((t - cur.t) / 0.8);
  const L = (a: number, b: number) => a + (b - a) * p;
  return { from: L(prev.v.from, cur.v.from), to: L(prev.v.to, cur.v.to), lo: L(prev.r.lo, cur.r.lo), hi: L(prev.r.hi, cur.r.hi) };
};

/** Số nến đang hiện (số thực: phần lẻ = nến đang mọc). */
export const visibleCount = (e: ResolvedEpisode, t: number) => {
  let cnt = e.startVisible;
  for (const s of e.scenes) {
    if (!s.reveal) continue;
    const target = s.reveal.to + 1;
    if (target <= cnt) continue;
    if (t < s.reveal.t) break;
    const grown = (t - s.reveal.t) / s.reveal.perCandle;
    cnt = Math.min(target, cnt + grown);
    if (cnt < target) break;
  }
  return cnt;
};

export const mapper = (area: Rect, cam: Cam) => ({
  x: (i: number) => area.x + ((i - cam.from + 0.5) / (cam.to - cam.from + 1)) * area.w,
  y: (p: number) => area.y + ((cam.hi - p) / (cam.hi - cam.lo)) * area.h,
  cw: area.w / (cam.to - cam.from + 1),
});

/* ---------- chữ: cỡ + hộp (bộ kiểm tra dùng cùng công thức) ---------- */
export const FONT_SIZES = { headline: 54, callout: 34, label: 30, stat: 52, statLabel: 30, caption: 42, tag: 30 };
const IDX = new Map([...FONT_METRICS.chars].map((ch, k) => [ch, k] as const));
/** Bề rộng chữ (px) đo bằng bảng advance thật của Be Vietnam Pro (700 / 800 / 900). Không tính kerning. */
export const textW = (txt: string, size: number, weight: number | boolean = 800) => {
  const wt = weight === true ? 800 : weight === false ? 700 : weight >= 850 ? 900 : weight >= 750 ? 800 : 700;
  const tbl = FONT_METRICS.w[wt]; let u = 0;
  for (const ch of txt.normalize('NFC')) { const k = IDX.get(ch); const a = k === undefined ? -1 : tbl[k]; u += a >= 0 ? a : FONT_METRICS.upm * 0.6; }
  return (u / FONT_METRICS.upm) * size;
};
/** Số dòng khi chữ xuống dòng trong bề rộng w (ngắt theo từ, như trình duyệt). */
export const lineCount = (txt: string, size: number, w: number, weight: number = 800) => {
  let lines = 1, cur = 0; const sp = textW(' ', size, weight);
  for (const word of txt.split(/\s+/).filter(Boolean)) { const ww = textW(word, size, weight); if (cur > 0 && cur + sp + ww > w) { lines++; cur = ww; } else cur += (cur > 0 ? sp : 0) + ww; }
  return lines;
};

export const ptPrice = (c: Candle[], p: { i: number; price?: number; at?: 'high' | 'low' | 'close' | 'open' }) =>
  p.price ?? (p.at === 'low' ? c[p.i].l : p.at === 'close' ? c[p.i].c : p.at === 'open' ? c[p.i].o : c[p.i].h);

/** Hộp chữ của callout tại thời điểm t (toạ độ khung hình), đã ép nằm trong ô giá. */
export const calloutBox = (e: ResolvedEpisode, g: Geo, o: ROverlay & { type: 'callout' }, cam: Cam, panes: string[] = [], use: LowerUse = 'none'): Rect => {
  const { price } = plotAreas(g, panes, use);
  const m = mapper(price, cam);
  const size = FONT_SIZES.callout * g.s;
  const w = textW(o.text, size, 900) + 40, h = size * 1.7;
  const px = m.x(o.target.i), py = m.y(ptPrice(e.candles, o.target));
  const gap = 70 * g.s;
  let x = px - w / 2, y = py - gap - h;
  if (o.side === 'below') y = py + gap;
  if (o.side === 'left') { x = px - gap - w; y = py - h / 2; }
  if (o.side === 'right') { x = px + gap; y = py - h / 2; }
  x = Math.max(price.x + 6, Math.min(price.x + price.w - w - 6, x));
  y = Math.max(price.y + 6, Math.min(price.y + price.h - h - 6, y));
  return { x, y, w, h };
};

export const statBox = (g: Geo, k: number, label: string, value: string): Rect => {
  const wide = g.W > g.H;
  const h = (FONT_SIZES.stat + FONT_SIZES.statLabel) * g.s * 1.35;
  const w = Math.max(textW(value, FONT_SIZES.stat * g.s, 900), textW(label, FONT_SIZES.statLabel * g.s, 700)) + 48;
  if (wide) return { x: g.stats.x, y: g.stats.y + k * (h + 14), w: Math.min(g.stats.w, w), h };
  if (g.H === g.W) { const ws = textW(label, 30, 700) + textW(value, 40, 900) + 58; return { x: g.stats.x + k * 380, y: g.stats.y, w: Math.min(370, ws), h: g.stats.h }; }
  if (g.lower) return { x: g.stats.x + (k % 2) * 510, y: g.stats.y + 18 + Math.floor(k / 2) * (h + 14), w: Math.min(490, w), h };
  return { x: g.stats.x + (k % 2) * 370, y: g.stats.y + Math.floor(k / 2) * (h + 16), w: Math.min(350, w), h };
};

export const overlaps = (a: Rect, b: Rect, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
export const circleRect = (c: { cx: number; cy: number; r: number }): Rect => ({ x: c.cx - c.r - 10, y: c.cy - c.r - 10, w: 2 * c.r + 20, h: 2 * c.r + 20 });
