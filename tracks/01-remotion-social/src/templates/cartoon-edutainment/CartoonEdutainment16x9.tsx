import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Loop,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { CartoonEpisodeProps, CartoonScene } from './types';
import { bgmGain, buildBgmBlocks } from './bgmBlocks';
import { buildSfxCues } from './sfxCues';
import { actionTravel } from '../mascotMotion';
import { BodyDrawing } from './BodyDrawing';
import { MascotActor } from './MascotActor';
import {
  CalloutBadge,
  CartoonBg,
  ComicSpeedlines,
  ComicStrokeTitle,
  DialogueCaptionBar,
  KaraokeSubtitle,
  ThoughtBubble,
  VideoVfxOverlay,
  WhipPanOverlay,
} from './CartoonPrimitives';
import { FONT } from '../trading-chart/theme';
import { ensureFonts } from '../trading-chart/fonts';

ensureFonts();

export function getCartoonTotalFrames(props: CartoonEpisodeProps): number {
  const fps = props.fps || 30;
  const total = props.scenes.reduce((acc, s) => acc + Math.max(15, Math.round(s.durationSec * fps)), 0);
  return Math.max(30, total);
}

const SceneCaption: React.FC<{ scene: CartoonScene; dur: number }> = ({ scene, dur }) => {
  const caption = scene.caption || scene.words?.map(w => w.word).join(' ');
  if (!caption) return null;
  const speaker = scene.speaker || (scene.kind === 'closeup_punch' ? 'cau' : 'cung');
  if (scene.captionStyle === 'box') {
    return <DialogueCaptionBar speaker={speaker} text={caption} />;
  }
  return <KaraokeSubtitle timings={scene.words} speaker={speaker} text={caption} durationInFrames={dur} />;
};

// 9:16: captions sit on the 450 px safe line, so shoes and desk start above two caption lines.
const FEET = 655;
const LIFT = 190;
const StageBg: React.FC<{ lift: boolean; children: React.ReactNode }> = ({ lift, children }) => (
  <div style={{ position: 'absolute', left: 0, right: 0, top: lift ? -LIFT : 0, bottom: 0 }}>{children}</div>
);

const ForegroundDesk: React.FC<{ isVertical: boolean }> = ({ isVertical }) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      height: isVertical ? 690 : 210,
      zIndex: 16,
      pointerEvents: 'none',
    }}
  >
    <svg
      width="100%"
      height="100%"
      viewBox={isVertical ? '0 0 1080 690' : '0 0 1920 210'}
      preserveAspectRatio="none"
    >
      {/* Top wooden tabletop surface */}
      <rect
        x="-12"
        y="8"
        width={isVertical ? 1104 : 1944}
        height={isVertical ? 66 : 48}
        fill="#D69A5E"
        stroke="#111111"
        strokeWidth="10"
      />
      {/* Desk front body (covers bottom safe zone cleanly) */}
      <rect
        x="-12"
        y={isVertical ? 70 : 52}
        width={isVertical ? 1104 : 1944}
        height={isVertical ? 630 : 170}
        fill="#9C6032"
        stroke="#111111"
        strokeWidth="10"
      />
      {/* Front trim highlight */}
      <rect
        x="-12"
        y={isVertical ? 75 : 57}
        width={isVertical ? 1104 : 1944}
        height="16"
        fill="#7E4A24"
      />
    </svg>
  </div>
);

