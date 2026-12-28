import React from 'react';
import { AbsoluteFill, Easing, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion';

/**
 * Demo ngắn cho một phong cách đã học (scripts/style-demo.mjs dựng props từ style-library/<id>.style.json):
 * đúng khung hình, bảng màu, độ dài shot và kiểu chuyển cảnh của phong cách; nội dung mẫu trung tính.
 * Không thay cho dựng thật — chỉ để người mới cài nhìn nhanh phong cách trước khi chọn.
 */
export type StyleDemoShot = { sec: number; title: string; sub?: string; kind?: 'title' | 'card' | 'list' | 'number'; items?: string[] };
export type StyleDemoProps = {
  width: number;
  height: number;
  fps: number;
  bg: string;
  accent: string;
  ink: string;
  label: string;
  transition: 'cut' | 'soft' | 'slide';
  character: boolean;
  shots: StyleDemoShot[];
};

export const styleDemoFrames = (p: StyleDemoProps) => Math.max(1, p.shots.reduce((a, s) => a + Math.round(s.sec * p.fps), 0));

const soften = (hex: string, amt: number) => {
  const n = parseInt(hex.replace('#', ''), 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) * (1 - amt) + 255 * amt);
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
};
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Nhân vật mẫu tự vẽ bằng SVG (không phải nhân vật của ai): thân tròn, mắt chớp, nhún theo nhịp. */
const Buddy: React.FC<{ size: number; accent: string; ink: string; frame: number }> = ({ size, accent, ink, frame }) => {
  const bob = Math.sin(frame / 6) * 4;
  const blink = frame % 90 > 84 ? 0.15 : 1;
  return (
    <svg width={size} height={size * 1.15} viewBox="-60 -70 120 138" style={{ overflow: 'visible' }}>
      <ellipse cx={0} cy={62} rx={40} ry={6} fill={ink} opacity={0.15} />
      <g transform={`translate(0 ${bob})`}>
        <path d="M-46 40 Q-50 -52 0 -56 Q50 -52 46 40 Q0 54 -46 40 Z" fill={accent} stroke={ink} strokeWidth={4} />
        <ellipse cx={-16} cy={-14} rx={7} ry={9 * blink} fill={ink} />
        <ellipse cx={16} cy={-14} rx={7} ry={9 * blink} fill={ink} />
        <path d="M-14 10 Q0 22 14 10" fill="none" stroke={ink} strokeWidth={4} strokeLinecap="round" />
        <circle cx={-28} cy={4} r={6} fill="#fff" opacity={0.35} />
      </g>
    </svg>
  );
};

