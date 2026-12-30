// Giải mốc thời gian: mỗi hiệu ứng gọi tên một cụm từ trong lời đọc → giây bắt đầu từ words.json.
// Thiếu cụm từ = DỪNG NGAY với thông báo rõ (không đoán).
import type { Anchor, Caption, Overlay, ResolvedEpisode, ROverlay, RScene, TradingEpisode, Word, WordsFile } from './types.ts';
import { autoDecimals, loadCandles } from './data.ts';

export const norm = (s: string) =>
  s.normalize('NFC').toLowerCase().replace(/[“”"'‘’.,!?;:()[\]{}«»…–—-]/g, ' ').replace(/\s+/g, ' ').trim();

export class AnchorError extends Error {}

export const findPhrase = (words: Word[], phrase: string, occurrence = 1) => {
  const toks = norm(phrase).split(' ').filter(Boolean);
  if (!toks.length) throw new AnchorError(`Cụm từ rỗng`);
  const w = words.map((x) => norm(x.w));
  let seen = 0;
  for (let i = 0; i + toks.length <= w.length; i++) {
    let ok = true;
    for (let k = 0; k < toks.length; k++) if (w[i + k] !== toks[k]) { ok = false; break; }
    if (ok && ++seen === occurrence) return { i, start: words[i].start, end: words[i + toks.length - 1].end };
  }
  const near = w.map((x, i) => (x === toks[0] ? w.slice(i, i + toks.length + 1).join(' ') : null)).filter(Boolean).slice(0, 4);
  throw new AnchorError(
    `Không thấy cụm từ "${phrase}"${occurrence > 1 ? ` (lần ${occurrence}, chỉ có ${seen})` : ''} trong lời đọc.` +
    (near.length ? ` Gần giống: ${near.map((x) => `"${x}"`).join(', ')}` : ' Kiểm tra lại chính tả theo words.json.'),
  );
};

export const resolveAnchor = (a: Anchor, words: Word[], where: string): number => {
  try {
    if (typeof a === 'string') return findPhrase(words, a).start;
    if ('sec' in a) return a.sec;
    const m = findPhrase(words, a.phrase, a.occurrence ?? 1);
    return (a.edge === 'end' ? m.end : m.start) + (a.offset ?? 0);
  } catch (e) {
    throw new AnchorError(`[${where}] ${(e as Error).message}`);
  }
};

/** Cụm phụ đề: ngắt ở dấu câu, khoảng nghỉ > 0,45 s hoặc tối đa 7 từ. */
export const buildCaptions = (words: Word[], maxWords = 7): Caption[] => {
  const out: Caption[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (!cur.length) return;
    out.push({ text: cur.map((x) => x.w).join(' '), start: cur[0].start, end: cur[cur.length - 1].end, words: cur });
    cur = [];
  };
  words.forEach((x, i) => {
    const gap = i > 0 ? x.start - words[i - 1].end : 0;
    if (cur.length && (gap > 0.45 || cur.length >= maxWords)) flush();
    cur.push(x);
    if (/[.,!?;:…]$/.test(x.w)) flush();
  });
  flush();
  return out;
};

const strip = (s: string) => norm(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const sim = (a: string, b: string) => {
  const x = strip(a), y = strip(b); if (x === y) return 1; if (!x || !y) return 0;
  const bg = (s: string) => { const m = new Map<string, number>(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); m.set(k, (m.get(k) ?? 0) + 1); } return m; };
  if (x.length < 2 || y.length < 2) return x[0] === y[0] ? 0.5 : 0;
  const A = bg(x), B = bg(y); let inter = 0; for (const [k, v] of A) inter += Math.min(v, B.get(k) ?? 0);
  return (2 * inter) / (x.length - 1 + y.length - 1);
};

/**
 * Gán mốc thời gian của nhận dạng (có thể nghe nhầm thuật ngữ) lên ĐÚNG chữ của kịch bản.
 * Căn hai chuỗi bằng quy hoạch động; chữ kịch bản không ghép được lấy thời gian nội suy giữa hai chữ kề.
 */
export const alignToScript = (script: string, heard: Word[]) => {
  const S = script.split(/\s+/).filter(Boolean); const H = heard;
  const n = S.length, m = H.length; const GAP = 0.9;
  const D: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  const P: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) { D[i][0] = i * GAP; P[i][0] = 1; }
  for (let j = 1; j <= m; j++) { D[0][j] = j * GAP; P[0][j] = 2; }
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const s = sim(S[i - 1], H[j - 1].w); const sub = D[i - 1][j - 1] + (1 - s) * 1.6;
    const up = D[i - 1][j] + GAP, left = D[i][j - 1] + GAP;
    if (sub <= up && sub <= left) { D[i][j] = sub; P[i][j] = 0; } else if (up <= left) { D[i][j] = up; P[i][j] = 1; } else { D[i][j] = left; P[i][j] = 2; }
  }
  const map: (number | null)[] = new Array(n).fill(null); const score: number[] = new Array(n).fill(0);
  let i = n, j = m;
  while (i > 0 || j > 0) {
    const p = i > 0 && j > 0 ? P[i][j] : i > 0 ? 1 : 2;
    if (p === 0) { const s = sim(S[i - 1], H[j - 1].w); if (s >= 0.34) { map[i - 1] = j - 1; score[i - 1] = s; } i--; j--; }
    else if (p === 1) i--; else j--;
  }
  const out: Word[] = S.map((w) => ({ w, start: NaN, end: NaN }));
  map.forEach((j2, k) => { if (j2 !== null) { out[k].start = H[j2].start; out[k].end = H[j2].end; out[k].p = H[j2].p; } });
  // nội suy cho chữ không ghép được
  for (let k = 0; k < n; k++) {
    if (!Number.isNaN(out[k].start)) continue;
    let a = k - 1; while (a >= 0 && Number.isNaN(out[a].start)) a--;
    let b = k; while (b < n && Number.isNaN(out[b].start)) b++;
    const t0 = a >= 0 ? out[a].end : (H[0]?.start ?? 0), t1 = b < n ? out[b].start : (H[m - 1]?.end ?? t0 + 0.3 * (b - a));
    const cnt = b - a - 1, d = Math.max(0.05, (t1 - t0) / cnt);
    for (let q = a + 1; q < b; q++) { const z = q - a - 1; out[q].start = round(t0 + z * d); out[q].end = round(t0 + (z + 1) * d); out[q].p = 0; }
  }
  const matched = map.filter((x) => x !== null).length;
  return { words: out, matched, total: n, exact: score.filter((s) => s === 1).length };
};

