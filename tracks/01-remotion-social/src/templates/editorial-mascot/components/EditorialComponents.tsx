import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { CaptionChunk, EDITORIAL_THEME, StageBlock } from '../theme';

const T = EDITORIAL_THEME;

export const TopHeader: React.FC<{ icon?: string; tag: string; topic: string }> = ({
  icon = '✦',
  tag,
  topic,
}) => (
  <div
    style={{
      position: 'absolute',
      top: T.zones.headerTop,
      left: 64,
      right: 64,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontFamily: T.fonts.sans }}>
      <span style={{ fontSize: 28, color: T.colors.ink }}>{icon}</span>
      <span
        style={{
          fontSize: 24,
          fontWeight: 800,
          letterSpacing: '0.06em',
          color: T.colors.accent,
          textTransform: 'uppercase',
        }}
      >
        {tag}
      </span>
      <span
        style={{
          fontSize: 28,
          fontWeight: 700,
          fontFamily: T.fonts.serif,
          color: T.colors.ink,
          marginLeft: 6,
        }}
      >
        {topic}
      </span>
    </div>
    <div style={{ height: 2, backgroundColor: T.colors.divider, marginTop: 18, width: '100%' }} />
  </div>
);

export const BlurFadeHeadline: React.FC<{ line1: string; line2Italic: string }> = ({
  line1,
  line2Italic,
}) => {
  const frame = useCurrentFrame();
  const opacity1 = interpolate(frame, [0, 9], [0, 1], { extrapolateRight: 'clamp' });
  const blur1 = interpolate(frame, [0, 9], [8, 0], { extrapolateRight: 'clamp' });
  const y1 = interpolate(frame, [0, 9], [14, 0], { extrapolateRight: 'clamp' });

  const opacity2 = interpolate(frame, [5, 15], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const blur2 = interpolate(frame, [5, 15], [10, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const y2 = interpolate(frame, [5, 15], [16, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        top: T.zones.headlineTop,
        left: 64,
        right: 64,
        fontFamily: T.fonts.serif,
        lineHeight: 1.16,
      }}
    >
      <div
        style={{
          fontSize: 72,
          fontWeight: 700,
          color: T.colors.ink,
          opacity: opacity1,
          filter: `blur(${blur1}px)`,
          transform: `translateY(${y1}px)`,
        }}
      >
        {line1}
      </div>
      <div
        style={{
          fontSize: 72,
          fontWeight: 700,
          fontStyle: 'italic',
          color: T.colors.accent,
          marginTop: 6,
          opacity: opacity2,
          filter: `blur(${blur2}px)`,
          transform: `translateY(${y2}px)`,
        }}
      >
        {line2Italic}
      </div>
    </div>
  );
};

export const FloatingPill: React.FC<{
  text: string;
  tone?: 'neutral' | 'success' | 'accent';
  delayFrames?: number;
}> = ({ text, tone = 'neutral', delayFrames = 14 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const prog = spring({ frame: Math.max(0, frame - delayFrames), fps, config: { damping: 12, stiffness: 180 } });
  const opacity = frame < delayFrames ? 0 : 1;

  const palette =
    tone === 'success'
      ? { bg: T.colors.successBg, border: T.colors.successBorder, color: T.colors.successInk }
      : tone === 'accent'
        ? { bg: T.colors.accent, border: T.colors.accent, color: '#FFFFFF' }
        : { bg: T.colors.pillBg, border: T.colors.ink, color: T.colors.ink };

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '12px 26px',
        borderRadius: 999,
        backgroundColor: palette.bg,
        border: `2.5px solid ${palette.border}`,
        color: palette.color,
        fontFamily: T.fonts.sans,
        fontSize: 28,
        fontWeight: 700,
        boxShadow: '0 8px 20px rgba(26,25,23,0.12)',
        transform: `scale(${prog})`,
        opacity,
      }}
    >
      {text}
    </div>
  );
};

export const StampSlam: React.FC<{ text: string; tone?: 'danger' | 'accent'; delayFrames?: number }> = ({
  text,
  tone = 'danger',
  delayFrames = 18,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < delayFrames) return null;

  const p = spring({ frame: frame - delayFrames, fps, config: { damping: 11, stiffness: 220 } });
  const scale = interpolate(p, [0, 1], [1.55, 1]);
  const borderColor = tone === 'danger' ? T.colors.dangerBorder : T.colors.accent;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          padding: '18px 44px',
          backgroundColor: '#FFFFFF',
          border: `6px solid ${borderColor}`,
          borderRadius: 18,
          color: borderColor,
          fontFamily: T.fonts.sans,
          fontSize: 64,
          fontWeight: 900,
          letterSpacing: '0.03em',
          textTransform: 'uppercase',
          transform: `rotate(-8deg) scale(${scale})`,
          boxShadow: '0 18px 40px rgba(0,0,0,0.18)',
        }}
      >
        {text}
      </div>
    </div>
  );
};

