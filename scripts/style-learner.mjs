#!/usr/bin/env node
/**
 * Style & Studio Library Auto-Learner (Tự học phong cách & nguyên liệu từ Video gốc)
 *
 * Extracts real technical metrics + visual contact sheets + pacing + audio profile
 * from any reference/original video using FFmpeg/FFprobe, then saves/merges into:
 *   - style-library/<style-id>.style.json (Style DNA + accumulated rules)
 *   - studio-library/learned/ (keyframes, contact sheet, pacing JSON, audio profile, catalog.json)
 *
 * Usage:
 *   npm run library:learn -- --video <ref.mp4> --style <style-id> [--name "Tên phong cách"] [--track editorial-mascot] [--notes "..."]
 *   npm run library:list
 *   npm run library:feedback -- --style <style-id> --rule "Bài học từ feedback khách"
 *   npm run library:compare -- --ref <video-goc.mp4> --video <demo.mp4>   (so nhịp + contact-sheet cạnh nhau)
 *
 * Luật chống ghi đè: video mẫu khác tỉ lệ với phong cách sẽ chỉ vào references[], không làm hỏng measuredSpecs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import './lib/env.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const suiteRoot = path.resolve(__dirname, '..');
const styleLibDir = path.join(suiteRoot, 'style-library');
const studioLibDir = path.join(suiteRoot, 'studio-library');
const learnedDir = path.join(studioLibDir, 'learned');

const [command = 'list', ...rest] = process.argv.slice(2);
const getArg = (flag, fallback = null) => {
  const idx = rest.indexOf(flag);
  return idx !== -1 && rest[idx + 1] && !rest[idx + 1].startsWith('--') ? rest[idx + 1] : fallback;
};

function ensureDirs() {
  for (const d of [
    styleLibDir,
    path.join(studioLibDir, 'fonts'),
    path.join(studioLibDir, 'voices'),
    path.join(studioLibDir, 'sfx'),
    path.join(studioLibDir, 'bgm'),
    path.join(studioLibDir, 'outros'),
    path.join(learnedDir, 'keyframes'),
    path.join(learnedDir, 'pacing'),
    path.join(learnedDir, 'audio-profiles'),
  ]) {
    fs.mkdirSync(d, { recursive: true });
  }
}

function probeVideo(videoPath) {
  const res = spawnSync(
    'ffprobe',
    [
      '-v', 'error',
      '-show_entries', 'format=duration,size,bit_rate:stream=codec_type,codec_name,width,height,pix_fmt,r_frame_rate,sample_rate,channels',
      '-of', 'json',
      videoPath,
    ],
    { encoding: 'utf8' },
  );
  if (res.status !== 0) throw new Error(`ffprobe failed: ${res.stderr}`);
  return JSON.parse(res.stdout);
}

function detectSceneCuts(videoPath, minShotSec = 0.25) {
  // scdet ổn định hơn select(scene) với hoạt hình/motion graphic; gộp các cắt sát nhau < minShotSec
  const res = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', videoPath, '-vf', 'scale=320:-2,scdet=threshold=10:sc_pass=0', '-an', '-f', 'null', '-'],
    { encoding: 'utf8', maxBuffer: 1 << 26 },
  );
  const text = `${res.stdout || ''}\n${res.stderr || ''}`;
  let raw = [...text.matchAll(/lavfi\.scd\.time:\s*([0-9.]+)/g)].map((m) => Number(m[1]));
  if (!raw.length) {
    const r2 = spawnSync('ffmpeg', ['-i', videoPath, '-vf', "scale=320:-2,select='gt(scene,0.3)',showinfo", '-an', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 });
    raw = [...`${r2.stderr}`.matchAll(/pts_time:([0-9.]+)/g)].map((m) => Number(m[1]));
  }
  const cuts = [];
  for (const t of raw.sort((a, b) => a - b)) {
    if (cuts.length && t - cuts[cuts.length - 1] < minShotSec) continue;
    if (t < minShotSec) continue;
    cuts.push(Number(t.toFixed(2)));
  }
  return cuts;
}

function detectLoudness(videoPath) {
  const res = spawnSync('ffmpeg', ['-hide_banner', '-i', videoPath, '-vn', '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const t = `${res.stderr}`;
  const I = [...t.matchAll(/I:\s+(-?[\d.]+)\s+LUFS/g)].pop();
  const LRA = [...t.matchAll(/LRA:\s+(-?[\d.]+)\s+LU/g)].pop();
  const TP = [...t.matchAll(/Peak:\s+(-?[\d.]+)\s+dBFS/g)].pop();
  const sil = spawnSync('ffmpeg', ['-hide_banner', '-i', videoPath, '-vn', '-af', 'silencedetect=n=-38dB:d=0.35', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const durs = [...`${sil.stderr}`.matchAll(/silence_duration:\s*([0-9.]+)/g)].map((m) => Number(m[1]));
  return {
    integratedLufs: I ? Number(I[1]) : null,
    loudnessRangeLu: LRA ? Number(LRA[1]) : null,
    truePeakDbfs: TP ? Number(TP[1]) : null,
    silenceTotalSec: Number(durs.reduce((a, b) => a + b, 0).toFixed(2)),
    silenceGaps: durs.length,
  };
}

/** Trích bảng màu: lấy 24 khung nhỏ rải đều, lượng tử 4-bit/kênh, xếp theo tần suất; nền = màu trội ở viền */
function extractPalette(videoPath, durationSec) {
  const W = 64;
  const H = 36;
  const N = 24;
  const fps = Math.max(0.05, N / Math.max(1, durationSec));
  const res = spawnSync('ffmpeg', ['-v', 'error', '-i', videoPath, '-vf', `fps=${fps.toFixed(4)},scale=${W}:${H}:flags=area`, '-frames:v', String(N), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 26 });
  const buf = res.stdout;
  if (!buf || !buf.length) return null;
  const all = new Map();
  const edge = new Map();
  let lum = 0;
  let px = 0;
  for (let i = 0; i + 2 < buf.length; i += 3) {
    const r = buf[i], g = buf[i + 1], b = buf[i + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    all.set(key, (all.get(key) || 0) + 1);
    const p = (i / 3) % (W * H);
    const x = p % W, y = Math.floor(p / W);
    if (x < 3 || x >= W - 3 || y < 2 || y >= H - 2) edge.set(key, (edge.get(key) || 0) + 1);
    lum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    px++;
  }
  const hex = (k) => '#' + [k >> 10, (k >> 5) & 31, k & 31].map((v) => (v * 8 + 4).toString(16).padStart(2, '0')).join('').toUpperCase();
  const sat = (k) => {
    const c = [k >> 10, (k >> 5) & 31, k & 31];
    return Math.max(...c) - Math.min(...c);
  };
  const ranked = [...all.entries()].sort((a, b) => b[1] - a[1]);
  const bgKey = [...edge.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const accentKey = ranked.filter(([k]) => sat(k) >= 12 && k !== bgKey).sort((a, b) => b[1] * sat(b[0]) - a[1] * sat(a[0]))[0]?.[0];
  return {
    background: bgKey !== undefined ? hex(bgKey) : null,
    accent: accentKey !== undefined ? hex(accentKey) : null,
    dominant: ranked.slice(0, 8).map(([k, c]) => ({ hex: hex(k), share: Number((c / px).toFixed(3)) })),
    theme: lum / px > 140 ? 'light' : 'dark',
    meanLuma: Math.round(lum / px),
  };
}

function pacingSections(cuts, durationSec) {
  const win = (a, b) => cuts.filter((t) => t >= a && t < b).length;
  const perMin = (a, b) => (b > a ? Number(((win(a, b) / (b - a)) * 60).toFixed(1)) : 0);
  const shots = [0, ...cuts, durationSec].map((t, i, arr) => (i ? arr[i] - arr[i - 1] : null)).filter((x) => x !== null);
  const sorted = [...shots].sort((a, b) => a - b);
  return {
    cutsPerMinHook0to30: perMin(0, Math.min(30, durationSec)),
    cutsPerMinBody: perMin(Math.min(30, durationSec), Math.max(30, durationSec - 15)),
    cutsPerMinOutro: perMin(Math.max(0, durationSec - 15), durationSec),
    medianShotSec: sorted.length ? Number(sorted[Math.floor(sorted.length / 2)].toFixed(2)) : 0,
    p90ShotSec: sorted.length ? Number(sorted[Math.floor(sorted.length * 0.9)].toFixed(2)) : 0,
  };
}

function detectVolumeStats(videoPath) {
  const res = spawnSync(
    'ffmpeg',
    ['-i', videoPath, '-af', 'volumedetect', '-f', 'null', '-'],
    { encoding: 'utf8' },
  );
  const text = `${res.stdout || ''}\n${res.stderr || ''}`;
  const meanMatch = text.match(/mean_volume:\s*([-\d.]+)\s*dB/);
  const maxMatch = text.match(/max_volume:\s*([-\d.]+)\s*dB/);
  return {
    meanVolumeDb: meanMatch ? Number(meanMatch[1]) : null,
    maxVolumeDb: maxMatch ? Number(maxMatch[1]) : null,
  };
}

function extractStoryboardSheet(videoPath, outDir, durationSec) {
  fs.mkdirSync(outDir, { recursive: true });
  const sheetPath = path.join(outDir, 'contact-sheet.jpg');
  const step = Math.max(1, durationSec / 9);
  spawnSync(
    'ffmpeg',
    [
      '-y', '-v', 'error', '-i', videoPath,
      '-vf', `fps=1/${step.toFixed(2)},scale=320:-1,tile=3x3`,
      '-frames:v', '1', '-update', '1',
      sheetPath,
    ],
    { encoding: 'utf8' },
  );
  // Bảng hook: 15 khung trong 30 giây đầu (mỗi 2s) để soi nỗi đau/hook
  const hookPath = path.join(outDir, 'hook-sheet.jpg');
  spawnSync('ffmpeg', ['-y', '-v', 'error', '-t', String(Math.min(30, durationSec)), '-i', videoPath, '-vf', 'fps=1/2,scale=240:-1,tile=5x3', '-frames:v', '1', '-update', '1', hookPath]);
  return fs.existsSync(sheetPath) ? sheetPath : null;
}

ensureDirs();

// ============================================================================
// COMMAND: list
// ============================================================================
if (command === 'list') {
  console.log('=== KHO PHONG CÁCH (style-library/) ===');
  const styles = fs.readdirSync(styleLibDir).filter((f) => f.endsWith('.style.json'));
  if (styles.length === 0) {
    console.log('  (Chưa có phong cách nào — chạy "npm run library:learn -- --video <file.mp4> --style <ten>" để học)');
  } else {
    for (const f of styles) {
      const s = JSON.parse(fs.readFileSync(path.join(styleLibDir, f), 'utf8'));
      const rulesCount = (s.clientFeedbackRules || []).length;
      const vidCount = (s.learnedFromVideos || []).length;
      console.log(`  • ${s.id.padEnd(26)} | ${s.name} (học từ ${vidCount} video, ${rulesCount} rule feedback)`);
    }
  }

  console.log('\n=== KHO NGUYÊN LIỆU DỰ PHÒNG (studio-library/) ===');
  for (const sub of ['fonts', 'voices', 'sfx', 'bgm', 'outros']) {
    const p = path.join(studioLibDir, sub);
    const files = fs.existsSync(p) ? fs.readdirSync(p).filter((x) => !x.startsWith('.')) : [];
    console.log(`  • ${sub.padEnd(10)} : ${files.length} file(s)${files.length ? ' (' + files.slice(0, 4).join(', ') + (files.length > 4 ? ', ...' : '') + ')' : ''}`);
  }

  const catalogPath = path.join(learnedDir, 'catalog.json');
  const catalog = fs.existsSync(catalogPath) ? JSON.parse(fs.readFileSync(catalogPath, 'utf8')) : { items: [] };
  console.log(`  • learned    : ${catalog.items.length} bộ dữ liệu nhịp cắt / âm thanh / contact-sheet đã học từ video gốc`);
  process.exit(0);
}

// ============================================================================
// COMMAND: feedback (Học thêm quy tắc từ góp ý khách hàng)
// ============================================================================
if (command === 'feedback') {
  const styleId = getArg('--style');
  const rule = getArg('--rule');
  if (!styleId || !rule) {
    console.error('Usage: npm run library:feedback -- --style <style-id> --rule "Quy tắc cần nhớ cho lần sau"');
    process.exit(1);
  }
  const stylePath = path.join(styleLibDir, `${styleId}.style.json`);
  if (!fs.existsSync(stylePath)) {
    console.error(`Style not found: ${stylePath}`);
    process.exit(1);
  }
  const style = JSON.parse(fs.readFileSync(stylePath, 'utf8'));
  style.clientFeedbackRules = style.clientFeedbackRules || [];
  style.clientFeedbackRules.push({
    date: new Date().toISOString().slice(0, 10),
    rule,
  });
  style.updatedAt = new Date().toISOString();
  fs.writeFileSync(stylePath, JSON.stringify(style, null, 2) + '\n', 'utf8');
  console.log(`Đã lưu bài học mới vào phong cách "${styleId}": "${rule}"`);
  process.exit(0);
}

// ============================================================================
// COMMAND: compare (So bản dựng với video gốc: contact-sheet cạnh nhau + lệch nhịp)
// ============================================================================
if (command === 'compare') {
  const ref = getArg('--ref');
  const demo = getArg('--video');
  const out = getArg('--out', path.join(path.dirname(path.resolve(demo || '.')), 'compare-vs-ref.jpg'));
  if (!ref || !demo) {
    console.error('Usage: npm run library:compare -- --ref <video-goc.mp4> --video <demo.mp4> [--out compare.jpg]');
    process.exit(1);
  }
  const d1 = Number(probeVideo(ref).format?.duration || 0);
  const d2 = Number(probeVideo(demo).format?.duration || 0);
  const tmpA = path.join(path.dirname(out), '_cmp_ref.jpg');
  const tmpB = path.join(path.dirname(out), '_cmp_demo.jpg');
  for (const [v, d, o] of [[ref, d1, tmpA], [demo, d2, tmpB]]) {
    spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', v, '-vf', `fps=1/${Math.max(0.5, d / 8).toFixed(2)},scale=-2:320,pad=ceil(iw/2)*2:320,tile=8x1`, '-frames:v', '1', '-update', '1', o]);
  }
  spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', tmpA, '-i', tmpB, '-filter_complex', '[0]scale=1920:-2[a];[1]scale=1920:-2[b];[a][b]vstack', out]);
  for (const f of [tmpA, tmpB]) if (fs.existsSync(f)) fs.unlinkSync(f);
  const c1 = detectSceneCuts(ref);
  const c2 = detectSceneCuts(demo);
  const asl1 = d1 / (c1.length + 1);
  const asl2 = d2 / (c2.length + 1);
  const report = {
    reference: { durationSec: d1, avgShotSec: Number(asl1.toFixed(2)), hookCuts3s: c1.filter((t) => t <= 3).length },
    demo: { durationSec: d2, avgShotSec: Number(asl2.toFixed(2)), hookCuts3s: c2.filter((t) => t <= 3).length },
    paceDeltaPct: Number((((asl2 - asl1) / Math.max(0.01, asl1)) * 100).toFixed(1)),
    verdict: Math.abs(asl2 - asl1) / Math.max(0.01, asl1) <= 0.25 ? 'KHỚP NHỊP (lệch ≤ 25%)' : asl2 > asl1 ? 'CHẬM HƠN GỐC — tăng đổi thị giác (beats/pop/cắt)' : 'NHANH HƠN GỐC — giãn cảnh',
    sheet: out,
  };
  fs.writeFileSync(out.replace(/\.jpg$/i, '.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(`[compare] Gốc ${report.reference.avgShotSec}s/shot vs Bản dựng ${report.demo.avgShotSec}s/shot → ${report.verdict}`);
  console.log(`[compare] Ảnh so sánh: ${out}`);
  process.exit(0);
}

// ============================================================================
// COMMAND: learn (Tự học từ video gốc -> style-library + studio-library/learned)
// ============================================================================
if (command === 'learn') {
  const videoArg = getArg('--video');
  const rawStyleId = getArg('--style');
  const styleName = getArg('--name');
  const recommendedTrack = getArg('--track', 'remotion-social');
  const notes = getArg('--notes', '');

  if (!videoArg || !rawStyleId) {
    console.error('Usage: npm run library:learn -- --video <path/to/ref.mp4> --style <style-id> [--name "..."] [--track <track-id>] [--notes "..."]');
    process.exit(1);
  }

  const videoPath = path.resolve(videoArg);
  if (!fs.existsSync(videoPath)) {
    console.error(`Video not found: ${videoPath}`);
    process.exit(1);
  }

  const styleId = rawStyleId.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  console.log(`=== TỰ HỌC PHONG CÁCH & STUDIO LIBRARY TỪ VIDEO GỐC ===`);
  console.log(`Video : ${videoPath}`);
  console.log(`Style : ${styleId}\n`);

  const meta = probeVideo(videoPath);
  const vStream = (meta.streams || []).find((s) => s.codec_type === 'video') || {};
  const aStream = (meta.streams || []).find((s) => s.codec_type === 'audio') || null;
  const durationSec = Number(Number(meta.format?.duration || 0).toFixed(2));
  const width = vStream.width || 0;
  const height = vStream.height || 0;
  const aspectRatio = width && height ? (height > width ? '9:16' : width > height ? '16:9' : '1:1') : 'unknown';

  console.log('[1/5] Đo nhịp cắt cảnh (scdet, gộp cắt < 0,25s để không bắt nhầm chuyển động hoạt hình)...');
  const cuts = detectSceneCuts(videoPath);
  const shotCount = cuts.length + 1;
  const avgShotSec = durationSec > 0 ? Number((durationSec / shotCount).toFixed(2)) : 0;
  const hookCuts3s = cuts.filter((t) => t <= 3.0).length;
  const hookCuts10s = cuts.filter((t) => t <= 10.0).length;
  const sections = pacingSections(cuts, durationSec);

  console.log('[2/5] Đo âm thanh (mean/max dB, Integrated LUFS, LRA, khoảng lặng)...');
  const audioProfile = aStream ? { ...detectVolumeStats(videoPath), ...detectLoudness(videoPath) } : { meanVolumeDb: null, maxVolumeDb: null };

  console.log('[3/5] Trích bảng màu (nền, màu nhấn, 8 màu trội, sáng/tối)...');
  const palette = extractPalette(videoPath, durationSec);

  console.log('[4/5] Trích contact-sheet 3x3 + hook-sheet 30 giây đầu...');
  const refSlug = path.basename(videoPath, path.extname(videoPath)).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-|-$/g, '');
  const kfDir = path.join(learnedDir, 'keyframes', styleId, refSlug || 'ref');
  const sheetPath = extractStoryboardSheet(videoPath, kfDir, durationSec);

  console.log('[5/5] Ghi hồ sơ (KHÔNG ghi đè số đo của phong cách khác tỉ lệ)...');
  const rel = (p) => path.relative(suiteRoot, p).replace(/\\/g, '/');
  const pacingFile = path.join(learnedDir, 'pacing', `${styleId}--${refSlug || 'ref'}.pacing.json`);
  const measurement = {
    sourceVideo: path.basename(videoPath),
    learnedAt: new Date().toISOString(),
    durationSec,
    resolution: `${width}x${height}`,
    aspectRatio,
    fps: vStream.r_frame_rate || '30/1',
    shotCount,
    avgShotLengthSec: avgShotSec,
    hookCutsFirst3s: hookCuts3s,
    hookCutsFirst10s: hookCuts10s,
    ...sections,
  };
  fs.writeFileSync(pacingFile, JSON.stringify({ styleId, ...measurement, cutTimestampsSec: cuts }, null, 2) + '\n', 'utf8');

  const audioFile = path.join(learnedDir, 'audio-profiles', `${styleId}--${refSlug || 'ref'}.audio.json`);
  fs.writeFileSync(
    audioFile,
    JSON.stringify({ styleId, sourceVideo: path.basename(videoPath), learnedAt: new Date().toISOString(), hasAudio: Boolean(aStream), codec: aStream?.codec_name || null, sampleRate: aStream?.sample_rate || null, channels: aStream?.channels || null, ...audioProfile }, null, 2) + '\n',
    'utf8',
  );

  const catalogPath = path.join(learnedDir, 'catalog.json');
  const catalog = fs.existsSync(catalogPath) ? JSON.parse(fs.readFileSync(catalogPath, 'utf8')) : { items: [] };
  const entry = {
    styleId,
    sourceVideo: path.basename(videoPath),
    learnedAt: new Date().toISOString(),
    pacingFile: rel(pacingFile),
    audioProfileFile: rel(audioFile),
    contactSheet: sheetPath ? rel(sheetPath) : null,
    hookSheet: fs.existsSync(path.join(kfDir, 'hook-sheet.jpg')) ? rel(path.join(kfDir, 'hook-sheet.jpg')) : null,
  };
  const existingIdx = catalog.items.findIndex((i) => i.styleId === styleId && i.sourceVideo === entry.sourceVideo);
  if (existingIdx >= 0) catalog.items[existingIdx] = entry;
  else catalog.items.push(entry);
  fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + '\n', 'utf8');

  const stylePath = path.join(styleLibDir, `${styleId}.style.json`);
  const existing = fs.existsSync(stylePath) ? JSON.parse(fs.readFileSync(stylePath, 'utf8')) : null;
  const styleAspect = existing?.visualSystem?.aspectRatio || existing?.targetSpecs?.aspectRatio || aspectRatio;
  const references = (existing?.references || []).filter((r) => r.sourceVideo !== measurement.sourceVideo);
  const sameAspect = aspectRatio === styleAspect;
  references.push({ ...measurement, audio: audioProfile, palette, pacingFile: rel(pacingFile), contactSheet: entry.contactSheet, hookSheet: entry.hookSheet, countsTowardSpecs: sameAspect });
  if (!sameAspect) {
    console.warn(`\n[CẢNH BÁO] Video mẫu là ${aspectRatio} nhưng phong cách "${styleId}" là ${styleAspect}.`);
    console.warn('  → Chỉ lưu vào references[] để tham khảo, KHÔNG gộp vào measuredSpecs. Nên học thành phong cách riêng (--style <ma-moi>).');
  }
  const counted = references.filter((r) => r.countsTowardSpecs !== false);
  const med = (arr) => {
    const v = arr.filter((x) => typeof x === 'number').sort((a, b) => a - b);
    return v.length ? Number(v[Math.floor(v.length / 2)].toFixed(2)) : null;
  };
  const measuredSpecs = counted.length
    ? {
        aspectRatio: styleAspect,
        referencesCounted: counted.length,
        avgShotLengthSec: med(counted.map((r) => r.avgShotLengthSec)),
        medianShotSec: med(counted.map((r) => r.medianShotSec)),
        hookCutsFirst3s: med(counted.map((r) => r.hookCutsFirst3s)),
        hookCutsFirst10s: med(counted.map((r) => r.hookCutsFirst10s)),
        cutsPerMinHook0to30: med(counted.map((r) => r.cutsPerMinHook0to30)),
        cutsPerMinBody: med(counted.map((r) => r.cutsPerMinBody)),
        integratedLufs: med(counted.map((r) => r.audio?.integratedLufs)),
      }
    : existing?.measuredSpecs || null;

  const p0 = counted[counted.length - 1]?.palette || palette;
  const styleDoc = {
    ...(existing || {}),
    id: styleId,
    name: styleName || existing?.name || `Phong cách ${styleId}`,
    recommendedTrack: existing?.recommendedTrack || recommendedTrack,
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    learnedFromVideos: Array.from(new Set([...(existing?.learnedFromVideos || []), path.basename(videoPath)])),
    measuredSpecs,
    references,
    visualSystem: existing?.visualSystem || {
      aspectRatio,
      resolution: `${width}x${height}`,
      background: p0?.background,
      accent: p0?.accent,
      theme: p0?.theme,
      notes: notes || 'Bảng màu tự trích từ video mẫu — AI Agent xem contact-sheet/hook-sheet + chạy rea-video (VIDEO.md) để điền font, bố cục, kiểu chuyển cảnh, SFX.',
    },
    clientFeedbackRules: existing?.clientFeedbackRules || [],
  };
  fs.writeFileSync(stylePath, JSON.stringify(styleDoc, null, 2) + '\n', 'utf8');

  // Clone-spec: bản đồ thông số để engine dựng lại đúng nhịp/màu/âm của video gốc
  const spec = measuredSpecs || measurement;
  const cloneSpec = {
    styleId,
    generatedAt: new Date().toISOString(),
    source: path.basename(videoPath),
    format: { aspectRatio: styleAspect, fps: (() => {
      const [a, b] = String(measurement.fps).split('/').map(Number);
      return Math.round(b ? a / b : a) || 30;
    })() },
    pacing: {
      targetAvgShotSec: spec.avgShotLengthSec,
      targetMedianShotSec: spec.medianShotSec ?? measurement.medianShotSec,
      hookCutsFirst3s: spec.hookCutsFirst3s,
      hookCutsFirst10s: spec.hookCutsFirst10s,
      rule: 'Mỗi cảnh dài ≈ targetAvgShotSec; 3s đầu phải có ≥ hookCutsFirst3s lần đổi thị giác (cắt, pop thẻ, đổi pose, zoom).',
    },
    palette: { background: styleDoc.visualSystem.background ?? p0?.background, accent: styleDoc.visualSystem.accent ?? p0?.accent, theme: styleDoc.visualSystem.theme ?? p0?.theme, dominant: p0?.dominant },
    audio: {
      referenceLufs: audioProfile.integratedLufs ?? null,
      masterTargetLufs: -14,
      bgmVolume: 0.14,
      bgmDuckVolume: 0.07,
      sfxDensityHint: avgShotSec < 1.5 ? 'dày (SFX mỗi lần đổi cảnh + mỗi thẻ bật)' : avgShotSec < 3 ? 'vừa (SFX ở đổi cảnh + nhấn mạnh)' : 'thưa (chỉ hook, nhấn mạnh, outro)',
    },
    nextSteps: [
      'Chạy rea-video trên video gốc → VIDEO.md (shot list, chữ trên màn hình, kiểu chuyển cảnh, nhân vật, SFX).',
      'Map từng shot sang component có sẵn của engine (stage.type / mascotPose / scene preset) — KHÔNG viết engine mới.',
      'Viết 01-research-style/episode.json (< 400 dòng) theo nhịp pacing ở trên, rồi pipe:align → pipe:run → pipe:demo.',
      'So sánh demo với video gốc bằng npm run library:compare (contact-sheet cạnh nhau) trước khi gửi duyệt.',
    ],
  };
  fs.writeFileSync(path.join(styleLibDir, `${styleId}.clone.json`), JSON.stringify(cloneSpec, null, 2) + '\n', 'utf8');
  console.log(`Clone Spec     : ${rel(path.join(styleLibDir, `${styleId}.clone.json`))}`);
  console.log('\n=== ĐÃ HỌC XONG & LƯU VÀO KHO ===');
  console.log(`Style Profile  : ${rel(stylePath)}`);
  console.log(`Pacing Profile : ${rel(pacingFile)} (${shotCount} shots, trung bình ${avgShotSec}s/shot, ${hookCuts3s} cắt trong 3s đầu)`);
  console.log(`Audio Profile  : ${rel(audioFile)} (${audioProfile.integratedLufs ?? '?'} LUFS, mean=${audioProfile.meanVolumeDb} dB)`);
  if (palette) console.log(`Bảng màu       : nền ${palette.background} | nhấn ${palette.accent} | ${palette.theme}`);
  if (sheetPath) console.log(`Contact Sheet  : ${rel(sheetPath)}`);
  process.exit(0);
}

console.error('Usage: node scripts/style-learner.mjs <list|learn|feedback> [options]');
process.exit(1);
