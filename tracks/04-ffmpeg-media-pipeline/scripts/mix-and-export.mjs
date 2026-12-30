#!/usr/bin/env node
/**
 * Master âm thanh + Xuất MP4 chuẩn (FFmpeg) — dùng chung cho mọi hướng edit
 *
 *   node mix-and-export.mjs --video in.mp4 --out master.mp4
 *        [--keep-audio]              giữ âm thanh có sẵn trong video (VD: Remotion đã trộn voice+BGM+SFX)
 *        [--voice vo.wav]            giọng đọc (KHÔNG atempo, KHÔNG nén gắt)
 *        [--bgm bgm.mp3]             nhạc nền, tự lặp đủ dài + tự DUCK dưới giọng (sidechaincompress)
 *        [--bgm-vol 0.14]            âm lượng nền khi không có lời, kẹp trong 0.05–0.18
 *        [--sfx-cues cues.json]      [{ "atSec": 1.2, "file": "path/whoosh.wav", "volume": 0.4 }]
 *        [--auto-sfx-cuts <sfxDir>]  tự dò điểm cắt cảnh và đặt whoosh-soft trước mỗi cắt (cách nhau ≥ 1,2s)
 *        [--lufs -14] [--tp -1.5]    chuẩn hóa loudness (đo → bù gain → limiter → đo lại), mặc định -14 LUFS / -1.5 dBTP
 *        [--vertical]                crop 1080x1920
 *
 * Log ffmpeg được tắt (-v error) để không đổ log dài vào khung chat.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const getArg = (flag, fallback = null) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('--') ? args[idx + 1] : fallback;
};
const has = (f) => args.includes(f);

const video = getArg('--video');
const out = getArg('--out');
const voice = getArg('--voice');
const bgm = getArg('--bgm');
const bgmVol = Math.min(0.18, Math.max(0.05, Number(getArg('--bgm-vol', '0.14'))));
const keepAudio = has('--keep-audio');
const cuesFile = getArg('--sfx-cues');
const autoCutsDir = getArg('--auto-sfx-cuts');
const lufs = Number(getArg('--lufs', '-14'));
const tp = Number(getArg('--tp', '-1.5'));
const limitLin = Math.pow(10, (tp - 1) / 20).toFixed(3); // chừa 1 dB cho AAC overshoot
const vertical = has('--vertical');

if (!video || !out) {
  console.error('Cách dùng: node mix-and-export.mjs --video <in.mp4> --out <out.mp4> [--keep-audio] [--voice vo.wav] [--bgm bgm.mp3] [--bgm-vol 0.14] [--sfx-cues cues.json] [--auto-sfx-cuts <sfxDir>] [--lufs -14]');
  process.exit(1);
}

const probe = (f) => {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,duration', '-of', 'json', f], { encoding: 'utf8' });
  try {
    return JSON.parse(r.stdout);
  } catch {
    return null;
  }
};
const meta = probe(video);
const duration = Number(meta?.format?.duration || 0);
// độ dài HÌNH (luồng video) — tiếng trộn mới phải dài đúng bằng hình, không theo file giọng
const videoDur = Number((meta?.streams || []).find((s) => s.codec_type === 'video')?.duration || 0) || duration;
const videoHasAudio = (meta?.streams || []).some((s) => s.codec_type === 'audio');

// ---- SFX cues ----
let cues = [];
if (cuesFile && fs.existsSync(cuesFile)) cues = JSON.parse(fs.readFileSync(cuesFile, 'utf8'));
if (autoCutsDir) {
  const sfx = ['whoosh-soft.wav', 'whoosh.wav', 'swipe.wav'].map((f) => path.join(autoCutsDir, f)).find((f) => fs.existsSync(f));
  if (sfx) {
    const r = spawnSync('ffmpeg', ['-hide_banner', '-i', video, '-vf', "select='gt(scene,0.35)',showinfo", '-an', '-f', 'null', '-'], { encoding: 'utf8' });
    const times = [...`${r.stderr}`.matchAll(/pts_time:([0-9.]+)/g)].map((m) => Number(m[1]));
    let last = -9;
    for (const t of times) {
      if (t - last < 1.2 || t < 0.5) continue;
      cues.push({ atSec: Math.max(0, t - 0.12), file: sfx, volume: 0.28 });
      last = t;
    }
    console.log(`[mix] Tự đặt ${cues.length} SFX chuyển cảnh theo điểm cắt.`);
  }
}
cues = cues.filter((c) => c.file && fs.existsSync(c.file)).slice(0, 200);

// ---- Dựng filter graph ----
const inputs = ['-i', video];
let n = 1;
const idx = {};
if (voice) {
  inputs.push('-i', voice);
  idx.voice = n++;
}
if (bgm) {
  inputs.push('-stream_loop', '-1', '-i', bgm);
  idx.bgm = n++;
}
const cueIdx = cues.map((c) => {
  inputs.push('-i', c.file);
  return n++;
});

const f = [];
const mixIns = [];
const FMT = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo';
if (keepAudio && videoHasAudio) {
  f.push(`[0:a]${FMT}[base]`);
  mixIns.push('[base]');
}
if (idx.voice !== undefined) {
  // Chỉ lọc nhẹ: cắt rumble + khử ù; KHÔNG atempo, KHÔNG nén gắt
  f.push(`[${idx.voice}:a]${FMT},highpass=f=70,asplit=2[vo][vokey]`);
  mixIns.push('[vo]');
}
if (idx.bgm !== undefined) {
  // không có tiếng gốc làm nền → nhạc nền chạy tới hết HÌNH và tắt dần ở đó
  const bd = !(keepAudio && videoHasAudio) && videoDur > 0 ? videoDur : duration;
  const dur = bd > 0 ? bd.toFixed(3) : '600';
  f.push(`[${idx.bgm}:a]${FMT},atrim=0:${dur},volume=${bgmVol},afade=t=in:d=0.6,afade=t=out:st=${Math.max(0, bd - 1.2).toFixed(3)}:d=1.2[bgraw]`);
  if (idx.voice !== undefined) {
    // Duck: nhạc tự hạ ~8–10 dB khi có lời, nhả trong 350ms
    // khoá sidechain hết khi file giọng hết → sidechaincompress dừng luôn nhạc nền. Không có tiếng gốc làm nền thì
    // đệm im lặng cho khoá tới hết hình để nhạc nền chạy tiếp (và tắt dần) tới cuối video.
    const padKey = !(keepAudio && videoHasAudio) && videoDur > 0 ? `apad=whole_dur=${videoDur.toFixed(3)},` : '';
    f.push(`[vokey]${padKey}anull[vokeyp]`);
    f.push('[bgraw][vokeyp]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=350:makeup=1[bg]');
  } else {
    f.push('[bgraw]anull[bg]');
  }
  mixIns.push('[bg]');
} else if (idx.voice !== undefined) {
  f.push('[vokey]anullsink');
}
cues.forEach((c, i) => {
  const ms = Math.round(c.atSec * 1000);
  f.push(`[${cueIdx[i]}:a]${FMT},volume=${Math.min(1, c.volume ?? 0.4)},adelay=${ms}|${ms}[s${i}]`);
  mixIns.push(`[s${i}]`);
});

let videoMap = '0:v';
// Remotion ra yuvj420p (dải full) — chỉ ép -pix_fmt yuv420p thì ffmpeg mới vẫn giữ cờ full range (ffprobe báo yuvj420p → QC trượt)
// → đổi hẳn về dải tv chuẩn giao nộp. Video vốn dải tv thì không đổi gì.
const vinfo = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=pix_fmt,color_range,color_space', '-of', 'csv=p=0', video], { encoding: 'utf8' }).stdout || '';
const fullRange = /yuvj|,pc/.test(vinfo);
// Remotion JPEG frames use the BT.601 matrix. Convert the matrix as well as the range.
const remotion601 = fullRange && /bt470bg|smpte170m/.test(vinfo);
const vf = [];
if (vertical) vf.push('scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920');
if (fullRange) vf.push(remotion601 ? 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709' : 'scale=in_range=pc:out_range=tv');
// (chuỗi hình chỉ ghép vào lệnh xuất cuối — các lượt đo loudness chỉ dùng phần tiếng)
const vChain = vf.length ? `[0:v]${vf.join(',')}[vout]` : null;
if (vChain) videoMap = '[vout]';

let haveAudio = mixIns.length > 0;
if (haveAudio) {
  // Có tiếng gốc của video làm nền → giữ như cũ (dài theo tiếng gốc). Không có → trước đây amix duration=first lấy theo
  // file GIỌNG (giọng 4 s thì cả bản master chỉ có 4 s tiếng, nhạc nền bị cắt) → nay kéo/cắt đúng bằng độ dài hình.
  const fitToVideo = !(keepAudio && videoHasAudio) && videoDur > 0;
  const tail = fitToVideo ? `,apad=whole_dur=${videoDur.toFixed(3)},atrim=0:${videoDur.toFixed(3)}` : '';
  if (mixIns.length === 1) f.push(`${mixIns[0]}anull${tail}[mix]`);
  else f.push(`${mixIns.join('')}amix=inputs=${mixIns.length}:duration=${fitToVideo ? 'longest' : 'first'}:dropout_transition=0:normalize=0${tail}[mix]`);
}

const runFf = (extra) => spawnSync('ffmpeg', ['-hide_banner', '-y', ...inputs, ...extra], { encoding: 'utf8', maxBuffer: 1 << 26 });

// Chuẩn hóa loudness: đo Integrated LUFS → bù gain tuyến tính → limiter chặn True Peak → đo lại & tinh chỉnh 1 lần.
// (Không dùng loudnorm động để giữ nguyên dải động tự nhiên của giọng)
const measureI = (gainDb) => {
  const graph = [...f, `[mix]volume=${gainDb.toFixed(2)}dB,afade=t=in:d=0.03,alimiter=limit=${limitLin}:attack=1:release=60:level=disabled,ebur128=framelog=quiet[aout]`].join(';');
  const r = runFf(['-filter_complex', graph, '-map', '[aout]', '-f', 'null', '-']);
  const m = [...`${r.stderr}`.matchAll(/I:\s+(-?[\d.]+)\s+LUFS/g)];
  return m.length ? Number(m[m.length - 1][1]) : null;
};
let gainDb = 0;
let finalI = null;
if (haveAudio) {
  const i0 = measureI(0);
  if (i0 !== null && i0 > -70) {
    gainDb = lufs - i0;
    const i1 = measureI(gainDb);
    if (i1 !== null && Math.abs(lufs - i1) > 0.3) gainDb += lufs - i1;
    finalI = measureI(gainDb);
  }
  f.push(`[mix]volume=${gainDb.toFixed(2)}dB,afade=t=in:d=0.03,alimiter=limit=${limitLin}:attack=1:release=60:level=disabled,aresample=48000[aout]`);
}

const finalArgs = [];
const graphAll = [...(vChain ? [vChain] : []), ...f];
if (graphAll.length) finalArgs.push('-filter_complex', graphAll.join(';'));
finalArgs.push('-map', videoMap);
if (haveAudio) finalArgs.push('-map', '[aout]');
finalArgs.push(
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', ...(fullRange ? ['-color_range', 'tv'] : []),
  ...(remotion601 ? ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'] : []),
  '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
  '-movflags', '+faststart',
  '-t', duration > 0 ? duration.toFixed(3) : '600',
  '-v', 'error',
  out,
);
if (process.env.MIX_DEBUG) console.error(graphAll.join(';\n'));
const res = runFf(finalArgs);
if (res.status !== 0) {
  console.error('[mix] ffmpeg lỗi:\n' + `${res.stderr}`.split('\n').slice(-15).join('\n'));
  process.exit(res.status ?? 1);
}
console.log(`[mix] Xong: ${path.basename(out)} | voice=${Boolean(voice)} bgm=${Boolean(bgm)} (${bgmVol}, duck=${Boolean(voice && bgm)}) | SFX=${cues.length} | gain ${gainDb.toFixed(1)} dB → ${finalI ?? '?'} LUFS (đích ${lufs}) / trần ${tp} dBTP`);
