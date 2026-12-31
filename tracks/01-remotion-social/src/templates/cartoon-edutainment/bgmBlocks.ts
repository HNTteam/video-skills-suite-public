// Nhạc theo từng cảnh: các cảnh liền nhau dùng cùng một bài được nối thành một khối,
// để bài chạy tiếp qua điểm cắt. Hai bài khác nhau thì đan chéo 12 khung.
export type BgmBlock = { file: string; from: number; frames: number; fadeIn: number; fadeOut: number };

export const sceneFrames = (durationSec: number, fps: number) => Math.max(15, Math.round(durationSec * fps));

export function buildBgmBlocks(
  scenes: Array<{ durationSec: number; bgmAudio?: string }>,
  fps: number,
  fallback = '',
  overlap = 12,
): BgmBlock[] {
  const runs: Array<{ file: string; from: number; to: number }> = [];
  let at = 0;
  for (const s of scenes) {
    const to = at + sceneFrames(s.durationSec, fps);
    const file = s.bgmAudio || fallback;
    const last = runs[runs.length - 1];
    if (last && last.file === file) last.to = to;
    else runs.push({ file, from: at, to });
    at = to;
  }
  const half = Math.floor(overlap / 2);
  return runs.flatMap((r, i) => {
    if (!r.file) return [];
    const from = r.from - (runs[i - 1]?.file ? half : 0);
    const to = r.to + (runs[i + 1]?.file ? half : 0);
    return [{ file: r.file, from, frames: to - from, fadeIn: overlap, fadeOut: overlap }];
  });
}

export function bgmGain(localFrame: number, b: BgmBlock) {
  return Math.max(0, Math.min(1, localFrame / b.fadeIn, (b.frames - localFrame) / b.fadeOut));
}
