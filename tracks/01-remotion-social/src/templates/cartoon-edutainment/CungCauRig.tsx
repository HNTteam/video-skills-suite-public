import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { EmotionFx, VisemeName } from './types';

export type RigExpression = 'calm' | 'smug' | 'shock' | 'starry' | 'dizzy' | 'happy' | 'tired';
export type RigPose = 'idle' | 'explain' | 'point' | 'coffee' | 'panic' | 'cheer' | 'thinking';

interface RigProps {
  speaking?: boolean;
  viseme?: VisemeName;
  expression?: RigExpression;
  pose?: RigPose;
  emotionFx?: EmotionFx;
  height?: number;
  flipX?: boolean;
}

const INK = '#111111';

/** Natural automatic eye-blink every ~88 frames (3s) for 4 frames */
function useBlink(offset = 0): boolean {
  const frame = useCurrentFrame();
  const cycle = (frame + offset) % 92;
  return cycle >= 86 && cycle <= 89;
}

/** Smoothly animated cartoon mouth for Na (single blue-white seam, no sharp teeth per V3.1 spec!) */
const CungMouth: React.FC<{ viseme: VisemeName; expression: RigExpression }> = ({ viseme, expression }) => {
  if (viseme === 'a' || expression === 'shock') {
    return (
      <g>
        <path
          d="M 136,162 Q 192,158 244,166 C 240,198 206,208 176,204 C 150,200 138,186 136,162 Z"
          fill="#6B1B24"
          stroke={INK}
          strokeWidth="5.5"
          strokeLinejoin="round"
        />
        <ellipse cx="192" cy="194" rx="22" ry="9" fill="#E87A82" />
      </g>
    );
  }
  if (viseme === 'ou') {
    return (
      <g>
        <ellipse cx="196" cy="176" rx="20" ry="18" fill="#6B1B24" stroke={INK} strokeWidth="5.5" />
        <ellipse cx="196" cy="184" rx="11" ry="6" fill="#E87A82" />
      </g>
    );
  }
  if (viseme === 'ei') {
    return (
      <path
        d="M 142,166 Q 194,162 242,168 C 238,184 206,188 176,186 C 154,184 144,178 142,166 Z"
        fill="#6B1B24"
        stroke={INK}
        strokeWidth="5.5"
        strokeLinejoin="round"
      />
    );
  }
  if (viseme === 'small') {
    return (
      <path
        d="M 150,166 Q 194,164 236,168 C 232,178 206,180 178,179 C 160,178 152,174 150,166 Z"
        fill="#6B1B24"
        stroke={INK}
        strokeWidth="5"
        strokeLinejoin="round"
      />
    );
  }
  if (viseme === 'mbp') {
    return <path d="M 134,168 Q 192,174 246,166" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />;
  }
  if (expression === 'smug' || expression === 'happy') {
    return <path d="M 134,166 Q 198,178 248,154" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />;
  }
  if (expression === 'tired') {
    return <path d="M 140,176 Q 192,160 242,174" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />;
  }
  // Rest: clean single blue-white seam
  return <path d="M 132,166 Q 192,174 248,162" fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />;
};

