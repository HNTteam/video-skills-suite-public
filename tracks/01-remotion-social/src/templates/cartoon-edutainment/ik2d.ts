/**
 * Analytical 2-Bone IK & Micro-Acting Helpers for GestureArt.tsx
 * Adapted from vector-cartoon-video's deterministic rig math so new poses
 * can animate elbow/wrist smoothly without hand-keyframing every intermediate frame.
 */
export interface Point2D {
  x: number;
  y: number;
}

export interface TwoBoneResult {
  elbow: Point2D;
  wrist: Point2D;
  wristAngleDeg: number;
}

/**
 * Solve 2-bone limb (shoulder -> elbow -> wrist) deterministically.
 * `bendDir` = 1 or -1 controls which side the elbow bends toward.
 */
export function solveTwoBoneIK(
  shoulder: Point2D,
  target: Point2D,
  upperLen: number,
  lowerLen: number,
  bendDir: 1 | -1 = 1,
): TwoBoneResult {
  const dx = target.x - shoulder.x;
  const dy = target.y - shoulder.y;
  const rawDist = Math.hypot(dx, dy) || 0.001;
  const maxReach = Math.max(0.01, upperLen + lowerLen - 0.5);
  const minReach = Math.max(0.01, Math.abs(upperLen - lowerLen) + 0.5);
  const d = Math.max(minReach, Math.min(maxReach, rawDist));

  const cosA = (upperLen * upperLen + d * d - lowerLen * lowerLen) / (2 * upperLen * d);
  const angleA = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const baseAngle = Math.atan2(dy, dx);
  const elbowAngle = baseAngle + bendDir * angleA;

  const elbow: Point2D = {
    x: shoulder.x + upperLen * Math.cos(elbowAngle),
    y: shoulder.y + upperLen * Math.sin(elbowAngle),
  };
  const scale = d / rawDist;
  const wrist: Point2D = {
    x: shoulder.x + dx * scale,
    y: shoulder.y + dy * scale,
  };
  const wristAngleDeg = (Math.atan2(wrist.y - elbow.y, wrist.x - elbow.x) * 180) / Math.PI;
  return { elbow, wrist, wristAngleDeg };
}

/**
 * Compute pupil scale & offset for shock/fear/focus acting beats.
 * `fear` in [0, 1] shrinks pupils down to 0.5x like classic 2D cartoons.
 */
export function pupilReaction(baseRx: number, baseRy: number, fear = 0) {
  const f = Math.max(0, Math.min(1, fear));
  const s = 1 - 0.5 * f;
  return { rx: baseRx * s, ry: baseRy * s };
}
