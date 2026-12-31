import React from 'react';
import { acting, drawingChanges, mixPair, reaction, swapSquash, samplePose, speechAccent } from '../mascotMotion';
import { spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ActorBeat, CharacterKey, EmotionFx, MouthAngle, RigExpression, RigPose, VisemeName } from './types';
import { CauPuppetRig, CungPuppetRig } from './CungCauRig';

import { defaultPose, MouthLayer, poseAnchor } from './MouthLayer';

import { getLipSyncSpritePath } from './lipPath';
export { getLipSyncSpritePath } from './lipPath';
import { BodyDrawing } from './BodyDrawing';
import { bridgeAt } from './bridge.cjs';
import { gestureAt, GestureArt } from './GestureArt';

const EmotionOverlay: React.FC<{ fx: EmotionFx; frame: number }> = ({ fx, frame }) => {
  if (fx === 'none') return null;

  if (fx === 'aura') {
    const pulse = 1 + Math.sin(frame * 0.55) * 0.08;
    return (
      <svg
        width="140%"
        height="120%"
        viewBox="-200 -220 400 440"
        style={{
          position: 'absolute',
          left: '50%',
          top: '48%',
          transform: `translate(-50%, -50%) scale(${pulse})`,
          zIndex: -1,
          pointerEvents: 'none',
        }}
      >
        <defs>
          <radialGradient id="auraGrad" cx="50%" cy="55%" r="55%">
            <stop offset="0%" stopColor="#FF3D00" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#7C4DFF" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#1A0033" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path
          d="M -140,180 Q -190,40 -120,-80 Q -150,-150 -60,-180 Q 0,-220 65,-175 Q 155,-145 125,-70 Q 190,50 140,180 Z"
          fill="url(#auraGrad)"
          stroke="#111111"
          strokeWidth="6"
          opacity="0.9"
        />
      </svg>
    );
  }

  if (fx === 'sweat') {
    const dropY = (frame * 1.6) % 36;
    return (
      <svg
        width="56"
        height="76"
        viewBox="0 0 68 90"
        style={{
          position: 'absolute',
          top: '6%',
          left: '14%',
          transform: `translateY(${dropY}px)`,
          pointerEvents: 'none',
        }}
      >
        <path
          d="M 34,6 C 34,6 58,42 58,58 C 58,72 47,82 34,82 C 21,82 10,72 10,58 C 10,42 34,6 34,6 Z"
          fill="#4FC3F7"
          stroke="#111111"
          strokeWidth="6"
        />
        <ellipse cx="26" cy="54" rx="5" ry="11" fill="#FFFFFF" opacity="0.85" />
      </svg>
    );
  }

  if (fx === 'shock') {
    const rot = reaction(frame / 30).shake * 7;
    return (
      <svg
        width="120"
        height="95"
        viewBox="0 0 130 110"
        style={{
          position: 'absolute',
          top: '-14%',
          left: '50%',
          transform: `translateX(-50%) rotate(${rot}deg)`,
          pointerEvents: 'none',
        }}
      >
        <polygon
          points="15,85 45,10 62,20 35,92"
          fill="#FFE033"
          stroke="#111111"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <polygon
          points="56,95 96,26 112,40 72,102"
          fill="#FF5252"
          stroke="#111111"
          strokeWidth="6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (fx === 'blush') {
    return (
      <div
        style={{
          position: 'absolute',
          top: '31%',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '48%',
          height: 36,
          display: 'flex',
          justifyContent: 'space-between',
          pointerEvents: 'none',
        }}
      >
        <div style={{ width: 56, height: 28, borderRadius: '50%', background: 'rgba(255,64,129,0.55)', filter: 'blur(4px)' }} />
        <div style={{ width: 56, height: 28, borderRadius: '50%', background: 'rgba(255,64,129,0.55)', filter: 'blur(4px)' }} />
      </div>
    );
  }

  if (fx === 'sparkle') {
    const s = 0.8 + Math.abs(Math.sin(frame * 0.25)) * 0.4;
    return (
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 300 300"
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      >
        <g transform={`translate(36, 48) scale(${s})`}>
          <polygon points="0,-24 6,-6 24,0 6,6 0,24 -6,6 -24,0 -6,-6" fill="#FFE033" stroke="#111111" strokeWidth="4" />
        </g>
        <g transform={`translate(260, 72) scale(${1.3 - s * 0.3})`}>
          <polygon points="0,-18 5,-5 18,0 5,5 0,18 -5,5 -18,0 -5,-5" fill="#FFFFFF" stroke="#111111" strokeWidth="4" />
        </g>
      </svg>
    );
  }

  return null;
};

interface MascotActorProps {
  character: CharacterKey;
  useRig?: boolean;
  speaking?: boolean;
  angle?: MouthAngle;
  overrideSprite?: string;
  desk?: boolean;
  beats?: ActorBeat[];
  emotionFx?: EmotionFx;
  visemeFrames?: VisemeName[];
  height?: number;
  maxWidth?: number;
  flipX?: boolean;
  enterDelay?: number;
  bounce?: boolean;
}

export const MascotActor: React.FC<MascotActorProps> = ({
  character,
  useRig = false,
  speaking = false,
  angle = 'three_quarter',
  overrideSprite,
  desk = false,
  beats,
  emotionFx = 'none',
  visemeFrames,
  height: requestedHeight = 460,
  maxWidth,
  flipX = false,
  enterDelay = 0,
  bounce = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const ordered = [...(beats ?? [])].sort((a, b) => a.atSec - b.atSec);
  const activeBeat = ordered.filter(b => Math.round(b.atSec * fps) <= frame).pop();
  const bridge = bridgeAt(ordered,frame,fps);
  const age = sec - (activeBeat?.atSec ?? 0);
  const accent = speaking ? speechAccent(visemeFrames, frame, fps) : 0;
  // Hide each change of drawing at the lowest point of a quick crouch, then settle.
  const swap = swapSquash(sec, drawingChanges(ordered, overrideSprite));
  const timing = acting(sec, ordered.map(b => b.atSec));
  const response = reaction(age);
  const defaultRigPose: RigPose = bounce ? 'cheer' : speaking ? 'explain' : 'idle';

  const enter = spring({
    frame: frame - enterDelay,
    fps,
    config: { damping: 10, stiffness: 200, mass: 0.8 },
  });

  const [beatScale, beatTilt] = samplePose(sec, [1, 0], ordered.map(b => ({
    at: b.atSec, value: [b.scale || 1, b.tilt ?? 0] as [number, number],
  })), mixPair);
  const activeFx: EmotionFx = activeBeat?.emotionFx || emotionFx;

  const viseme = speaking ? visemeFrames?.[frame] ?? 'rest' : 'rest';

  let height = requestedHeight;
  if (useRig && !bridge && !activeBeat?.gesture && !activeBeat?.sprite && !overrideSprite) {
    const rigExpression: RigExpression = activeBeat?.rigExpression || 'calm';
    const rigPose: RigPose = activeBeat?.rigPose || defaultRigPose;
    const RigComp = character === 'cung' ? CungPuppetRig : CauPuppetRig;
    return (
      <div
        style={{
          position: 'relative',
          height,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          transform: `translateY(${(1 - enter) * 140}px) rotate(${beatTilt}deg) scale(${beatScale})`,
          transformOrigin: 'center bottom',
        }}
      >
        <RigComp
          speaking={speaking}
          viseme={viseme}
          expression={rigExpression}
          pose={rigPose}
          motionKeys={ordered.map(b => ({ at: b.atSec, value: b.rigPose || defaultRigPose }))}
          initialPose={defaultRigPose}
          beatAge={age}
          speech={accent}
          emotionFx={activeFx}
          height={height}
          flipX={flipX}
        />
      </div>
    );
  }

  const source = activeBeat?.sprite || overrideSprite;
  const clip = bridge ? undefined : gestureAt(character,source,activeBeat,age);
  if (clip?.id === 21 && viseme !== 'rest') throw Error('Đặt động tác khuỵu gối vào khoảng nghỉ.');
  const requested = bridge || clip?.file || source;
  if (requested?.startsWith('pose:')) throw Error('Chạy pipeline để nạp hình đã kiểm tra '+requested);
  if (viseme !== 'rest' && (requested?.startsWith('track11/poses/') || (bridge && !poseAnchor(character,bridge)))) {
    throw Error('Dáng trung gian chưa có neo miệng. Đặt vào khoảng nghỉ hoặc chọn dáng có neo.');
  }
  const talking = speaking && Boolean(visemeFrames?.length);
  // Only a desk can hide the lower edge of the bust sheet.
  const bust = desk && !requested;
  const spritePath = bust ? getLipSyncSpritePath(character, angle, viseme)
    : requested && (!talking || poseAnchor(character, requested) || (viseme === 'rest' && (bridge || clip || requested.startsWith('track11/poses/')))) ? requested : defaultPose(character);
  const art = poseAnchor(character, spritePath);
  if (maxWidth && art) height = Math.min(height, maxWidth * art[1] / art[0]);
  if (maxWidth && clip) height = Math.min(height, maxWidth * clip.h / clip.w);
  const anchor = talking && !bust && !clip ? art : undefined;

  // Keep the entire sprite and its registered mouth on the same transform.
  const breath = Math.sin(sec * (character === 'cung' ? 2.55 : 3.12) + (character === 'cung' ? 0 : 1.45));
  const baseSquashY = 1 + 0.007 * breath + 0.016 * accent + timing.squash
    - (bounce ? 0.027 * response.landing : 0);
  // Uniform scale keeps the mouth, cheek and head outline in register.
  const bob = height * (1-baseSquashY) * .45;
  const speakBoost = speaking ? 1.05 : 0.96;
  const organicSway = 0.55 * breath + 0.45 * timing.nod + (flipX ? -1 : 1) * accent * 1.2;
  const jumpY = bounce ? -28 * response.lift : 0;
  const slideY = (1 - enter) * 160;
  const trembleX = activeFx === 'shock' ? response.shake * 5 : 0;

  return (
    <div
      style={{
        position: 'relative',
        height,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        transform: `translate(${trembleX}px, ${slideY + jumpY + bob}px) rotate(${beatTilt + organicSway}deg) scale(${(flipX ? -1 : 1) * speakBoost * beatScale * (1 + 0.045 * swap)}, ${speakBoost * beatScale * (1 - 0.075 * swap)})`,
        transformOrigin: 'center bottom',
        filter: 'drop-shadow(0px 14px 10px rgba(17,17,17,0.28))',
      }}
    >
      <EmotionOverlay fx={activeFx} frame={age * 30} />
      {clip ? <GestureArt clip={clip} height={height} shape={viseme}/> : <BodyDrawing src={spritePath} height={height} maxWidth={art || bust ? undefined : maxWidth}/>}
      {anchor && <MouthLayer character={character} anchor={anchor} height={height}
        src={getLipSyncSpritePath(character, 'front', viseme)} viseme={viseme} />}
    </div>
  );
};