const DialogueTwoShotScene: React.FC<{ scene: CartoonScene; dur: number }> = ({ scene, dur }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;
  const speaker = scene.speaker || 'cung';

  // Default to 'full_body' (FULL-BODY FIRST standard); only use 'desk' when explicitly requested
  const framing = scene.framing || 'full_body';
  const isDesk = framing === 'desk';

  // Keep camera pan gently bounded so NEITHER Na nor Mit ever gets cropped off left/right screen edges!
  let camX = 0;
  const pan = Math.min(isVertical ? 18 : 48, Math.max(0, Math.floor(width * 0.02) - 2));
  let camScale = interpolate(frame, [0, dur], [1.0, 1.04], { extrapolateRight: 'clamp' });
  if (scene.cameraPan === 'left_to_right') {
    camScale = 1.04;
    camX = interpolate(frame, [0, dur], [pan, -pan], {
      easing: Easing.inOut(Easing.cubic),
      extrapolateRight: 'clamp',
    });
  } else if (scene.cameraPan === 'right_to_left') {
    camScale = 1.04;
    camX = interpolate(frame, [0, dur], [-pan, pan], {
      easing: Easing.inOut(Easing.cubic),
      extrapolateRight: 'clamp',
    });
  }

  // Optional 1-second Insert Shot (cuts right onto prop with speedlines + flash, then snaps back!)
  const ins = scene.insertProp;
  const sec = frame / fps;
  const inInsert = Boolean(ins && sec >= ins.startSec && sec < ins.startSec + ins.durationSec);
  const insertLocalF = ins ? frame - Math.round(ins.startSec * fps) : 0;

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          transform: `translateX(${camX}px) scale(${camScale})`,
          transformOrigin: '50% 55%',
        }}
      >
        <StageBg lift={isVertical && !isDesk}><CartoonBg bgImage={scene.bgImage} preset={scene.bgPreset || 'studio'} blur={scene.bgBlur ?? 3.5} /></StageBg>

        {/* CUNG on Left — safely inside 9:16 margins with clean breathing room from Mit */}
        <div
          style={{
            position: 'absolute',
            left: isVertical ? (isDesk ? 16 : 72) : 180,
            bottom: isDesk ? (isVertical ? 565 : 115) : isVertical ? FEET : 140,
            zIndex: speaker === 'cung' ? 12 : 10,
          }}
        >
          <MascotActor
            character="cung"
            useRig={scene.useRig}
            enterDelay={scene.actorEnter === 'none' ? -90 : 0}
            speaking={speaker === 'cung'}
            angle={scene.cungAngle || 'three_quarter'}
            maxWidth={isVertical && !isDesk ? 394 : undefined}
            desk={isDesk}
            overrideSprite={scene.useRig ? undefined : scene.cungSprite}
            beats={scene.cungBeats}
            emotionFx={speaker === 'cung' ? scene.emotionFx : 'none'}
            visemeFrames={speaker === 'cung' ? scene.visemeFrames : undefined}
            height={isVertical ? (isDesk ? 485 : 510) : 580}
          />
        </div>

        {/* CAU on Right — safely inside 9:16 margins, no overlap with Na */}
        <div
          style={{
            position: 'absolute',
            right: isVertical ? (isDesk ? 16 : 72) : 190,
            bottom: isDesk ? (isVertical ? 565 : 115) : isVertical ? FEET : 140,
            zIndex: speaker === 'cau' ? 12 : 10,
          }}
        >
          <MascotActor
            character="cau"
            useRig={scene.useRig}
            enterDelay={scene.actorEnter === 'none' ? -90 : 0}
            speaking={speaker === 'cau'}
            angle={scene.cauAngle || 'three_quarter'}
            maxWidth={isVertical && !isDesk ? 394 : undefined}
            desk={isDesk}
            overrideSprite={scene.useRig ? undefined : scene.cauSprite}
            beats={scene.cauBeats}
            emotionFx={speaker === 'cau' ? scene.emotionFx : 'none'}
            visemeFrames={speaker === 'cau' ? scene.visemeFrames : undefined}
            height={isVertical ? (isDesk ? 450 : 470) : 520}
            flipX
          />
        </div>

        {/* Foreground Studio Desk hides the bottom cut edge of bust sprites cleanly! */}
        {isDesk && <ForegroundDesk isVertical={isVertical} />}
      </AbsoluteFill>

      {scene.thoughtBubble && !inInsert && <ThoughtBubble spec={scene.thoughtBubble} />}

      {/* 1s Insert Shot Cut onto Prop (classic Bo va Gau cutaway) */}
      {inInsert && ins && (
        <AbsoluteFill style={{ zIndex: 25 }}>
          <ComicSpeedlines bg="#F59E0B" rayColor="#FFF59D" />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              paddingBottom: isVertical ? 140 : 40,
              gap: 24,
            }}
          >
            <Img
              src={staticFile(ins.image)}
              style={{
                height: isVertical ? 560 : 460,
                width: 'auto',
                objectFit: 'contain',
                transform: `scale(${spring({ frame: insertLocalF, fps, config: { damping: 9, stiffness: 250 } })}) rotate(${Math.sin(insertLocalF * 0.4) * 5}deg)`,
                filter: 'drop-shadow(0px 16px 0px rgba(17,17,17,0.35))',
              }}
            />
            {ins.label && <ComicStrokeTitle text={ins.label} color="#FFFFFF" fontSize={68} delay={0} />}
          </div>
          {insertLocalF < 3 && (
            <AbsoluteFill style={{ backgroundColor: '#FFFFFF', opacity: interpolate(insertLocalF, [0, 3], [0.85, 0]) }} />
          )}
        </AbsoluteFill>
      )}

      <SceneCaption scene={scene} dur={dur} />
      {scene.transitionOut === 'whip_pan' && <WhipPanOverlay durationInFrames={dur} />}
    </AbsoluteFill>
  );
};

