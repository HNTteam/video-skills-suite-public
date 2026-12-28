#!/usr/bin/env node
/**
 * sceneBounds — Khớp 100% hình với lời nói
 *
 * Đầu vào:
 *   --episode  01-research-style/episode.json  (module dữ liệu tập: kickerTag, scenes[{ id, voiceText, stage, mascotPose... }])
 *   --words    03-audio-voice/words.json       (faster-whisper, mốc từng từ). Bỏ trống → ước lượng 4,5 âm tiết/giây
 * Đầu ra:
 *   --out      04-build-render/props.json      ({ config }: durationSec từng cảnh + captions 2–4 từ có wordTimes)
 *   --bounds   04-build-render/sceneBounds.json ([{ id, startMs, endMs, words }])
 *
 * Thuật toán: căn chỉnh chuỗi (Needleman–Wunsch) giữa từ trong kịch bản và từ whisper nhận được
 * → mỗi cảnh bắt đầu đúng mili-giây của từ đầu tiên (trừ 80ms đón trước), kết thúc khi cảnh sau bắt đầu.
 * Chữ hiển thị trên phụ đề lấy từ KỊCH BẢN (đúng chính tả), thời gian lấy từ GIỌNG THẬT.
 *
 *   node scripts/scene-bounds.mjs --episode <episode.json> [--words <words.json>] --out <props.json> [--bounds <sceneBounds.json>]
 */
import fs from 'node:fs';
import path from 'node:path';
import './lib/env.mjs';

const args = process.argv.slice(2);
const getArg = (f, d = null) => {
  const i = args.indexOf(f);
  return i !== -1 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d;
};

const episodePath = getArg('--episode');
const wordsPath = getArg('--words');
const outPath = getArg('--out');
const boundsPath = getArg('--bounds');
const chunkMax = Number(getArg('--chunk-max', '4'));
const leadSec = Number(getArg('--lead', '0.08'));
const tailSec = Number(getArg('--tail', '0.6'));

if (!episodePath || !outPath) {
  console.error('Cách dùng: node scripts/scene-bounds.mjs --episode <episode.json> [--words <words.json>] --out <props.json> [--bounds <sceneBounds.json>]');
  process.exit(1);
}

const episode = JSON.parse(fs.readFileSync(episodePath, 'utf8'));
const config = episode.config ?? episode;
const scenes = config.scenes || [];

const norm = (w) =>
  w
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');
const tokenize = (text) =>
  String(text || '')
    .normalize('NFC')
    .split(/\s+/)
    .map((raw) => ({ raw, n: norm(raw), punct: /[.,!?;:…]$/.test(raw) }))
    .filter((t) => t.n);

// Kịch bản: lấy voiceText, nếu thiếu thì ghép từ captions có sẵn
const sceneTokens = scenes.map((s) => {
  const text = s.voiceText || (s.captions || []).map((c) => c.words.join(' ')).join(' ');
  return tokenize(text);
});
const script = [];
sceneTokens.forEach((toks, si) => toks.forEach((t, ti) => script.push({ ...t, si, ti })));

let spoken = [];
let audioDuration = null;
if (wordsPath && fs.existsSync(wordsPath)) {
  const wj = JSON.parse(fs.readFileSync(wordsPath, 'utf8'));
  audioDuration = wj.durationSec ?? null;
  spoken = (wj.words || []).map((w) => ({ n: norm(w.w), start: w.start, end: w.end })).filter((w) => w.n);
}

// ---- Gán thời gian cho từng từ kịch bản ----
const times = new Array(script.length).fill(null);
if (spoken.length) {
  const n = script.length;
  const m = spoken.length;
  const GAP = -1;
  const sim = (a, b) => (a === b ? 3 : a.length > 2 && b.length > 2 && (a.startsWith(b) || b.startsWith(a)) ? 1 : -2);
  const score = Array.from({ length: n + 1 }, () => new Float32Array(m + 1));
  const back = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
  for (let i = 1; i <= n; i++) {
    score[i][0] = i * GAP;
    back[i][0] = 1;
  }
  for (let j = 1; j <= m; j++) {
    score[0][j] = j * GAP;
    back[0][j] = 2;
  }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const d = score[i - 1][j - 1] + sim(script[i - 1].n, spoken[j - 1].n);
      const u = score[i - 1][j] + GAP;
      const l = score[i][j - 1] + GAP;
      if (d >= u && d >= l) {
        score[i][j] = d;
        back[i][j] = 0;
      } else if (u >= l) {
        score[i][j] = u;
        back[i][j] = 1;
      } else {
        score[i][j] = l;
        back[i][j] = 2;
      }
    }
  }
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    const b = back[i][j];
    if (b === 0) {
      times[i - 1] = { start: spoken[j - 1].start, end: spoken[j - 1].end };
      i--;
      j--;
    } else if (b === 1) i--;
    else j--;
  }
  // Nội suy cho từ kịch bản không khớp (whisper nghe sai/bỏ sót)
  for (let k = 0; k < times.length; k++) {
    if (times[k]) continue;
    let a = k - 1;
    while (a >= 0 && !times[a]) a--;
    let b = k + 1;
    while (b < times.length && !times[b]) b++;
    const t0 = a >= 0 ? times[a].end : 0;
    const t1 = b < times.length ? times[b].start : (audioDuration ?? t0 + 0.3 * (b - a));
    const span = (t1 - t0) / (b - a);
    times[k] = { start: t0 + span * (k - a - 1), end: t0 + span * (k - a), estimated: true };
  }
} else {
  // Không có giọng: ước lượng 4,5 âm tiết/giây (tiếng Việt 1 chữ ≈ 1 âm tiết) + 0,3s nghỉ sau dấu câu
  let t = 0.3;
  script.forEach((tok, k) => {
    const d = 1 / 4.5;
    times[k] = { start: t, end: t + d, estimated: true };
    t += d + (tok.punct ? 0.3 : 0);
  });
  audioDuration = t + 0.4;
  // Có file giọng nhưng chưa chạy được whisper → co giãn nhịp ước lượng cho vừa đúng độ dài giọng thật
  const voiceDur = Number(getArg('--audio-duration', '0'));
  if (voiceDur > 1) {
    const k = (voiceDur - 0.3) / Math.max(0.5, t);
    times.forEach((x) => {
      x.start *= k;
      x.end *= k;
    });
    audioDuration = voiceDur;
  }
}

