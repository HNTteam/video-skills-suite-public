import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

/**
 * Reel ưu đãi 15 giây (9:16) dựng từ một file JSON: câu mở → 3 lợi ích → giá cũ/giá mới → kêu gọi + hạn.
 * Viết riêng cho video-skills-suite (skill reel-uu-dai-15s). Màu, chữ, ảnh sản phẩm đều lấy từ props.
 */
export type OfferReelProps = {
  brand: string;
  hook: string;
  benefits: string[];
  oldPrice?: number;
  newPrice: number;
  currency?: string;
  priceNote?: string;
  cta: string;
  deadline?: string;
  image?: string;
  bg?: string;
  accent?: string;
  ink?: string;
};

export const OFFER_FRAMES = 450;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const money = (v: number, cur: string) => `${Math.round(v).toLocaleString('vi-VN')}${cur}`;
const font = '"Be Vietnam Pro", system-ui, sans-serif';

const Backdrop: React.FC<{ bg: string; accent: string }> = ({ bg, accent }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: bg, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: -400, transform: `rotate(-18deg) translateY(${(f * 1.2) % 160}px)`, backgroundImage: `repeating-linear-gradient(0deg, ${accent}14 0 60px, transparent 60px 160px)` }} />
      <div style={{ position: 'absolute', width: 900, height: 900, borderRadius: '50%', right: -380, top: -300, background: `${accent}30`, filter: 'blur(40px)' }} />
    </AbsoluteFill>
  );
};

const Hook: React.FC<{ p: Required<OfferReelProps> }> = ({ p }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f, fps, config: { damping: 12, stiffness: 160 } });
  const words = p.hook.split(' ');
  return (
    <AbsoluteFill style={{ justifyContent: 'center', padding: '0 90px' }}>
      <div style={{ fontFamily: font, fontWeight: 900, fontSize: 118, lineHeight: 1.08, color: p.ink, transform: `scale(${0.85 + 0.15 * s})` }}>
        {words.map((w, i) => {
          const t = interpolate(f, [i * 3, i * 3 + 8], [0, 1], { ...clamp, easing: ease });
          return <span key={i} style={{ display: 'inline-block', marginRight: 26, opacity: t, transform: `translateY(${(1 - t) * 40}px)`, color: i === words.length - 1 ? p.accent : p.ink }}>{w}</span>;
        })}
      </div>
    </AbsoluteFill>
  );
};

