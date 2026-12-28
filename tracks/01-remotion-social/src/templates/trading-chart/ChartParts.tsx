// Các lớp vẽ của biểu đồ (SVG). Mọi chuyển động tính từ thời gian khung hình → render lặp lại ra đúng y hệt.
import React from 'react';
import { interpolate, spring } from 'remotion';
import type { Candle, ResolvedEpisode, ROverlay } from './lib/types.ts';
import { ema, macd as macdCalc, rsi as rsiCalc, sma, volumeProfile } from './lib/indicators.ts';
import { fairValueGaps, liquidity, orderBlocks, structure, swings } from './lib/smc.ts';
import { calloutBox, FONT_SIZES, mapper, ptPrice, textW, type Cam, type Geo, type LowerUse, type Rect } from './lib/layout.ts';
import { fmtPrice } from './lib/data.ts';
import { FONT, toneColor, type Theme } from './theme.ts';

export type Ctx = { e: ResolvedEpisode; g: Geo; th: Theme; t: number; fps: number; cam: Cam; vis: number; price: Rect; panes: string[]; use?: LowerUse };

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const ramp = (t: number, a: number, d: number) => clamp01((t - a) / d);
const easeOut = (p: number) => 1 - Math.pow(1 - clamp01(p), 3);
/** độ hiện của lớp phủ: vào 0,35 s, ra 0,25 s */
export const alphaOf = (o: { t0: number; t1: number }, t: number) => Math.min(easeOut(ramp(t, o.t0, 0.35)), 1 - ramp(t, o.t1 - 0.25, 0.25));
const popOf = (t: number, at: number, fps: number) => spring({ frame: Math.round((t - at) * fps), fps, config: { damping: 14, stiffness: 180, mass: 0.7 } });

const Badge: React.FC<{ x: number; y: number; text: string; color: string; size: number; th: Theme; anchor?: 'start' | 'end' | 'middle'; fill?: boolean }> = ({ x, y, text, color, size, th, anchor = 'start', fill }) => {
  const w = textW(text, size) + 28, h = size * 1.45;
  const x0 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return (
    <g>
      <rect x={x0} y={y - h / 2} width={w} height={h} rx={h * 0.28} fill={fill ? color : th.box} stroke={color} strokeWidth={3} />
      <text x={x0 + w / 2} y={y + size * 0.35} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={size} fill={fill ? th.box : color}>{text}</text>
    </g>
  );
};

/* ---------- lưới + trục giá ---------- */
export const Grid: React.FC<{ c: Ctx }> = ({ c }) => {
  const { cam, price, th, e, g } = c; const m = mapper(price, cam);
  const span = cam.hi - cam.lo; const raw = span / 5; const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= raw) ?? raw;
  const lines: number[] = []; for (let p = Math.ceil(cam.lo / step) * step; p <= cam.hi; p += step) lines.push(p);
  const dec = Math.max(0, Math.min(e.decimals, -Math.floor(Math.log10(step)) + 1));
  return (
    <g>
      {lines.map((p, k) => (
        <g key={k}>
          <line x1={price.x} x2={price.x + price.w} y1={m.y(p)} y2={m.y(p)} stroke={th.grid} strokeWidth={2} />
          <text x={price.x + price.w + 14} y={m.y(p) + 8} fontFamily={FONT} fontWeight={600} fontSize={22 * g.s} fill={th.axis}>{fmtPrice(p, dec)}</text>
        </g>
      ))}
    </g>
  );
};

