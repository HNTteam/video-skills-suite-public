import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

/**
 * Vẽ ranh đất / chia lô lên ảnh hoặc video flycam (skill ve-lo-dat-flycam). Viết riêng cho video-skills-suite.
 * Toạ độ điểm là tỉ lệ 0–1 theo khung hình (đo bằng cách mở 1 khung hình và đọc vị trí góc lô).
 * Thứ tự: tiêu đề → ranh tổng vẽ dần có quầng sáng → từng lô vẽ + tô màu theo tình trạng → nhãn lô → mốc khoảng cách → chú thích.
 */
type Pt = [number, number];
export type PlotLot = { id: string; points: Pt[]; area?: string; price?: string; status?: 'con' | 'giu-cho' | 'da-ban' };
export type PlotLandmark = { label: string; at: Pt; distance: string };
export type PlotOverlayProps = {
  width: number;
  height: number;
  durationSec: number;
  background?: { type: 'image' | 'video' | 'none'; src?: string; startSec?: number };
  title: string;
  subtitle?: string;
  boundary?: Pt[];
  lots: PlotLot[];
  landmarks?: PlotLandmark[];
  color?: string;
};

export const plotFrames = (p: PlotOverlayProps, fps = 30) => Math.max(30, Math.round(p.durationSec * fps));
const ease = Easing.bezier(0.33, 1, 0.68, 1);
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const font = '"Be Vietnam Pro", system-ui, sans-serif';
const STATUS = { con: ['#2BD67B', 'Còn trống'], 'giu-cho': ['#FFC233', 'Đang giữ chỗ'], 'da-ban': ['#FF5A5A', 'Đã bán'] } as const;

const perimeter = (pts: [number, number][]) => pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);
const centroid = (pts: [number, number][]) => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length] as [number, number];

const Ground: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(160deg, #4E7A3A, #2F5527 60%, #24421F)', transform: `scale(${1.04 + f * 0.0003})` }}>
      <div style={{ position: 'absolute', left: '-10%', right: '-10%', top: '62%', height: 70, background: '#8A8F93', transform: 'rotate(-4deg)' }} />
      <div style={{ position: 'absolute', top: '-10%', bottom: '-10%', left: '18%', width: 46, background: '#8A8F93', transform: 'rotate(8deg)' }} />
    </AbsoluteFill>
  );
};

