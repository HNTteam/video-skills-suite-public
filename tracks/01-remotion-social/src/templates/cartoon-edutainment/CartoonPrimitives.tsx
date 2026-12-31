import React from 'react';
import { AbsoluteFill, Img, Loop, OffthreadVideo, Sequence, cancelRender, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Lottie, type LottieAnimationData } from '@remotion/lottie';
import { CaptionWord, CharacterKey, ThoughtBubbleSpec, VfxOverlaySpec } from './types';
import { FONT } from '../trading-chart/theme';
import { ensureFonts } from '../trading-chart/fonts';

ensureFonts();

export const ComicSpeedlines: React.FC<{ bg?: string; rayColor?: string }> = ({
  bg = '#D92B2B',
  rayColor = '#FFE066',
}) => {
  const frame = useCurrentFrame();
  const rot = (frame * 3.0) % 360;
  const pulse = 1 + Math.sin(frame * 0.8) * 0.035;
  const rays = 28;

  return (
    <AbsoluteFill style={{ backgroundColor: bg, overflow: 'hidden' }}>
      <svg
        width="2600"
        height="2600"
        viewBox="-1300 -1300 2600 2600"
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${pulse})`,
        }}
      >
        {Array.from({ length: rays }).map((_, i) => {
          const a = (i * 360) / rays;
          const w = i % 2 === 0 ? 5.5 : 3.2;
          const r = 1500;
          const a1 = ((a - w / 2) * Math.PI) / 180;
          const a2 = ((a + w / 2) * Math.PI) / 180;
          return (
            <polygon
              key={i}
              points={`0,0 ${Math.cos(a1) * r},${Math.sin(a1) * r} ${Math.cos(a2) * r},${Math.sin(a2) * r}`}
              fill={i % 3 === 0 ? '#FFFFFF' : rayColor}
              opacity={i % 2 === 0 ? 0.8 : 0.45}
            />
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

export const CartoonBg: React.FC<{ bgImage?: string; preset?: string; blur?: number }> = ({
  bgImage,
  preset = 'studio',
  blur = 3.5,
}) => {
  const { width, height } = useVideoConfig();
  const isVertical = height > width;

  if (preset === 'comic_red') return <ComicSpeedlines bg="#C62828" rayColor="#FFD54F" />;
  if (preset === 'comic_gold') return <ComicSpeedlines bg="#F59E0B" rayColor="#FEF08A" />;
  if (preset === 'aura_dark') return <ComicSpeedlines bg="#261047" rayColor="#FF6D00" />;

  const blurStyle: React.CSSProperties = blur > 0 ? { filter: `blur(${blur}px)`, transform: 'scale(1.04)' } : {};

  if (bgImage) {
    return (
      <AbsoluteFill style={{ overflow: 'hidden' }}>
        <Img
          src={staticFile(bgImage)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', ...blurStyle }}
        />
        <AbsoluteFill
          style={{
            background: 'radial-gradient(circle at 50% 45%, rgba(0,0,0,0) 52%, rgba(17,17,17,0.34) 100%)',
          }}
        />
      </AbsoluteFill>
    );
  }

  // Richer 2D Cartoon Room with Bookshelf, Window Sunlight, Wood Wainscot & DoF Blur (Bo va Gau vibe!)
  const wallTop = preset === 'market' ? '#D4EEFF' : '#F4E5C8';
  const wallMid = preset === 'market' ? '#9FD4B2' : '#DFC498';
  const deskCol = preset === 'market' ? '#B87A45' : '#A66838';

  const svgContent = isVertical ? (
    <svg width="100%" height="100%" viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="bgWallV" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={wallTop} />
          <stop offset="100%" stopColor="#E9D3A9" />
        </linearGradient>
      </defs>
      <rect width="1080" height="1920" fill="url(#bgWallV)" />
      {/* Subtle cartoon wallpaper stripes */}
      {Array.from({ length: 12 }).map((_, i) => (
        <rect key={i} x={i * 96} y="0" width="38" height="1300" fill="#FFFFFF" opacity="0.18" />
      ))}
      {/* Large Sunlit Window */}
      <rect x="65" y="190" width="440" height="440" rx="18" fill="#BCE6FF" stroke="#111111" strokeWidth="9" />
      <polygon points="80,210 260,210 170,610 80,610" fill="#FFFFFF" opacity="0.35" />
      <line x1="285" y1="190" x2="285" y2="630" stroke="#111111" strokeWidth="8" />
      <line x1="65" y1="410" x2="505" y2="410" stroke="#111111" strokeWidth="8" />
      {/* Wooden Bookshelf / Trading Monitor Wall */}
      <rect x="560" y="210" width="455" height="420" rx="16" fill="#7D4E2A" stroke="#111111" strokeWidth="9" />
      <rect x="588" y="242" width="399" height="165" rx="8" fill="#1D2B3A" stroke="#111111" strokeWidth="6" />
      <polyline
        points="610,370 680,330 740,348 820,280 885,305 955,260"
        fill="none"
        stroke="#00E676"
        strokeWidth="9"
        strokeLinecap="round"
      />
      {/* Books on lower shelf */}
      <rect x="595" y="455" width="48" height="145" fill="#E53935" stroke="#111111" strokeWidth="5" />
      <rect x="648" y="472" width="42" height="128" fill="#1E88E5" stroke="#111111" strokeWidth="5" />
      <rect x="695" y="448" width="52" height="152" fill="#FDD835" stroke="#111111" strokeWidth="5" />
      <rect x="752" y="480" width="44" height="120" fill="#43A047" stroke="#111111" strokeWidth="5" />
      {/* Potted cartoon plant */}
      <path d="M 885,595 L 945,595 L 935,535 L 895,535 Z" fill="#D86C3B" stroke="#111111" strokeWidth="6" />
      <circle cx="915" cy="505" r="42" fill="#4CAF50" stroke="#111111" strokeWidth="6" />

      {/* Lower wood wainscot + floorboards */}
      <rect x="-10" y="960" width="1100" height="330" fill={wallMid} stroke="#111111" strokeWidth="9" />
      <rect x="-10" y="1285" width="1100" height="650" fill={deskCol} stroke="#111111" strokeWidth="10" />
      <rect x="-10" y="1285" width="1100" height="34" fill="#C98A52" />
    </svg>
  ) : (
    <svg width="100%" height="100%" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
      <rect width="1920" height="1080" fill={wallTop} />
      {Array.from({ length: 20 }).map((_, i) => (
        <rect key={i} x={i * 100} y="0" width="42" height="800" fill="#FFFFFF" opacity="0.18" />
      ))}
      <rect x="110" y="90" width="520" height="380" rx="18" fill="#BCE6FF" stroke="#111111" strokeWidth="8" />
      <line x1="370" y1="90" x2="370" y2="470" stroke="#111111" strokeWidth="7" />
      <line x1="110" y1="280" x2="630" y2="280" stroke="#111111" strokeWidth="7" />
      <rect x="1280" y="95" width="520" height="340" rx="16" fill="#1D2B3A" stroke="#111111" strokeWidth="8" />
      <polyline
        points="1330,360 1420,310 1500,330 1600,220 1680,245 1760,155"
        fill="none"
        stroke="#00E676"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="-10" y="560" width="1940" height="240" fill={wallMid} stroke="#111111" strokeWidth="8" />
      <rect x="-10" y="790" width="1940" height="300" fill={deskCol} stroke="#111111" strokeWidth="9" />
      <rect x="-10" y="790" width="1940" height="28" fill="#C98A52" />
    </svg>
  );

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill style={blurStyle}>{svgContent}</AbsoluteFill>
      {/* Subtle Cinematic Vignette (makes foreground mascots pop like Bo va Gau!) */}
      <AbsoluteFill
        style={{
          background: 'radial-gradient(circle at 50% 48%, rgba(0,0,0,0) 48%, rgba(20,14,8,0.32) 100%)',
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};

export const ThoughtBubble: React.FC<{ spec: ThoughtBubbleSpec }> = ({ spec }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;
  const startF = Math.round((spec.startSec || 0.4) * fps);
  if (frame < startF) return null;

  const pop = spring({ frame: frame - startF, fps, config: { damping: 9, stiffness: 210 } });
  const floatY = Math.sin(frame * 0.14) * 7;
  const isLeft = spec.side === 'left';

  return (
    <div
      style={{
        position: 'absolute',
        // Anchored directly above the character's head (not floating randomly in upper corner!)
        top: isVertical ? 470 : 75,
        left: isLeft ? (isVertical ? 65 : 95) : undefined,
        right: !isLeft ? (isVertical ? 80 : 110) : undefined,
        transform: `scale(${pop}) translateY(${floatY}px)`,
        transformOrigin: isLeft ? 'left bottom' : 'right bottom',
        display: 'flex',
        flexDirection: 'column',
        alignItems: isLeft ? 'flex-start' : 'flex-end',
        zIndex: 20,
      }}
    >
      {/* Main Cloud Bubble */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          border: '9px solid #111111',
          borderRadius: 64,
          padding: '24px 36px',
          boxShadow: '10px 12px 0px rgba(17,17,17,0.9)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          minWidth: isVertical ? 320 : 340,
          maxWidth: isVertical ? 480 : 460,
        }}
      >
        {spec.image && (
          <Img
            src={staticFile(spec.image)}
            style={{ height: isVertical ? 190 : 170, width: 'auto', objectFit: 'contain' }}
          />
        )}
        {spec.text && (
          <div
            style={{
              fontFamily: FONT,
              fontWeight: 900,
              fontSize: 32,
              color: '#D92B2B',
              textAlign: 'center',
            }}
          >
            {spec.text}
          </div>
        )}
      </div>
      {/* Trailing Thought Dots */}
      <div
        style={{
          marginTop: 10,
          marginLeft: isLeft ? 48 : 0,
          marginRight: !isLeft ? 48 : 0,
          width: 34,
          height: 34,
          borderRadius: '50%',
          backgroundColor: '#FFFFFF',
          border: '7px solid #111111',
        }}
      />
      <div
        style={{
          marginTop: 8,
          marginLeft: isLeft ? 24 : 0,
          marginRight: !isLeft ? 24 : 0,
          width: 20,
          height: 20,
          borderRadius: '50%',
          backgroundColor: '#FFFFFF',
          border: '5px solid #111111',
        }}
      />
    </div>
  );
};

export const WhipPanOverlay: React.FC<{ durationInFrames: number }> = ({ durationInFrames }) => {
  const frame = useCurrentFrame();
  const start = durationInFrames - 7;
  if (frame < start) return null;
  const p = interpolate(frame, [start, durationInFrames], [0, 1], { extrapolateRight: 'clamp' });
  const x = interpolate(p, [0, 1], [110, -110]);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden', zIndex: 50 }}>
      <div
        style={{
          position: 'absolute',
          inset: '-10%',
          transform: `translateX(${x}%) skewX(-14deg)`,
          background: 'linear-gradient(90deg, transparent 0%, rgba(17,17,17,0.92) 30%, #FFE033 50%, rgba(17,17,17,0.92) 70%, transparent 100%)',
          filter: 'blur(14px)',
        }}
      />
    </AbsoluteFill>
  );
};

export const ComicStrokeTitle: React.FC<{
  text: string;
  color?: string;
  fontSize?: number;
  delay?: number;
}> = ({ text, color = '#FFE033', fontSize = 78, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({
    frame: frame - delay,
    fps,
    config: { damping: 10, stiffness: 220, mass: 0.7 },
  });
  return (
    <div
      style={{
        fontFamily: FONT,
        fontWeight: 900,
        fontSize,
        color,
        textTransform: 'uppercase',
        letterSpacing: 1,
        WebkitTextStroke: '14px #111111',
        paintOrder: 'stroke fill',
        textShadow: '7px 8px 0px #111111',
        transform: `scale(${pop}) rotate(-3deg)`,
        opacity: interpolate(frame - delay, [0, 3], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
        textAlign: 'center',
      }}
    >
      {text}
    </div>
  );
};

export const CalloutBadge: React.FC<{
  text: string;
  atSec: number;
  color?: string;
}> = ({ text, atSec, color = '#FFE033' }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;
  const startFrame = Math.round(atSec * fps);
  if (frame < startFrame) return null;
  const local = frame - startFrame;
  const pop = spring({
    frame: local,
    fps,
    config: { damping: 9, stiffness: 240, mass: 0.65 },
  });
  return (
    <div
      style={{
        position: 'absolute',
        top: isVertical ? 232 : 62,
        right: isVertical ? 120 : 64,
        zIndex: 35,
        transform: `scale(${pop}) rotate(2deg)`,
        transformOrigin: 'center center',
        backgroundColor: '#111111',
        border: '6px solid #FFFFFF',
        borderRadius: 22,
        padding: isVertical ? '14px 28px' : '16px 34px',
        boxShadow: '8px 10px 0px rgba(17,17,17,0.85)',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: isVertical ? 48 : 56,
          color,
          letterSpacing: 1,
          whiteSpace: 'nowrap',
        }}
      >
        {text}
      </div>
    </div>
  );
};

const LottieLayer: React.FC<{ src: string; loop: boolean }> = ({ src, loop }) => {
  const [data, setData] = React.useState<LottieAnimationData | null>(null);
  const [handle] = React.useState(() => delayRender('Lottie ' + src));
  React.useEffect(() => {
    fetch(staticFile(src)).then(r => r.json()).then(d => { setData(d); continueRender(handle); }).catch(cancelRender);
  }, [src, handle]);
  return data && <Lottie animationData={data} loop={loop} style={{ width: '100%', height: '100%' }} />;
};

export const VideoVfxOverlay: React.FC<{ spec: VfxOverlaySpec; sceneDurFrames: number }> = ({
  spec,
  sceneDurFrames,
}) => {
  const { fps } = useVideoConfig();
  const from = Math.max(0, Math.round((spec.startSec ?? 0) * fps));
  const dur = spec.durationSec != null
    ? Math.max(1, Math.min(sceneDurFrames - from, Math.round(spec.durationSec * fps)))
    : Math.max(1, sceneDurFrames - from);
  if (from >= sceneDurFrames) return null;
  const lottie = /\.json$/i.test(spec.src);
  // WebM keeps its alpha channel. Default blend for it is normal, not screen.
  const alpha = lottie || /\.webm$/i.test(spec.src);

  return (
    <Sequence from={from} durationInFrames={dur}>
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          zIndex: 32,
          opacity: spec.opacity ?? (alpha ? 1 : 0.3),
          mixBlendMode: spec.blend ?? (alpha ? 'normal' : 'screen'),
        }}
      >
        {lottie ? <LottieLayer src={spec.src} loop={spec.loop !== false} /> : spec.loop !== false ? (
          <Loop durationInFrames={Math.max(15, Math.floor((spec.clipSec ?? 4) * fps))}>
            <OffthreadVideo
              src={staticFile(spec.src)}
              muted
              transparent={alpha}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </Loop>
        ) : (
          <OffthreadVideo
            src={staticFile(spec.src)}
            muted
            transparent={alpha}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        )}
      </AbsoluteFill>
    </Sequence>
  );
};

/** TikTok/Reels Karaoke Subtitle (2-4 words per chunk, NO bulky white box covering mascots!) */
export const KaraokeSubtitle: React.FC<{
  speaker: CharacterKey;
  text: string;
  durationInFrames: number;
  timings?: CaptionWord[];
}> = ({ speaker, text, durationInFrames, timings }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;

  const timed = timings?.length ? timings : undefined;
  const words = timed ? timed.map(w => w.word) : text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;

  // Group into punchy 3-4 word pages
  const pageSize = isVertical ? 4 : 6;
  const pages: string[][] = [];
  for (let i = 0; i < words.length; i += pageSize) {
    pages.push(words.slice(i, i + pageSize));
  }

  const progress = Math.min(0.999, Math.max(0, frame / Math.max(1, durationInFrames - 6)));
  const globalWordIdx = timed
    ? timed.findIndex(w => frame >= Math.floor(w.start * fps) && frame < Math.ceil(w.end * fps))
    : Math.floor(progress * words.length);
  if (globalWordIdx < 0) return null;
  const pageIdx = Math.min(pages.length - 1, Math.floor(globalWordIdx / pageSize));
  const localWordIdx = globalWordIdx - pageIdx * pageSize;
  const pageWords = pages[pageIdx];

  const pageStartFrame = timed ? Math.floor(timed[pageIdx * pageSize].start * fps) : Math.floor(((pageIdx * pageSize) / words.length) * Math.max(1, durationInFrames - 6));
  const pop = spring({ frame: frame - pageStartFrame, fps, config: { damping: 11, stiffness: 260, mass: 0.5 } });

  const badgeBg = speaker === 'cung' ? '#1E5631' : '#1D4E89';
  const badgeLabel = speaker === 'cung' ? 'CUNG' : 'CẦU';

  return (
    <div
      style={{
        position: 'absolute',
        bottom: isVertical ? 456 : 48,
        left: isVertical ? '47%' : '50%',
        transform: `translateX(-50%) scale(${0.88 + 0.12 * pop})`,
        width: isVertical ? '80%' : '84%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
        pointerEvents: 'none',
        zIndex: 30,
      }}
    >
      <div
        style={{
          backgroundColor: badgeBg,
          color: '#FFFFFF',
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: 24,
          padding: '4px 18px',
          borderRadius: 999,
          border: '4px solid #111111',
          boxShadow: '4px 4px 0px #111111',
        }}
      >
        {badgeLabel}
      </div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '12px 23px',
          textAlign: 'center',
        }}
      >
        {pageWords.map((w, i) => {
          const active = i === localWordIdx;
          return (
            <span
              key={i}
              style={{
                fontFamily: FONT,
                fontWeight: 900,
                fontSize: isVertical ? 54 : 52,
                color: active ? '#FFE033' : '#FFFFFF',
                WebkitTextStroke: '12px #111111',
                paintOrder: 'stroke fill',
                textShadow: '5px 6px 0px #111111',
                transform: active ? 'scale(1.12)' : 'scale(1)',
                display: 'inline-block',
              }}
            >
              {w}
            </span>
          );
        })}
      </div>
    </div>
  );
};

export const DialogueCaptionBar: React.FC<{
  speaker: CharacterKey;
  text: string;
}> = ({ speaker, text }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;
  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 210, mass: 0.6 } });

  const badgeBg = speaker === 'cung' ? '#1E5631' : '#1D4E89';
  const badgeLabel = speaker === 'cung' ? 'CUNG' : 'CẦU';

  return (
    <div
      style={{
        position: 'absolute',
        bottom: isVertical ? 456 : 44,
        left: isVertical ? '47%' : '50%',
        transform: `translateX(-50%) scale(${pop})`,
        backgroundColor: '#FFFFFF',
        border: '8px solid #111111',
        borderRadius: 28,
        padding: isVertical ? '12px 26px' : '20px 42px',
        boxShadow: '10px 10px 0px #111111',
        display: 'flex',
        flexDirection: isVertical ? 'column' : 'row',
        alignItems: isVertical ? 'flex-start' : 'center',
        gap: isVertical ? 6 : 24,
        width: isVertical ? '80%' : undefined,
        maxWidth: isVertical ? '80%' : '90%',
      }}
    >
      <div
        style={{
          backgroundColor: badgeBg,
          color: '#FFFFFF',
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: isVertical ? 30 : 34,
          padding: '6px 20px',
          borderRadius: 14,
          border: '5px solid #111111',
          whiteSpace: 'nowrap',
        }}
      >
        {badgeLabel}
      </div>
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: isVertical ? 38 : 40,
          color: '#111111',
          lineHeight: 1.28,
        }}
      >
        {text}
      </div>
    </div>
  );
};