/** Head-parented cartoon emotion FX — ALWAYS anchored cleanly to the character's own head! */
const HeadAttachedFx: React.FC<{ fx: EmotionFx; frame: number; cx?: number; cy?: number }> = ({
  fx,
  frame,
  cx = 175,
  cy = 48,
}) => {
  if (fx === 'sweat') {
    const dy = (frame * 1.4) % 22;
    return (
      <g transform={`translate(${cx - 88}, ${cy + 28 + dy})`}>
        <path
          d="M 14,0 C 14,0 26,18 26,26 C 26,34 21,40 14,40 C 7,40 2,34 2,26 C 2,18 14,0 14,0 Z"
          fill="#4FC3F7"
          stroke={INK}
          strokeWidth="4.5"
        />
        <ellipse cx="10" cy="24" rx="2.5" ry="6" fill="#FFFFFF" opacity="0.85" />
      </g>
    );
  }
  if (fx === 'shock') {
    const rot = Math.sin(frame * 1.8) * 6;
    return (
      <g transform={`translate(${cx}, ${cy - 34}) rotate(${rot})`}>
        <polygon points="-28,16 -42,-36 -24,-30 -14,16" fill="#FF5252" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <polygon points="8,16 18,-38 36,-32 22,16" fill="#FFE033" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      </g>
    );
  }
  if (fx === 'sparkle') {
    const s = 0.75 + Math.abs(Math.sin(frame * 0.25)) * 0.4;
    return (
      <g>
        <g transform={`translate(${cx - 95}, ${cy - 10}) scale(${s})`}>
          <polygon points="0,-18 5,-5 18,0 5,5 0,18 -5,5 -18,0 -5,-5" fill="#FFE033" stroke={INK} strokeWidth="3.5" />
        </g>
        <g transform={`translate(${cx + 95}, ${cy - 22}) scale(${1.3 - s * 0.3})`}>
          <polygon points="0,-14 4,-4 14,0 4,4 0,14 -4,4 -14,0 -4,-4" fill="#FFFFFF" stroke={INK} strokeWidth="3.5" />
        </g>
      </g>
    );
  }
  return null;
};