export const StageRenderer: React.FC<{ block: StageBlock }> = ({ block }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const cardY = interpolate(enter, [0, 1], [28, 0]);
  const cardScale = interpolate(enter, [0, 1], [0.96, 1]);

  if (block.type === 'hero-card') {
    const hlWidth = interpolate(frame, [10, 26], [0, 100], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          transform: `translateY(${cardY}px) scale(${cardScale})`,
        }}
      >
        <div
          style={{
            backgroundColor: T.colors.cardBg,
            border: `2px solid ${T.colors.cardBorder}`,
            borderRadius: 22,
            padding: 40,
            boxShadow: '0 16px 36px rgba(26,25,23,0.09)',
            fontFamily: T.fonts.sans,
          }}
        >
          <div style={{ fontSize: 36, fontWeight: 800, color: T.colors.ink, marginBottom: 20 }}>
            {block.title}
          </div>
          {block.lines.map((line, i) => (
            <div
              key={i}
              style={{
                fontSize: 30,
                lineHeight: 1.5,
                color: T.colors.mutedInk,
                marginBottom: 10,
              }}
            >
              {line}
            </div>
          ))}
          {block.highlightText && (
            <div style={{ marginTop: 18, position: 'relative', display: 'inline-block' }}>
              <span
                style={{
                  position: 'absolute',
                  left: -6,
                  right: -6,
                  top: 4,
                  bottom: 2,
                  backgroundColor: T.colors.highlightBg,
                  width: `${hlWidth}%`,
                  borderRadius: 6,
                  zIndex: 0,
                }}
              />
              <span
                style={{
                  position: 'relative',
                  zIndex: 1,
                  fontSize: 30,
                  fontWeight: 700,
                  color: T.colors.ink,
                }}
              >
                {block.highlightText}
              </span>
            </div>
          )}
        </div>
        {block.pill && (
          <div style={{ position: 'absolute', right: 24, bottom: -28 }}>
            <FloatingPill text={block.pill.text} tone={block.pill.tone} />
          </div>
        )}
        {block.stamp && (
          <StampSlam
            text={block.stamp.text}
            tone={block.stamp.tone}
            delayFrames={Math.round((block.stamp.delaySec ?? 0.6) * fps)}
          />
        )}
      </div>
    );
  }

  if (block.type === 'compare') {
    const strikeW = interpolate(frame, [12, 24], [0, 100], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const rightPop = spring({ frame: Math.max(0, frame - 14), fps, config: { damping: 14, stiffness: 150 } });
    return (
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 22 }}>
        {block.stepTotal && block.stepCurrent && (
          <div style={{ display: 'flex', gap: 14, justifyContent: 'space-between' }}>
            {Array.from({ length: block.stepTotal }, (_, idx) => {
              const num = idx + 1;
              const isDone = num < block.stepCurrent!;
              const isActive = num === block.stepCurrent!;
              return (
                <div
                  key={num}
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    padding: '12px 0',
                    borderRadius: 14,
                    fontFamily: T.fonts.sans,
                    fontSize: 28,
                    fontWeight: 800,
                    backgroundColor: isDone ? T.colors.successBg : isActive ? '#FFF7E6' : '#FAF7F0',
                    border: `2.5px solid ${isDone ? T.colors.successBorder : isActive ? T.colors.ink : T.colors.cardBorder}`,
                    color: isDone ? T.colors.successInk : T.colors.ink,
                  }}
                >
                  {num} {isDone ? '✓' : ''}
                </div>
              );
            })}
          </div>
        )}

        <div
          style={{
            backgroundColor: T.colors.dangerBg,
            border: `2.5px solid ${T.colors.dangerBorder}`,
            borderRadius: 20,
            padding: '28px 34px',
            fontFamily: T.fonts.sans,
            display: 'flex',
            alignItems: 'center',
            gap: 20,
          }}
        >
          <span
            style={{
              width: 44,
              height: 44,
              borderRadius: 999,
              backgroundColor: T.colors.dangerBorder,
              color: '#FFF',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 26,
              fontWeight: 900,
              flexShrink: 0,
            }}
          >
            ✗
          </span>
          <div style={{ position: 'relative', fontSize: 32, fontWeight: 600, color: T.colors.dangerInk }}>
            {block.wrongText}
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: '52%',
                height: 4,
                width: `${strikeW}%`,
                backgroundColor: T.colors.dangerBorder,
              }}
            />
          </div>
        </div>

        <div
          style={{
            backgroundColor: T.colors.successBg,
            border: `2.5px solid ${T.colors.successBorder}`,
            borderRadius: 20,
            padding: '30px 34px',
            fontFamily: T.fonts.sans,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 20,
            transform: `scale(${interpolate(rightPop, [0, 1], [0.94, 1])})`,
            opacity: frame < 14 ? 0 : 1,
          }}
        >
          <span
            style={{
              width: 44,
              height: 44,
              borderRadius: 999,
              backgroundColor: T.colors.successBorder,
              color: '#FFF',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 26,
              fontWeight: 900,
              flexShrink: 0,
              marginTop: 4,
            }}
          >
            ✓
          </span>
          <div>
            <div style={{ fontSize: 34, fontWeight: 700, color: T.colors.ink, lineHeight: 1.35 }}>
              {block.rightText}
            </div>
            {block.rightSubtext && (
              <div style={{ fontSize: 26, color: T.colors.mutedInk, marginTop: 10 }}>
                ↳ {block.rightSubtext}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (block.type === 'terminal') {
    const typedChars = Math.min(block.command.length, Math.floor(frame * 1.4));
    const showOut = frame > Math.ceil(block.command.length / 1.4) + 6;
    return (
      <div style={{ position: 'relative', width: '100%', transform: `translateY(${cardY}px)` }}>
        <div
          style={{
            backgroundColor: T.colors.terminalBg,
            borderRadius: 22,
            padding: 36,
            boxShadow: '0 20px 44px rgba(0,0,0,0.22)',
            fontFamily: T.fonts.mono,
            color: T.colors.terminalText,
            minHeight: 340,
          }}
        >
          <div
            style={{
              display: 'inline-block',
              backgroundColor: T.colors.accent,
              color: '#FFF',
              padding: '6px 18px',
              borderRadius: 8,
              fontSize: 24,
              fontWeight: 700,
              fontFamily: T.fonts.sans,
              marginBottom: 24,
            }}
          >
            {block.badge}
          </div>
          <div style={{ fontSize: 28, lineHeight: 1.5, color: '#FDE68A' }}>
            $ {block.command.slice(0, typedChars)}
            <span style={{ opacity: frame % 16 < 8 ? 1 : 0 }}>▍</span>
          </div>
          {showOut && (
            <div style={{ marginTop: 22, fontSize: 25, lineHeight: 1.6, color: '#D6D3D1' }}>
              {block.outputLines.map((l, idx) => (
                <div key={idx}>{l}</div>
              ))}
            </div>
          )}
        </div>
        {block.pill && (
          <div style={{ position: 'absolute', right: 24, bottom: -26 }}>
            <FloatingPill text={block.pill.text} tone={block.pill.tone} delayFrames={24} />
          </div>
        )}
      </div>
    );
  }

  if (block.type === 'card-stack') {
    const tilts = [-2.5, 2.2, -1.5, 2.8];
    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 24,
        }}
      >
        {block.cards.map((c, idx) => {
          const delay = idx * 7;
          const pop = spring({ frame: Math.max(0, frame - delay), fps, config: { damping: 13, stiffness: 160 } });
          return (
            <div
              key={idx}
              style={{
                backgroundColor: T.colors.cardBg,
                border: `2px solid ${T.colors.cardBorder}`,
                borderRadius: 18,
                padding: 26,
                boxShadow: '0 14px 30px rgba(26,25,23,0.1)',
                transform: `rotate(${tilts[idx % tilts.length]}deg) scale(${pop})`,
                opacity: frame < delay ? 0 : 1,
                fontFamily: T.fonts.sans,
              }}
            >
              <span
                style={{
                  display: 'inline-block',
                  padding: '6px 16px',
                  borderRadius: 8,
                  backgroundColor: c.badgeColor || T.colors.accent,
                  color: '#FFF',
                  fontSize: 22,
                  fontWeight: 800,
                  marginBottom: 14,
                }}
              >
                {c.label}
              </span>
              <div style={{ fontSize: 28, fontWeight: 700, color: T.colors.ink, lineHeight: 1.3 }}>
                {c.title}
              </div>
            </div>
          );
        })}
        {block.pill && (
          <div style={{ position: 'absolute', left: '50%', bottom: -36, transform: 'translateX(-50%)' }}>
            <FloatingPill text={block.pill.text} tone={block.pill.tone} delayFrames={24} />
          </div>
        )}
      </div>
    );
  }

  // Checklist card
  return (
    <div
      style={{
        width: '100%',
        backgroundColor: T.colors.cardBg,
        border: `2.5px solid ${T.colors.ink}`,
        borderRadius: 22,
        padding: '32px 38px',
        boxShadow: '0 16px 36px rgba(26,25,23,0.1)',
        fontFamily: T.fonts.sans,
        display: 'flex',
        flexDirection: 'column',
        gap: 20,
      }}
    >
      {block.items.map((item, idx) => {
        const tickFrame = 8 + idx * 10;
        const ticked = frame >= tickFrame;
        return (
          <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                border: `3px solid ${ticked ? T.colors.successBorder : T.colors.ink}`,
                backgroundColor: ticked ? T.colors.successBg : '#FFF',
                color: T.colors.successInk,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 28,
                fontWeight: 900,
                flexShrink: 0,
              }}
            >
              {ticked ? '✓' : ''}
            </div>
            <div style={{ fontSize: 32, fontWeight: 700, color: T.colors.ink }}>{item}</div>
          </div>
        );
      })}
    </div>
  );
};