export const PlotOverlay: React.FC<PlotOverlayProps> = (p) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const color = p.color || '#FFFFFF';
  const px = (pts: Pt[]) => pts.map(([x, y]) => [x * W, y * H] as [number, number]);
  const path = (pts: [number, number][]) => `M${pts.map((q) => q.join(' ')).join(' L')} Z`;
  const unit = Math.min(W, H);
  const bStart = Math.round(0.8 * fps), bDur = Math.round(1.6 * fps);
  const lotStart = bStart + bDur, lotStep = Math.max(6, Math.round(0.45 * fps));
  const lmStart = lotStart + p.lots.length * lotStep + Math.round(0.4 * fps);
  const bg = p.background?.type === 'image' && p.background.src
    ? <Img src={p.background.src.startsWith('http') ? p.background.src : staticFile(p.background.src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
    : p.background?.type === 'video' && p.background.src
      ? <OffthreadVideo src={p.background.src.startsWith('http') ? p.background.src : staticFile(p.background.src)} startFrom={Math.round((p.background.startSec || 0) * fps)} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      : <Ground />;
  const titleIn = spring({ frame: f, fps, config: { damping: 18 } });
  const B = p.boundary ? px(p.boundary) : null;
  const bLen = B ? perimeter(B) : 0;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill>{bg}</AbsoluteFill>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, #0008 0%, #0000 30%, #0000 70%, #0009 100%)' }} />
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={unit * 0.008} result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {B && (
          <path d={path(B)} fill="none" stroke={color} strokeWidth={unit * 0.006} strokeLinejoin="round" filter="url(#glow)"
            strokeDasharray={bLen} strokeDashoffset={bLen * (1 - interpolate(f, [bStart, bStart + bDur], [0, 1], { ...clamp, easing: ease }))} />
        )}
        {p.lots.map((lot, i) => {
          const P = px(lot.points);
          const len = perimeter(P);
          const s0 = lotStart + i * lotStep;
          const draw = interpolate(f, [s0, s0 + lotStep * 1.6], [0, 1], { ...clamp, easing: ease });
          const fill = interpolate(f, [s0 + lotStep, s0 + lotStep * 2.2], [0, 0.38], clamp);
          const c = STATUS[lot.status || 'con'][0];
          return (
            <g key={lot.id}>
              <path d={path(P)} fill={c} fillOpacity={fill} stroke="none" />
              <path d={path(P)} fill="none" stroke={c} strokeWidth={unit * 0.004} strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * (1 - draw)} filter="url(#glow)" />
            </g>
          );
        })}
        {(p.landmarks || []).map((lm, i) => {
          const from = B ? centroid(B) : [W / 2, H / 2];
          const to = [lm.at[0] * W, lm.at[1] * H];
          const t = interpolate(f, [lmStart + i * 10, lmStart + i * 10 + 18], [0, 1], { ...clamp, easing: ease });
          return <line key={lm.label} x1={from[0]} y1={from[1]} x2={from[0] + (to[0] - from[0]) * t} y2={from[1] + (to[1] - from[1]) * t} stroke="#FFFFFF" strokeWidth={unit * 0.003} strokeDasharray={`${unit * 0.012} ${unit * 0.01}`} />;
        })}
      </svg>
      {p.lots.map((lot, i) => {
        const [cx, cy] = centroid(px(lot.points));
        const t = spring({ frame: f - (lotStart + i * lotStep + lotStep), fps, config: { damping: 14 } });
        return (
          <div key={lot.id} style={{ position: 'absolute', left: cx, top: cy, transform: `translate(-50%, -50%) scale(${t})`, textAlign: 'center', fontFamily: font, color: '#fff', textShadow: '0 2px 8px #000a' }}>
            <div style={{ fontWeight: 900, fontSize: unit * 0.034 }}>{lot.id}</div>
            {lot.area && <div style={{ fontWeight: 700, fontSize: unit * 0.022 }}>{lot.area}</div>}
            {lot.price && <div style={{ fontWeight: 700, fontSize: unit * 0.022, color: '#FFE08A' }}>{lot.price}</div>}
          </div>
        );
      })}
      {(p.landmarks || []).map((lm, i) => {
        const t = spring({ frame: f - (lmStart + i * 10 + 14), fps, config: { damping: 14 } });
        return (
          <div key={lm.label} style={{ position: 'absolute', left: lm.at[0] * W, top: lm.at[1] * H, transform: `translate(-50%, -120%) scale(${t})`, fontFamily: font, background: '#fff', color: '#111', borderRadius: 999, padding: `${unit * 0.008}px ${unit * 0.02}px`, fontWeight: 800, fontSize: unit * 0.022, whiteSpace: 'nowrap' }}>
            {lm.label} · {lm.distance}
          </div>
        );
      })}
      <div style={{ position: 'absolute', left: unit * 0.05, top: unit * 0.05, fontFamily: font, color: '#fff', opacity: titleIn, transform: `translateY(${(1 - titleIn) * -20}px)`, textShadow: '0 2px 10px #000a' }}>
        <div style={{ fontWeight: 900, fontSize: unit * 0.05 }}>{p.title}</div>
        {p.subtitle && <div style={{ fontWeight: 600, fontSize: unit * 0.028, opacity: 0.9 }}>{p.subtitle}</div>}
      </div>
      <div style={{ position: 'absolute', right: unit * 0.05, bottom: unit * 0.05, display: 'flex', gap: unit * 0.025, fontFamily: font, color: '#fff', fontWeight: 700, fontSize: unit * 0.022, opacity: interpolate(f, [lmStart, lmStart + 15], [0, 1], clamp), background: '#0008', padding: `${unit * 0.012}px ${unit * 0.025}px`, borderRadius: unit * 0.015 }}>
        {Object.values(STATUS).map(([c, label]) => <span key={label} style={{ display: 'flex', alignItems: 'center', gap: unit * 0.008 }}><span style={{ width: unit * 0.02, height: unit * 0.02, borderRadius: 4, background: c }} />{label}</span>)}
      </div>
    </AbsoluteFill>
  );
};

export const SAMPLE_PLOT: PlotOverlayProps = {
  width: 1920,
  height: 1080,
  durationSec: 9,
  background: { type: 'none' },
  title: 'Phân lô mẫu — 3 lô mặt tiền',
  subtitle: 'Dữ liệu minh hoạ',
  boundary: [[0.3, 0.2], [0.78, 0.24], [0.74, 0.58], [0.27, 0.55]],
  lots: [
    { id: 'A1', points: [[0.3, 0.2], [0.46, 0.213], [0.445, 0.56], [0.27, 0.55]], area: '120 m²', price: '1,2 tỷ', status: 'da-ban' },
    { id: 'A2', points: [[0.46, 0.213], [0.62, 0.227], [0.6, 0.57], [0.445, 0.56]], area: '118 m²', price: '1,18 tỷ', status: 'giu-cho' },
    { id: 'A3', points: [[0.62, 0.227], [0.78, 0.24], [0.74, 0.58], [0.6, 0.57]], area: '125 m²', price: '1,25 tỷ', status: 'con' },
  ],
  landmarks: [
    { label: 'Trường học', at: [0.12, 0.3], distance: '300 m' },
    { label: 'Chợ', at: [0.9, 0.78], distance: '650 m' },
  ],
  color: '#FFFFFF',
};
