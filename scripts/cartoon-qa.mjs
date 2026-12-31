#!/usr/bin/env node
/**
 * Cartoon Edutainment QA Gate & Contact Sheet Generator (v1.0)
 *
 * Kết hợp các chuẩn kiểm định tự động từ cel-story-viet & vector-cartoon-video:
 *   1. `check`: Kiểm dữ liệu trước khi dựng (không đo vùng an toàn; cân dòng tiếng Việt chống từ mồ côi,
 *      khóa khẩu hình checkSpeech, nhịp cắt <= 4.5s, mức nhạc nền dưới lời 0.06–0.08).
 *   2. `sheet`: Xuất Contact Sheet (1 ảnh lưới chụp khung giữa từng cảnh từ MP4 đã render)
 *      để soi nhanh bố cục, miệng nói và chân mascot trước khi duyệt.
 *
 * Cách dùng:
 *   npm run cartoon:qa -- check --project <ten-tap>
 *   npm run cartoon:qa -- check --props <path/to/props.json>
 *   npm run cartoon:qa -- sheet --video <path/to/video.mp4> [--out <sheet.png>] [--cols 4] [--rows <tự tính>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from './lib/config.mjs';
import { checkSpeech } from './lib/mascot-poses.mjs';
import { spawnCmd } from './lib/run-cmd.mjs';

const { suiteRoot, workspacePaths } = loadConfig();
const argv = process.argv.slice(2);
const cmd = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'check';
const rest = argv[0] && !argv[0].startsWith('--') ? argv.slice(1) : argv;
const getArg = (flag, fallback = null) => {
  const idx = rest.indexOf(flag);
  return idx !== -1 && rest[idx + 1] && !rest[idx + 1].startsWith('--') ? rest[idx + 1] : fallback;
};

function resolveEpisodeFile() {
  const propsArg = getArg('--props');
  if (propsArg) return path.resolve(propsArg);
  const projectName = getArg('--project');
  if (!projectName) throw new Error('Cần truyền --project <tên> hoặc --props <file.json>');
  const projDir = path.resolve(suiteRoot, workspacePaths.projects, projectName);
  // Cùng thứ tự với bước dựng: props.json trước, rồi episode.json. Bản đã dựng chỉ dùng khi mới hơn nguồn.
  const source = ['04-build-render/props.json', '01-research-style/episode.json']
    .map((p) => path.join(projDir, p))
    .find((p) => fs.existsSync(p));
  const built = path.join(projDir, '04-build-render/cartoon-render.json');
  const fresh = fs.existsSync(built) && (!source || fs.statSync(built).mtimeMs >= fs.statSync(source).mtimeMs);
  const found = fresh ? built : source;
  if (!found) throw new Error(`Không tìm thấy props.json hoặc episode.json trong ${projDir}`);
  return found;
}

/**
 * Chia phụ đề cân dòng (inspired by cel-story-viet balance: true, maxWords: 5, maxChars: 24)
 */
export function checkCaptionBalance(text, maxWords = 5, maxChars = 26) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return { ok: true, chunks: [words.join(' ')] };
  const chunks = [];
  let cur = [];
  for (const w of words) {
    const next = [...cur, w].join(' ');
    if (cur.length >= maxWords || (cur.length > 0 && next.length > maxChars)) {
      chunks.push(cur);
      cur = [w];
    } else {
      cur.push(w);
    }
  }
  if (cur.length) chunks.push(cur);
  // Balance orphan 1-word trailing chunk by pulling 1 word from previous chunk
  const hasOrphan = chunks.length >= 2 && chunks[chunks.length - 1].length === 1;
  return {
    ok: !hasOrphan,
    hasOrphan,
    chunks: chunks.map((c) => c.join(' ')),
  };
}