const CloseUpPunchScene: React.FC<{ scene: CartoonScene; dur: number }> = ({ scene, dur }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;
  const speaker = scene.speaker || 'cau';
  const punch = spring({ frame, fps, config: { damping: 8, stiffness: 260 } });
  const shakeX = frame < 12 ? Math.sin(frame * 3.4) * (12 - frame) * 1.6 : 0;
  const flash = frame < 3 ? interpolate(frame, [0, 3], [0.8, 0]) : 0;

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translateX(${shakeX}px)` }}>
        {scene.bgPreset === 'aura_dark' ? (
          <ComicSpeedlines bg="#261047" rayColor="#FF6D00" />
        ) : (
          <ComicSpeedlines bg={speaker === 'cung' ? '#1E5631' : '#1D4E89'} rayColor="#FFE066" />
        )}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            // Keep shoes above karaoke and leave room for the punch overshoot.
            bottom: isVertical ? FEET : 190,
            transform: `translateX(-50%) scale(${interpolate(punch, [0, 1], [0.72, 1.04])})`,
            transformOrigin: 'center bottom',
          }}
        >
          <MascotActor
            character={speaker}
            useRig={scene.useRig}
            speaking
            angle={speaker === 'cung' ? scene.cungAngle || 'three_quarter' : scene.cauAngle || 'three_quarter'}
            overrideSprite={scene.useRig ? undefined : speaker === 'cung' ? scene.cungSprite : scene.cauSprite}
            beats={speaker === 'cung' ? scene.cungBeats : scene.cauBeats}
            emotionFx={scene.emotionFx || 'shock'}
            visemeFrames={scene.visemeFrames}
            maxWidth={isVertical ? 802 : 1260}
            height={isVertical ? 900 : 650}
          />
        </div>
      </AbsoluteFill>

      {scene.headline && (
        <div style={{ position: 'absolute', top: isVertical ? 225 : 44, left: 24, right: 24 }}>
          <ComicStrokeTitle text={scene.headline} color="#FFE033" fontSize={isVertical ? 88 : 78} delay={2} />
        </div>
      )}
      <SceneCaption scene={scene} dur={dur} />
      {flash > 0 && <AbsoluteFill style={{ backgroundColor: '#FFFFFF', opacity: flash }} />}
      {scene.transitionOut === 'whip_pan' && <WhipPanOverlay durationInFrames={dur} />}
    </AbsoluteFill>
  );
};

const ComicPanelSplitScene: React.FC<{ scene: CartoonScene; dur: number }> = ({ scene, dur }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;
  const panels = (scene.panels || []).slice(0, 3);
  const step = 26;

  const getShake = (hit: number) => {
    const dt = frame - hit;
    if (dt < 0 || dt > 10) return 0;
    return Math.sin(dt * 3.0) * (10 - dt) * 1.8;
  };
  const shakeX = panels.reduce((acc, _, i) => acc + getShake(i * step), 0);
  const flash = panels.reduce((acc, _, i) => {
    const dt = frame - i * step;
    return acc + (dt >= 0 && dt <= 3 ? interpolate(dt, [0, 3], [0.75, 0]) : 0);
  }, 0);

  if (isVertical) {
    const vClips = [
      'polygon(0% 0%, 100% 0%, 100% 33%, 0% 36%)',
      'polygon(0% 36%, 100% 33%, 100% 66%, 0% 63%)',
      'polygon(0% 63%, 100% 66%, 100% 100%, 0% 100%)',
    ];
    const yTops = ['6%', '36%', '65%'];

    return (
      <AbsoluteFill style={{ backgroundColor: '#111111', overflow: 'hidden' }}>
        <AbsoluteFill style={{ transform: `translateX(${shakeX}px)` }}>
          <ComicSpeedlines bg="#C62828" rayColor="#FFD54F" />
          {panels.map((p, i) => {
            const start = i * step;
            if (frame < start) return null;
            const s = spring({ frame: frame - start, fps, config: { damping: 10, stiffness: 230 } });
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  inset: 0,
                  clipPath: vClips[i],
                  transform: `scale(${interpolate(s, [0, 1], [1.22, 1])})`,
                  backgroundColor: p.bgColor || '#FAF3E3',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: yTops[i],
                    left: 55,
                    right: 110,
                    height: '27%',
                    display: 'flex',
                    flexDirection: i % 2 === 0 ? 'row' : 'row-reverse',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 24,
                  }}
                >
                  <Img
                    src={staticFile(p.image)}
                    style={{ height: '94%', width: 'auto', maxWidth: '46%', objectFit: 'contain' }}
                  />
                  <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
                    <ComicStrokeTitle text={p.title} color={p.titleColor} fontSize={62} delay={start + 3} />
                  </div>
                </div>
              </div>
            );
          })}

          <svg width="100%" height="100%" viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            {frame >= step && <line x1="-10" y1="691" x2="1090" y2="634" stroke="#111111" strokeWidth="18" />}
            {frame >= step * 2 && <line x1="-10" y1="1210" x2="1090" y2="1267" stroke="#111111" strokeWidth="18" />}
            <rect x="8" y="8" width="1064" height="1904" fill="none" stroke="#111111" strokeWidth="16" />
          </svg>
        </AbsoluteFill>
        {flash > 0 && <AbsoluteFill style={{ backgroundColor: '#FFFFFF', opacity: Math.min(flash, 0.85) }} />}
        {scene.transitionOut === 'whip_pan' && <WhipPanOverlay durationInFrames={dur} />}
      </AbsoluteFill>
    );
  }

  const clips3 = [
    'polygon(0% 0%, 34% 0%, 38% 100%, 0% 100%)',
    'polygon(34% 0%, 68% 0%, 64% 100%, 38% 100%)',
    'polygon(68% 0%, 100% 0%, 100% 100%, 64% 100%)',
  ];
  const xOffsets3 = ['0%', '33%', '66%'];

  return (
    <AbsoluteFill style={{ backgroundColor: '#111111', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translateX(${shakeX}px)` }}>
        <ComicSpeedlines bg="#C62828" rayColor="#FFD54F" />
        {panels.map((p, i) => {
          const start = i * step;
          if (frame < start) return null;
          const s = spring({ frame: frame - start, fps, config: { damping: 10, stiffness: 220 } });
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                inset: 0,
                clipPath: clips3[i] || undefined,
                transform: `scale(${interpolate(s, [0, 1], [1.28, 1])})`,
                backgroundColor: p.bgColor || '#FAF3E3',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: xOffsets3[i],
                  width: '35%',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingBottom: 120,
                }}
              >
                <Img src={staticFile(p.image)} style={{ maxWidth: '88%', maxHeight: '68%', objectFit: 'contain' }} />
              </div>
              <div
                style={{
                  position: 'absolute',
                  bottom: 85,
                  left: xOffsets3[i],
                  width: '34%',
                  display: 'flex',
                  justifyContent: 'center',
                }}
              >
                <ComicStrokeTitle text={p.title} color={p.titleColor} fontSize={62} delay={start + 3} />
              </div>
            </div>
          );
        })}

        <svg width="100%" height="100%" viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {frame >= step && <line x1="652" y1="-10" x2="730" y2="1090" stroke="#111111" strokeWidth="18" />}
          {frame >= step * 2 && <line x1="1305" y1="-10" x2="1228" y2="1090" stroke="#111111" strokeWidth="18" />}
          <rect x="8" y="8" width="1904" height="1064" fill="none" stroke="#111111" strokeWidth="16" />
        </svg>
      </AbsoluteFill>
      {flash > 0 && <AbsoluteFill style={{ backgroundColor: '#FFFFFF', opacity: Math.min(flash, 0.85) }} />}
      {scene.transitionOut === 'whip_pan' && <WhipPanOverlay durationInFrames={dur} />}
    </AbsoluteFill>
  );
};

