/**
 * Xuất file: render đúng composition dùng cho xem trước (Remotion renderer, file gốc chứ không phải proxy),
 * rồi master âm thanh -14 LUFS / -1 dBTP (loudnorm 2 lượt) → projects/<du-an>/editor/exports/<ten>.mp4
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition, makeCancelSignal } from '@remotion/renderer';
import { appDir, cacheRoot, editorDir, suiteRoot, projectsBase } from './paths.mjs';

let bundled = null;
function compStamp() {
  const files = ['comp/TimelineComp.jsx', 'comp/index.jsx', 'shared/timeline.mjs'].map((f) => path.join(appDir, f));
  return files.map((f) => fs.statSync(f).mtimeMs).join('-');
}
export async function getBundle(log = () => {}) {
  const stamp = compStamp();
  if (bundled && bundled.stamp === stamp) return bundled.url;
  log('Đóng gói composition (lần đầu ~20–40 s)…');
  const url = await bundle({ entryPoint: path.join(appDir, 'comp', 'index.jsx'), outDir: path.join(cacheRoot, 'bundle'), enableCaching: true });
  bundled = { stamp, url };
  return url;
}

/** Dùng lại Chrome headless shell mà các engine Remotion của suite đã tải (tránh tải thêm ~100 MB) */
export function findHeadlessShell() {
  const roots = [path.join(appDir, 'node_modules'), path.join(suiteRoot, 'tracks', '01-remotion-social', 'node_modules')];
  if (fs.existsSync(projectsBase)) for (const d of fs.readdirSync(projectsBase)) roots.push(path.join(projectsBase, d, '04-build-render', 'engine', 'node_modules'));
  for (const r of roots) {
    const base = path.join(r, '.remotion', 'chrome-headless-shell');
    if (!fs.existsSync(base)) continue;
    for (const v of fs.readdirSync(base)) {
      const exe = path.join(base, v, 'win64', 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
      if (fs.existsSync(exe)) return exe;
      const lin = path.join(base, v, 'linux64', 'chrome-headless-shell-linux64', 'chrome-headless-shell');
      if (fs.existsSync(lin)) return lin;
    }
  }
  return null;
}

function ff(args, signal) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-y', '-hide_banner', ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    signal?.addEventListener('abort', () => p.kill());
    p.on('close', (c) => (c === 0 ? resolve(err) : reject(new Error(signal?.aborted ? 'đã huỷ' : err.slice(-800)))));
  });
}

export function measureLoudness(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const s = r.stderr || '';
  const i = s.lastIndexOf('Summary:');
  const sum = i >= 0 ? s.slice(i) : s;
  const lufs = Number((sum.match(/I:\s+(-?[\d.]+) LUFS/) || [])[1]);
  const tp = Number((sum.match(/Peak:\s+(-?[\d.]+) dBFS/) || [])[1]);
  return { lufs: Number.isFinite(lufs) ? lufs : null, truePeak: Number.isFinite(tp) ? tp : null };
}

/**
 * quick: bản xem nhanh (nửa độ phân giải, nén nhanh, không chuẩn hoá 2 lượt) — để xem lại trước khi xuất hoàn thiện.
 * range: [khung đầu, khung cuối] (chỉ dùng cho xem nhanh một đoạn).
 */
