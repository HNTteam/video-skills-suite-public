import type { CartoonScene, SfxEvent, SfxMap } from './types';

export type PlacedCue = { from: number; file: string; volume: number };

// Tiếng tự tạo, có trên mọi máy. Bảng cartoon-fx-map.json thay bằng tiếng thật khi file tồn tại.
export const BASE_SFX: SfxMap = {
  closeup_punch: { file: 'sfx/impact.wav', volume: 0.42, offsetFrames: 1 },
  comic_panel_split: { file: 'sfx/thud.wav', volume: 0.45, offsetFrames: 2 },
  outro_cta: { file: 'sfx/riser.wav', volume: 0.22 },
  thought_bubble: { file: 'sfx/bubble.wav', volume: 0.26 },
  callout_pop: { file: 'sfx/ding.wav', volume: 0.28 },
  insert_prop: { file: 'sfx/pop.wav', volume: 0.3 },
  scene_cut_whip: { file: 'sfx/whoosh.wav', volume: 0.32 },
};
const REPEAT_SEC = 8;

function events(scene: CartoonScene, dur: number, fps: number) {
  const out: Array<[SfxEvent, number]> = [];
  const at = (sec: number) => Math.round(sec * fps);
  const shock = [scene.emotionFx === 'shock' ? 0 : undefined,
    ...[...(scene.cungBeats ?? []), ...(scene.cauBeats ?? [])].filter((b) => b.emotionFx === 'shock').map((b) => b.atSec)]
    .filter((x): x is number => x !== undefined);
  if (scene.kind === 'closeup_punch') out.push(['closeup_punch', 0]);
  if (scene.kind === 'comic_panel_split') out.push(['comic_panel_split', 0]);
  if (scene.kind === 'cartoon_outro') out.push(['outro_cta', 0]);
  // Cận mặt đã có tiếng ở đầu cảnh, không chồng thêm tiếng sốc cùng lúc.
  for (const sec of new Set(shock)) if (scene.kind !== 'closeup_punch' || sec > 0.5) out.push(['emotion_shock', at(sec)]);
  if (scene.emotionFx === 'sparkle') out.push(['emotion_sparkle', 0]);
  if (scene.thoughtBubble) out.push(['thought_bubble', at(scene.thoughtBubble.startSec ?? 0.3)]);
  if (scene.callout) out.push([/\d/.test(scene.callout.text) ? 'callout_number' : 'callout_pop', at(scene.callout.atSec)]);
  if (scene.insertProp) out.push(['insert_prop', at(scene.insertProp.startSec)]);
  if (scene.transitionOut === 'whip_pan' && dur > 8) out.push(['scene_cut_whip', dur - 6]);
  return out;
}

// Mỗi tiếng thật chỉ lặp lại sau 8 giây; trong khoảng đó dùng tiếng cơ bản cho đỡ nhàm.
export function buildSfxCues(scenes: CartoonScene[], fps: number, autoSfx: boolean, map: SfxMap = {}): PlacedCue[][] {
  const lastUsed = new Map<string, number>();
  let start = 0;
  return scenes.map((scene) => {
    const dur = Math.max(15, Math.round(scene.durationSec * fps));
    const cues: PlacedCue[] = [];
    const clamp = (f: number) => Math.max(0, Math.min(dur - 1, f));
    for (const [name, at] of autoSfx ? events(scene, dur, fps) : []) {
      const real = map[name];
      const base = BASE_SFX[name === 'callout_number' ? 'callout_pop' : name];
      const fresh = real && start + at - (lastUsed.get(real.file) ?? -Infinity) >= REPEAT_SEC * fps;
      const pick = fresh ? real : base;
      if (!pick) continue;
      if (fresh) lastUsed.set(real.file, start + at);
      cues.push({ from: clamp(at + (pick.offsetFrames ?? 0)), file: pick.file, volume: pick.volume });
    }
    for (const c of scene.sfxCues ?? []) cues.push({ from: clamp(Math.round(c.atSec * fps)), file: c.file, volume: c.volume ?? 0.32 });
    start += dur;
    return cues;
  });
}
