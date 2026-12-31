// All phases are sampled in seconds. Rendering out of order must give the same pose.
const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
const pulse = (t: number, start: number, peak: number, end: number) =>
  smooth((t - start) / (peak - start)) - smooth((t - peak) / (end - peak));

export type MotionKey<T> = { at: number; value: T };

// Blend from the actual pose at each interruption, including closely spaced gestures.
export function samplePose<T>(
  time: number, initial: T, keys: readonly MotionKey<T>[],
  mix: (from: T, to: T, amount: number) => T, duration = 0.32,
): T {
  let from = initial, to = initial, start = -Infinity;
  // An earlier fully settled key is enough to reconstruct the pose on long timelines.
  let i = keys.length - 1;
  while (i >= 0 && keys[i].at > time) i--;
  if (i < 0) return initial;
  if (time - keys[i].at >= duration) return keys[i].value;
  while (i > 0 && keys[i].at - keys[i - 1].at < duration) i--;
  if (i > 0) from = to = keys[i - 1].value;
  for (; i < keys.length; i++) {
    const key = keys[i];
    if (key.at > time) break;
    from = mix(from, to, smooth((key.at - start) / duration));
    to = key.value;
    start = key.at;
  }
  return mix(from, to, smooth((time - start) / duration));
}

// The actor prepares before a cut in pose. The head and loose accessories settle last.
export function acting(time: number, beats: readonly number[]) {
  let squash = 0, nod = 0, follow = 0;
  for (const at of beats) {
    const t = time - at;
    if (t < -0.13 || t > 0.55) continue;
    squash += -0.026 * pulse(t, -0.13, -0.032, 0.04)
      + 0.028 * pulse(t, 0, 0.11, 0.23) - 0.008 * pulse(t, 0.17, 0.26, 0.39);
    nod += 1.3 * pulse(t, -0.08, 0.02, 0.095)
      - 2.5 * pulse(t, 0.04, 0.16, 0.32) + 0.7 * pulse(t, 0.24, 0.33, 0.46);
    follow += pulse(t, 0.045, 0.185, 0.31) - 0.35 * pulse(t, 0.27, 0.37, 0.55);
  }
  return {
    squash: Math.max(-0.04, Math.min(0.04, squash)),
    nod: Math.max(-3, Math.min(3, nod)),
    follow: Math.max(-0.5, Math.min(1, follow)),
  };
}

// Seconds where the whole drawing is replaced. A bridge (via) already softens its own beat.
export function drawingChanges(
  beats: readonly { atSec: number; sprite?: string; gesture?: string; via?: string[] }[], first?: string,
) {
  let last: string | undefined;
  return beats.flatMap((b, i) => {
    // The whale's three gestures share one drawing, as do ask and offer.
    const g = b.gesture && b.gesture !== 'still' ? ({ receive: 'reach', react: 'reach', offer: 'ask' }[b.gesture] ?? b.gesture) : undefined;
    const now = g ?? b.sprite ?? first ?? 'default';
    const before = i ? last : first ?? 'default';
    last = now;
    return now !== before && b.atSec > 0 && !b.via?.length ? [b.atSec] : [];
  });
}

export function swapSquash(time: number, changes: readonly number[]) {
  let v = 0;
  for (const at of changes) {
    const t = time - at;
    if (t > -0.1 && t < 0) v += smooth(1 + t / 0.1);
    else if (t >= 0 && t < 0.36) v += Math.cos(t * 15) * smooth(1 - t / 0.36);
  }
  return Math.max(-0.6, Math.min(1, v));
}

export function reaction(age: number) {
  return {
    shake: age > 0 && age < 0.34 ? Math.sin(age * 48) * pulse(age, 0, 0.05, 0.34) : 0,
    // A single leap, with a short compression on landing.
    lift: pulse(age, 0.065, 0.21, 0.39),
    landing: pulse(age, 0.33, 0.4, 0.51),
  };
}

const aperture: Record<string, number> = { a: 1, ou: 0.72, ei: 0.53, small: 0.33 };
// Use the mouth track as a soft accent for the body only. Never filter the actual lips.
export function speechAccent(frames: readonly string[] | undefined, frame: number, fps: number) {
  if (!frames?.length) return 0;
  let sum = 0, weight = 0;
  const span = Math.max(1, Math.round(fps * 0.11));
  for (let i = -span; i <= span; i++) {
    const w = 1 + span - Math.abs(i);
    sum += w * (aperture[frames[frame + i]] ?? 0);
    weight += w;
  }
  return sum / weight;
}

// Start from rest, ease out of the run and settle on the last drawing.
// The same distance always advances the same number of steps, regardless of fps.
export function actionTravel(frame: number, fps: number, durationFrames: number, count: number) {
  const last = Math.max(1, durationFrames - 1);
  const t = Math.min(1, Math.max(0, frame / last));
  const coast = 0.18;
  const distance = (u: number) => u * u / (2 * coast * (1 - coast));
  const progress = t < coast ? distance(t)
    : t > 1 - coast ? 1 - distance(1 - t) : (t - coast / 2) / (1 - coast);
  const steps = Math.max(1, Math.round(5 * durationFrames / fps));
  const exposure = Math.min(steps - 1, Math.floor(progress * steps));
  const index = count > 0 ? exposure % count : 0;
  const lean = count > 1 ? 2 * (pulse(t, 0, 0.16, 0.48) - pulse(t, 0.65, 0.85, 1)) : 0;
  return { index, x: 280 * progress - 140, lean };
}

export function armAngles(whale: boolean, pose: string): [number, number] {
  switch (pose) {
    case 'panic': return whale ? [122, 10] : [142, -142];
    case 'cheer': return whale ? [132, -132] : [138, -138];
    case 'point': return whale ? [-10, -68] : [28, -75];
    case 'explain': return whale ? [36, -42] : [-14, -48];
    case 'coffee': if (whale) return [-10, -86]; break;
    case 'thinking': if (whale) return [-10, -112]; break;
  }
  return whale ? [-10, 10] : [-14, 14];
}

export const mixPair = (a: [number, number], b: [number, number], t: number): [number, number] =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export function motionForRig(whale: boolean, sec: number, poses: MotionKey<string>[],
  defaultPose: string, age: number, accent: number, cheer: boolean, startled: boolean) {
  const timing = acting(sec, poses.map(p => p.at));
  const arms = samplePose(sec, armAngles(whale, defaultPose),
    poses.map(({at, value}) => ({at, value: armAngles(whale, value)})), mixPair, 0.36);
  const response = reaction(age);
  const breath = Math.sin(sec * (whale ? 2.55 : 3.12) + (whale ? 0 : 1.45));
  const squashY = 1 + timing.squash + breath * 0.007 + accent * 0.012
    - (cheer ? response.landing * 0.027 : 0);
  return {
    bodyBobY: cheer ? -(whale ? 24 : 28) * response.lift : 0,
    squashY, stretchX: 1 / Math.sqrt(squashY),
    speakNod: timing.nod + breath * 0.8 + accent * (whale ? 2.6 : 3.2),
    leftArmDeg: arms[0] - 1.8 * breath - timing.follow * 4,
    rightArmDeg: arms[1] + 1.8 * breath + timing.follow * 4 - accent * 4,
    shockTremble: startled ? response.shake * 4 : 0,
    tailWag: 8 * Math.sin(sec * 5 - 0.75) - 12 * timing.follow,
    glasses: 4 * timing.follow + (cheer ? response.lift * 3 : 0),
  };
}