const ExplainerPropBoardScene: React.FC<{ scene: CartoonScene; dur: number }> = ({ scene, dur }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;
  const bars = scene.chartData || [
    { label: 'Q1', value: 45, color: '#4FC3F7' },
    { label: 'Q2', value: 70, color: '#FFD54F' },
    { label: 'Q3', value: 95, color: '#EF5350' },
  ];
  const maxV = Math.max(...bars.map((b) => b.value), 1);

  return (
    <AbsoluteFill>
      <StageBg lift={isVertical && scene.framing !== 'desk'}><CartoonBg bgImage={scene.bgImage} preset="studio" blur={scene.bgBlur ?? 4.5} /></StageBg>
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 225 : 90,
          left: isVertical ? 58 : 110,
          width: isVertical ? 900 : 1140,
          height: isVertical ? 560 : 670,
          backgroundColor: '#FFFFFF',
          border: '10px solid #111111',
          borderRadius: 28,
          boxShadow: '14px 14px 0px #111111',
          padding: isVertical ? '32px 36px' : '38px 50px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            fontFamily: FONT,
            fontWeight: 900,
            fontSize: isVertical ? 42 : 48,
            color: '#111111',
            textTransform: 'uppercase',
          }}
        >
          {scene.headline || 'PHÂN TÍCH CUNG – CẦU'}
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: isVertical ? 30 : 46, height: isVertical ? 350 : 410, paddingBottom: 12 }}>
          {bars.map((b, i) => {
            const grow = spring({ frame: frame - i * 8, fps, config: { damping: 10, stiffness: 190 } });
            const h = (b.value / maxV) * (isVertical ? 240 : 310) * grow;
            return (
              <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 34, color: '#111111' }}>{b.value}</div>
                <div
                  style={{
                    width: '74%',
                    height: Math.max(8, h),
                    backgroundColor: b.color || '#FFB74D',
                    border: '7px solid #111111',
                    borderRadius: '16px 16px 6px 6px',
                  }}
                />
                <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 28, color: '#333333' }}>{b.label}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mascot Explaining — FULL-BODY FIRST default standing cleanly on floor */}
      {(() => {
        const expDesk = scene.framing === 'desk';
        const isCau = scene.speaker === 'cau';
        return (
          <>
            <div
              style={{
                position: 'absolute',
                right: isVertical ? (expDesk ? 70 : 95) : 85,
                bottom: expDesk ? (isVertical ? 535 : 105) : isVertical ? FEET : 140,
                zIndex: 10,
              }}
            >
              <MascotActor
                character={scene.speaker || 'cung'}
                useRig={scene.useRig}
                speaking
                desk={expDesk}
                angle={(isCau ? scene.cauAngle : scene.cungAngle) || 'three_quarter'}
                overrideSprite={scene.useRig ? undefined : isCau ? scene.cauSprite : scene.cungSprite}
                beats={isCau ? scene.cauBeats : scene.cungBeats}
                emotionFx={scene.emotionFx}
                visemeFrames={scene.visemeFrames}
                height={isVertical ? (expDesk ? 560 : 450) : 580}
                flipX
              />
            </div>
            {expDesk && <ForegroundDesk isVertical={isVertical} />}
          </>
        );
      })()}

      <SceneCaption scene={scene} dur={dur} />
      {scene.transitionOut === 'whip_pan' && <WhipPanOverlay durationInFrames={dur} />}
    </AbsoluteFill>
  );
};