// ---- Biên cảnh ----
const firstIdx = sceneTokens.map((_, si) => script.findIndex((t) => t.si === si));
const sceneStart = scenes.map((s, si) => {
  if (si === 0) return 0;
  const k = firstIdx[si];
  return k >= 0 ? Math.max(0, times[k].start - leadSec) : null;
});
// Cảnh không có lời: chia đều khoảng trống giữa 2 cảnh có lời
for (let si = 1; si < scenes.length; si++) {
  if (sceneStart[si] !== null) continue;
  const prev = sceneStart[si - 1];
  let nx = si + 1;
  while (nx < scenes.length && sceneStart[nx] === null) nx++;
  const next = nx < scenes.length ? sceneStart[nx] : prev + (scenes[si].durationSec || 2) * (nx - si + 1);
  sceneStart[si] = prev + (next - prev) / (nx - si + 1);
}
const lastWordEnd = times.length ? times[times.length - 1].end : 0;
const videoEnd = Math.max(lastWordEnd + tailSec, audioDuration ?? 0);

const bounds = [];
const newScenes = scenes.map((s, si) => {
  const start = sceneStart[si];
  const end = si + 1 < scenes.length ? sceneStart[si + 1] : videoEnd;
  const dur = Math.max(0.6, end - start);
  // Gom phụ đề 2–4 từ, ngắt ở dấu câu hoặc khoảng nghỉ > 0,35s
  const toks = script.map((t, k) => ({ ...t, ...times[k] })).filter((t) => t.si === si);
  const captions = [];
  let cur = [];
  const flush = () => {
    if (!cur.length) return;
    captions.push({
      startSec: +(cur[0].start - start).toFixed(3),
      endSec: +(cur[cur.length - 1].end - start).toFixed(3),
      words: cur.map((c) => c.raw.replace(/[,;:]$/, '')),
      wordTimes: cur.map((c) => +(c.start - start).toFixed(3)),
    });
    cur = [];
  };
  toks.forEach((t, k) => {
    cur.push(t);
    const next = toks[k + 1];
    const gap = next ? next.start - t.end : 0;
    if (cur.length >= chunkMax || t.punct || gap > 0.35) flush();
  });
  flush();
  // Kéo dài chunk tới chunk sau (tránh nháy trống phụ đề giữa 2 cụm sát nhau)
  for (let c = 0; c + 1 < captions.length; c++) {
    if (captions[c + 1].startSec - captions[c].endSec < 0.25) captions[c].endSec = captions[c + 1].startSec;
  }
  if (captions.length) captions[captions.length - 1].endSec = Math.min(dur, captions[captions.length - 1].endSec + 0.25);

  bounds.push({
    id: s.id,
    startMs: Math.round(start * 1000),
    endMs: Math.round((start + dur) * 1000),
    words: toks.length,
    estimated: toks.some((t) => t.estimated),
  });
  return { ...s, durationSec: +dur.toFixed(3), captions: captions.length ? captions : s.captions || [] };
});

const outConfig = { ...config, scenes: newScenes };
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify({ config: outConfig }, null, 2) + '\n', 'utf8');
if (boundsPath) fs.writeFileSync(boundsPath, JSON.stringify(bounds, null, 2) + '\n', 'utf8');

const matched = spoken.length ? times.filter((t) => !t.estimated).length : 0;
console.log(
  `[scene-bounds] ${scenes.length} cảnh, ${script.length} từ kịch bản` +
    (spoken.length ? `, khớp ${matched}/${script.length} từ với giọng thật (${Math.round((100 * matched) / Math.max(1, script.length))}%)` : ' (chưa có giọng — ước lượng 4,5 âm tiết/giây)') +
    ` → tổng ${videoEnd.toFixed(2)}s`,
);
