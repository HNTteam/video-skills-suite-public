// Bộ kiểm tra trước khi render: số chữ + cỡ chữ, đè phụ đề/khung góc, số trên màn = số trong lời,
// dữ liệu có thật sự cho thấy điều kịch bản nói, và chặn lời hứa lãi / tỷ lệ thắng.
import type { Candle, Claim, ResolvedEpisode, ROverlay, TradingEpisode } from './types.ts';
import { atr, ema, rsi, sma } from './indicators.ts';
import { calloutBox, cameraAt, circleRect, FONT_SIZES, geometry, lineCount, lowerUse, overlaps, statBox, textW } from './layout.ts';
import { numbersIn, shownDecimals, spokenNumbers, matchesSpoken } from './vnum.ts';
import { fmtPrice } from './data.ts';
import { rsi as rsiCalc } from './indicators.ts';

export type Issue = { level: 'error' | 'warn'; code: string; msg: string; t?: number };

/* ---------- 1. chặn lời hứa lợi nhuận ---------- */
const GUARD: [RegExp, string][] = [
  [/(chắc chắn|đảm bảo|cam kết|bảo đảm)\s+(sẽ\s+)?(lãi|lời|thắng|có lợi nhuận|kiếm được|x\s?\d)/i, 'hứa chắc chắn lãi'],
  [/(tỷ lệ|tỉ lệ)\s+(thắng|win)\s*(là|đạt|tới|lên tới)?\s*\d/i, 'nêu tỷ lệ thắng'],
  [/win\s?rate/i, 'nêu win rate'],
  [/(\d+\s*%|\d+\s*phần trăm)\s+(thắng|chính xác|không thua)/i, 'nêu % thắng'],
  [/(không bao giờ|không thể)\s+(thua|lỗ|cháy)/i, 'hứa không lỗ'],
  [/(lãi|lời|lợi nhuận)\s+(đều\s+)?(\d+\s*%|\d+\s*phần trăm)\s*(mỗi|một)\s*(ngày|tuần|tháng)/i, 'hứa lãi cố định theo kỳ'],
  [/(x\s?\d+|gấp\s+\w+\s+lần)\s+(tài khoản|vốn)/i, 'hứa nhân tài khoản'],
  [/(guaranteed|risk[- ]free|no[- ]loss)/i, 'hứa không rủi ro'],
  [/(không|chẳng)\s+(có\s+)?rủi ro/i, 'nói không rủi ro'],
];

export const guardScript = (text: string): Issue[] =>
  GUARD.filter(([re]) => re.test(text)).map(([re, why]) => ({ level: 'error', code: 'guard', msg: `Lời/chữ ${why}: "${text.match(re)?.[0]}". Đổi sang cách nói không hứa kết quả.` }));

/* ---------- 2. số ---------- */
export { numbersIn, spokenNumbers } from './vnum.ts';