/** Lời đọc ước lượng khi chưa có giọng: 4,5 âm tiết/giây, nghỉ 0,35 s sau dấu câu. */
export const estimateWords = (script: string, start = 0.3): WordsFile => {
  const toks = script.split(/\s+/).filter(Boolean);
  let t = start; const words: Word[] = [];
  for (const w of toks) {
    const d = 1 / 4.5;
    words.push({ w, start: round(t), end: round(t + d * 0.9) });
    t += d + (/[.,!?;:]$/.test(w) ? 0.35 : 0);
  }
  return { durationSec: round(t + 0.8), words };
};
const round = (x: number) => Math.round(x * 1000) / 1000;

export const resolveEpisode = (ep: TradingEpisode, wf: WordsFile): ResolvedEpisode => {
  if (!ep.scenes?.length) throw new Error('Tập cần ít nhất 1 cảnh (scenes)');
  const words = wf.words ?? [];
  const candles = loadCandles(ep.data);
  const total = ep.durationSec ?? wf.durationSec ?? (words.length ? words[words.length - 1].end + 0.8 : 10);
  const starts = ep.scenes.map((s, k) => resolveAnchor(s.at, words, `cảnh ${s.id ?? k}`));
  for (let k = 1; k < starts.length; k++) if (starts[k] < starts[k - 1]) throw new Error(`Cảnh "${ep.scenes[k].id}" bắt đầu (${starts[k].toFixed(2)} s) trước cảnh liền trước — sắp lại thứ tự hoặc đổi cụm từ.`);
  const scenes: RScene[] = ep.scenes.map((s, k) => {
    const t0 = k === 0 ? 0 : starts[k];
    const t1 = k < ep.scenes.length - 1 ? starts[k + 1] : total;
    const overlays: ROverlay[] = (s.overlays ?? []).map((o: Overlay, j) => {
      const where = `cảnh ${s.id} › ${o.type}${o.id ? ' ' + o.id : ''} #${j}`;
      const a = resolveAnchor(o.at, words, where);
      const b = o.until ? resolveAnchor(o.until, words, where + ' (until)') : t1;
      checkIdx(o, candles.length, where);
      return { ...o, t0: a, t1: Math.max(a + 0.2, b), key: `${s.id}-${j}` } as ROverlay;
    });
    const rv = s.reveal ? { to: Math.min(candles.length - 1, s.reveal.to), t: s.reveal.at ? resolveAnchor(s.reveal.at, words, `cảnh ${s.id} › reveal`) : t0, perCandle: s.reveal.perCandle ?? 0.12 } : undefined;
    if (s.view && (s.view.from < 0 || s.view.to >= candles.length || s.view.to <= s.view.from)) throw new Error(`cảnh ${s.id}: view ${s.view.from}–${s.view.to} ngoài dữ liệu (0–${candles.length - 1})`);
    const { overlays: _o, reveal: _r, at: _a, ...rest } = s;
    return { ...rest, t0, t1, overlays, reveal: rv };
  });
  return {
    format: ep.format ?? '9:16',
    theme: ep.theme ?? 'dark',
    title: ep.title,
    candles,
    illustrative: ep.data.source === 'illustrative',
    sourceNote: ep.data.sourceNote,
    symbol: ep.data.symbol,
    timeframe: ep.data.timeframe,
    decimals: ep.data.decimals ?? autoDecimals(candles),
    lines: ep.lines,
    scenes,
    total,
    captions: ep.captions === false ? [] : buildCaptions(words),
    corner: ep.corner,
    voice: ep.voice,
    watermark: ep.watermark,
    limits: { maxTexts: ep.limits?.maxTexts ?? 4, minFont: ep.limits?.minFont ?? 30 },
    paneValues: ep.paneValues !== false,
    sound: ep.sound,
    startVisible: scenes.some((s) => s.reveal) ? Math.min(candles.length, ep.startVisible ?? 0) : candles.length,
    spokenText: words.map((x) => x.w).join(' '),
    words,
  };
};

const checkIdx = (o: Overlay, n: number, where: string) => {
  const bad = (i: number | undefined) => i !== undefined && (i < 0 || i >= n || !Number.isInteger(i));
  const pts: (number | undefined)[] = [];
  // Arrow endpoints are Pt objects, unlike numeric candle ranges.
  if (o.type === 'arrow') {
    pts.push(o.from.i, o.to.i);
  } else {
    if ('from' in o) pts.push(o.from);
    if ('to' in o) pts.push(o.to);
  }
  if (o.type === 'trendline' || o.type === 'channel') pts.push(o.a.i, o.b.i);
  if (o.type === 'callout' || o.type === 'marker') pts.push(o.target.i);
  if (o.type === 'priceTag') pts.push(o.i);
  for (const i of pts) if (bad(i)) throw new Error(`[${where}] chỉ số nến ${i} ngoài dữ liệu (0–${n - 1})`);
};
