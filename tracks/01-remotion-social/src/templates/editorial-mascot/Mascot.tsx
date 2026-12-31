import { acting, reaction, samplePose } from '../mascotMotion';
import React, { useMemo } from 'react';
import { Img, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { EDITORIAL_THEME, EditorialReelConfig, MascotPose } from './theme';

/**
 * Mascot chibi có khớp xương (vai, khuỷu), mắt chớp, lông mày, miệng nhép theo từng từ.
 * - Đổi pose = nội suy các góc khớp theo thời gian (không nhảy cóc), có nhún squash & stretch.
 * - Thở + đung đưa nhẹ khi đứng yên; gật đầu nhẹ khi đang nói.
 * - Đạo cụ (laptop, kính lúp, bóng đèn, bảng, dấu ?, dấu !) vẽ bằng SVG, KHÔNG dùng emoji.
 * - Mascot nằm ngoài các Sequence cảnh nên xuyên suốt video, chỉ đổi pose chứ không pop lại mỗi cảnh.
 */

type Prop = 'none' | 'laptop' | 'magnifier' | 'bulb' | 'sign' | 'question' | 'exclaim' | 'sparks' | 'confetti';
type Hand = 'open' | 'fist' | 'thumb' | 'point';

type PoseParams = {
  lShoulder: number; // độ, 0 = buông thẳng xuống, dương = mở ra ngoài, 180 = giơ thẳng lên
  lElbow: number; // độ, cộng dồn so với cánh tay trên
  rShoulder: number;
  rElbow: number;
  headTilt: number;
  bodyLean: number;
  eyeOpen: number; // 1 = bình thường
  pupilX: number;
  pupilY: number;
  brow: number; // -1 cau mày, 0 thường, 1 nhướn
  smile: number; // -1 mếu, 0 thẳng, 1 cười
  mouthBase: number; // độ mở miệng nền (0..1)
  hop: number; // nhún bật lên (px)
  lHand: Hand;
  rHand: Hand;
  prop: Prop;
};

const BASE: PoseParams = {
  lShoulder: 14,
  lElbow: 8,
  rShoulder: 14,
  rElbow: 8,
  headTilt: 0,
  bodyLean: 0,
  eyeOpen: 1,
  pupilX: 0,
  pupilY: 0,
  brow: 0,
  smile: 0.6,
  mouthBase: 0,
  hop: 0,
  lHand: 'open',
  rHand: 'open',
  prop: 'none',
};

const POSES: Record<MascotPose, Partial<PoseParams>> = {
  idle: {},
  wave: { rShoulder: 150, rElbow: 25, smile: 1, headTilt: -4 },
  surprised: { lShoulder: 120, lElbow: 30, rShoulder: 120, rElbow: 30, eyeOpen: 1.3, brow: 1, smile: 0, mouthBase: 0.7, hop: 18, prop: 'sparks' },
  pointing: { rShoulder: 118, rElbow: 6, rHand: 'point', lShoulder: 18, headTilt: -5, pupilX: 5, pupilY: -6, smile: 0.9, bodyLean: -3 },
  'thumbs-up': { rShoulder: 62, rElbow: 100, rHand: 'thumb', smile: 1, headTilt: 5, eyeOpen: 0.85 },
  laptop: { lShoulder: 28, lElbow: 92, rShoulder: 28, rElbow: 92, pupilY: 7, smile: 0.4, prop: 'laptop', lHand: 'fist', rHand: 'fist' },
  thinking: { rShoulder: 26, rElbow: 150, rHand: 'fist', lShoulder: 30, lElbow: 90, lHand: 'fist', headTilt: 8, pupilX: -6, pupilY: -8, brow: 0.6, smile: 0, prop: 'question' },
  idea: { rShoulder: 168, rElbow: 4, rHand: 'point', eyeOpen: 1.15, brow: 1, smile: 1, hop: 14, prop: 'bulb' },
  magnifying: { rShoulder: 78, rElbow: 60, rHand: 'fist', pupilX: 7, eyeOpen: 1.1, brow: 0.5, smile: 0.3, headTilt: -4, prop: 'magnifier' },
  sign: { lShoulder: 158, lElbow: 18, rShoulder: 158, rElbow: 18, lHand: 'fist', rHand: 'fist', smile: 1, prop: 'sign' },
  shocked: { lShoulder: 40, lElbow: 128, rShoulder: 40, rElbow: 128, eyeOpen: 1.4, brow: 1, smile: -0.4, mouthBase: 1, hop: 10, prop: 'exclaim' },
  confused: { lShoulder: 84, lElbow: -62, rShoulder: 84, rElbow: -62, headTilt: -11, brow: -0.6, smile: -0.3, pupilX: 4, pupilY: -5, prop: 'question' },
  celebrate: { lShoulder: 150, lElbow: 10, rShoulder: 150, rElbow: 10, lHand: 'fist', rHand: 'fist', smile: 1, eyeOpen: 0.7, hop: 26, prop: 'confetti' },
};

const NUM_KEYS: Array<keyof PoseParams> = [
  'lShoulder', 'lElbow', 'rShoulder', 'rElbow', 'headTilt', 'bodyLean', 'eyeOpen',
  'pupilX', 'pupilY', 'brow', 'smile', 'mouthBase', 'hop',
];

const resolvePose = (p: MascotPose): PoseParams => ({ ...BASE, ...(POSES[p] ?? {}) });

const blend = (a: PoseParams, b: PoseParams, t: number): PoseParams => {
  const out = { ...b } as PoseParams;
  for (const k of NUM_KEYS) {
    (out[k] as number) = (a[k] as number) + ((b[k] as number) - (a[k] as number)) * t;
  }
  return out;
};

// Khung xương
const UPPER = 58;
const FORE = 54;
const SHOULDER_L = { x: 138, y: 276 };
const SHOULDER_R = { x: 222, y: 276 };

const limb = (sx: number, sy: number, shoulderDeg: number, elbowDeg: number, side: 1 | -1) => {
  const a1 = (shoulderDeg * Math.PI) / 180;
  const ex = sx + side * Math.sin(a1) * UPPER;
  const ey = sy + Math.cos(a1) * UPPER;
  const a2 = ((shoulderDeg + elbowDeg) * Math.PI) / 180;
  const hx = ex + side * Math.sin(a2) * FORE;
  const hy = ey + Math.cos(a2) * FORE;
  return { ex, ey, hx, hy, handAngle: side * (shoulderDeg + elbowDeg) };
};

type TimelineEntry = { frame: number; image?: string; pose: MascotPose; signText?: string };

export const buildPoseTimeline = (config: EditorialReelConfig, fps: number): TimelineEntry[] => {
  const out: TimelineEntry[] = [];
  let cursor = 0;
  for (const scene of config.scenes) {
    out.push({ frame: cursor, pose: scene.mascotPose, image: scene.mascotImageSrc, signText: scene.mascotSignText });
    for (const b of scene.mascotBeats ?? []) {
      out.push({ frame: cursor + Math.round(b.atSec * fps), pose: b.pose, image: scene.mascotImageSrc, signText: scene.mascotSignText });
    }
    cursor += Math.round(scene.durationSec * fps);
  }
  out.push({ frame: cursor, pose: 'celebrate', image: config.scenes[config.scenes.length - 1]?.mascotImageSrc });
  return out.sort((a, b) => a.frame - b.frame);
};

/** Khoảng thời gian từng từ trên toàn video (frame) để nhép miệng */
export const buildWordTimeline = (config: EditorialReelConfig, fps: number) => {
  const words: Array<{ start: number; end: number }> = [];
  let cursor = 0;
  for (const scene of config.scenes) {
    for (const c of scene.captions) {
      const n = c.words.length;
      for (let i = 0; i < n; i++) {
        const ws = c.wordTimes?.[i] ?? c.startSec + ((c.endSec - c.startSec) * i) / n;
        const we = c.wordTimes?.[i + 1] ?? (i + 1 < n ? c.startSec + ((c.endSec - c.startSec) * (i + 1)) / n : c.endSec);
        words.push({ start: cursor + ws * fps, end: cursor + Math.min(we, c.endSec) * fps });
      }
    }
    cursor += Math.round(scene.durationSec * fps);
  }
  return words;
};

const HandShape: React.FC<{ x: number; y: number; angle: number; kind: Hand; line: string; fill: string }> = ({
  x, y, angle, kind, line, fill,
}) => (
  <g transform={`translate(${x} ${y}) rotate(${-angle})`}>
    {kind === 'point' && (
      <line x1={0} y1={6} x2={0} y2={30} stroke={line} strokeWidth={13} strokeLinecap="round" />
    )}
    {kind === 'point' && <line x1={0} y1={6} x2={0} y2={30} stroke={fill} strokeWidth={5} strokeLinecap="round" />}
    {kind === 'thumb' && (
      <g transform="rotate(180)">
        <line x1={0} y1={4} x2={0} y2={30} stroke={line} strokeWidth={14} strokeLinecap="round" />
        <line x1={0} y1={4} x2={0} y2={30} stroke={fill} strokeWidth={6} strokeLinecap="round" />
      </g>
    )}
    <circle r={kind === 'open' ? 16 : 15} fill={fill} stroke={line} strokeWidth={7} />
  </g>
);

export const Mascot: React.FC<{ config: EditorialReelConfig; totalFrames: number }> = ({ config, totalFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = EDITORIAL_THEME;
  const line = config.mascotColors?.line ?? T.colors.ink;
  const fill = config.mascotColors?.fill ?? '#FFFFFF';
  const hair = config.mascotColors?.hair ?? T.colors.ink;
  const accent = config.mascotColors?.accent ?? T.colors.accent;

  const timeline = useMemo(() => buildPoseTimeline(config, fps), [config, fps]);
  const keys = useMemo(() => timeline.map(e => ({
    at: e.frame / fps, value: resolvePose(e.pose),
  })), [timeline, fps]);
  const words = useMemo(() => buildWordTimeline(config, fps), [config, fps]);

  // ---- Pose hiện tại & pose trước đó (để nội suy) ----
  let idx = 0;
  for (let i = 0; i < timeline.length; i++) if (frame >= timeline[i].frame) idx = i;
  const cur = timeline[idx];
  const prev = timeline[Math.max(0, idx - 1)];
  const sinceChange = frame - cur.frame;
  const t = idx === 0 ? 1 : spring({ frame: sinceChange, fps, config: { damping: 13, stiffness: 150, mass: 0.9 } });
  const fromPose = resolvePose(prev.pose);
  const toPose = resolvePose(cur.pose);
  const time = frame / fps;
  const body = samplePose(time, keys[0].value, keys, blend);
  const delayed = samplePose(time - 0.045, keys[0].value, keys, blend);
  const P = { ...body, lElbow: delayed.lElbow, rElbow: delayed.rElbow, headTilt: delayed.headTilt };
  const propIn = idx === 0 || (fromPose.prop === toPose.prop && prev.signText === cur.signText) ? 1 : interpolate(t, [0.35, 1], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const propOut = 1 - interpolate(t, [0, 0.4], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  // Nhún trước khi đổi dáng. Đạo cụ đi cùng bàn tay ở cuối chuyển động.
  const motion = acting(time, keys.slice(1).map(k => k.at));
  const jump = reaction(sinceChange / fps);
  const squash = motion.squash - jump.landing * P.hop * 0.001;
  const breathe = Math.sin(time * 2.1) * 0.009;
  const sway = Math.sin(time * 0.85) * 1.15;
  const hopY = -P.hop * jump.lift;

  // ---- Nhép miệng theo từng từ (tiếng Việt: 1 chữ ≈ 1 âm tiết = 1 lần mở-đóng) ----
  let mouthOpen = 0;
  let speechNod = 0;
  for (const w of words) {
    if (frame >= w.start && frame < w.end) {
      const p = (frame - w.start) / Math.max(1, w.end - w.start);
      mouthOpen = Math.sin(p * Math.PI) * 0.85 + 0.1;
      speechNod = Math.sin(p * Math.PI) * 1.6;
      break;
    }
  }
  // Giữ nét ngạc nhiên ở mắt khi nhân vật đang phát âm.
  const mouth = mouthOpen > 0 ? mouthOpen : P.mouthBase * Math.max(0, 1 - sinceChange / (0.42 * fps));
  const nod = speechNod + motion.nod;

  // ---- Chớp mắt tự nhiên (chu kỳ lệch nhau 2.6–4.1s) ----
  const phase = time + 0.55;
  const blinkTime = phase % 3.3 - (3.1 - (Math.floor(phase / 3.3) % 3) * 0.3);
  const blink = 1 - 0.95 * reaction((blinkTime + 0.035) * 2).lift;
  const eyeRy = 24 * Math.max(0.08, P.eyeOpen * blink);

  // ---- Vào hình đầu video & ra hình ở outro ----
  const enter = spring({ frame, fps, config: { damping: 12, stiffness: 120 } });
  const outroStart = timeline[timeline.length - 1].frame;
  const exit = interpolate(frame, [outroStart, outroStart + 8], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  if (frame >= outroStart + 8 || frame >= totalFrames) return null;

  const L = limb(SHOULDER_L.x, SHOULDER_L.y, P.lShoulder, P.lElbow, -1);
  const R = limb(SHOULDER_R.x, SHOULDER_R.y, P.rShoulder, P.rElbow, 1);

  const arm = (s: { x: number; y: number }, j: ReturnType<typeof limb>) => {
    const d = `M ${s.x} ${s.y} L ${j.ex * 0.8 + s.x * 0.2} ${j.ey * 0.8 + s.y * 0.2} Q ${j.ex} ${j.ey} ${j.ex * 0.8 + j.hx * 0.2} ${j.ey * 0.8 + j.hy * 0.2} L ${j.hx} ${j.hy}`;
    return (
      <g>
        <path d={d} stroke={line} strokeWidth={24} strokeLinecap="round" fill="none" />
        <path d={d} stroke={fill} strokeWidth={11} strokeLinecap="round" fill="none" />
      </g>
    );
  };

  const renderProp = (prop: Prop, alpha: number, signText?: string) => {
    if (prop === 'none' || alpha <= 0.01) return null;
    const pulse = 1 + Math.sin(frame / 5) * 0.06;
    const s = interpolate(alpha, [0, 1], [0.6, 1]);
    switch (prop) {
      case 'laptop':
        return (
          <g opacity={alpha} transform={`translate(180 330) scale(${s})`}>
            <path d="M -86 -62 L 86 -62 L 78 8 L -78 8 Z" fill="#2B2A27" stroke={line} strokeWidth={7} strokeLinejoin="round" />
            <rect x={-64} y={-48} width={128} height={44} rx={6} fill="#3A3833" />
            <rect x={-52} y={-38} width={70 + Math.sin(frame / 4) * 16} height={7} rx={3} fill={accent} />
            <rect x={-52} y={-24} width={50 + Math.cos(frame / 5) * 14} height={7} rx={3} fill="#F3EFE7" opacity={0.7} />
            <path d="M -104 8 L 104 8 L 96 26 L -96 26 Z" fill="#D8D1C5" stroke={line} strokeWidth={7} strokeLinejoin="round" />
          </g>
        );
      case 'magnifier': {
        return (
          <g opacity={alpha} transform={`translate(${R.hx} ${R.hy}) rotate(${-R.handAngle + 180}) scale(${s})`}>
            <line x1={0} y1={0} x2={0} y2={46} stroke={line} strokeWidth={14} strokeLinecap="round" />
            <circle cx={0} cy={78} r={34} fill="rgba(255,255,255,0.55)" stroke={line} strokeWidth={9} />
            <path d="M -14 66 A 18 18 0 0 1 4 58" stroke="#FFFFFF" strokeWidth={6} fill="none" strokeLinecap="round" />
          </g>
        );
      }
      case 'bulb':
        return (
          <g opacity={alpha} transform={`translate(272 58) scale(${s * pulse})`}>
            {[0, 1, 2, 3, 4].map((i) => {
              const a = (-150 + i * 30) * (Math.PI / 180);
              return (
                <line key={i} x1={Math.cos(a) * 46} y1={Math.sin(a) * 46} x2={Math.cos(a) * 62} y2={Math.sin(a) * 62} stroke="#F2B233" strokeWidth={7} strokeLinecap="round" />
              );
            })}
            <circle r={30} fill="#FCE38A" stroke={line} strokeWidth={7} />
            <rect x={-14} y={26} width={28} height={16} rx={4} fill="#D8D1C5" stroke={line} strokeWidth={6} />
          </g>
        );
      case 'sign': {
        const midX = (L.hx + R.hx) / 2;
        const topY = Math.min(L.hy, R.hy);
        return (
          <g opacity={alpha} transform={`translate(${midX} ${topY - 46}) scale(${s})`}>
            <rect x={-118} y={-54} width={236} height={96} rx={14} fill="#FFFDF8" stroke={line} strokeWidth={8} />
            <text x={0} y={8} textAnchor="middle" fontFamily={EDITORIAL_THEME.fonts.sans} fontSize={signText && signText.length > 6 ? 34 : 46} fontWeight={900} fill={accent}>
              {signText ?? 'WOW'}
            </text>
          </g>
        );
      }
      case 'question':
        return (
          <g opacity={alpha} transform={`translate(286 70) scale(${s})`}>
            <text x={0} y={Math.sin(frame / 7) * 4} fontFamily={EDITORIAL_THEME.fonts.serif} fontStyle="italic" fontSize={92} fontWeight={700} fill={accent}>?</text>
            <text x={44} y={-30 + Math.cos(frame / 8) * 4} fontFamily={EDITORIAL_THEME.fonts.serif} fontStyle="italic" fontSize={52} fontWeight={700} fill={line} opacity={0.75}>?</text>
          </g>
        );
      case 'exclaim':
        return (
          <g opacity={alpha} transform={`translate(30 150) rotate(-16) scale(${s * pulse})`}>
            <path d="M 0 -50 L 10 8 L -10 8 Z" fill="#C62828" stroke={line} strokeWidth={5} strokeLinejoin="round" />
            <circle cx={0} cy={26} r={8} fill="#C62828" stroke={line} strokeWidth={5} />
            <g transform="translate(300 -76) rotate(32)">
              <path d="M 0 -40 L 8 6 L -8 6 Z" fill="#C62828" stroke={line} strokeWidth={5} strokeLinejoin="round" />
              <circle cx={0} cy={20} r={6} fill="#C62828" stroke={line} strokeWidth={4} />
            </g>
          </g>
        );
      case 'sparks':
        return (
          <g opacity={alpha} stroke="#F2B233" strokeWidth={8} strokeLinecap="round">
            <path d={`M 48 ${108 - 6 * pulse} L 74 120 M 58 78 L 84 100 M 92 58 L 102 86`} />
            <path d={`M 312 ${108 - 6 * pulse} L 286 120 M 302 78 L 276 100 M 268 58 L 258 86`} />
          </g>
        );
      case 'confetti': {
        const pieces = Array.from({ length: 14 }, (_, i) => i);
        return (
          <g opacity={alpha}>
            {pieces.map((i) => {
              const ph = (sinceChange + i * 7) / 18;
              const x = 30 + ((i * 53) % 300);
              const y = -20 + ((sinceChange * (2 + (i % 3))) % 200);
              const col = [accent, '#2E7D32', '#F2B233', line][i % 4];
              return <rect key={i} x={x} y={y} width={12} height={20} rx={3} fill={col} transform={`rotate(${ph * 90} ${x + 6} ${y + 10})`} />;
            })}
          </g>
        );
      }
      default:
        return null;
    }
  };

  // Miệng: smile điều khiển độ cong khóe, mouth điều khiển độ há
  const mw = 20 + mouth * 4;
  const mouthTop = 214 - P.smile * 3;
  const mouthBottom = 214 + 4 + Math.max(0, P.smile) * 10 + mouth * 26;
  const corner = 214 - P.smile * 7;
  const browY = 142 - P.brow * 8;

  const headTransform = `rotate(${P.headTilt + nod * 0.5} 180 250)`;
  const bodyTransform = `translate(180 ${410 + hopY}) rotate(${P.bodyLean + sway}) scale(${1 - squash * 0.6} ${1 + breathe + squash}) translate(-180 -410)`;

  // Pose beats belong to the active scene, so they must not advance the image index.
  const imgSrc = cur.image;

  return (
    <div
      style={{
        position: 'absolute',
        bottom: T.zones.mascotBottom,
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        opacity: exit,
        transform: `translateY(${interpolate(enter, [0, 1], [120, 0])}px) scale(${interpolate(enter, [0, 1], [0.8, 1])})`,
        transformOrigin: '50% 100%',
      }}
    >
      {imgSrc ? (
        <Img
          src={imgSrc}
          style={{
            height: 480,
            objectFit: 'contain',
            transform: `translateY(${hopY}px) rotate(${P.bodyLean + sway + P.headTilt * 0.3}deg) scale(${1 - squash * 0.6}, ${1 + breathe + squash})`,
            transformOrigin: '50% 100%',
          }}
        />
      ) : (
        <svg width={460} height={570} viewBox="0 -20 360 450" fill="none" style={{ overflow: 'visible' }}>
          <ellipse cx={180} cy={422} rx={92 + hopY} ry={11} fill="rgba(26,25,23,0.12)" />
          <g transform={bodyTransform}>
            {renderProp(fromPose.prop !== toPose.prop ? fromPose.prop : 'none', propOut, prev.signText)}
            {/* Chân */}
            <path d="M 150 356 L 146 408 M 210 356 L 214 408" stroke={line} strokeWidth={22} strokeLinecap="round" />
            <path d="M 132 410 L 160 410 M 200 410 L 228 410" stroke={line} strokeWidth={16} strokeLinecap="round" />
            {/* Thân áo */}
            <path d="M 132 262 Q 180 250 228 262 L 236 360 Q 180 372 124 360 Z" fill={fill} stroke={line} strokeWidth={9} strokeLinejoin="round" />
            <path d="M 166 262 L 180 286 L 194 262" stroke={accent} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            {/* Tay sau laptop: vẽ tay trước khi vẽ laptop */}
            {toPose.prop === 'laptop' ? (
              <>
                {arm(SHOULDER_L, L)}
                {arm(SHOULDER_R, R)}
                {renderProp('laptop', propIn)}
              </>
            ) : null}
            {/* Đầu */}
            <g transform={headTransform}>
              <path d="M 84 150 C 76 80 120 42 180 44 C 244 46 286 84 276 150 C 268 122 246 112 224 120 C 206 96 164 96 142 120 C 116 112 96 124 84 150 Z" fill={hair} stroke={line} strokeWidth={8} strokeLinejoin="round" />
              <circle cx={180} cy={176} r={84} fill={fill} stroke={line} strokeWidth={9} />
              <path d="M 97 162 C 92 104 128 84 180 84 C 232 84 268 104 263 162 C 248 138 228 130 208 138 C 196 120 164 120 152 138 C 132 130 112 140 97 162 Z" fill={hair} stroke={line} strokeWidth={6} strokeLinejoin="round" />
              {/* Má hồng */}
              <ellipse cx={126} cy={206} rx={14} ry={8} fill={accent} opacity={0.22} />
              <ellipse cx={234} cy={206} rx={14} ry={8} fill={accent} opacity={0.22} />
              {/* Lông mày */}
              <path d={`M 128 ${browY + P.brow * 3} L 166 ${browY - Math.max(0, P.brow) * 4}`} stroke={line} strokeWidth={7} strokeLinecap="round" />
              <path d={`M 194 ${browY - Math.max(0, P.brow) * 4} L 232 ${browY + P.brow * 3}`} stroke={line} strokeWidth={7} strokeLinecap="round" />
              {/* Mắt */}
              <ellipse cx={148} cy={178} rx={22} ry={eyeRy} fill="#FFFFFF" stroke={line} strokeWidth={7} />
              <ellipse cx={212} cy={178} rx={22} ry={eyeRy} fill="#FFFFFF" stroke={line} strokeWidth={7} />
              {blink > 0.3 && P.eyeOpen > 0.5 && (
                <>
                  <circle cx={150 + P.pupilX} cy={178 + P.pupilY * Math.min(1, blink)} r={9.5} fill={line} />
                  <circle cx={210 + P.pupilX} cy={178 + P.pupilY * Math.min(1, blink)} r={9.5} fill={line} />
                  <circle cx={153 + P.pupilX} cy={174 + P.pupilY} r={3} fill="#FFFFFF" />
                  <circle cx={213 + P.pupilX} cy={174 + P.pupilY} r={3} fill="#FFFFFF" />
                </>
              )}
              {/* Miệng */}
              <path
                d={`M ${180 - mw} ${corner} Q 180 ${mouthTop - 2} ${180 + mw} ${corner} Q 180 ${mouthBottom + 6} ${180 - mw} ${corner} Z`}
                fill={mouth > 0.25 ? '#6B2A14' : accent}
                stroke={line}
                strokeWidth={6}
                strokeLinejoin="round"
              />
              {mouth > 0.25 && <ellipse cx={180} cy={corner + ((mouthBottom + 6 - corner) / 2) * 0.68} rx={mw * 0.45} ry={Math.max(2, ((mouthBottom + 6 - corner) / 2) * 0.28)} fill={accent} />}
            </g>
            {/* Tay (vẽ sau đầu để giơ tay lên che được) */}
            {toPose.prop !== 'laptop' && (
              <>
                {arm(SHOULDER_L, L)}
                {arm(SHOULDER_R, R)}
              </>
            )}
            <HandShape x={L.hx} y={L.hy} angle={L.handAngle} kind={toPose.lHand} line={line} fill={fill} />
            <HandShape x={R.hx} y={R.hy} angle={R.handAngle} kind={toPose.rHand} line={line} fill={fill} />
            {toPose.prop !== 'laptop' && renderProp(toPose.prop, propIn, cur.signText)}
          </g>
        </svg>
      )}
    </div>
  );
};