/* ---------- 3. dữ liệu có cho thấy điều kịch bản nói ---------- */
export const evalClaim = (c: Candle[], cl: Claim): string | null => {
  const closes = c.map((x) => x.c);
  const A = atr(c, Math.min(14, c.length - 1));
  const atrAt = (i: number) => (Number.isNaN(A[i]) ? (c[i].h - c[i].l) : A[i]);
  if (cl.kind === 'trend') {
    const seg = closes.slice(cl.from, cl.to + 1); const n = seg.length;
    if (n < 3) return `trend ${cl.from}–${cl.to}: quá ít nến`;
    const mx = (n - 1) / 2, my = seg.reduce((a, b) => a + b, 0) / n;
    let num = 0, den = 0; seg.forEach((y, k) => { num += (k - mx) * (y - my); den += (k - mx) ** 2; });
    const move = (num / den) * (n - 1); const unit = atrAt(cl.to);
    const ratio = move / unit;
    if (cl.dir === 'up' && ratio < 2) return `kịch bản nói XU HƯỚNG TĂNG ở nến ${cl.from}–${cl.to} nhưng dữ liệu chỉ tăng ${ratio.toFixed(1)} ATR (cần ≥ 2)`;
    if (cl.dir === 'down' && ratio > -2) return `kịch bản nói XU HƯỚNG GIẢM ở nến ${cl.from}–${cl.to} nhưng dữ liệu chỉ giảm ${(-ratio).toFixed(1)} ATR (cần ≥ 2)`;
    if (cl.dir === 'range') {
      const hi = Math.max(...c.slice(cl.from, cl.to + 1).map((x) => x.h)), lo = Math.min(...c.slice(cl.from, cl.to + 1).map((x) => x.l));
      if (Math.abs(ratio) > 2.5 || (hi - lo) / unit > 8) return `kịch bản nói ĐI NGANG ở nến ${cl.from}–${cl.to} nhưng giá trôi ${ratio.toFixed(1)} ATR, biên ${((hi - lo) / unit).toFixed(1)} ATR`;
    }
    return null;
  }
  if (cl.kind === 'breakout') {
    const x = c[cl.i]; if (!x) return `breakout: nến ${cl.i} không có`;
    if (cl.dir === 'up' && !(x.c > cl.level)) return `nói PHÁ LÊN ${cl.level} ở nến ${cl.i} nhưng nến đó đóng cửa ${x.c}`;
    if (cl.dir === 'down' && !(x.c < cl.level)) return `nói PHÁ XUỐNG ${cl.level} ở nến ${cl.i} nhưng nến đó đóng cửa ${x.c}`;
    const before = c.slice(Math.max(0, cl.i - 5), cl.i);
    if (cl.dir === 'up' && before.some((b) => b.c > cl.level)) return `nói PHÁ LÊN ${cl.level} ở nến ${cl.i} nhưng giá đã đóng trên mức đó trước đấy`;
    if (cl.dir === 'down' && before.some((b) => b.c < cl.level)) return `nói PHÁ XUỐNG ${cl.level} ở nến ${cl.i} nhưng giá đã đóng dưới mức đó trước đấy`;
    return null;
  }
  if (cl.kind === 'rsi') {
    const v = rsi(closes, cl.period ?? 14)[cl.i];
    if (Number.isNaN(v)) return `RSI ở nến ${cl.i} chưa đủ dữ liệu`;
    if (cl.op === 'above' && !(v > cl.value)) return `nói RSI trên ${cl.value} ở nến ${cl.i} nhưng RSI = ${v.toFixed(1)}`;
    if (cl.op === 'below' && !(v < cl.value)) return `nói RSI dưới ${cl.value} ở nến ${cl.i} nhưng RSI = ${v.toFixed(1)}`;
    return null;
  }
  if (cl.kind === 'ma') {
    const m = (cl.ma === 'ema' ? ema : sma)(closes, cl.period)[cl.i];
    if (Number.isNaN(m)) return `MA${cl.period} ở nến ${cl.i} chưa đủ dữ liệu`;
    if (cl.op === 'above' && !(closes[cl.i] > m)) return `nói giá trên MA${cl.period} ở nến ${cl.i} nhưng giá ${closes[cl.i]} < MA ${m.toFixed(2)}`;
    if (cl.op === 'below' && !(closes[cl.i] < m)) return `nói giá dưới MA${cl.period} ở nến ${cl.i} nhưng giá ${closes[cl.i]} > MA ${m.toFixed(2)}`;
    return null;
  }
  if (cl.kind === 'higher-highs' || cl.kind === 'lower-lows') {
    const seg = c.slice(cl.from, cl.to + 1); const third = Math.max(1, Math.floor(seg.length / 3));
    const parts = [seg.slice(0, third), seg.slice(third, 2 * third), seg.slice(2 * third)];
    if (cl.kind === 'higher-highs') { const hs = parts.map((p) => Math.max(...p.map((x) => x.h))); if (!(hs[0] < hs[1] && hs[1] < hs[2])) return `nói ĐỈNH SAU CAO HƠN ĐỈNH TRƯỚC ở ${cl.from}–${cl.to} nhưng đỉnh 3 đoạn là ${hs.map((x) => x.toFixed(2)).join(' / ')}`; }
    else { const ls = parts.map((p) => Math.min(...p.map((x) => x.l))); if (!(ls[0] > ls[1] && ls[1] > ls[2])) return `nói ĐÁY SAU THẤP HƠN ĐÁY TRƯỚC ở ${cl.from}–${cl.to} nhưng đáy 3 đoạn là ${ls.map((x) => x.toFixed(2)).join(' / ')}`; }
    return null;
  }
  return null;
};

