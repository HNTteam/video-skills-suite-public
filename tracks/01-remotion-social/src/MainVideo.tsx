import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

export type MainVideoProps = {
  title: string;
  subtitle: string;
  /** Xưởng Dựng: render nền không chữ (chữ thành lớp sửa được). Mặc định false → render như cũ. */
  hideText?: boolean;
};

export const MainVideo: React.FC<MainVideoProps> = ({ title, subtitle, hideText = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const scale = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const opacity = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0b1120',
        justifyContent: 'center',
        alignItems: 'center',
        fontFamily: 'sans-serif',
        color: '#f8fafc',
        padding: 80,
      }}
    >
      {!hideText && (
        <div style={{ transform: `scale(${scale})`, opacity, textAlign: 'center' }}>
          <h1 style={{ fontSize: 84, margin: 0, color: '#f97316' }}>{title}</h1>
          <p style={{ fontSize: 40, marginTop: 24, color: '#cbd5e1' }}>{subtitle}</p>
        </div>
      )}
    </AbsoluteFill>
  );
};