/* ---------- nến + khối lượng ---------- */
export const Candles: React.FC<{ c: Ctx }> = ({ c }) => {
  const { e, cam, price, th, vis } = c; const m = mapper(price, cam);
  const i0 = Math.max(0, Math.floor(cam.from) - 1), i1 = Math.min(e.candles.length - 1, Math.ceil(cam.to) + 1, Math.ceil(vis) - 1);
  const bw = Math.max(3, m.cw * 0.62); const out = [];
  for (let i = i0; i <= i1; i++) {
    const k = e.candles[i]; const grow = i < Math.floor(vis) ? 1 : easeOut(vis - i);
    if (grow <= 0) continue;
    const col = k.c >= k.o ? th.up : th.down;
    // nến đang mọc: thân dài dần từ giá mở cửa tới giá đóng cửa
    const cNow = k.o + (k.c - k.o) * grow; const hNow = Math.max(k.o, cNow) + (k.h - Math.max(k.o, k.c)) * grow; const lNow = Math.min(k.o, cNow) - (Math.min(k.o, k.c) - k.l) * grow;
    const top = m.y(Math.max(k.o, cNow)), bot = m.y(Math.min(k.o, cNow)); const x = m.x(i);
    out.push(
      <g key={i} opacity={Math.min(1, grow * 2)}>
        <line x1={x} x2={x} y1={m.y(hNow)} y2={m.y(lNow)} stroke={col} strokeWidth={Math.max(2, bw * 0.14)} />
        <rect x={x - bw / 2} y={top} width={bw} height={Math.max(3, bot - top)} fill={col} rx={Math.min(3, bw * 0.15)} />
      </g>,
    );
  }
  return <g>{out}</g>;
};

export const Volume: React.FC<{ c: Ctx; area: Rect; alpha: number }> = ({ c, area, alpha }) => {
  const { e, cam, th, vis } = c; const m = mapper(area, cam);
  const i0 = Math.max(0, Math.floor(cam.from)), i1 = Math.min(e.candles.length - 1, Math.ceil(cam.to), Math.ceil(vis) - 1);
  let mx = 1; for (let i = i0; i <= i1; i++) mx = Math.max(mx, e.candles[i].v);
  const bw = Math.max(3, m.cw * 0.62); const out = [];
  for (let i = i0; i <= i1; i++) {
    const k = e.candles[i]; const grow = i < Math.floor(vis) ? 1 : easeOut(vis - i); const h = (k.v / mx) * area.h * 0.95 * grow;
    out.push(<rect key={i} x={m.x(i) - bw / 2} y={area.y + area.h - h} width={bw} height={h} fill={k.c >= k.o ? th.volUp : th.volDown} />);
  }
  return <g opacity={alpha}>{out}</g>;
};