/** Mức hỗ trợ/kháng cự phải được giá chạm ít nhất 2 lần trong khoảng vẽ, và ít khi đóng cửa xuyên qua. */
const evalLevel = (c: Candle[], o: ROverlay & { type: 'level' }): string | null => {
  if (!o.role || o.role === 'neutral') return null;
  const from = o.from ?? 0, to = o.to ?? c.length - 1;
  const seg = c.slice(from, to + 1); const A = atr(c, Math.min(14, c.length - 1));
  const tol = (Number.isNaN(A[to]) ? seg[0].h - seg[0].l : A[to]) * 0.35;
  let touches = 0, through = 0, last = -9;
  seg.forEach((x, k) => {
    const hit = o.role === 'support' ? Math.abs(x.l - o.price) <= tol : Math.abs(x.h - o.price) <= tol;
    if (hit && k - last > 2) { touches++; last = k; }
    if (o.role === 'support' && x.c < o.price - tol) through++;
    if (o.role === 'resistance' && x.c > o.price + tol) through++;
  });
  const name = o.role === 'support' ? 'HỖ TRỢ' : 'KHÁNG CỰ';
  if (touches < 2) return `mức ${name} ${o.price} chỉ được chạm ${touches} lần ở nến ${from}–${to} (cần ≥ 2)`;
  if (through > seg.length * 0.15) return `mức ${name} ${o.price} bị đóng cửa xuyên qua ${through}/${seg.length} nến`;
  return null;
};

/* ---------- 4. chữ trên màn ---------- */
const textOf = (o: ROverlay): string | null => {
  switch (o.type) {
    case 'callout': return o.text;
    case 'stat': return `${o.label} ${o.value}`;
    case 'level': case 'zone': case 'trendline': case 'channel': case 'priceTag': case 'ma': return o.label ?? null;
    case 'marker': return o.text ?? null;
    case 'position': return 'entry/sl/tp';
    case 'smc': return 'smc';
    case 'volumeProfile': return o.showLevels === false ? null : 'POC/VAH/VAL';
    default: return null;
  }
};
const authorText = (o: ROverlay): string | null => (o.type === 'callout' ? o.text : o.type === 'stat' ? o.value + ' ' + o.label : o.type === 'marker' ? o.text ?? null : 'label' in o ? (o.label as string | undefined) ?? null : null);