export function runCheck(episode) {
  const errors = [];
  const warnings = [];
  const scenes = episode.scenes || [];
  if (!scenes.length) errors.push('Episode không có cảnh nào (scenes rỗng).');

  // 1. Speech / closed-mouth lock check
  try {
    checkSpeech(episode);
  } catch (e) {
    errors.push(e.message);
  }

  // 2. Nhạc giữ một mức suốt tập (engine không tự hạ dưới lời), nên phải đặt sẵn mức nhỏ.
  const bgmVol = episode.bgmVolume ?? 0.14;
  const hasBgm = Boolean(episode.bgmAudio) || scenes.some((s) => s.bgmAudio);
  if (bgmVol > 0.18 || (hasBgm && bgmVol > 0.08 && scenes.some((s) => s.caption || s.speaker))) {
    warnings.push(`bgmVolume=${bgmVol} dễ lấn lời. Tập có lời nên đặt 0.06–0.08.`);
  }

  // 3. Per-scene checks
  for (const s of scenes) {
    const dur = Number(s.durationSec || 0);
    if (!Number.isFinite(dur) || dur <= 0) {
      errors.push(`Cảnh '${s.id}' có durationSec không hợp lệ (${s.durationSec}).`);
      continue;
    }
    if (dur > 4.5 && s.kind !== 'auto_action_scene') {
      warnings.push(`Cảnh '${s.id}' dài ${dur.toFixed(1)}s (> 4.5s) — nên cắt nhịp hoặc thêm beat/insertProp.`);
    }
    if (s.framing === 'desk' && s.kind === 'dialogue_two_shot') {
      warnings.push(`Cảnh '${s.id}' đang dùng framing='desk' thay vì chuẩn 'full_body'.`);
    }
    if (s.useRig) {
      warnings.push(`Cảnh '${s.id}' bật useRig=true — nhớ chuẩn giữ mascot vẽ tay gốc (useRig: false).`);
    }
    for (const [label, val] of [
      ['impactShakeAtSec', s.impactShakeAtSec],
      ['punchlineDipSec', s.punchlineDipSec],
    ]) {
      if (val != null && (!Number.isFinite(val) || val < 0 || val > dur)) {
        errors.push(`Cảnh '${s.id}' có ${label}=${val} nằm ngoài thời lượng ${dur}s.`);
      }
    }
    const text = s.caption || (s.words || []).map((w) => w.word).join(' ');
    if (text) {
      const cap = checkCaptionBalance(text);
      if (cap.hasOrphan) {
        warnings.push(`Cảnh '${s.id}' có phụ đề dễ rớt 1 từ lẻ ở dòng cuối ("${cap.chunks.at(-1)}") — engine sẽ tự cân dòng.`);
      }
    }
  }

  return {
    status: errors.length ? 'FAIL' : warnings.length ? 'WARN' : 'PASS',
    sceneCount: scenes.length,
    totalDurationSec: Number(scenes.reduce((a, s) => a + (Number(s.durationSec) || 0), 0).toFixed(2)),
    errors,
    warnings,
  };
}

function runSheet() {
  const videoArg = getArg('--video');
  const projectName = getArg('--project');
  let videoPath = videoArg ? path.resolve(videoArg) : null;
  if (!videoPath && projectName) {
    const projDir = path.resolve(suiteRoot, workspacePaths.projects, projectName);
    videoPath = path.join(projDir, '04-build-render', 'rendered.mp4');
  }
  if (!videoPath || !fs.existsSync(videoPath)) {
    throw new Error('Không tìm thấy file video (--video <mp4> hoặc --project <tên>).');
  }
  const cols = Math.max(2, Number(getArg('--cols', '4')));
  const outPath = getArg('--out')
    ? path.resolve(getArg('--out'))
    : path.join(path.dirname(videoPath), `${path.basename(videoPath, path.extname(videoPath))}_qa_sheet.png`);

  // Probe duration with ffprobe
  const probe = spawnCmd('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', videoPath,
  ], { encoding: 'utf8' });
  const dur = Math.max(1, parseFloat((probe.stdout || '').trim()) || 12);
  // Mặc định khoảng 2 giây một ô để tập dài không bị bỏ sót cảnh.
  const rows = Math.max(1, Number(getArg('--rows', String(Math.min(15, Math.max(3, Math.ceil(dur / 2 / cols)))))));
  const totalTiles = cols * rows;
  const fpsFilter = (totalTiles / dur).toFixed(4);

  const vf = `fps=${fpsFilter},scale=360:-1:flags=lanczos,tile=${cols}x${rows}:padding=8:margin=8:color=0x111111`;
  const res = spawnCmd('ffmpeg', ['-y', '-i', videoPath, '-frames:v', '1', '-vf', vf, outPath], { encoding: 'utf8' });
  if (res.status !== 0) {
    throw new Error(`FFmpeg tạo contact sheet lỗi: ${res.stderr || res.stdout}`);
  }
  console.log(JSON.stringify({ status: 'OK', video: videoPath, sheet: outPath, grid: `${cols}x${rows}`, durationSec: Number(dur.toFixed(2)) }, null, 2));
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('cartoon-qa.mjs')) {
  try {
    if (cmd === 'sheet') {
      runSheet();
    } else {
      const file = resolveEpisodeFile();
      const raw = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
      const result = runCheck(raw.config ?? raw);
      console.log(JSON.stringify({ file, ...result }, null, 2));
      if (result.status === 'FAIL') process.exitCode = 1;
    }
  } catch (err) {
    console.error('CARTOON-QA ERROR:', err.message);
    process.exitCode = 1;
  }
}