/* ---------- ô chỉ báo RSI / MACD ---------- */
const linePath = (vals: number[], xs: (i: number) => number, ys: (v: number) => number, i0: number, i1: number) => {
  let d = ''; let pen = false;
  for (let i = i0; i <= i1; i++) { const v = vals[i]; if (Number.isNaN(v) || v === undefined) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${xs(i).toFixed(1)} ${ys(v).toFixed(1)} `; pen = true; }
  return d;
};

export const RsiPane: React.FC<{ c: Ctx; area: Rect; alpha: number; values: number[] }> = ({ c, area, alpha, values }) => {
  const { cam, th, vis, g } = c; const m = mapper(area, cam); const ys = (v: number) => area.y + ((100 - v) / 100) * area.h;
  const i0 = Math.max(0, Math.floor(cam.from) - 1), i1 = Math.min(values.length - 1, Math.ceil(cam.to) + 1, Math.ceil(vis) - 1);
  const last = values[i1];
  return (
    <g opacity={alpha}>
      <rect x={area.x} y={area.y} width={area.w} height={area.h} fill="none" stroke={th.grid} strokeWidth={2} rx={8} />
      <rect x={area.x} y={ys(70)} width={area.w} height={ys(30) - ys(70)} fill={th.purple} opacity={0.07} />
      {[70, 30].map((v) => <line key={v} x1={area.x} x2={area.x + area.w} y1={ys(v)} y2={ys(v)} stroke={th.axis} strokeWidth={2} strokeDasharray="8 8" />)}
      <path d={linePath(values, m.x, ys, i0, i1)} fill="none" stroke={th.purple} strokeWidth={4} />
      <text x={area.x + 14} y={area.y + 30} fontFamily={FONT} fontWeight={800} fontSize={24 * g.s} fill={th.purple}>RSI 14{c.e.paneValues && Number.isFinite(last) ? ` · ${last.toFixed(1).replace('.', ',')}` : ''}</text>
      {[70, 30].map((v) => <text key={v} x={area.x + area.w + 14} y={ys(v) + 8} fontFamily={FONT} fontSize={22 * g.s} fill={th.axis}>{v}</text>)}
    </g>
  );
};

export const MacdPane: React.FC<{ c: Ctx; area: Rect; alpha: number; m: { line: number[]; signal: number[]; hist: number[] } }> = ({ c, area, alpha, m: md }) => {
  const { cam, th, vis, g } = c; const mp = mapper(area, cam);
  const i0 = Math.max(0, Math.floor(cam.from) - 1), i1 = Math.min(md.line.length - 1, Math.ceil(cam.to) + 1, Math.ceil(vis) - 1);
  let mx = 1e-9; for (let i = i0; i <= i1; i++) for (const v of [md.line[i], md.signal[i], md.hist[i]]) if (Number.isFinite(v)) mx = Math.max(mx, Math.abs(v));
  const ys = (v: number) => area.y + area.h / 2 - (v / mx) * (area.h * 0.44);
  const bw = Math.max(3, mp.cw * 0.55);
  return (
    <g opacity={alpha}>
      <rect x={area.x} y={area.y} width={area.w} height={area.h} fill="none" stroke={th.grid} strokeWidth={2} rx={8} />
      <line x1={area.x} x2={area.x + area.w} y1={ys(0)} y2={ys(0)} stroke={th.axis} strokeWidth={2} />
      {Array.from({ length: Math.max(0, i1 - i0 + 1) }, (_, k) => { const i = i0 + k; const v = md.hist[i]; if (!Number.isFinite(v)) return null; return <rect key={i} x={mp.x(i) - bw / 2} y={Math.min(ys(0), ys(v))} width={bw} height={Math.abs(ys(v) - ys(0))} fill={v >= 0 ? th.volUp : th.volDown} />; })}
      <path d={linePath(md.line, mp.x, ys, i0, i1)} fill="none" stroke={th.info} strokeWidth={4} />
      <path d={linePath(md.signal, mp.x, ys, i0, i1)} fill="none" stroke={th.warn} strokeWidth={3} />
      <text x={area.x + 14} y={area.y + 30} fontFamily={FONT} fontWeight={800} fontSize={24 * g.s} fill={th.info}>MACD 12 26 9</text>
    </g>
  );
};

/* ---------- lớp phủ ---------- */
export type Calc = {
  ma: (period: number, kind: 'sma' | 'ema') => number[];
  rsi: number[]; macd: { line: number[]; signal: number[]; hist: number[] };
  smc: (len: number) => { sw: ReturnType<typeof swings>; st: ReturnType<typeof structure>; fvg: ReturnType<typeof fairValueGaps>; ob: ReturnType<typeof orderBlocks>; liq: ReturnType<typeof liquidity> };
};

export const makeCalc = (cs: Candle[]): Calc => {
  const closes = cs.map((x) => x.c); const minGap = (cs.reduce((a, x) => a + (x.h - x.l), 0) / Math.max(1, cs.length)) * 0.3; const maC = new Map<string, number[]>(); const smcC = new Map<number, ReturnType<Calc['smc']>>();
  return {
    ma: (p, k) => { const key = k + p; if (!maC.has(key)) maC.set(key, (k === 'ema' ? ema : sma)(closes, p)); return maC.get(key)!; },
    rsi: rsiCalc(closes, 14), macd: macdCalc(closes),
    smc: (len) => { if (!smcC.has(len)) smcC.set(len, { sw: swings(cs, len), st: structure(cs, len), fvg: fairValueGaps(cs, minGap), ob: orderBlocks(cs, len), liq: liquidity(cs, len) }); return smcC.get(len)!; },
  };
};

const DrawLine: React.FC<{ x1: number; y1: number; x2: number; y2: number; p: number; color: string; w?: number; dash?: string }> = ({ x1, y1, x2, y2, p, color, w = 4, dash }) =>
  p <= 0 ? null : <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * p} y2={y1 + (y2 - y1) * p} stroke={color} strokeWidth={w} strokeDasharray={dash} strokeLinecap="round" />;

export const OverlayView: React.FC<{ c: Ctx; o: ROverlay; calc: Calc }> = ({ c, o, calc }) => {
  const { e, cam, price, th, t, vis, g, fps } = c; const m = mapper(price, cam);
  const a = alphaOf(o, t); if (a <= 0) return null;
  const draw = easeOut(ramp(t, o.t0, 0.7));
  const right = price.x + price.w; const L = FONT_SIZES.label * g.s;
  const xi = (i: number) => m.x(i); const lastI = Math.max(0, Math.ceil(vis) - 1);
  switch (o.type) {
    case 'ma': {
      const vals = calc.ma(o.period, o.kind ?? 'ema'); const col = toneColor(th, o.color, 'info');
      const i0 = Math.max(0, Math.floor(cam.from) - 1); const i1 = Math.min(lastI, Math.ceil(cam.to) + 1);
      const lim = Math.floor(i0 + (i1 - i0) * draw);
      const lastV = vals[Math.min(lim, i1)];
      return (
        <g opacity={a}>
          <path d={linePath(vals, xi, m.y, i0, lim)} fill="none" stroke={col} strokeWidth={4} />
          {o.label && Number.isFinite(lastV) && draw > 0.95 && <Badge x={right - 8} y={m.y(lastV) - 34} text={o.label} color={col} size={L} th={th} anchor="end" />}
        </g>
      );
    }
    case 'level': {
      const col = o.role === 'support' ? th.up : o.role === 'resistance' ? th.down : th.accent;
      const x1 = o.from !== undefined ? xi(o.from) - m.cw / 2 : price.x; const x2 = o.to !== undefined ? xi(o.to) + m.cw / 2 : right; const y = m.y(o.price);
      return (
        <g opacity={a}>
          <DrawLine x1={x1} y1={y} x2={x2} y2={y} p={draw} color={col} w={4} dash="14 10" />
          {o.label && draw > 0.6 && <Badge x={x2 - 8} y={y - L * 1.15} text={o.label} color={col} size={L} th={th} anchor="end" />}
          <PriceBadge c={c} price={o.price} color={col} />
        </g>
      );
    }
    case 'zone': {
      const col = toneColor(th, o.tone, 'accent');
      const x1 = o.from !== undefined ? xi(o.from) - m.cw / 2 : price.x; const x2 = o.to !== undefined ? xi(o.to) + m.cw / 2 : right;
      const y1 = m.y(Math.max(o.top, o.bottom)), y2 = m.y(Math.min(o.top, o.bottom));
      return (
        <g opacity={a}>
          <rect x={x1} y={y1} width={Math.max(0, (x2 - x1) * draw)} height={y2 - y1} fill={col} fillOpacity={0.13} stroke={col} strokeWidth={3} strokeDasharray="10 8" rx={6} />
          {o.label && draw > 0.6 && <Badge x={x1 + 10} y={y1 - L * 0.95} text={o.label} color={col} size={L} th={th} />}
        </g>
      );
    }
    case 'trendline': case 'channel': {
      const col = toneColor(th, o.tone, o.type === 'channel' ? 'info' : o.role === 'resistance' ? 'down' : 'up');
      const pa = ptPrice(e.candles, o.a), pb = ptPrice(e.candles, o.b);
      const slope = (pb - pa) / (o.b.i - o.a.i);
      const endI = o.extend ? Math.min(e.candles.length - 1, Math.ceil(cam.to) + 1) : o.b.i;
      const pe = pa + slope * (endI - o.a.i);
      const ln = (off: number, w: number, dash?: string, key?: string) => <DrawLine key={key} x1={xi(o.a.i)} y1={m.y(pa + off)} x2={xi(endI)} y2={m.y(pe + off)} p={draw} color={col} w={w} dash={dash} />;
      return (
        <g opacity={a}>
          {o.type === 'channel' && draw > 0 && <path d={`M${xi(o.a.i)} ${m.y(pa)} L${xi(o.a.i) + (xi(endI) - xi(o.a.i)) * draw} ${m.y(pa + (pe - pa) * draw)} L${xi(o.a.i) + (xi(endI) - xi(o.a.i)) * draw} ${m.y(pa + (pe - pa) * draw + o.offset)} L${xi(o.a.i)} ${m.y(pa + o.offset)}Z`} fill={col} opacity={0.08} />}
          {ln(0, 5, undefined, 'a')}
          {o.type === 'channel' && ln(o.offset, 4, '12 10', 'b')}
          {o.label && draw > 0.9 && <Badge x={Math.min(right - 8, xi(endI))} y={m.y(pe + (o.type === 'channel' ? Math.max(0, o.offset) : 0)) - L * 1.2} text={o.label} color={col} size={L} th={th} anchor="end" />}
        </g>
      );
    }
    case 'volumeProfile': {
      const vp = volumeProfile(e.candles, o.from, Math.min(o.to, lastI), o.rows ?? 24);
      const mx = Math.max(...vp.bins); const maxW = price.w * 0.3;
      const bars = vp.bins.map((b, r) => {
        const lo = vp.lo + r * vp.step; const y1 = m.y(lo + vp.step), y2 = m.y(lo);
        const inVA = lo >= vp.val - 1e-9 && lo + vp.step <= vp.vah + 1e-9;
        const grow = easeOut(ramp(t, o.t0 + r * 0.025, 0.5));
        return <rect key={r} x={price.x} y={y1 + 1.5} width={(b / mx) * maxW * grow} height={Math.max(2, y2 - y1 - 3)} fill={r === vp.pocIndex ? th.accent : inVA ? th.purple : th.axis} opacity={r === vp.pocIndex ? 0.95 : inVA ? 0.6 : 0.35} rx={2} />;
      });
      const lvl = ramp(t, o.t0 + 0.8, 0.4);
      return (
        <g opacity={a}>
          {bars}
          {o.showLevels !== false && lvl > 0 && (
            <g opacity={lvl}>
              {([['POC', vp.poc, th.accent], ['VAH', vp.vah, th.purple], ['VAL', vp.val, th.purple]] as [string, number, string][]).map(([n, p, col]) => (
                <g key={n}>
                  <line x1={price.x} x2={right} y1={m.y(p)} y2={m.y(p)} stroke={col} strokeWidth={n === 'POC' ? 4 : 3} strokeDasharray={n === 'POC' ? undefined : '10 8'} />
                  <Badge x={price.x + maxW + 16} y={m.y(p) - (n === 'VAL' ? -L * 0.95 : L * 0.95)} text={n} color={col} size={L} th={th} />
                </g>
              ))}
            </g>
          )}
        </g>
      );
    }
    case 'smc': {
      const r = calc.smc(o.swingLen ?? 3); const from = o.from ?? 0, to = Math.min(o.to ?? e.candles.length - 1, lastI);
      const inR = (i: number) => i >= from && i <= to;
      const show = (k: string) => o.marks.includes(k as never);
      const step = (i: number) => easeOut(ramp(t, o.t0 + 0.15 * Math.max(0, i - from) / Math.max(1, to - from) * 6, 0.35));
      const S = L * 0.95;
      return (
        <g opacity={a}>
          {show('fvg') && r.fvg.filter((x) => inR(x.i)).map((x, k) => { const x2 = x.filledAt !== null && x.filledAt <= to ? xi(x.filledAt) : right; const col = x.dir === 'up' ? th.up : th.down; const hgt = m.y(x.bottom) - m.y(x.top); const wd = Math.max(0, (x2 - xi(x.i - 1)) * step(x.i)); return <g key={'f' + k}><rect x={xi(x.i - 1)} y={m.y(x.top)} width={wd} height={hgt} fill={col} opacity={0.2} />{hgt > S * 0.9 && wd > S * 3 && <text x={xi(x.i - 1) + wd - 10} y={m.y(x.top) + hgt / 2 + S * 0.34} textAnchor="end" fontFamily={FONT} fontWeight={900} fontSize={S * 0.85} fill={col} opacity={0.9}>FVG</text>}</g>; })}
          {show('ob') && r.ob.filter((x) => inR(x.breakAt)).map((x, k) => { const x2 = x.mitigatedAt !== null && x.mitigatedAt <= to ? xi(x.mitigatedAt) : right; const col = x.dir === 'up' ? th.up : th.down; const p = step(x.breakAt); return <g key={'o' + k} opacity={p}><rect x={xi(x.i) - m.cw / 2} y={m.y(x.top)} width={x2 - xi(x.i) + m.cw / 2} height={m.y(x.bottom) - m.y(x.top)} fill={col} fillOpacity={0.16} stroke={col} strokeWidth={2} /><text x={x2 - 12} y={m.y(x.bottom) - 10} textAnchor="end" fontFamily={FONT} fontWeight={900} fontSize={S} fill={col}>OB</text></g>; })}
          {show('liquidity') && r.liq.filter((x) => inR(x.b)).map((x, k) => { const col = th.accent; const y = m.y(x.price); return <g key={'l' + k} opacity={step(x.b)}><line x1={xi(x.a)} x2={x.sweptAt !== null && x.sweptAt <= to ? xi(x.sweptAt) : xi(x.b) + m.cw * 2} y1={y} y2={y} stroke={col} strokeWidth={3} strokeDasharray="4 7" /><text x={xi(x.b) + m.cw * 2 + 8} y={y + 9} fontFamily={FONT} fontWeight={800} fontSize={S} fill={col}>{x.kind === 'high' ? 'EQH' : 'EQL'}</text></g>; })}
          {show('swings') && r.sw.filter((x) => inR(x.i)).map((x, k) => { const y = m.y(x.price) + (x.kind === 'high' ? -16 : 16); const d = x.kind === 'high' ? -1 : 1; const col = x.kind === 'high' ? th.down : th.up; return <path key={'s' + k} opacity={step(x.i)} d={`M${xi(x.i) - 9} ${y} L${xi(x.i) + 9} ${y} L${xi(x.i)} ${y + d * 14}Z`} transform={`translate(0 ${d * -14})`} fill={col} />; })}
          {(show('bos') || show('choch')) && r.st.filter((x) => inR(x.i) && show(x.kind)).map((x, k) => { const col = x.dir === 'up' ? th.up : th.down; const y = m.y(x.level); const p = step(x.i); const mid = (xi(x.swing) + xi(x.i)) / 2; const lbl = x.kind === 'bos' ? 'BOS' : 'CHoCH'; return <g key={'b' + k} opacity={p}><line x1={xi(x.swing)} x2={xi(x.swing) + (xi(x.i) - xi(x.swing)) * p} y1={y} y2={y} stroke={col} strokeWidth={3} strokeDasharray="10 7" /><text x={mid} y={y + (x.dir === 'up' ? -12 : S + 8)} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={S} fill={col}>{lbl}</text></g>; })}
        </g>
      );
    }
    case 'position': {
      const x1 = xi(o.from) - m.cw / 2, x2 = xi(o.to) + m.cw / 2; const w = (x2 - x1) * draw;
      const ye = m.y(o.entry), yt = m.y(o.tp), ys = m.y(o.sl);
      const rr = Math.abs(o.tp - o.entry) / Math.abs(o.entry - o.sl);
      const dec = e.decimals; const lab = ramp(t, o.t0 + 0.5, 0.3);
      return (
        <g opacity={a}>
          <rect x={x1} y={Math.min(ye, yt)} width={w} height={Math.abs(yt - ye)} fill={th.up} fillOpacity={0.18} stroke={th.up} strokeWidth={2} />
          <rect x={x1} y={Math.min(ye, ys)} width={w} height={Math.abs(ys - ye)} fill={th.down} fillOpacity={0.18} stroke={th.down} strokeWidth={2} />
          <line x1={x1} x2={x1 + w} y1={ye} y2={ye} stroke={th.text} strokeWidth={3} />
          {lab > 0 && (
            <g opacity={lab}>
              <Badge x={x1 + w - 10} y={yt + (o.side === 'long' ? L : -L)} text={o.showPrices === false ? 'TP' : `TP ${fmtPrice(o.tp, dec)}`} color={th.up} size={L} th={th} anchor="end" />
              <Badge x={x1 - 10} y={ye} text={o.showPrices === false ? 'VÀO' : `VÀO ${fmtPrice(o.entry, dec)}`} color={th.text} size={L} th={th} anchor="end" />
              <Badge x={x1 + w - 10} y={ys + (o.side === 'long' ? L * 0.95 : -L * 0.95)} text={o.showPrices === false ? 'SL' : `SL ${fmtPrice(o.sl, dec)}`} color={th.down} size={L} th={th} anchor="end" />
              {o.showRR !== false && <Badge x={x1 + w - 10} y={(ye + yt) / 2} anchor="end" text={`R:R 1:${rr.toFixed(1).replace('.', ',')}`} color={th.up} size={L} th={th} fill />}
            </g>
          )}
        </g>
      );
    }
    case 'priceTag': {
      const p = o.price ?? e.candles[Math.min(o.i ?? lastI, lastI)].c; const col = toneColor(th, o.tone, 'accent'); const y = m.y(p);
      return (
        <g opacity={a}>
          <line x1={price.x} x2={right} y1={y} y2={y} stroke={col} strokeWidth={2} strokeDasharray="3 7" />
          <PriceBadge c={c} price={p} color={col} solid />
          {o.label && <Badge x={right - 8} y={y - L * 1.1} text={o.label} color={col} size={L} th={th} anchor="end" />}
        </g>
      );
    }
    case 'callout': {
      const col = toneColor(th, o.tone, 'accent'); const r = calloutBox(e, g, o, cam, c.panes, c.use);
      const px = m.x(o.target.i), py = m.y(ptPrice(e.candles, o.target)); const s = popOf(t, o.t0, fps);
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2; const size = FONT_SIZES.callout * g.s;
      const ex = Math.max(r.x, Math.min(r.x + r.w, px)), ey = py < r.y ? r.y : py > r.y + r.h ? r.y + r.h : cy;
      return (
        <g opacity={a}>
          <line x1={ex} y1={ey} x2={px} y2={py} stroke={col} strokeWidth={3} />
          <circle cx={px} cy={py} r={8} fill={col} />
          <g transform={`translate(${cx} ${cy}) scale(${0.7 + 0.3 * s}) translate(${-cx} ${-cy})`}>
            <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={14} fill={th.box} stroke={col} strokeWidth={4} />
            <text x={cx} y={cy + size * 0.36} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={size} fill={col}>{o.text}</text>
          </g>
        </g>
      );
    }
    case 'arrow': {
      const col = toneColor(th, o.tone, 'accent');
      const x1 = xi(o.from.i), y1 = m.y(ptPrice(e.candles, o.from)), x2 = xi(o.to.i), y2 = m.y(ptPrice(e.candles, o.to));
      const ex = x1 + (x2 - x1) * draw, ey = y1 + (y2 - y1) * draw; const ang = Math.atan2(y2 - y1, x2 - x1); const hs = 26 * g.s;
      const hx = (k: number) => ex - hs * Math.cos(ang + k), hy = (k: number) => ey - hs * Math.sin(ang + k);
      return (
        <g opacity={a} stroke={col} fill={col} strokeLinecap="round">
          <line x1={x1} y1={y1} x2={ex} y2={ey} strokeWidth={7} strokeDasharray={o.dashed ? '16 12' : undefined} />
          {draw > 0.05 && <path d={`M${ex} ${ey} L${hx(0.45)} ${hy(0.45)} L${hx(-0.45)} ${hy(-0.45)}Z`} strokeWidth={2} />}
        </g>
      );
    }
    case 'marker': {
      const px = xi(o.target.i), py = m.y(ptPrice(e.candles, o.target)); const s = popOf(t, o.t0, fps);
      const shape = o.shape ?? 'circle'; const col = toneColor(th, o.tone, shape === 'buy' ? 'up' : shape === 'sell' ? 'down' : 'accent');
      if (shape === 'circle') return <g opacity={a}><circle cx={px} cy={py} r={Math.max(22, m.cw * 1.1) * s} fill="none" stroke={col} strokeWidth={4} />{o.text && <Badge x={px} y={py - Math.max(22, m.cw * 1.1) - L} text={o.text} color={col} size={L} th={th} anchor="middle" />}</g>;
      const d = shape === 'buy' ? 1 : -1; const y = py + d * 34;
      return (
        <g opacity={a} transform={`translate(${px} ${y}) scale(${s}) translate(${-px} ${-y})`}>
          <path d={`M${px} ${y - d * 16} L${px + 16} ${y + d * 10} L${px - 16} ${y + d * 10}Z`} fill={col} />
          <Badge x={px} y={y + d * (L * 1.2)} text={o.text ?? (shape === 'buy' ? 'MUA' : 'BÁN')} color={col} size={L} th={th} anchor="middle" fill />
        </g>
      );
    }
    default:
      return null;
  }
};

const PriceBadge: React.FC<{ c: Ctx; price: number; color: string; solid?: boolean }> = ({ c, price: p, color, solid }) => {
  const { price, cam, th, e, g } = c; const m = mapper(price, cam); const y = m.y(p); const size = 22 * g.s;
  const txt = fmtPrice(p, e.decimals); const w = Math.min(g.axisW - 4, textW(txt, size) + 16);
  return (
    <g>
      <rect x={price.x + price.w + 4} y={y - size * 0.8} width={w} height={size * 1.6} rx={6} fill={solid ? color : th.box} stroke={color} strokeWidth={2} />
      <text x={price.x + price.w + 4 + w / 2} y={y + size * 0.36} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={size} fill={solid ? th.box : color}>{txt}</text>
    </g>
  );
};

/* ---------- biểu đồ đường so sánh ---------- */
export const LineCompare: React.FC<{ c: Ctx; t0: number }> = ({ c, t0 }) => {
  const { e, price, th, t, g } = c; const L = e.lines; if (!L?.series.length) return null;
  const pct = (L.mode ?? 'percent') === 'percent';
  const ser = L.series.map((s) => ({ ...s, v: pct ? s.values.map((x) => ((x - s.values[0]) / s.values[0]) * 100) : s.values }));
  const n = Math.max(...ser.map((s) => s.v.length)); let lo = Infinity, hi = -Infinity;
  for (const s of ser) for (const x of s.v) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
  const pad = (hi - lo) * 0.12 || 1; lo -= pad; hi += pad;
  const X = (i: number) => price.x + (i / (n - 1)) * (price.w - 160 * g.s); const Y = (v: number) => price.y + ((hi - v) / (hi - lo)) * price.h;
  const p = easeOut(ramp(t, t0 + 0.2, 1.8)); const lim = (n - 1) * p;
  const tones = ['accent', 'info', 'up', 'down', 'purple'] as const;
  const size = FONT_SIZES.label * g.s;
  return (
    <g>
      {pct && <line x1={price.x} x2={price.x + price.w} y1={Y(0)} y2={Y(0)} stroke={th.axis} strokeWidth={2} strokeDasharray="8 8" />}
      {ser.map((s, k) => {
        const col = th[(s.tone as keyof typeof th) ?? tones[k % tones.length]] ?? th.accent;
        const full = Math.floor(lim); let d = '';
        for (let i = 0; i <= Math.min(full, s.v.length - 1); i++) d += `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(s.v[i]).toFixed(1)} `;
        const fr = lim - full; let ex = X(full), ey = Y(s.v[Math.min(full, s.v.length - 1)]);
        if (full + 1 < s.v.length) { ex = X(full + fr); ey = Y(s.v[full] + (s.v[full + 1] - s.v[full]) * fr); d += `L${ex.toFixed(1)} ${ey.toFixed(1)}`; }
        const val = s.v[Math.min(s.v.length - 1, Math.round(lim))];
        return (
          <g key={k}>
            <path d={d} fill="none" stroke={col as string} strokeWidth={6} strokeLinejoin="round" />
            <circle cx={ex} cy={ey} r={9} fill={col as string} />
            <Badge x={ex + 16} y={ey} text={L.endValues === false ? s.name : `${s.name} ${pct ? (val >= 0 ? '+' : '') + val.toFixed(1).replace('.', ',') + '%' : fmtPrice(val, e.decimals)}`} color={col as string} size={size} th={th} />
          </g>
        );
      })}
      {L.labels && L.labels.length >= 2 && [0, L.labels.length - 1].map((k) => <text key={k} x={k ? price.x + price.w - 160 * g.s : price.x} y={price.y + price.h + 34} textAnchor={k ? 'end' : 'start'} fontFamily={FONT} fontSize={22 * g.s} fill={th.axis}>{L.labels![k]}</text>)}
    </g>
  );
};

export const interpolateSafe = interpolate;