export const checkEpisode = (e: ResolvedEpisode, raw?: TradingEpisode): Issue[] => {
  const issues: Issue[] = [];
  const g = geometry(e.format, e.corner?.position, Boolean(e.corner));
  const all = e.scenes.flatMap((s) => s.overlays.map((o) => ({ s, o })));

  // chặn lời hứa
  const screenText = [e.title ?? '', ...e.scenes.map((s) => s.headline ?? ''), ...all.map(({ o }) => authorText(o) ?? '')].join(' \n ');
  issues.push(...guardScript(e.spokenText), ...guardScript(screenText));

  // nhãn minh hoạ / nguồn dữ liệu
  if (e.illustrative && raw?.illustrativeLabel === false) issues.push({ level: 'error', code: 'illustrative', msg: 'Dữ liệu minh hoạ bắt buộc có nhãn "Minh họa" — không được tắt illustrativeLabel.' });
  if (!e.illustrative && !e.sourceNote) issues.push({ level: 'error', code: 'source', msg: 'Dữ liệu thật cần data.sourceNote (sàn/nguồn + ngày lấy) để in nhỏ trên video.' });

  // cỡ chữ tối thiểu
  const minF = e.limits.minFont * (Math.min(g.W, g.H) / 1080);
  for (const [k, v] of Object.entries(FONT_SIZES)) if (v * g.s < minF) issues.push({ level: 'error', code: 'font', msg: `Cỡ chữ ${k} = ${v} px nhỏ hơn mức tối thiểu ${minF.toFixed(0)} px` });

  // chữ có vừa khung không (đo bằng bề rộng thật của font Be Vietnam Pro)
  for (const s of e.scenes) if (s.headline) { const n = lineCount(s.headline, FONT_SIZES.headline * g.s, g.title.w, 900); if (n > 2) issues.push({ level: 'error', code: 'text-fit', t: s.t0, msg: `Tiêu đề "${s.headline}" (cảnh ${s.id}) chiếm ${n} dòng trong khung tiêu đề (tối đa 2) — rút gọn.` }); }
  for (const c of e.captions) { const n = lineCount(c.text, FONT_SIZES.caption * g.s, g.caption.w - 56, 800); if (n > 2) issues.push({ level: 'error', code: 'text-fit', t: c.start, msg: `Phụ đề "${c.text}" cần ${n} dòng (tối đa 2) — thêm dấu câu để tách câu.` }); }
  for (const { s, o } of all) if (o.type === 'callout') { const w = textW(o.text, FONT_SIZES.callout * g.s, 900) + 40; const maxW = g.panel.w - 36 - g.axisW; if (w > maxW) issues.push({ level: 'error', code: 'text-fit', t: o.t0, msg: `Chú thích "${o.text}" (cảnh ${s.id}) rộng ${Math.round(w)} px, quá ô giá ${Math.round(maxW)} px — rút gọn.` }); }

  // số chữ cùng lúc + đè + hai thứ mới cùng lúc
  const reported = new Set<string>();
  for (let t = 0; t < e.total; t += 0.1) {
    const s = e.scenes.find((x) => t >= x.t0 && t < x.t1); if (!s) continue;
    const vis = s.overlays.filter((o) => t >= o.t0 && t < o.t1 && textOf(o));
    const n = vis.length + (s.headline ? 1 : 0);
    if (n > e.limits.maxTexts && !reported.has('n' + s.id)) {
      reported.add('n' + s.id);
      issues.push({ level: 'error', code: 'text-count', t, msg: `Cảnh "${s.id}" lúc ${t.toFixed(1)} s có ${n} cụm chữ cùng lúc (tối đa ${e.limits.maxTexts}). Cho bớt hiện bằng until.` });
    }
  }
  const cap = g.caption, corner = e.corner ? circleRect(g.corner) : null;
  let statK = new Map<string, number>();
  for (const s of e.scenes) {
    statK = new Map();
    let k = 0; for (const o of s.overlays) if (o.type === 'stat') statK.set(o.key, k++);
    const boxes: { o: ROverlay; r: { x: number; y: number; w: number; h: number } }[] = [];
    for (const o of s.overlays) {
      const tt = Math.min(o.t1 - 0.05, o.t0 + 0.9);
      const cam = cameraAt(e, tt);
      let r = null;
      if (o.type === 'callout') r = calloutBox(e, g, o as ROverlay & { type: 'callout' }, cam, s.panes, lowerUse(g, s));
      if (o.type === 'stat') r = statBox(g, statK.get(o.key) ?? 0, o.label, o.value);
      if (!r) continue;
      const capOn = e.captions.some((c) => c.start < o.t1 && c.end > o.t0);
      if (capOn && overlaps(r, cap, 6)) issues.push({ level: 'error', code: 'overlap-caption', t: o.t0, msg: `${o.type} "${authorText(o)}" (cảnh ${s.id}) đè lên vùng phụ đề` });
      if (corner && overlaps(r, corner, 6)) issues.push({ level: 'error', code: 'overlap-corner', t: o.t0, msg: `${o.type} "${authorText(o)}" (cảnh ${s.id}) đè lên khung người nói ở góc` });
      for (const b of boxes) if (b.o.t0 < o.t1 && o.t0 < b.o.t1 && overlaps(r, b.r)) issues.push({ level: 'warn', code: 'overlap-text', t: o.t0, msg: `"${authorText(o)}" chồng lên "${authorText(b.o)}" (cảnh ${s.id}) — đổi side/target` });
      boxes.push({ o, r });
    }
    const starts = s.overlays.filter((o) => textOf(o)).map((o) => o.t0).sort((a, b) => a - b);
    for (let j = 1; j < starts.length; j++) if (starts[j] - starts[j - 1] < 0.5) { issues.push({ level: 'warn', code: 'one-idea', t: starts[j], msg: `Cảnh "${s.id}": 2 thứ có chữ xuất hiện cách nhau < 0,5 s (${starts[j - 1].toFixed(2)} / ${starts[j].toFixed(2)} s) — mỗi ý một thứ mới.` }); break; }
  }

  // số trên màn = số trong lời (trong khoảng cảnh ±1,5 s). Cho phép làm tròn theo số lẻ đang hiện.
  const saidIn = (t0: number, t1: number) => spokenNumbers(e.words.filter((x) => x.start >= t0 - 1.5 && x.end <= t1 + 1.5).map((x) => x.w));
  const missing = (txt: string, said: number[]) => { const ns = numbersIn(txt), ds = shownDecimals(txt); return ns.filter((n, k) => !matchesSpoken(n, ds[k] ?? 0, said)); };
  for (const { s, o } of all) {
    const txt = authorText(o); if (!txt) continue;
    for (const n of missing(txt, saidIn(s.t0, s.t1))) issues.push({ level: 'error', code: 'number', t: o.t0, msg: `Chữ "${txt}" (cảnh ${s.id}) có số ${n} nhưng lời đọc trong cảnh không nói số này` });
  }
  if (e.title) for (const n of missing(e.title, spokenNumbers(e.words.map((x) => x.w)))) issues.push({ level: 'error', code: 'number', msg: `Tiêu đề tập "${e.title}" có số ${n} nhưng lời đọc không nói` });
  for (const s of e.scenes) if (s.headline) for (const n of missing(s.headline, saidIn(s.t0, s.t1))) issues.push({ level: 'error', code: 'number', t: s.t0, msg: `Tiêu đề "${s.headline}" có số ${n} nhưng lời đọc không nói` });

  // số do máy tự in (giá VÀO/SL/TP, R:R, nhãn giá, giá trị RSI, % cuối đường so sánh): mặc định CẢNH BÁO nếu lời không nói
  const autoLv = raw?.autoNumbers ?? 'warn';
  if (autoLv !== 'off') {
    const lv = autoLv === 'error' ? 'error' : 'warn';
    const flag = (s: { id: string; t0: number; t1: number }, txt: string, hint: string, t?: number) => { for (const n of missing(txt, saidIn(s.t0, s.t1))) issues.push({ level: lv, code: 'auto-number', t, msg: `Cảnh "${s.id}": số tự in "${txt}" (${n}) không có trong lời — ${hint}` }); };
    for (const { s, o } of all) {
      if (o.type === 'position' && o.showPrices !== false) for (const [k, v] of [['VÀO', o.entry], ['SL', o.sl], ['TP', o.tp]] as const) flag(s, `${k} ${fmtPrice(v, e.decimals)}`, 'đọc số đó, hoặc showPrices:false để chỉ in chữ VÀO/SL/TP', o.t0);
      if (o.type === 'position' && o.showRR !== false) { const rr = Math.abs(o.tp - o.entry) / Math.abs(o.entry - o.sl); flag(s, `1:${rr.toFixed(1).replace('.', ',')}`, 'đọc tỷ lệ, hoặc showRR:false', o.t0); }
      if (o.type === 'priceTag' && !o.label) { const p = o.price ?? e.candles[o.i ?? e.candles.length - 1].c; flag(s, fmtPrice(p, e.decimals), 'đọc giá, hoặc đặt label', o.t0); }
    }
    for (const s of e.scenes) {
      if (s.panes?.includes('rsi') && raw?.paneValues !== false) {
        const r = rsiCalc(e.candles.map((x) => x.c), 14); const last = r[Math.min(e.candles.length - 1, Math.floor((s.view?.to ?? e.candles.length - 1)))];
        if (Number.isFinite(last)) flag(s, last.toFixed(1).replace('.', ','), 'đọc giá trị RSI, hoặc paneValues:false để ẩn số trong ô RSI', s.t0);
      }
      if (s.chart === 'line' && e.lines) for (const q of e.lines.series) { const v = q.values; if (v.length < 2) continue; const pct = (e.lines.mode ?? 'percent') === 'percent'; const val = pct ? ((v[v.length - 1] - v[0]) / v[0]) * 100 : v[v.length - 1]; flag(s, pct ? val.toFixed(1).replace('.', ',') : fmtPrice(val, e.decimals), 'đọc số đó, hoặc lines.endValues:false', s.t0); }
    }
  }

  // dữ liệu có thật sự cho thấy
  const evalSeries = (cl: Claim & { kind: 'series' }): string | null => {
    const all = e.lines?.series ?? []; const ch = (n: string) => { const x = all.find((q) => q.name === n); if (!x || x.values.length < 2) return null; return ((x.values[x.values.length - 1] - x.values[0]) / x.values[0]) * 100; };
    const a = ch(cl.name); if (a === null) return `không có chuỗi "${cl.name}" trong lines`;
    if (cl.dir === 'up' && !(a > 3)) return `nói "${cl.name}" TĂNG nhưng chỉ đổi ${a.toFixed(1)}%`;
    if (cl.dir === 'down' && !(a < -3)) return `nói "${cl.name}" GIẢM nhưng chỉ đổi ${a.toFixed(1)}%`;
    if (cl.dir === 'flat' && Math.abs(a) > 3) return `nói "${cl.name}" ĐI NGANG nhưng đổi ${a.toFixed(1)}%`;
    if (cl.beats) { const b = ch(cl.beats); if (b === null) return `không có chuỗi "${cl.beats}"`; if (!(a > b)) return `nói "${cl.name}" mạnh hơn "${cl.beats}" nhưng ${a.toFixed(1)}% ≤ ${b.toFixed(1)}%`; }
    return null;
  };
  for (const s of e.scenes) for (const cl of s.claims ?? []) { const m = cl.kind === 'series' ? evalSeries(cl) : evalClaim(e.candles, cl); if (m) issues.push({ level: 'error', code: 'claim', t: s.t0, msg: `Cảnh "${s.id}": ${m}` }); }
  for (const { s, o } of all) {
    if (o.type === 'level') { const m = evalLevel(e.candles, o as ROverlay & { type: 'level' }); if (m) issues.push({ level: 'error', code: 'claim', t: o.t0, msg: `Cảnh "${s.id}": ${m}` }); }
    if (o.type === 'position') {
      const ok = o.side === 'long' ? o.sl < o.entry && o.entry < o.tp : o.tp < o.entry && o.entry < o.sl;
      if (!ok) issues.push({ level: 'error', code: 'position', t: o.t0, msg: `Cảnh "${s.id}": lệnh ${o.side} có SL/Entry/TP sai thứ tự (${o.sl} / ${o.entry} / ${o.tp})` });
    }
  }
  return issues;
};
