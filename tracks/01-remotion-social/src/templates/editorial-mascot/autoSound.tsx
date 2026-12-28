import React, { useMemo } from 'react';
import { Audio, Sequence, interpolate, staticFile, useVideoConfig } from 'remotion';
import { EditorialReelConfig } from './theme';

/**
 * ÂM THANH TỰ ĐỘNG (SFX + Music) cho Editorial Mascot
 *
 * 1. SFX tự gắn theo đúng sự kiện hình (khớp frame với animation trong EditorialComponents):
 *    - Mở video: impact | Đổi cảnh: whoosh (sớm 4 frame) | Thẻ bật: pop | Pill: bubble
 *    - Đóng dấu: thud | Gạch câu sai: swipe | Câu đúng hiện: ding | Gõ lệnh: type liên tục
 *    - Card-stack: pop từng thẻ | Checklist: tick từng dòng + ding dòng cuối | Outro: riser + pop
 * 2. Nhạc nền tự lặp, tự DUCK xuống khi có lời (0.07) và lên lại khi ngắt lời (0.16), ramp 0.25s,
 *    fade-in 0.6s đầu, fade-out 1.2s cuối. Giữ đúng luật 0.05–0.18.
 * 3. Chỉ phát cue nào có file thật trong public/sfx/ (pipeline tự điền availableSfx) → không bao giờ lỗi render.
 */

export type ResolvedCue = { frame: number; name: string; volume: number };

const sceneFrames = (config: EditorialReelConfig, fps: number) => {
  let cursor = 0;
  return config.scenes.map((s) => {
    const from = cursor;
    const dur = Math.round(s.durationSec * fps);
    cursor += dur;
    return { scene: s, from, dur };
  });
};

export const buildAutoSfxCues = (config: EditorialReelConfig, fps: number): ResolvedCue[] => {
  const cues: ResolvedCue[] = [];
  const add = (frame: number, name: string, volume: number) => cues.push({ frame: Math.max(0, Math.round(frame)), name, volume });
  const entries = sceneFrames(config, fps);
  const auto = config.audio?.autoSfx !== false;

  entries.forEach(({ scene, from }, i) => {
    if (auto) {
      if (i === 0) add(2, 'impact', 0.5);
      else add(from - 4, 'whoosh', 0.42);
      const b = scene.stage;
      if (b.type === 'hero-card') {
        add(from + 2, 'pop', 0.3);
        if (b.highlightText) add(from + 10, 'swipe', 0.22);
        if (b.pill) add(from + 14, 'bubble', 0.3);
        if (b.stamp) add(from + Math.round((b.stamp.delaySec ?? 0.6) * fps) + 2, 'thud', 0.7);
      } else if (b.type === 'compare') {
        add(from + 2, 'pop', 0.25);
        add(from + 12, 'swipe', 0.32);
        add(from + 15, 'ding', 0.28);
      } else if (b.type === 'terminal') {
        const typeFrames = Math.ceil(b.command.length / 1.4);
        for (let f = 0; f < typeFrames; f += 2) add(from + f, f % 4 === 0 ? 'type' : 'click', 0.14 + ((f * 7) % 5) * 0.012);
        add(from + typeFrames + 7, 'tick', 0.3);
        if (b.pill) add(from + 24, 'bubble', 0.3);
      } else if (b.type === 'card-stack') {
        b.cards.forEach((_, idx) => add(from + idx * 7 + 1, 'pop', 0.28));
        if (b.pill) add(from + 24, 'bubble', 0.3);
      } else if (b.type === 'checklist') {
        b.items.forEach((_, idx) => add(from + 8 + idx * 10, idx === b.items.length - 1 ? 'ding' : 'tick', idx === b.items.length - 1 ? 0.32 : 0.36));
      }
    }
    for (const c of scene.sfx ?? []) add(from + c.atSec * fps, c.name, c.volume ?? 0.4);
  });

  const outroFrom = entries.reduce((a, e) => a + e.dur, 0);
  if (auto && (config.outroDurationSec ?? 2.5) > 0) {
    add(outroFrom - Math.round(1.1 * fps), 'riser', 0.22);
    add(outroFrom + 2, 'pop', 0.4);
    add(outroFrom + Math.round(fps * 1.1), 'click', 0.5);
  }

  const available = config.audio?.availableSfx;
  const gain = config.audio?.sfxGain ?? 1;
  // Bỏ cue trùng tên quá gần nhau (< 3 frame) để tránh dồn tiếng
  const out: ResolvedCue[] = [];
  for (const c of cues.sort((a, b) => a.frame - b.frame)) {
    if (available && !available.includes(c.name)) continue;
    if (out.some((o) => o.name === c.name && Math.abs(o.frame - c.frame) < 3)) continue;
    out.push({ ...c, volume: Math.min(1, c.volume * gain) });
  }
  return out;
};

