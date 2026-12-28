#!/usr/bin/env node
/**
 * Probe video/audio metadata + real EBU R128 loudness (LUFS & True Peak) via ffprobe + ffmpeg.
 * Usage: npm run media:probe -- <path/to/video.mp4>
 */
import { spawnSync } from 'node:child_process';
import './lib/env.mjs';

const target = process.argv[2];
if (!target) {
  console.error('Usage: npm run media:probe -- <path/to/media.mp4>');
  process.exit(1);
}

const res = spawnSync(
  'ffprobe',
  [
    '-v', 'error',
    '-show_entries', 'format=duration,size,bit_rate:stream=codec_type,codec_name,width,height,pix_fmt,r_frame_rate,sample_rate,channels',
    '-of', 'json',
    target,
  ],
  { encoding: 'utf8' },
);

if (res.status !== 0) {
  console.error(res.stderr || 'ffprobe failed');
  process.exit(res.status ?? 1);
}

const data = JSON.parse(res.stdout);
const hasAudio = (data.streams || []).some((s) => s.codec_type === 'audio');

if (hasAudio) {
  const ff = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', target, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
    { encoding: 'utf8' },
  );
  const text = `${ff.stdout || ''}\n${ff.stderr || ''}`;
  const lufsMatches = [...text.matchAll(/I:\s+(-?[\d.]+)\s+LUFS/g)];
  const peakMatches = [...text.matchAll(/Peak:\s+(-?[\d.]+)\s+dBFS/g)];
  data.loudness = {
    integratedLufs: lufsMatches.length ? Number(lufsMatches[lufsMatches.length - 1][1]) : null,
    truePeakDbfs: peakMatches.length ? Number(peakMatches[peakMatches.length - 1][1]) : null,
    target: '-14 LUFS (TikTok / YouTube / Reels)',
  };
}

console.log(JSON.stringify(data, null, 2));