const AutoActionScene: React.FC<{ scene: CartoonScene; dur: number }> = ({ scene, dur }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isVertical = height > width;

  if (scene.actionVideo) {
    return (
      <AbsoluteFill>
        <OffthreadVideo src={staticFile(scene.actionVideo)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        {scene.headline && (
          <div style={{ position: 'absolute', top: isVertical ? 225 : 48, left: 24, right: 24 }}>
            <ComicStrokeTitle text={scene.headline} color="#FFE033" fontSize={74} />
          </div>
        )}
        {scene.transitionOut === 'whip_pan' && <WhipPanOverlay durationInFrames={dur} />}
      </AbsoluteFill>
    );
  }
  const seq = scene.actionFrames || [];
  const { index: idx, x: moveX, lean } = actionTravel(frame, fps, dur, seq.length);

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <ComicSpeedlines bg="#0277BD" rayColor="#B3E5FC" />
      {seq.length > 0 && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: isVertical ? 470 : 130,
            transform: `translateX(calc(-50% + ${moveX}px)) rotate(${lean}deg)`,
            transformOrigin: 'center bottom',
          }}
        >
          <BodyDrawing src={seq[idx]} height={isVertical ? 680 : 600}/>
        </div>
      )}
      {scene.headline && (
        <div style={{ position: 'absolute', top: isVertical ? 225 : 48, left: 24, right: 24 }}>
          <ComicStrokeTitle text={scene.headline} color="#FFE033" fontSize={74} />
        </div>
      )}
      {scene.transitionOut === 'whip_pan' && <WhipPanOverlay durationInFrames={dur} />}
    </AbsoluteFill>
  );
};

