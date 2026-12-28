/** Thăm dò tư liệu, proxy xem trước, filmstrip, waveform — tất cả ghi vào editor/cache, KHÔNG đụng file gốc. */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import '../../../scripts/lib/env.mjs';
import { editorDir } from './paths.mjs';

export function probe(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height,r_frame_rate,avg_frame_rate,duration:stream_tags=rotate:stream_side_data=rotation', '-of', 'json', file], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffprobe không đọc được ${path.basename(file)}: ${r.stderr.trim()}`);
  const j = JSON.parse(r.stdout);
  const v = (j.streams || []).find((s) => s.codec_type === 'video');
  const a = (j.streams || []).find((s) => s.codec_type === 'audio');
  const dur = Number(j.format?.duration || v?.duration || a?.duration || 0);
  const ext = path.extname(file).toLowerCase();
  const isImage = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.avif'].includes(ext) || (v && !(dur > 0.05));
  let fps = null;
  if (v?.r_frame_rate) { const [n, d] = v.r_frame_rate.split('/').map(Number); fps = d ? n / d : n; }
  // điện thoại quay dọc: khung lưu ngang + cờ xoay 90° → kích thước hiển thị là đã xoay (ffmpeg/Remotion tự xoay khi giải mã)
  const rot = Number(v?.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? v?.tags?.rotate ?? 0) || 0;
  const turned = Math.abs(rot) % 180 === 90;
  // VFR: r_frame_rate ≠ avg_frame_rate (lệch > 1%) — proxy sẽ ép về CFR
  let avg = null;
  if (v?.avg_frame_rate && v.avg_frame_rate !== '0/0') { const [n, d] = v.avg_frame_rate.split('/').map(Number); avg = d ? n / d : n; }
  const vfr = !isImage && fps && avg ? Math.abs(fps - avg) / fps > 0.01 : false;
  return {
    kind: isImage ? 'image' : v ? 'video' : a ? 'audio' : 'unknown',
    durationSec: isImage ? 0 : dur, width: (turned ? v?.height : v?.width) || 0, height: (turned ? v?.width : v?.height) || 0, fps: vfr ? avg : fps, hasAudio: !!a,
    ...(rot ? { rotation: rot } : {}), ...(vfr ? { vfr: true } : {}),
  };
}

export const cacheDir = (project, sub) => {
  const d = path.join(editorDir(project), 'cache', sub);
  fs.mkdirSync(d, { recursive: true });
  return d;
};

const running = new Map();
function runFfmpeg(args, key) {
  if (running.has(key)) return running.get(key);
  const p = new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', ['-y', '-v', 'error', ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    proc.stderr.on('data', (d) => (err += d));
    proc.on('error', reject);
    proc.on('close', (code) => { running.delete(key); code === 0 ? resolve() : reject(new Error(err.trim() || `ffmpeg ${code}`)); });
  });
  running.set(key, p);
  return p;
}

/** Proxy 540p (cạnh ngắn), GOP 15 khung để tua nhanh — chỉ cho video lớn hơn 720p */
export async function ensureProxy(project, asset, abs) {
  if (asset.kind !== 'video') return null;
  const short = Math.min(asset.width || 0, asset.height || 0);
  // video nhỏ thì xem thẳng file gốc — trừ khi VFR hay có cờ xoay (proxy CFR, đã xoay đúng chiều để tua chính xác)
  if (short && short <= 720 && !asset.fullRange && !asset.vfr && !asset.rotation) return null;
  const out = path.join(cacheDir(project, 'proxy'), `${asset.id}.mp4`);
  if (fs.existsSync(out) && fs.statSync(out).size > 0 && fs.statSync(out).mtimeMs >= fs.statSync(abs).mtimeMs) return out;
  const tmp = out.replace(/\.mp4$/, '.part.mp4');
  // luôn ra yuv420p dải tv: trình duyệt hiển thị sai màu video full-range (yuvj420p) của Remotion
  const scale = (asset.width || 0) >= (asset.height || 0) ? 'scale=-2:540:out_range=tv' : 'scale=540:-2:out_range=tv';
  const cfr = asset.vfr ? ['-fps_mode', 'cfr', '-r', String(asset.timelineFps || 30)] : [];
  await runFfmpeg(['-i', abs, '-vf', `${scale},format=yuv420p`, ...cfr, '-color_range', 'tv', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27', '-g', '15', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', tmp], `proxy:${out}`);
  fs.renameSync(tmp, out);
  return out;
}

/** Dải ảnh nhỏ (filmstrip) 10 khung cho thanh timeline */
export async function ensureThumbs(project, asset, abs) {
  const out = path.join(cacheDir(project, 'thumbs'), `${asset.id}.jpg`);
  if (fs.existsSync(out)) return out;
  if (asset.kind === 'image') {
    await runFfmpeg(['-i', abs, '-vf', 'scale=-2:64', '-frames:v', '1', out], `th:${out}`);
  } else if (asset.kind === 'video') {
    const n = 10;
    const rate = (n / Math.max(0.5, asset.durationSec)).toFixed(5);
    await runFfmpeg(['-i', abs, '-vf', `fps=${rate},scale=-2:64,tile=${n}x1`, '-frames:v', '1', out], `th:${out}`);
  } else return null;
  return out;
}

/** Đỉnh sóng âm (≈ 50 điểm/giây, tối đa 6000) */
export async function ensureWave(project, asset, abs) {
  const out = path.join(cacheDir(project, 'wave'), `${asset.id}.json`);
  if (fs.existsSync(out)) return out;
  if (!(asset.kind === 'audio' || (asset.kind === 'video' && asset.hasAudio))) return null;
  const rate = 2000;
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', abs, '-ac', '1', '-ar', String(rate), '-f', 's16le', 'pipe:1'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) return null;
  const buf = r.stdout;
  const samples = buf.length / 2;
  const perSec = Math.max(5, Math.min(50, Math.floor(6000 / Math.max(1, samples / rate))));
  const win = Math.max(1, Math.floor(rate / perSec));
  const peaks = [];
  for (let i = 0; i < samples; i += win) {
    let m = 0;
    for (let k = i; k < Math.min(samples, i + win); k++) m = Math.max(m, Math.abs(buf.readInt16LE(k * 2)));
    peaks.push(Math.round((m / 32768) * 100));
  }
  fs.writeFileSync(out, JSON.stringify({ perSec, peaks }));
  return out;
}

export const hasFfmpeg = () => spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }).status === 0;