export async function exportTimeline({ project, timeline, media, name, onProgress, log = () => {}, controller, quick = false, range = null }) {
  const t0 = Date.now();
  const outDir = path.join(editorDir(project), 'exports');
  fs.mkdirSync(outDir, { recursive: true });
  const safe = (name || 'ban-xuat').replace(/[^a-zA-Z0-9_-]/g, '-');
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
  const raw = path.join(outDir, `.${safe}-${stamp}.raw.mp4`);
  const final = path.join(outDir, `${quick ? 'xem-nhanh-' : ''}${safe}-${stamp}.mp4`);
  const { cancelSignal, cancel } = makeCancelSignal();
  controller.signal.addEventListener('abort', () => cancel());
  const serveUrl = await getBundle(log);
  // xem nhanh: dùng luôn proxy 540p đã có (giải mã nhẹ hơn 4 lần); xuất hoàn thiện: file gốc
  const inputProps = { timeline, media: { ...media, proxy: !!quick } };
  const browserExecutable = findHeadlessShell();
  const composition = await selectComposition({ serveUrl, id: 'Timeline', inputProps, browserExecutable });
  log(`Render ${composition.width}x${composition.height} @${composition.fps} fps, ${composition.durationInFrames} khung…`);
  const tRender = Date.now();
  await renderMedia({
    serveUrl, composition, inputProps, codec: 'h264', outputLocation: raw, cancelSignal, browserExecutable,
    concurrency: Math.max(1, Math.floor(os.cpus().length / 2)), crf: quick ? 28 : 18, pixelFormat: 'yuv420p', audioCodec: 'aac',
    ...(quick ? { scale: 0.5, x264Preset: 'veryfast' } : {}),
    ...(range ? { frameRange: [Math.max(0, range[0]), Math.min(composition.durationInFrames - 1, range[1])] } : {}),
    onProgress: ({ progress }) => onProgress?.(progress * 0.9),
  });
  const renderSec = (Date.now() - tRender) / 1000;
  if (controller.signal.aborted) throw new Error('đã huỷ');
  log(quick ? 'Đóng gói bản xem nhanh…' : 'Master âm thanh -14 LUFS / -1 dBTP…');
  const hasAudio = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', raw], { encoding: 'utf8' }).stdout.trim() !== '';
  // Remotion đôi khi ra yuvj420p (full range) → đổi về yuv420p tv-range chuẩn giao nộp (QC yêu cầu yuv420p)
  const vinfo = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=pix_fmt,color_range', '-of', 'csv=p=0', raw], { encoding: 'utf8' }).stdout.trim();
  const fullRange = /yuvj|,pc/.test(vinfo);
  const vArgs = fullRange
    ? ['-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-color_range', 'tv', '-c:v', 'libx264', '-crf', '18', '-preset', 'fast']
    : ['-c:v', 'copy'];
  if (fullRange) log('Đổi dải màu full → chuẩn yuv420p (mã hoá lại hình, ~0,5× thời lượng)…');
  if (quick) {
    await ff(['-i', raw, ...(fullRange ? ['-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-color_range', 'tv', '-c:v', 'libx264', '-crf', '26', '-preset', 'veryfast'] : ['-c:v', 'copy']), '-c:a', 'copy', '-movflags', '+faststart', final], controller.signal);
  } else if (hasAudio) {
    const pass1 = await ff(['-i', raw, '-af', 'loudnorm=I=-14:TP=-1:LRA=11:print_format=json', '-f', 'null', '-'], controller.signal);
    const j = JSON.parse(pass1.slice(pass1.lastIndexOf('{'), pass1.lastIndexOf('}') + 1));
    const ln = `loudnorm=I=-14:TP=-1:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true`;
    await ff(['-i', raw, ...vArgs, '-af', `${ln},aresample=48000`, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', final], controller.signal);
  } else {
    await ff(['-i', raw, ...vArgs, '-movflags', '+faststart', final], controller.signal);
  }
  fs.rmSync(raw, { force: true });
  onProgress?.(1);
  const loud = hasAudio ? measureLoudness(final) : { lufs: null, truePeak: null };
  const dur = Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', final], { encoding: 'utf8' }).stdout.trim());
  const frames = range ? Math.min(composition.durationInFrames - 1, range[1]) - Math.max(0, range[0]) + 1 : composition.durationInFrames;
  const result = { file: final, quick, range, durationSec: dur, expectedSec: frames / composition.fps, renderSec, totalSec: (Date.now() - t0) / 1000, ...loud };
  fs.writeFileSync(final.replace(/\.mp4$/, '.json'), JSON.stringify({ ...result, revision: timeline.revision, at: new Date().toISOString() }, null, 2));
  return result;
}