/** TRUE ARTICULATED 2D PUPPET RIG: CUNG (Adult Blue Whale Mascot) */
export const CungPuppetRig: React.FC<RigProps> = ({
  speaking = false,
  viseme = 'rest',
  expression = 'calm',
  pose = 'idle',
  emotionFx = 'none',
  height = 560,
  flipX = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const blink = useBlink(0);

  // Continuous 30fps organic life: breathing, speech head-nod, arm gesture articulation
  const breath = Math.sin(frame * 0.14);
  const speakNod = speaking ? Math.sin(frame * 0.55) * 3.8 : breath * 1.2;
  const bodyBobY = pose === 'cheer' ? -Math.abs(Math.sin(frame * 0.28)) * 24 : breath * 3.5;
  const squashY = speaking ? 1 + Math.sin(frame * 0.55) * 0.022 : 1 + breath * 0.01;
  const stretchX = 1 / Math.sqrt(squashY);

  // Smooth spring arm angles per pose
  const armWave = Math.sin(frame * 0.22) * 8;
  const rightArmDeg =
    pose === 'point'
      ? -68 + Math.sin(frame * 0.35) * 5
      : pose === 'explain'
        ? -42 + armWave
        : pose === 'cheer'
          ? -132 + Math.sin(frame * 0.35) * 10
          : pose === 'coffee'
            ? -86 + Math.sin(frame * 0.14) * 3
            : pose === 'thinking'
              ? -112 + Math.sin(frame * 0.15) * 2
              : 10 + breath * 3;

  const leftArmDeg =
    pose === 'cheer'
      ? 132 - Math.sin(frame * 0.35) * 10
      : pose === 'explain'
        ? 36 - armWave * 0.7
        : pose === 'panic'
          ? 122 + Math.sin(frame * 0.7) * 8
          : -10 - breath * 3;

  const shockTremble = emotionFx === 'shock' ? Math.sin(frame * 4.2) * 4 : 0;
  const w = (360 / 480) * height;

  return (
    <svg
      width={w}
      height={height}
      viewBox="0 0 360 480"
      style={{
        overflow: 'visible',
        transform: `translate(${shockTremble}px, ${bodyBobY}px) scaleX(${(flipX ? -1 : 1) * stretchX}) scaleY(${squashY})`,
        transformOrigin: 'center bottom',
        filter: 'drop-shadow(0px 10px 6px rgba(17,17,17,0.22))',
      }}
    >
      {/* LEGS & SNEAKERS (Khaki pants + cream sneakers) */}
      <g>
        {/* Left leg */}
        <path
          d="M 118,348 L 116,424 L 170,424 L 174,368 Z"
          fill="#CEAD82"
          stroke={INK}
          strokeWidth="6.5"
          strokeLinejoin="round"
        />
        {/* Right leg */}
        <path
          d="M 186,368 L 190,424 L 244,424 L 242,348 Z"
          fill="#CEAD82"
          stroke={INK}
          strokeWidth="6.5"
          strokeLinejoin="round"
        />
        {/* Waist/hip */}
        <path
          d="M 114,344 L 246,344 L 244,376 L 116,376 Z"
          fill="#CEAD82"
          stroke={INK}
          strokeWidth="6.5"
          strokeLinejoin="round"
        />
        {/* Left Sneaker */}
        <path
          d="M 96,442 C 96,422 122,416 168,420 L 172,448 C 148,454 102,454 96,442 Z"
          fill="#F5EAD6"
          stroke={INK}
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <path d="M 98,442 Q 134,450 170,444" fill="none" stroke={INK} strokeWidth="4" />
        {/* Right Sneaker */}
        <path
          d="M 190,420 C 236,416 264,422 264,442 C 258,454 212,454 188,448 Z"
          fill="#F5EAD6"
          stroke={INK}
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <path d="M 190,444 Q 226,450 262,442" fill="none" stroke={INK} strokeWidth="4" />
      </g>

      {/* BACK ARM (Left flipper arm — articulated at shoulder!) */}
      <g transform={`translate(96, 250) rotate(${leftArmDeg})`}>
        {/* Rolled cream sleeve */}
        <path
          d="M -18,-8 C -36,12 -40,42 -28,62 L 6,54 L 12,4 Z"
          fill="#F5E9CE"
          stroke={INK}
          strokeWidth="6"
          strokeLinejoin="round"
        />
        {/* Blue whale flipper forearm + hand */}
        <path
          d="M -26,56 C -34,88 -26,118 -6,120 C 12,122 18,98 12,56 Z"
          fill="#357BB8"
          stroke={INK}
          strokeWidth="6"
          strokeLinejoin="round"
        />
      </g>

      {/* TORSO: Forest-green V-neck sweater vest over cream shirt */}
      <g>
        <path
          d="M 92,226 C 84,274 90,330 108,354 L 252,354 C 270,330 276,274 268,226 C 238,208 122,208 92,226 Z"
          fill="#256343"
          stroke={INK}
          strokeWidth="6.5"
          strokeLinejoin="round"
        />
        {/* Ribbed bottom hem */}
        <path
          d="M 104,336 L 256,336 L 252,354 L 108,354 Z"
          fill="#1B4D33"
          stroke={INK}
          strokeWidth="5.5"
          strokeLinejoin="round"
        />
        {/* Cream V-neck collar */}
        <polygon
          points="132,218 180,268 228,218"
          fill="#F5E9CE"
          stroke={INK}
          strokeWidth="5.5"
          strokeLinejoin="round"
        />
      </g>

      {/* ARTICULATED HEAD GROUP (Pivots smoothly at neck with speech!) */}
      <g transform={`translate(180, 212) rotate(${speakNod}) translate(-180, -212)`}>
        {/* Dorsal fin on back of head */}
        <path
          d="M 102,126 C 64,126 52,144 48,158 C 68,166 90,164 106,154 Z"
          fill="#357BB8"
          stroke={INK}
          strokeWidth="6"
          strokeLinejoin="round"
        />

        {/* Blue rounded whale head */}
        <path
          d="M 96,154 C 94,86 138,54 190,56 C 244,58 272,96 266,158 C 260,206 226,232 178,232 C 132,232 98,204 96,154 Z"
          fill="#3D85C6"
          stroke={INK}
          strokeWidth="7"
          strokeLinejoin="round"
        />
        {/* Subtle highlight on forehead */}
        <path d="M 134,76 Q 178,62 222,78" fill="none" stroke="#6FB1E8" strokeWidth="8" strokeLinecap="round" opacity="0.7" />

        {/* White pleated rorqual throat */}
        <path
          d="M 122,166 Q 190,174 262,158 C 256,204 224,230 178,230 C 138,230 116,202 122,166 Z"
          fill="#F7F8FA"
          stroke={INK}
          strokeWidth="5.5"
          strokeLinejoin="round"
        />
        {/* Vertical throat pleats */}
        <path d="M 148,176 L 154,222 M 170,178 L 174,226 M 194,176 L 194,224 M 216,174 L 212,218 M 236,170 L 228,208" stroke="#CBD2DC" strokeWidth="3.5" strokeLinecap="round" />

        {/* EYES (Auto-blinking + Expression-driven) */}
        {blink ? (
          <g>
            <path d="M 152,126 Q 172,132 190,124" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
            <path d="M 222,124 Q 238,130 250,124" fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
          </g>
        ) : expression === 'shock' ? (
          <g>
            <ellipse cx="172" cy="122" rx="18" ry="20" fill="#FFFFFF" stroke={INK} strokeWidth="5.5" />
            <circle cx="176" cy="122" r="5" fill={INK} />
            <ellipse cx="234" cy="122" rx="14" ry="18" fill="#FFFFFF" stroke={INK} strokeWidth="5.5" />
            <circle cx="236" cy="122" r="4.5" fill={INK} />
            <path d="M 150,94 Q 172,84 192,94" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          </g>
        ) : expression === 'smug' ? (
          <g>
            <ellipse cx="172" cy="124" rx="17" ry="14" fill="#FFFFFF" stroke={INK} strokeWidth="5.5" />
            <circle cx="176" cy="125" r="6" fill={INK} />
            <path d="M 150,115 L 194,120" stroke={INK} strokeWidth="6.5" strokeLinecap="round" />
            <path d="M 152,98 Q 174,88 192,100" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
            <path d="M 222,122 Q 238,116 250,122" fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
          </g>
        ) : (
          <g>
            <ellipse cx="172" cy="124" rx="17" ry="16" fill="#FFFFFF" stroke={INK} strokeWidth="5.5" />
            <circle cx="176" cy="125" r="6.5" fill={INK} />
            <circle cx="178" cy="121" r="2.5" fill="#FFFFFF" />
            {/* Calm half-lidded upper lid */}
            <path d="M 152,114 Q 172,110 192,116" fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
            <path d="M 154,98 Q 174,92 190,98" fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
            <ellipse cx="234" cy="124" rx="12" ry="14" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
            <circle cx="236" cy="125" r="5" fill={INK} />
          </g>
        )}

        {/* LIVE 6-VISEME LIP-SYNC MOUTH */}
        <CungMouth viseme={viseme} expression={expression} />

        {/* Head-attached Emotion FX */}
        <HeadAttachedFx fx={emotionFx} frame={frame} cx={180} cy={56} />
      </g>

      {/* FRONT ARM (Right arm with SIGNATURE GOLD WATCH — articulated smoothly!) */}
      <g transform={`translate(254, 248) rotate(${rightArmDeg})`}>
        {/* Rolled cream sleeve */}
        <path
          d="M -12,4 L 18,-8 C 36,12 40,42 28,62 L -6,54 Z"
          fill="#F5E9CE"
          stroke={INK}
          strokeWidth="6"
          strokeLinejoin="round"
        />
        {/* Blue whale forearm + hand */}
        <path
          d="M -10,56 C -14,96 -6,120 12,120 C 30,118 36,88 26,56 Z"
          fill="#3D85C6"
          stroke={INK}
          strokeWidth="6"
          strokeLinejoin="round"
        />
        {/* Signature Gold Watch on Right Wrist */}
        <rect x="-12" y="76" width="42" height="14" rx="4" fill="#7D4A24" stroke={INK} strokeWidth="4" />
        <circle cx="10" cy="83" r="11" fill="#F4C542" stroke={INK} strokeWidth="4" />
        <circle cx="10" cy="83" r="6" fill="#FFFDF5" />

        {/* Optional Coffee Mug when pose === 'coffee' */}
        {pose === 'coffee' && (
          <g transform="translate(8, 108) rotate(86)">
            <rect x="-24" y="-28" width="48" height="54" rx="10" fill="#F5E6C8" stroke={INK} strokeWidth="5.5" />
            <path d="M 24,-14 C 42,-14 42,14 24,14" fill="none" stroke={INK} strokeWidth="6" />
            <ellipse cx="0" cy="-22" rx="18" ry="6" fill="#5D3A1A" />
          </g>
        )}
      </g>
    </svg>
  );
};

/** TRUE ARTICULATED 2D PUPPET RIG: CAU (Youthful Blue Shark Mascot with Wagging Tail & Goggles) */
export const CauPuppetRig: React.FC<RigProps> = ({
  speaking = false,
  viseme = 'rest',
  expression = 'calm',
  pose = 'idle',
  emotionFx = 'none',
  height = 500,
  flipX = false,
}) => {
  const frame = useCurrentFrame();
  const blink = useBlink(34);

  const breath = Math.sin(frame * 0.18);
  const speakNod = speaking ? Math.sin(frame * 0.62) * 4.5 : breath * 1.5;
  const tailWag = Math.sin(frame * 0.34) * 14; // Continuous playful shark tail wag!
  const bodyBobY = pose === 'cheer' ? -Math.abs(Math.sin(frame * 0.3)) * 28 : breath * 4;
  const squashY = speaking ? 1 + Math.sin(frame * 0.62) * 0.028 : 1 + breath * 0.012;
  const stretchX = 1 / Math.sqrt(squashY);

  const leftArmDeg =
    pose === 'panic'
      ? 142 + Math.sin(frame * 0.85) * 9
      : pose === 'cheer'
        ? 138 - Math.sin(frame * 0.38) * 12
        : pose === 'point'
          ? 28
          : -14 - breath * 4;

  const rightArmDeg =
    pose === 'panic'
      ? -142 - Math.sin(frame * 0.85) * 9
      : pose === 'cheer'
        ? -138 + Math.sin(frame * 0.38) * 12
        : pose === 'point'
          ? -75 + Math.sin(frame * 0.4) * 6
          : pose === 'explain'
            ? -48 + Math.sin(frame * 0.25) * 10
            : 14 + breath * 4;

  const shockTremble = emotionFx === 'shock' || pose === 'panic' ? Math.sin(frame * 4.6) * 4.5 : 0;
  const w = (360 / 460) * height;

  return (
    <svg
      width={w}
      height={height}
      viewBox="0 0 360 460"
      style={{
        overflow: 'visible',
        transform: `translate(${shockTremble}px, ${bodyBobY}px) scaleX(${(flipX ? -1 : 1) * stretchX}) scaleY(${squashY})`,
        transformOrigin: 'center bottom',
        filter: 'drop-shadow(0px 10px 6px rgba(17,17,17,0.22))',
      }}
    >
      {/* WAGGING FORKED SHARK TAIL (Continuous 30fps secondary motion!) */}
      <g transform={`translate(110, 326) rotate(${tailWag})`}>
        <path
          d="M 10,0 C -26,4 -56,-12 -74,-34 C -58,0 -52,14 -68,38 C -42,26 -14,22 12,18 Z"
          fill="#357BB8"
          stroke={INK}
          strokeWidth="6"
          strokeLinejoin="round"
        />
      </g>

      {/* LEGS & SNEAKERS (Navy trousers + cream sneakers) */}
      <g>
        <path d="M 124,332 L 122,404 L 166,404 L 172,354 Z" fill="#223654" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <path d="M 188,354 L 194,404 L 238,404 L 236,332 Z" fill="#223654" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <path d="M 122,328 L 238,328 L 236,358 L 124,358 Z" fill="#223654" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        {/* Sneakers */}
        <path d="M 104,424 C 104,406 128,400 168,404 L 170,428 C 148,434 110,434 104,424 Z" fill="#F5EAD6" stroke={INK} strokeWidth="5.5" strokeLinejoin="round" />
        <path d="M 192,404 C 232,400 256,406 256,424 C 250,434 212,434 190,428 Z" fill="#F5EAD6" stroke={INK} strokeWidth="5.5" strokeLinejoin="round" />
      </g>

      {/* BACK ARM (Left navy bomber sleeve) */}
      <g transform={`translate(114, 240) rotate(${leftArmDeg})`}>
        <path d="M -14,-6 C -30,16 -32,58 -18,86 L 8,80 L 12,6 Z" fill="#263E63" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <circle cx="-4" cy="96" r="18" fill="#F5EAD6" stroke={INK} strokeWidth="5.5" />
      </g>

      {/* TORSO: Cream hoodie under navy bomber with 2 orange dashes */}
      <g>
        <path
          d="M 108,224 C 102,266 106,314 120,336 L 240,336 C 254,314 258,266 252,224 C 224,208 136,208 108,224 Z"
          fill="#263E63"
          stroke={INK}
          strokeWidth="6.5"
          strokeLinejoin="round"
        />
        {/* Cream hoodie center */}
        <rect x="150" y="216" width="60" height="118" rx="10" fill="#F5EAD6" stroke={INK} strokeWidth="5.5" />
        {/* Hoodie drawstrings */}
        <line x1="168" y1="226" x2="168" y2="274" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
        <line x1="192" y1="226" x2="192" y2="274" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
        {/* Signature 2 Orange Dashes */}
        <rect x="218" y="256" width="22" height="8" rx="3" fill="#FF8F00" stroke={INK} strokeWidth="3" />
        <rect x="218" y="270" width="22" height="8" rx="3" fill="#FF8F00" stroke={INK} strokeWidth="3" />
      </g>

      {/* ARTICULATED SHARK HEAD GROUP */}
      <g transform={`translate(180, 206) rotate(${speakNod}) translate(-180, -206)`}>
        {/* Rear dorsal fin */}
        <path d="M 106,120 C 70,114 58,134 56,154 C 78,162 96,158 112,146 Z" fill="#357BB8" stroke={INK} strokeWidth="6" strokeLinejoin="round" />

        {/* Pointed Blue Shark Head */}
        <path
          d="M 104,148 C 104,88 144,58 192,62 C 234,66 266,102 284,132 C 266,154 252,196 226,214 C 194,226 144,222 118,196 C 106,184 104,166 104,148 Z"
          fill="#3D85C6"
          stroke={INK}
          strokeWidth="6.5"
          strokeLinejoin="round"
        />
        {/* Smooth cream lower muzzle */}
        <path
          d="M 116,162 Q 196,166 278,136 C 264,164 248,198 224,212 C 192,224 146,220 120,196 Z"
          fill="#F7EFE0"
          stroke={INK}
          strokeWidth="5.5"
          strokeLinejoin="round"
        />

        {/* Signature Black Goggles on Top of Head */}
        <g transform="translate(152, 46) rotate(-6)">
          <rect x="0" y="0" width="44" height="32" rx="10" fill="#222222" stroke={INK} strokeWidth="5.5" />
          <rect x="7" y="6" width="30" height="20" rx="6" fill="#E3F2FD" />
          <rect x="48" y="0" width="44" height="32" rx="10" fill="#222222" stroke={INK} strokeWidth="5.5" />
          <rect x="55" y="6" width="30" height="20" rx="6" fill="#E3F2FD" />
          <line x1="42" y1="14" x2="50" y2="14" stroke={INK} strokeWidth="6" />
        </g>

        {/* EXPRESSIVE SHARK EYES (Auto-blink + Starry / Dizzy / Shock) */}
        {blink ? (
          <g>
            <path d="M 164,122 Q 182,128 198,122" fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
            <path d="M 222,120 Q 236,126 248,120" fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
          </g>
        ) : expression === 'starry' ? (
          <g>
            <ellipse cx="180" cy="122" rx="19" ry="21" fill="#FFFFFF" stroke={INK} strokeWidth="5.5" />
            <polygon points="180,106 184,117 195,121 184,125 180,136 176,125 165,121 176,117" fill="#FFD600" stroke={INK} strokeWidth="3" />
            <ellipse cx="232" cy="120" rx="15" ry="18" fill="#FFFFFF" stroke={INK} strokeWidth="5.5" />
            <polygon points="232,107 235,116 244,120 235,124 232,133 229,124 220,120 229,116" fill="#FFD600" stroke={INK} strokeWidth="3" />
          </g>
        ) : expression === 'dizzy' ? (
          <g>
            <ellipse cx="180" cy="122" rx="18" ry="19" fill="#FFFFFF" stroke={INK} strokeWidth="5.5" />
            <path d="M 180,122 m -8,0 a 8,8 0 1,0 16,0 a 5,5 0 1,0 -10,0" fill="none" stroke={INK} strokeWidth="4" />
            <ellipse cx="232" cy="120" rx="14" ry="17" fill="#FFFFFF" stroke={INK} strokeWidth="5.5" />
            <path d="M 232,120 m -6,0 a 6,6 0 1,0 12,0 a 3,3 0 1,0 -6,0" fill="none" stroke={INK} strokeWidth="4" />
          </g>
        ) : expression === 'shock' ? (
          <g>
            <ellipse cx="180" cy="120" rx="20" ry="22" fill="#FFFFFF" stroke={INK} strokeWidth="5.5" />
            <circle cx="184" cy="120" r="5" fill={INK} />
            <ellipse cx="232" cy="118" rx="16" ry="19" fill="#FFFFFF" stroke={INK} strokeWidth="5.5" />
            <circle cx="234" cy="118" r="4.5" fill={INK} />
          </g>
        ) : (
          <g>
            <ellipse cx="180" cy="122" rx="17" ry="19" fill="#FFFFFF" stroke={INK} strokeWidth="5.5" />
            <circle cx="184" cy="122" r="7" fill={INK} />
            <circle cx="187" cy="118" r="2.5" fill="#FFFFFF" />
            <ellipse cx="232" cy="120" rx="13" ry="16" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
            <circle cx="234" cy="120" r="5.5" fill={INK} />
            <circle cx="236" cy="116" r="2" fill="#FFFFFF" />
          </g>
        )}

        {/* LIVE 6-VISEME SHARK MOUTH */}
        {viseme === 'a' || expression === 'shock' ? (
          <g>
            <path d="M 164,174 Q 204,166 238,176 C 234,204 204,210 180,204 C 166,200 162,188 164,174 Z" fill="#6B1B24" stroke={INK} strokeWidth="5" />
            <ellipse cx="202" cy="198" rx="16" ry="7" fill="#E87A82" />
          </g>
        ) : viseme === 'ou' ? (
          <ellipse cx="202" cy="184" rx="15" ry="14" fill="#6B1B24" stroke={INK} strokeWidth="5" />
        ) : viseme === 'ei' || viseme === 'small' ? (
          <path d="M 168,176 Q 204,172 234,178 C 230,190 202,192 174,188 Z" fill="#6B1B24" stroke={INK} strokeWidth="4.5" />
        ) : expression === 'starry' || expression === 'happy' ? (
          <path d="M 164,176 Q 204,206 240,174 Q 204,184 164,176 Z" fill="#FFFFFF" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        ) : (
          <path d="M 172,182 Q 204,190 232,178" fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
        )}

        {/* Head-attached Emotion FX */}
        <HeadAttachedFx fx={emotionFx} frame={frame} cx={190} cy={52} />
      </g>

      {/* FRONT ARM (Right navy bomber sleeve) */}
      <g transform={`translate(242, 240) rotate(${rightArmDeg})`}>
        <path d="M -12,6 L 14,-6 C 30,16 32,58 18,86 L -8,80 Z" fill="#263E63" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <circle cx="4" cy="96" r="18" fill="#F5EAD6" stroke={INK} strokeWidth="5.5" />
      </g>
    </svg>
  );
};
