// Âm thanh theo sự kiện biểu đồ: mỗi thứ mới hiện lên một tiếng rất nhẹ (gói uisfx "glass", CC0),
// nhạc nền tự hạ khi đang có lời. Hàm thuần — bộ dựng và CLI dùng chung để báo cáo số tiếng.
import type { ResolvedEpisode, SfxCue, Word } from './types.ts';

/** tên file trong thư mục pack (public/<pack>/) */
export const SFX_FILES = { scene: 'swipe.mp3', text: 'select.mp3', line: 'snap.mp3', mark: 'check.mp3', position: 'notification.mp3', end: 'complete.mp3', point: 'press.mp3' } as const;
type Kind = keyof typeof SFX_FILES;
const PRIORITY: Record<Kind, number> = { position: 6, end: 5, text: 4, mark: 3, line: 2, scene: 1, point: 1 };
const VOL: Record<Kind, number> = { scene: 0.32, text: 0.4, line: 0.3, mark: 0.32, position: 0.42, end: 0.38, point: 0.28 };

const kindOf = (type: string): Kind | null => {
  if (type === 'callout' || type === 'stat') return 'text';
  if (type === 'level' || type === 'zone' || type === 'trendline' || type === 'channel' || type === 'priceTag' || type === 'ma') return 'line';
  if (type === 'smc' || type === 'volumeProfile') return 'mark';
  if (type === 'position') return 'position';
  if (type === 'arrow' || type === 'marker') return 'point';
  return null;
};

/** Danh sách tiếng: cách nhau ≥ 0,35 s (giữ tiếng quan trọng hơn), tối đa ~1 tiếng / 0,9 s. */
export const sfxCues = (e: ResolvedEpisode): SfxCue[] => {
  if (e.sound?.sfx === false) return [];
  const pack = e.sound?.pack ?? 'sfx-tc';
  const gain = e.sound?.sfxVolume ?? 1;
  const raw: (SfxCue & { p: number })[] = [];
  const add = (t: number, k: Kind, why: string) => raw.push({ t: Math.max(0, t), file: `${pack}/${SFX_FILES[k].replace(/\.mp3$/, '.' + (e.sound?.ext ?? 'mp3'))}`, vol: VOL[k] * gain, why, p: PRIORITY[k] });
  e.scenes.forEach((s, k) => {
    if (k === 0) return;
    add(s.t0, k === e.scenes.length - 1 ? 'end' : 'scene', `đổi cảnh → ${s.id}`);
  });
  for (const s of e.scenes) for (const o of s.overlays) { const kd = kindOf(o.type); if (kd) add(o.t0, kd, `${o.type} (${s.id})`); }
  raw.sort((a, b) => a.t - b.t || b.p - a.p);
  const out: (SfxCue & { p: number })[] = [];
  for (const c of raw) {
    const near = out.filter((x) => Math.abs(x.t - c.t) < 0.35);
    if (!near.length) { out.push(c); continue; }
    const weaker = near.filter((x) => x.p < c.p);
    if (weaker.length === near.length) { for (const w of weaker) out.splice(out.indexOf(w), 1); out.push(c); }
  }
  out.sort((a, b) => a.t - b.t);
  const dense: typeof out = [];
  for (const c of out) { const prev = dense[dense.length - 1]; if (prev && c.t - prev.t < 0.9 && c.p <= prev.p) continue; dense.push(c); }
  return dense.map(({ p: _p, ...c }) => c);
};

/** Âm lượng nhạc nền tại t: hạ xuống khi có lời (mượt 0,25 s), mở lại khi nghỉ; vào/ra 0,6 s. */
export const bgmVolumeAt = (t: number, words: Word[], total: number, base = 0.14, duck = 0.05) => {
  let d = Infinity;
  for (const w of words) { if (t >= w.start - 0.1 && t <= w.end + 0.1) { d = 0; break; } d = Math.min(d, Math.abs(t - w.start), Math.abs(t - w.end)); }
  const k = Math.min(1, Math.max(0, (d - 0.1) / 0.25));
  const v = duck + (base - duck) * k;
  const fade = Math.min(1, t / 0.6, Math.max(0, (total - t) / 0.6));
  return v * fade;
};
