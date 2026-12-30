#!/usr/bin/env node
/**
 * Module B: Auto Lip-Sync tiếng Việt -> 6 khẩu hình Na & Mít V3.1
 * Hỗ trợ 3 nguồn đầu vào:
 *   1. File âm thanh trực tiếp (--audio <voice.wav|mp3|m4a>) -> tự gọi Rhubarb CLI (-r phonetic)
 *   2. Rhubarb Lip-Sync JSON (--rhubarb <file.json>)
 *   3. Word-level JSON từ faster-whisper / pipe:align (--words <file.json>)
 * Xuất ra lipsync.json gồm mảng viseme theo từng frame:
 *   rest | mbp | small | a | ei | ou
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const suiteRoot = path.resolve(__dirname, '..');
const editorRoot = path.resolve(suiteRoot, '..');

const VI_A = /[aăâáàảãạắằẳẵặấầẩẫậ]/i;
const VI_OU = /[oôơuưóòỏõọốồổỗộớờởỡợúùủũụứừửữự]/i;
const VI_EI = /[eêiyéèẻẽẹếềểễệíìỉĩịýỳỷỹỵ]/i;
const VI_MBP = /^[mbp]/i;

const RHUBARB_MAP = {
  X: 'rest',
  A: 'mbp',
  B: 'small',
  C: 'ei',
  D: 'a',
  E: 'ou',
  F: 'ou',
  G: 'small',
  H: 'small',
};

function findRhubarbExe() {
  const exeName = process.platform === 'win32' ? 'rhubarb.exe' : 'rhubarb';
  const toolsDir = path.join(editorRoot, '.tools', 'rhubarb');
  const walk = (d) => {
    if (!fs.existsSync(d)) return null;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isFile() && e.name.toLowerCase() === exeName) return p;
      if (e.isDirectory()) {
        const hit = walk(p);
        if (hit) return hit;
      }
    }
    return null;
  };
  return walk(toolsDir) || exeName;
}

export function runRhubarbOnAudio(audioPath) {
  const rhubarbBin = findRhubarbExe();
  let wavPath = audioPath;
  let tmpWav = null;
  if (!audioPath.toLowerCase().endsWith('.wav')) {
    tmpWav = path.join(os.tmpdir(), `rhubarb_in_${process.pid}.wav`);
    const ff = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', audioPath, '-ac', '1', '-ar', '16000', tmpWav], {
      stdio: 'inherit',
    });
    if (ff.status !== 0) throw new Error('Không chuyển được file âm thanh sang WAV bằng ffmpeg');
    wavPath = tmpWav;
  }
  const tmpJson = path.join(os.tmpdir(), `rhubarb_out_${process.pid}.json`);
  try {
    const res = spawnSync(rhubarbBin, ['-r', 'phonetic', '-f', 'json', '-o', tmpJson, wavPath], {
      stdio: 'inherit',
    });
    if (res.status !== 0) {
      throw new Error(`Rhubarb thất bại (mã ${res.status}). Chạy "npm run mascot:setup" để cài rhubarb.exe.`);
    }
    return JSON.parse(fs.readFileSync(tmpJson, 'utf8'));
  } finally {
    if (tmpWav && fs.existsSync(tmpWav)) fs.rmSync(tmpWav, { force: true });
    if (fs.existsSync(tmpJson)) fs.rmSync(tmpJson, { force: true });
  }
}

function wordToVisemeSequence(word) {
  const clean = String(word || '')
    .trim()
    .replace(/[^\p{L}]/gu, '');
  if (!clean) return ['rest'];

  const seq = [];
  if (VI_MBP.test(clean)) seq.push('mbp');

  if (VI_A.test(clean)) seq.push('a');
  else if (VI_OU.test(clean)) seq.push('ou');
  else if (VI_EI.test(clean)) seq.push('ei');
  else seq.push('small');

  if (clean.length >= 4) seq.push('small');
  return seq;
}

export function buildLipSyncFromWords(words, { fps = 30, durationSec = 0 } = {}) {
  if (!Array.isArray(words) || !words.some(w => String(w?.word || w?.w || w?.text || '').trim())) {
    throw new Error('Không tìm thấy lời thoại trong các trường w, word hoặc text.');
  }
  if (!Number.isFinite(fps) || fps <= 0) throw new Error('FPS không hợp lệ.');
  const maxEnd = Math.max(
    durationSec,
    ...words.map((w) => Number(w.end || w.endSec || 0)),
    1 / fps
  );
  const totalFrames = Math.ceil(maxEnd * fps);
  const frames = new Array(totalFrames).fill('rest');

  for (const item of words) {
    const start = Number(item.start ?? item.startSec ?? 0);
    const end = Number(item.end ?? item.endSec ?? start + 0.12);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) throw new Error('Mốc từ không hợp lệ.');
    const f0 = Math.max(0, Math.floor(start * fps));
    const f1 = Math.min(totalFrames, Math.max(f0 + 1, Math.ceil(end * fps)));
    const seq = wordToVisemeSequence(item.word || item.w || item.text || '');
    const span = Math.max(1, f1 - f0);

    for (let f = f0; f < f1; f++) {
      const idx = Math.min(seq.length - 1, Math.floor(((f - f0) / span) * seq.length));
      frames[f] = seq[idx];
    }
  }

  return compressTimeline(frames, fps);
}

export function buildLipSyncFromRhubarb(rhubarbData, { fps = 30 } = {}) {
  const cues = rhubarbData.mouthCues || [];
  const durationSec = Number(rhubarbData.metadata?.duration || 0) || (cues.length ? Number(cues[cues.length - 1].end) : 1);
  const totalFrames = Math.ceil(durationSec * fps);
  const frames = new Array(totalFrames).fill('rest');

  for (const cue of cues) {
    const f0 = Math.max(0, Math.floor(Number(cue.start) * fps));
    const f1 = Math.min(totalFrames, Math.ceil(Number(cue.end) * fps));
    const vis = RHUBARB_MAP[cue.value] || 'small';
    for (let f = f0; f < f1; f++) frames[f] = vis;
  }

  return compressTimeline(frames, fps);
}

function compressTimeline(frames, fps) {
  const segments = [];
  for (let i = 0; i < frames.length; i++) {
    const v = frames[i];
    if (!segments.length || segments[segments.length - 1].viseme !== v) {
      segments.push({ startFrame: i, endFrame: i + 1, viseme: v });
    } else {
      segments[segments.length - 1].endFrame = i + 1;
    }
  }
  return {
    schemaVersion: '1.1.0',
    fps,
    totalFrames: frames.length,
    segments,
    frames,
  };
}

function parseArgs(argv) {
  const out = { fps: 30, speaker: 'cung' };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--audio') out.audio = argv[++i];
    else if (a === '--words') out.words = argv[++i];
    else if (a === '--rhubarb') out.rhubarb = argv[++i];
    else if (a === '--out') out.out = argv[++i];
    else if (a === '--fps') out.fps = Number(argv[++i]) || 30;
    else if (a === '--speaker') out.speaker = argv[++i];
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv);
  if (!args.audio && !args.words && !args.rhubarb) {
    console.log('Cach dung:');
    console.log('  node scripts/lipsync-vi.mjs --audio <voice.wav|mp3|m4a> --out <lipsync.json> [--fps 30] [--speaker cung|cau]');
    console.log('  node scripts/lipsync-vi.mjs --words <align.json> --out <lipsync.json> [--fps 30] [--speaker cung|cau]');
    console.log('  node scripts/lipsync-vi.mjs --rhubarb <rhubarb.json> --out <lipsync.json> [--fps 30] [--speaker cung|cau]');
    process.exit(0);
  }
  let result;
  if (args.audio) {
    const rhubarbData = runRhubarbOnAudio(args.audio);
    result = buildLipSyncFromRhubarb(rhubarbData, { fps: args.fps });
    result.engine = 'rhubarb-phonetic';
  } else if (args.rhubarb) {
    const raw = JSON.parse(fs.readFileSync(args.rhubarb, 'utf8'));
    result = buildLipSyncFromRhubarb(raw, { fps: args.fps });
    result.engine = 'rhubarb-json';
  } else {
    const raw = JSON.parse(fs.readFileSync(args.words, 'utf8'));
    const words = Array.isArray(raw) ? raw : raw.words || [];
    result = buildLipSyncFromWords(words, { fps: args.fps, durationSec: Number(raw.durationSec) || 0 });
    result.engine = 'whisper-vi';
  }
  result.speaker = args.speaker;
  const outPath = args.out || path.resolve('lipsync.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(result, null, 2), 'utf8');
  console.log(`[lipsync-vi] (${result.engine}) Da xuat ${result.totalFrames} frames (${result.segments.length} segments) -> ${outPath}`);
}