const ShotView: React.FC<{ shot: StyleDemoShot; p: StyleDemoProps; dur: number; index: number }> = ({ shot, p, dur, index }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const unit = Math.min(width, height);
  const inT = p.transition === 'cut' ? 1 : interpolate(frame, [0, Math.min(10, dur / 2)], [0, 1], { ...clamp, easing: ease });
  const outT = p.transition === 'cut' ? 0 : interpolate(frame, [dur - 8, dur], [0, 1], { ...clamp, easing: ease });
  const slide = p.transition === 'slide' ? (1 - inT) * width * 0.08 - outT * width * 0.08 : 0;
  const titleIn = spring({ frame: frame - 2, fps, config: { damping: 16, stiffness: 140 } });
  const portrait = height > width;
  const cardBg = soften(p.bg, 0.12);
  const body = (() => {
    if (shot.kind === 'list' && shot.items) {
      return shot.items.map((it, i) => {
        const t = spring({ frame: frame - 6 - i * 6, fps, config: { damping: 18 } });
        return (
          <div key={it} style={{ display: 'flex', alignItems: 'center', gap: unit * 0.02, opacity: t, transform: `translateX(${(1 - t) * 40}px)`, fontSize: unit * 0.045, color: p.ink, margin: `${unit * 0.012}px 0` }}>
            <span style={{ width: unit * 0.03, height: unit * 0.03, borderRadius: '50%', background: p.accent, display: 'inline-block' }} />{it}
          </div>
        );
      });
    }
    if (shot.kind === 'number') {
      const v = Math.round(interpolate(frame, [4, Math.max(5, dur * 0.6)], [0, Number(shot.sub || 0)], { ...clamp, easing: ease }));
      return <div style={{ fontSize: unit * 0.2, fontWeight: 800, color: p.accent, lineHeight: 1 }}>{v}%</div>;
    }
    if (shot.kind === 'card') {
      return (
        <div style={{ background: cardBg, border: `4px solid ${p.accent}`, borderRadius: unit * 0.03, padding: unit * 0.04, fontSize: unit * 0.045, color: p.ink, maxWidth: width * 0.8, transform: `scale(${0.9 + 0.1 * titleIn})` }}>{shot.sub}</div>
      );
    }
    return shot.sub ? <div style={{ fontSize: unit * 0.045, color: p.ink, opacity: 0.8 * titleIn }}>{shot.sub}</div> : null;
  })();
  return (
    <AbsoluteFill style={{ opacity: inT * (1 - outT), transform: `translateX(${slide}px)` }}>
      <AbsoluteFill style={{ background: index % 2 ? soften(p.bg, 0.05) : p.bg }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: portrait ? '18%' : '14%', padding: `0 ${width * 0.08}px`, display: 'flex', flexDirection: 'column', gap: unit * 0.03, alignItems: 'flex-start' }}>
        <div style={{ fontFamily: '"Be Vietnam Pro", system-ui, sans-serif', fontWeight: 800, fontSize: unit * (shot.kind === 'title' ? 0.09 : 0.07), lineHeight: 1.15, color: p.ink, opacity: titleIn, transform: `translateY(${(1 - titleIn) * 30}px)` }}>
          {shot.title}
        </div>
        <div style={{ width: unit * 0.16 * titleIn, height: unit * 0.012, background: p.accent, borderRadius: 99 }} />
        <div style={{ fontFamily: '"Be Vietnam Pro", system-ui, sans-serif' }}>{body}</div>
      </div>
    </AbsoluteFill>
  );
};

export const StyleDemo: React.FC<StyleDemoProps> = (p) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  let cursor = 0;
  const seqs = p.shots.map((s, i) => {
    const dur = Math.max(2, Math.round(s.sec * p.fps));
    const from = cursor;
    cursor += dur;
    return { s, i, from, dur };
  });
  const unit = Math.min(width, height);
  // Nhân vật: kể tiếp thì lướt sang chỗ mới (không biến mất giữa các shot).
  const spots = [0.78, 0.2, 0.7, 0.3];
  const cur = seqs.findIndex((q) => frame >= q.from && frame < q.from + q.dur);
  const k = Math.max(0, cur);
  const prevX = spots[Math.max(0, k - 1) % spots.length];
  const curX = spots[k % spots.length];
  const t = interpolate(frame - (seqs[k]?.from ?? 0), [0, 14], [0, 1], { ...clamp, easing: ease });
  const x = k === 0 ? curX : prevX + (curX - prevX) * t;
  const size = unit * 0.24;
  return (
    <AbsoluteFill style={{ background: p.bg }}>
      {seqs.map(({ s, i, from, dur }) => (
        <Sequence key={i} from={from} durationInFrames={dur}>
          <ShotView shot={s} p={p} dur={dur} index={i} />
        </Sequence>
      ))}
      {p.character && (
        <div style={{ position: 'absolute', left: width * x - size / 2, bottom: height * 0.06 }}>
          <Buddy size={size} accent={p.accent} ink={p.ink} frame={frame} />
        </div>
      )}
      <div style={{ position: 'absolute', left: unit * 0.04, top: unit * 0.04, padding: `${unit * 0.01}px ${unit * 0.025}px`, borderRadius: 99, background: p.accent, color: p.bg, fontFamily: '"Be Vietnam Pro", system-ui, sans-serif', fontWeight: 700, fontSize: unit * 0.028 }}>
        DEMO · {p.label}
      </div>
    </AbsoluteFill>
  );
};
