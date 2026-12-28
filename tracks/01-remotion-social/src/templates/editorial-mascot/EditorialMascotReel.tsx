import React from 'react';
import { AbsoluteFill, Easing, interpolate, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';
import {
  BlurFadeHeadline,
  BrandOutro,
  KaraokeCaption,
  StageRenderer,
  TopHeader,
} from './components/EditorialComponents';
import { Mascot } from './Mascot';
import { EpisodeSound } from './autoSound';
import { EDITORIAL_THEME, EditorialReelConfig, EditorialScene } from './theme';

/**
 * Chuyển cảnh mượt: cảnh cũ trượt lên + mờ nét + mờ dần trong 8 frame cuối (ease-in),
 * cảnh mới tự vào bằng blur-fade (headline) + spring (stage) → không có frame trống/giật.
 */
const EXIT_FRAMES = 8;

const SceneSlide: React.FC<{ scene: EditorialScene; durationInFrames: number; isLast: boolean }> = ({
  scene,
  durationInFrames,
  isLast,
}) => {
  const frame = useCurrentFrame();
  const exitP = interpolate(frame, [durationInFrames - EXIT_FRAMES, durationInFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.in(Easing.cubic),
  });
  const p = isLast ? exitP * 0.6 : exitP;

  return (
    <AbsoluteFill
      style={{
        opacity: 1 - p,
        transform: `translateY(${-36 * p}px) scale(${1 - 0.02 * p})`,
        filter: p > 0.01 ? `blur(${6 * p}px)` : undefined,
      }}
    >
      <BlurFadeHeadline line1={scene.headlineLine1} line2Italic={scene.headlineLine2Italic} />

      <div
        style={{
          position: 'absolute',
          top: EDITORIAL_THEME.zones.stageTop,
          left: 64,
          right: 64,
          height: EDITORIAL_THEME.zones.stageHeight,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <StageRenderer block={scene.stage} />
      </div>

      {!scene.hideCaptions && <KaraokeCaption captions={scene.captions} />}
    </AbsoluteFill>
  );
};

/** Thanh tiến độ mảnh dưới header: người xem biết còn bao lâu, tăng giữ chân */
const ProgressBar: React.FC<{ total: number }> = ({ total }) => {
  const frame = useCurrentFrame();
  const w = interpolate(frame, [0, total], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        position: 'absolute',
        top: EDITORIAL_THEME.zones.headerTop + 50,
        left: 64,
        width: (1080 - 128) * w,
        height: 4,
        borderRadius: 4,
        backgroundColor: EDITORIAL_THEME.colors.accent,
      }}
    />
  );
};

export type EditorialMascotReelProps = {
  config: EditorialReelConfig;
};

export const getEditorialTotalFrames = (config: EditorialReelConfig, fps = 30): number => {
  const scenesFrames = config.scenes.reduce((acc, s) => acc + Math.round(s.durationSec * fps), 0);
  const outroFrames = Math.round((config.outroDurationSec ?? 2.5) * fps);
  return Math.max(1, scenesFrames + outroFrames);
};

export const EditorialMascotReel: React.FC<EditorialMascotReelProps> = ({ config }) => {
  const { fps } = useVideoConfig();
  const total = getEditorialTotalFrames(config, fps);
  let cursor = 0;

  const sceneEntries = config.scenes.map((scene, i) => {
    const durationInFrames = Math.round(scene.durationSec * fps);
    const from = cursor;
    cursor += durationInFrames;
    return { scene, from, durationInFrames, isLast: i === config.scenes.length - 1 };
  });

  const outroFrames = Math.round((config.outroDurationSec ?? 2.5) * fps);

  return (
    <AbsoluteFill style={{ backgroundColor: EDITORIAL_THEME.colors.bg }}>
      <TopHeader icon={config.kickerIcon} tag={config.kickerTag} topic={config.kickerTopic} />
      <Sequence durationInFrames={cursor} layout="none">
        <ProgressBar total={cursor} />
      </Sequence>

      {sceneEntries.map(({ scene, from, durationInFrames, isLast }) => (
        <Sequence key={scene.id} from={from} durationInFrames={durationInFrames}>
          <SceneSlide scene={scene} durationInFrames={durationInFrames} isLast={isLast} />
        </Sequence>
      ))}

      {!config.hideMascot && <Mascot config={config} totalFrames={total} />}

      {outroFrames > 0 && (
        <Sequence from={cursor} durationInFrames={outroFrames}>
          <BrandOutro brandName={config.brandName} brandHandle={config.brandHandle} />
        </Sequence>
      )}

      <EpisodeSound config={config} totalFrames={total} />
    </AbsoluteFill>
  );
};