export const KaraokeCaption: React.FC<{ captions: CaptionChunk[] }> = ({ captions }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const active = captions.find((c) => sec >= c.startSec && sec < c.endSec);
  if (!active) return null;

  // Ưu tiên mốc thời gian từng từ (faster-whisper) để karaoke khớp 100% lời nói
  let activeWordIdx: number;
  if (active.highlightIndex !== undefined) {
    activeWordIdx = active.highlightIndex;
  } else if (active.wordTimes && active.wordTimes.length === active.words.length) {
    activeWordIdx = 0;
    for (let i = 0; i < active.wordTimes.length; i++) if (sec >= active.wordTimes[i]) activeWordIdx = i;
  } else {
    const progress = Math.max(0, Math.min(0.999, (sec - active.startSec) / Math.max(0.1, active.endSec - active.startSec)));
    activeWordIdx = Math.floor(progress * active.words.length);
  }

  const chunkFrame = Math.round((sec - active.startSec) * fps);
  const chunkIn = spring({ frame: chunkFrame, fps, config: { damping: 15, stiffness: 210 } });
  const wordStartSec =
    active.wordTimes && active.wordTimes[activeWordIdx] !== undefined
      ? active.wordTimes[activeWordIdx]
      : active.startSec + ((active.endSec - active.startSec) * activeWordIdx) / active.words.length;
  const wordPop = spring({
    frame: Math.max(0, Math.round((sec - wordStartSec) * fps)),
    fps,
    config: { damping: 10, stiffness: 260 },
  });

  return (
    <div
      style={{
        position: 'absolute',
        top: T.zones.captionTop,
        left: 64,
        right: 64,
        textAlign: 'center',
        fontFamily: T.fonts.sans,
        fontSize: 52,
        fontWeight: 800,
        letterSpacing: '-0.01em',
        opacity: chunkIn,
        transform: `translateY(${interpolate(chunkIn, [0, 1], [18, 0])}px)`,
      }}
    >
      {active.words.map((w, idx) => {
        const isActive = idx === activeWordIdx;
        const spoken = idx < activeWordIdx;
        return (
          <span
            key={idx}
            style={{
              display: 'inline-block',
              color: isActive ? T.colors.accent : spoken ? T.colors.ink : T.colors.mutedInk,
              padding: '0 8px',
              transform: isActive ? `scale(${interpolate(wordPop, [0, 1], [1.12, 1.04])})` : 'scale(1)',
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
};


export const BrandOutro: React.FC<{ brandName: string; brandHandle: string }> = ({
  brandName,
  brandHandle,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 14, stiffness: 150 } });
  const followed = frame >= Math.round(fps * 1.1);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: '#0A0A0A',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        fontFamily: T.fonts.sans,
      }}
    >
      <div
        style={{
          width: 420,
          height: 420,
          borderRadius: 999,
          backgroundColor: T.colors.bg,
          border: `10px solid ${followed ? '#FFFFFF' : T.colors.accent}`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          transform: `scale(${pop})`,
          position: 'relative',
        }}
      >
        <div style={{ fontFamily: T.fonts.serif, fontSize: 64, fontWeight: 700, color: T.colors.ink }}>
          {brandName}
        </div>
        <div
          style={{
            position: 'absolute',
            bottom: -44,
            width: 96,
            height: 96,
            borderRadius: 999,
            backgroundColor: followed ? '#FFFFFF' : '#E53935',
            border: `4px solid ${followed ? T.colors.ink : '#E53935'}`,
            color: followed ? T.colors.ink : '#FFFFFF',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            fontSize: 52,
            fontWeight: 900,
          }}
        >
          {followed ? '✓' : '+'}
        </div>
      </div>
      <div
        style={{
          marginTop: 96,
          fontSize: 36,
          fontWeight: 700,
          color: '#FFFFFF',
          letterSpacing: '0.02em',
        }}
      >
        {brandHandle}
      </div>
    </div>
  );
};