const Benefits: React.FC<{ p: Required<OfferReelProps> }> = ({ p }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ justifyContent: 'center', padding: '0 80px', gap: 46 }}>
      {p.image && <Img src={p.image.startsWith('http') ? p.image : staticFile(p.image)} style={{ width: 620, alignSelf: 'center', borderRadius: 40, marginBottom: 30, opacity: interpolate(f, [0, 12], [0, 1], clamp) }} />}
      {p.benefits.slice(0, 3).map((b, i) => {
        const t = spring({ frame: f - i * 45, fps, config: { damping: 16 } });
        return (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 34, opacity: t, transform: `translateX(${(1 - t) * -120}px)` }}>
            <div style={{ width: 96, height: 96, borderRadius: 28, background: p.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width={56} height={56} viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke={p.bg} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={24} strokeDashoffset={24 * (1 - interpolate(f - i * 45, [6, 20], [0, 1], clamp))} /></svg>
            </div>
            <div style={{ fontFamily: font, fontWeight: 800, fontSize: 64, lineHeight: 1.15, color: p.ink }}>{b}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Price: React.FC<{ p: Required<OfferReelProps> }> = ({ p }) => {
  const f = useCurrentFrame();
  const strike = interpolate(f, [10, 26], [0, 100], { ...clamp, easing: ease });
  const val = interpolate(f, [24, 60], [p.oldPrice || p.newPrice * 1.5, p.newPrice], { ...clamp, easing: ease });
  const pop = interpolate(f, [56, 64, 72], [1, 1.1, 1], clamp);
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', gap: 30 }}>
      {p.oldPrice > 0 && (
        <div style={{ position: 'relative', fontFamily: font, fontWeight: 700, fontSize: 78, color: p.ink, opacity: 0.6 }}>
          {money(p.oldPrice, p.currency)}
          <div style={{ position: 'absolute', left: -10, top: '52%', height: 9, width: `calc(${strike}% + 20px)`, background: p.accent, borderRadius: 6, transform: 'rotate(-6deg)' }} />
        </div>
      )}
      <div style={{ fontFamily: font, fontWeight: 900, fontSize: 170, color: p.accent, transform: `scale(${pop})`, letterSpacing: -4 }}>{money(val, p.currency)}</div>
      {p.priceNote && <div style={{ fontFamily: font, fontWeight: 700, fontSize: 52, color: p.ink, opacity: interpolate(f, [60, 75], [0, 1], clamp) }}>{p.priceNote}</div>}
    </AbsoluteFill>
  );
};

const Cta: React.FC<{ p: Required<OfferReelProps> }> = ({ p }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f, fps, config: { damping: 13 } });
  const pulse = 1 + Math.sin(f / 5) * 0.03;
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', gap: 50 }}>
      <div style={{ fontFamily: font, fontWeight: 900, fontSize: 84, color: p.ink }}>{p.brand}</div>
      <div style={{ fontFamily: font, fontWeight: 900, fontSize: 76, padding: '40px 80px', borderRadius: 999, background: p.accent, color: p.bg, transform: `scale(${s * pulse})`, boxShadow: `0 20px 60px ${p.accent}66` }}>{p.cta}</div>
      {p.deadline && <div style={{ fontFamily: font, fontWeight: 700, fontSize: 50, color: p.ink, padding: '18px 40px', border: `4px solid ${p.ink}`, borderRadius: 999, opacity: interpolate(f, [12, 24], [0, 1], clamp) }}>{p.deadline}</div>}
    </AbsoluteFill>
  );
};

export const OfferReel15: React.FC<OfferReelProps> = (props) => {
  const p: Required<OfferReelProps> = { oldPrice: 0, currency: 'đ', priceNote: '', deadline: '', image: '', bg: '#0F1115', accent: '#FFB020', ink: '#FFFFFF', ...props };
  const f = useCurrentFrame();
  // 0–2,5 s câu mở · 2,5–8,5 s ba lợi ích · 8,5–12 s giá · 12–15 s kêu gọi
  const parts: [number, number, React.ReactNode][] = [[0, 75, <Hook p={p} />], [75, 180, <Benefits p={p} />], [255, 105, <Price p={p} />], [360, 90, <Cta p={p} />]];
  return (
    <AbsoluteFill>
      <Backdrop bg={p.bg} accent={p.accent} />
      {parts.map(([from, dur, node], i) => (
        <Sequence key={i} from={from} durationInFrames={dur}>
          <AbsoluteFill style={{ opacity: interpolate(f - from, [0, 6, dur - 6, dur], [0, 1, 1, i === parts.length - 1 ? 1 : 0], clamp) }}>{node}</AbsoluteFill>
        </Sequence>
      ))}
      <div style={{ position: 'absolute', left: 0, bottom: 0, height: 14, width: `${(f / OFFER_FRAMES) * 100}%`, background: p.accent }} />
    </AbsoluteFill>
  );
};

export const SAMPLE_OFFER: OfferReelProps = {
  brand: 'Cửa hàng Mẫu',
  hook: 'Bình giữ nhiệt giảm nửa giá',
  benefits: ['Giữ nóng 12 giờ', 'Thép không gỉ, không mùi', 'Bảo hành 1 năm'],
  oldPrice: 390000,
  newPrice: 195000,
  priceNote: 'Chỉ 3 ngày cuối tuần',
  cta: 'Đặt ngay',
  deadline: 'Hết hạn Chủ nhật 23:59',
};
