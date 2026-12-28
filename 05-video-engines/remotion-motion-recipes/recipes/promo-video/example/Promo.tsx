// Ví dụ ĐÃ CHẠY THỬ (Remotion 4) của công thức promo-video: giảm giá %, giá cũ gạch → giá mới đếm xuống, mã, CTA.
// Khác bản gốc iart.ai: AbsoluteFill (bản gốc gõ nhầm "AbstractFill"), đếm ngược tất định (không Date.now()), tiền VNĐ.
import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

export type Offer = { brand: string; occasion: string; product: string; was: number; discount: number; now?: number; code: string; endsInSec: number; cta: string; url: string };
export const defaultOffer: Offer = { brand: 'STUDIO', occasion: 'FLASH SALE', product: 'Khoá học Edit', was: 1990000, discount: 0.4, code: 'STUDIO40', endsInSec: 6 * 3600, cta: 'ĐĂNG KÝ NGAY', url: 'example.com/sale' };

const SNAP = { damping: 12, mass: 0.7, stiffness: 140 };
const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });
export function priceModel(o: Offer) {
  const now = Math.round(o.now ?? o.was * (1 - o.discount));
  return { now, was: o.was, pct: Math.round((1 - now / o.was) * 100) };
}

export const Promo: React.FC<{ offer?: Offer; accent?: string; bg?: string; fg?: string; font?: string }> = ({ offer = defaultOffer, accent = '#ff3d2e', bg = '#0b0b10', fg = '#ffffff', font = 'Be Vietnam Pro, Arial, sans-serif' }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const m = priceModel(offer);
  const enter = (at: number) => spring({ frame: frame - at, fps, config: SNAP });
  const hook = enter(0), badge = enter(27), codeIn = enter(210), ctaIn = enter(270);
  const f = frame - 60;
  const strike = interpolate(f, [0, 12], [0, 100], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const t = spring({ frame: f - 8, fps, config: { damping: 18, mass: 0.6 } });
  const shown = Math.round(m.was + (m.now - m.was) * t);
  const pop = interpolate(t, [0.9, 1], [1.12, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const left = Math.max(0, offer.endsInSec - frame / fps);
  const hms = [left / 3600, (left % 3600) / 60, left % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':');
  return (
    <AbsoluteFill style={{ background: bg, color: fg, fontFamily: font, alignItems: 'center', textAlign: 'center' }}>
      <div style={{ position: 'absolute', top: 160, opacity: hook, transform: `translateY(${(1 - hook) * -30}px)`, letterSpacing: 4 }}>
        <div style={{ fontSize: 40, opacity: 0.7 }}>{offer.brand}</div>
        <div style={{ fontSize: 96, fontWeight: 900 }}>{offer.occasion}</div>
      </div>
      <div style={{ position: 'absolute', top: 420, transform: `scale(${badge})`, color: accent, fontWeight: 900, fontSize: 300, lineHeight: 1 }}>
        -{m.pct}%
      </div>
      <div style={{ position: 'absolute', top: 820, fontSize: 54, fontWeight: 700, opacity: enter(45) }}>{offer.product}</div>
      <div style={{ position: 'absolute', top: 940, fontVariantNumeric: 'tabular-nums' }}>
        <span style={{ position: 'relative', opacity: 0.55, fontSize: 64 }}>
          {vnd.format(m.was)}
          <span style={{ position: 'absolute', left: 0, top: '50%', height: 6, background: accent, width: `${strike}%` }} />
        </span>
        <div style={{ fontSize: 130, fontWeight: 800, transform: `scale(${pop})` }}>{vnd.format(shown)}</div>
      </div>
      <div style={{ position: 'absolute', bottom: 420, opacity: codeIn, transform: `translateY(${(1 - codeIn) * 20}px)` }}>
        <span style={{ fontFamily: 'monospace', fontSize: 60, padding: '12px 28px', border: `3px dashed ${accent}`, borderRadius: 14 }}>{offer.code}</span>
        <div style={{ marginTop: 22, fontSize: 40, fontVariantNumeric: 'tabular-nums' }}>Kết thúc sau {hms}</div>
      </div>
      <div style={{ position: 'absolute', bottom: 180, transform: `scale(${ctaIn})` }}>
        <div style={{ fontSize: 72, fontWeight: 900, color: accent }}>{offer.cta}</div>
        <div style={{ fontSize: 38, opacity: 0.8 }}>{offer.url}</div>
      </div>
    </AbsoluteFill>
  );
};