const CartoonOutroScene: React.FC<{ scene: CartoonScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;
  const pop = spring({ frame: frame - 6, fps, config: { damping: 9, stiffness: 200 } });
  const pulse = frame > 28 ? 1 + Math.sin((frame - 28) * 0.28) * 0.045 : 1;

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <ComicSpeedlines bg="#F59E0B" rayColor="#FEF08A" />
      <div
        style={{
          position: 'absolute',
          bottom: isVertical ? 470 : 40,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          alignItems: 'flex-end',
          gap: isVertical ? 32 : 70,
        }}
      >
        <MascotActor character="cung" useRig={scene.useRig} overrideSprite={scene.useRig ? undefined : scene.cungSprite} emotionFx="sparkle" height={isVertical ? 540 : 540} bounce />
        <MascotActor character="cau" useRig={scene.useRig} overrideSprite={scene.useRig ? undefined : scene.cauSprite} emotionFx="sparkle" height={isVertical ? 490 : 490} bounce flipX />
      </div>
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 320 : 110,
          left: '50%',
          transform: `translateX(-50%) scale(${pop * pulse})`,
          backgroundColor: '#EF2323',
          border: '12px solid #111111',
          borderRadius: 40,
          padding: isVertical ? '26px 76px' : '28px 92px',
          boxShadow: '14px 16px 0px #111111',
        }}
      >
        <div
          style={{
            fontFamily: FONT,
            fontWeight: 900,
            fontSize: isVertical ? 72 : 84,
            color: '#FFFFFF',
            letterSpacing: 2,
            WebkitTextStroke: '10px #111111',
            paintOrder: 'stroke fill',
            whiteSpace: 'nowrap',
          }}
        >
          {scene.ctaText || (isVertical ? 'FOLLOW NGAY' : 'SUBSCRIBE')}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const SceneEffectWrapper: React.FC<{ scene: CartoonScene; dur: number; children: React.ReactNode }> = ({
  scene,
  dur,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  let sx = 0;
  let sy = 0;
  let zoom = 1;
  if (scene.impactShakeAtSec != null) {
    const dt = frame / fps - scene.impactShakeAtSec;
    if (dt >= 0 && dt < 0.22) {
      const decay = 1 - dt / 0.22;
      const amp = 14 * decay * decay;
      sx = amp * Math.sin(dt * 90);
      sy = amp * Math.cos(dt * 77);
      // Phóng vừa đủ để rung không hở mép đen.
      zoom = 1 + (2 * amp) / Math.min(width, height);
    }
  }
  return (
    <AbsoluteFill style={sx || sy ? { transform: `translate(${sx.toFixed(2)}px, ${sy.toFixed(2)}px) scale(${zoom.toFixed(4)})` } : undefined}>
      {children}
      {scene.vfxOverlays?.map((ov, i) => (
        <VideoVfxOverlay key={`${ov.src}-${i}`} spec={ov} sceneDurFrames={dur} />
      ))}
      {scene.callout && (
        <CalloutBadge text={scene.callout.text} atSec={scene.callout.atSec} color={scene.callout.color} />
      )}
    </AbsoluteFill>
  );
};

export const CartoonEdutainment16x9: React.FC<CartoonEpisodeProps> = (props) => {
  const { width, height } = useVideoConfig();
  const isVertical = height > width;
  const fps = props.fps || 30;
  const baseBgm = props.bgmVolume ?? 0.14;
  const hasPerSceneBgm = props.scenes.some((s) => Boolean(s.bgmAudio));

  // Precompute global frame windows where BGM dips right before a punchline (vector-cartoon-video recipe)
  const dipWindows: Array<[number, number]> = [];
  let scan = 0;
  for (const s of props.scenes) {
    const dur = Math.max(15, Math.round(s.durationSec * fps));
    if (s.punchlineDipSec != null) {
      const dipStart = scan + Math.max(0, Math.round((s.punchlineDipSec - 0.12) * fps));
      const dipEnd = scan + Math.min(dur, Math.round((s.punchlineDipSec + 0.65) * fps));
      dipWindows.push([dipStart, dipEnd]);
    }
    scan += dur;
  }

  const bgmBlocks = hasPerSceneBgm ? buildBgmBlocks(props.scenes, fps, props.bgmAudio) : [];

  const sfxLists = buildSfxCues(props.scenes, fps, Boolean(props.autoSfx), props.sfxMap);

  let cursor = 0;

  return (
    <AbsoluteFill style={{ backgroundColor: '#111111' }}>
      {props.voiceAudio && <Audio src={staticFile(props.voiceAudio)} volume={1} />}
      {props.bgmAudio && !hasPerSceneBgm && (
        <Audio
          src={staticFile(props.bgmAudio)}
          volume={(f) => {
            for (const [a, b] of dipWindows) {
              if (f >= a && f <= b) return Math.min(baseBgm, 0.018);
            }
            return baseBgm;
          }}
          loop
        />
      )}

      {bgmBlocks.map((b) => (
        <Sequence key={`bgm-${b.from}`} from={b.from} durationInFrames={b.frames}>
          <Audio
            src={staticFile(b.file)}
            volume={(localF) => {
              const globalF = b.from + localF;
              const dipped = dipWindows.some(([a, z]) => globalF >= a && globalF <= z);
              return (dipped ? Math.min(baseBgm, 0.018) : baseBgm) * bgmGain(localF, b);
            }}
            loop
          />
        </Sequence>
      ))}

      {props.scenes.map((scene, sceneIndex) => {
        const dur = Math.max(15, Math.round(scene.durationSec * fps));
        const from = cursor;
        cursor += dur;
        const sfxList = sfxLists[sceneIndex];
        return (
          <Sequence key={scene.id} from={from} durationInFrames={dur}>
            {sfxList.map((cue, idx) => (
              <Sequence key={`sfx-${idx}`} from={cue.from} durationInFrames={Math.max(1, dur - cue.from)}>
                <Audio src={staticFile(cue.file)} volume={cue.volume} />
              </Sequence>
            ))}
            <SceneEffectWrapper scene={scene} dur={dur}>
              {scene.kind === 'dialogue_two_shot' && <DialogueTwoShotScene scene={scene} dur={dur} />}
              {scene.kind === 'closeup_punch' && <CloseUpPunchScene scene={scene} dur={dur} />}
              {scene.kind === 'comic_panel_split' && <ComicPanelSplitScene scene={scene} dur={dur} />}
              {scene.kind === 'explainer_prop_board' && <ExplainerPropBoardScene scene={scene} dur={dur} />}
              {scene.kind === 'auto_action_scene' && <AutoActionScene scene={scene} dur={dur} />}
              {scene.kind === 'cartoon_outro' && <CartoonOutroScene scene={scene} />}
            </SceneEffectWrapper>
            {scene.transitionOut === 'flash' && <Sequence from={dur - 3} durationInFrames={3}>
              <AbsoluteFill style={{ backgroundColor: 'white', opacity: .8 }} />
            </Sequence>}
          </Sequence>
        );
      })}

      {props.filmGrain && (
        <AbsoluteFill style={{ pointerEvents: 'none', zIndex: 45, opacity: 0.14, mixBlendMode: 'multiply' }}>
          <Loop durationInFrames={Math.max(15, Math.round(4 * fps))}>
            <OffthreadVideo
              src={staticFile('vfx/overlays/paper-grain.mp4')}
              muted
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </Loop>
        </AbsoluteFill>
      )}

      {props.channelBadge && (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 115 : 32,
            left: isVertical ? 44 : 42,
            backgroundColor: 'rgba(17,17,17,0.78)',
            color: '#FFFFFF',
            fontFamily: FONT,
            fontWeight: 800,
            fontSize: 26,
            padding: '10px 24px',
            borderRadius: 14,
            border: '4px solid #FFFFFF',
          }}
        >
          {props.channelBadge}
        </div>
      )}
    </AbsoluteFill>
  );
};