/** Mảng 0/1 theo frame: 1 = đang có lời (dựa vào caption/word timing) */
const buildSpeechMask = (config: EditorialReelConfig, fps: number, total: number) => {
  const mask = new Float32Array(total);
  let cursor = 0;
  for (const s of config.scenes) {
    for (const c of s.captions) {
      const a = Math.max(0, Math.floor(cursor + c.startSec * fps));
      const b = Math.min(total, Math.ceil(cursor + c.endSec * fps));
      for (let f = a; f < b; f++) mask[f] = 1;
    }
    cursor += Math.round(s.durationSec * fps);
  }
  // Duck sớm 0.15s trước khi vào lời, nhả trễ 0.2s sau lời, rồi làm mượt trung bình trượt ~0.27s
  const pre = Math.round(0.15 * fps);
  const post = Math.round(0.2 * fps);
  const dil = new Float32Array(total);
  for (let f = 0; f < total; f++) {
    if (!mask[f]) continue;
    for (let g = Math.max(0, f - pre); g <= Math.min(total - 1, f + post); g++) dil[g] = 1;
  }
  const r = Math.max(1, Math.round(0.135 * fps));
  const sm = new Float32Array(total);
  for (let f = 0; f < total; f++) {
    let acc = 0;
    let n = 0;
    for (let g = f - r; g <= f + r; g++) {
      if (g < 0 || g >= total) continue;
      acc += dil[g];
      n++;
    }
    sm[f] = n ? acc / n : 0;
  }
  return sm;
};

export const EpisodeSound: React.FC<{ config: EditorialReelConfig; totalFrames: number }> = ({ config, totalFrames }) => {
  const { fps } = useVideoConfig();
  const audio = config.audio ?? {};
  const cues = useMemo(() => buildAutoSfxCues(config, fps), [config, fps]);
  const speech = useMemo(() => buildSpeechMask(config, fps, totalFrames), [config, fps, totalFrames]);
  const hi = Math.min(0.18, audio.bgmVolume ?? 0.16);
  const lo = Math.max(0.04, audio.bgmDuckVolume ?? 0.07);

  return (
    <>
      {audio.voiceSrc && <Audio src={staticFile(audio.voiceSrc)} />}
      {audio.bgmSrc && (
        <Audio
          src={staticFile(audio.bgmSrc)}
          loop
          volume={(f) => {
            const duck = speech[Math.min(totalFrames - 1, Math.max(0, f))] ?? 0;
            const base = hi + (lo - hi) * duck;
            const fadeIn = interpolate(f, [0, Math.round(0.6 * fps)], [0, 1], { extrapolateRight: 'clamp' });
            const fadeOut = interpolate(f, [totalFrames - Math.round(1.2 * fps), totalFrames], [1, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            return base * fadeIn * fadeOut;
          }}
        />
      )}
      {cues.map((c, i) => (
        <Sequence key={`${c.name}-${i}`} from={c.frame} durationInFrames={Math.round(fps * 1.5)} layout="none">
          <Audio src={staticFile(`sfx/${c.name}.wav`)} volume={c.volume} />
        </Sequence>
      ))}
    </>
  );
};
