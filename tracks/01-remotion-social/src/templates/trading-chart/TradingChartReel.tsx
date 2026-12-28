// Composition "TradingChartReel": video giải thích biểu đồ giao dịch, chữ/hiệu ứng bám đúng từ trong lời đọc.
// Dữ liệu tập = props { episode, words }. Thiếu cụm từ, sai chỉ số nến → dừng render với thông báo rõ.
import React, { useMemo } from 'react';
import { AbsoluteFill, Audio, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig, type CalculateMetadataFunction } from 'remotion';
import type { ResolvedEpisode, TradingEpisode, WordsFile } from './lib/types.ts';
import { resolveEpisode } from './lib/resolve.ts';
import { cameraAt, FONT_SIZES, geometry, lowerUse, plotAreas, statBox, textW, visibleCount } from './lib/layout.ts';
import { alphaOf, Candles, Grid, LineCompare, MacdPane, makeCalc, OverlayView, ramp, RsiPane, Volume, type Ctx } from './ChartParts.tsx';
import { FONT, THEMES, toneColor } from './theme.ts';
import { ensureFonts } from './fonts.ts';
import { bgmVolumeAt, sfxCues } from './lib/sound.ts';
import { Sequence } from 'remotion';

ensureFonts();

export type TradingChartProps = { episode: TradingEpisode; words: WordsFile };

export const formatSize = (f: TradingEpisode['format']) => (f === '1:1' ? { width: 1080, height: 1080 } : f === '16:9' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });

export const calculateTradingMetadata: CalculateMetadataFunction<TradingChartProps> = ({ props }) => {
  const r = resolveEpisode(props.episode, props.words);
  return { durationInFrames: Math.max(30, Math.ceil(r.total * 30)), fps: 30, ...formatSize(r.format) };
};

const src = (p: string) => (/^(https?:|data:|blob:)/.test(p) ? p : staticFile(p));

export const TradingChartReel: React.FC<TradingChartProps> = ({ episode, words }) => {
  const e: ResolvedEpisode = useMemo(() => resolveEpisode(episode, words), [episode, words]);
  const calc = useMemo(() => makeCalc(e.candles), [e]);
  const frame = useCurrentFrame(); const { fps } = useVideoConfig(); const t = frame / fps;
  const th = THEMES[e.theme]; const g = geometry(e.format, e.corner?.position, Boolean(e.corner));
  const si = Math.max(0, e.scenes.findIndex((s) => t >= s.t0 && t < s.t1)); const scene = e.scenes[si] ?? e.scenes[e.scenes.length - 1];
  const prev = e.scenes[si - 1];
  const panes = scene.panes ?? [];
  // các ô chỉ báo đổi chỗ mượt: dùng bố cục của cảnh mới sau 0,5 s
  const use = lowerUse(g, scene, t);
  const statT = Math.min(...scene.overlays.filter((o) => o.type === 'stat').map((o) => o.t0));
  const switchAt = use === 'stats' && statT > scene.t0 + 0.05 ? statT : scene.t0;
  const prevUse = switchAt > scene.t0 ? lowerUse(g, scene, switchAt - 0.001) : lowerUse(g, prev, prev?.t1);
  const areas = plotAreas(g, panes, use);
  const cam = cameraAt(e, t); const vis = visibleCount(e, t);
  const c: Ctx = { e, g, th, t, fps, cam, vis, price: areas.price, panes, use };
  // ô phụ 9:16: hiện mượt khi đổi loại nội dung giữa hai cảnh
  const lowerA = use === prevUse ? 1 : Math.min(ramp(t, switchAt, 0.45), 1);
  const lowerCard = use === 'panes' || use === 'volume';
  // khối lượng rời ô dưới (khi ô số liệu hiện ra): mờ dần ở ô dưới, hiện dần trong biểu đồ — không nhảy chỗ
  const volLeaving = Boolean(g.lower) && prevUse === 'volume' && use !== 'volume' && lowerA < 1 && panes.includes('volume' as never);
  const oldVolArea = volLeaving ? plotAreas(g, panes, 'volume').vol : null;
  const paneIn = (p: string) => (panes.includes(p as never) ? Math.min(ramp(t, scene.t0, 0.5) + (prev?.panes?.includes(p as never) ? 1 : 0), 1) : 0);
  const panelVolA = paneIn('volume') * (volLeaving ? lowerA : 1);
  const isLine = scene.chart === 'line'; const lineIn = ramp(t, scene.t0, 0.45);
  const head = scene.headline; const headA = Math.min(ramp(t, scene.t0, 0.3), 1);
  const cap = e.captions.find((x) => t >= x.start - 0.1 && t <= x.end + 0.25);
  const stats = scene.overlays.filter((o) => o.type === 'stat');
  const talking = e.words.some((w) => t >= w.start && t <= w.end);
  const cues = useMemo(() => (e.sound?.pack ? sfxCues(e) : []), [e]);

  return (
    <AbsoluteFill style={{ background: th.bg, fontFamily: FONT }}>
      {e.voice && <Audio src={src(e.voice)} />}
      {typeof e.sound?.bgm === 'string' && <Audio src={src(e.sound.bgm)} loop volume={(f) => bgmVolumeAt(f / fps, e.words, e.total, e.sound?.bgmVolume ?? 0.14, e.sound?.duckVolume ?? 0.05)} />}
      {cues.map((q, k) => <Sequence key={k} from={Math.round(q.t * fps)} durationInFrames={Math.round(1.5 * fps)} layout="none"><Audio src={src(q.file)} volume={q.vol} /></Sequence>)}

      {/* tiêu đề + mã + khung */}
      <div style={{ position: 'absolute', left: g.title.x, top: g.title.y, width: g.title.w, height: g.title.h, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        {e.title && <div style={{ color: th.dim, fontWeight: 800, fontSize: 30 * g.s, letterSpacing: 1, textTransform: 'uppercase' }}>{e.title}</div>}
        {head && <div style={{ color: th.text, fontWeight: 900, fontSize: FONT_SIZES.headline * g.s, lineHeight: 1.12, opacity: headA, transform: `translateY(${(1 - headA) * 14}px)` }}>{head}</div>}
      </div>
      <div style={{ position: 'absolute', left: g.panel.x, top: g.panel.y, width: g.panel.w, height: g.panel.h, borderRadius: 24, background: th.panel, border: `3px solid ${th.grid}` }} />
      {(e.symbol || e.timeframe) && (
        <div style={{ position: 'absolute', left: g.panel.x + 22, top: g.panel.y + 18, display: 'flex', gap: 12, alignItems: 'center' }}>
          {e.symbol && <div style={{ color: th.text, fontWeight: 900, fontSize: 30 * g.s }}>{e.symbol}</div>}
          {e.timeframe && <div style={{ color: th.dim, fontWeight: 700, fontSize: 26 * g.s, border: `2px solid ${th.grid}`, borderRadius: 10, padding: '2px 10px' }}>{e.timeframe}</div>}
        </div>
      )}
      <div style={{ position: 'absolute', right: g.W - (g.panel.x + g.panel.w) + 22, top: g.panel.y + 20, color: th.dim, fontWeight: 700, fontSize: 22 * g.s, textAlign: 'right', maxWidth: g.panel.w * 0.6 }}>
        {e.illustrative ? 'Minh họa — không phải giá thực' : e.sourceNote}
      </div>

      {lowerCard && g.lower && (
        <div style={{ position: 'absolute', left: g.lower.x, top: g.lower.y, width: g.lower.w, height: g.lower.h, borderRadius: 24, background: th.panel, border: `3px solid ${th.grid}`, opacity: lowerA }}>
          {use === 'volume' && <div style={{ position: 'absolute', left: 22, top: 12, color: th.dim, fontWeight: 800, fontSize: 24 * g.s }}>Khối lượng</div>}
        </div>
      )}
      <svg width={g.W} height={g.H} style={{ position: 'absolute', inset: 0 }}>
        <defs><clipPath id="tc-plot"><rect x={areas.inner.x - 6} y={areas.inner.y - 50} width={areas.inner.w + g.axisW + 12} height={areas.inner.h + 56} /></clipPath>
          <clipPath id="tc-price"><rect x={areas.price.x} y={areas.price.y - 50} width={areas.price.w} height={areas.price.h + 50} /></clipPath></defs>
        <g clipPath="url(#tc-plot)">
          <g opacity={isLine ? 1 - lineIn : 1}>
            <Grid c={c} />
            <g clipPath="url(#tc-price)">
              {!areas.volInLower && panelVolA > 0 && <Volume c={c} area={areas.vol} alpha={panelVolA} />}
              {/* lớp nền (vùng, profile) vẽ dưới nến */}
              {scene.overlays.filter((o) => ['zone', 'volumeProfile', 'position', 'channel'].includes(o.type)).map((o) => <OverlayView key={o.key} c={c} o={o} calc={calc} />)}
              {prev && t < scene.t0 + 0.4 && prev.overlays.filter((o) => ['zone', 'volumeProfile'].includes(o.type)).map((o) => <g key={o.key} opacity={1 - ramp(t, scene.t0, 0.4)}><OverlayView c={{ ...c }} o={{ ...o, t1: scene.t0 + 0.5 }} calc={calc} /></g>)}
              <Candles c={c} />
              {scene.overlays.filter((o) => ['ma', 'level', 'trendline', 'smc', 'arrow', 'marker'].includes(o.type)).map((o) => <OverlayView key={o.key} c={c} o={o} calc={calc} />)}
            </g>
            {/* nhãn giá trên trục + callout được phép ra ngoài ô giá */}
            {scene.overlays.filter((o) => ['priceTag', 'callout'].includes(o.type)).map((o) => <OverlayView key={o.key} c={c} o={o} calc={calc} />)}
            {!areas.lower && areas.subs.rsi && <RsiPane c={c} area={areas.subs.rsi} alpha={paneIn('rsi')} values={calc.rsi} />}
            {!areas.lower && areas.subs.macd && <MacdPane c={c} area={areas.subs.macd} alpha={paneIn('macd')} m={calc.macd} />}
          </g>
          {isLine && <g opacity={lineIn}><LineCompare c={c} t0={scene.t0} /></g>}
        </g>
        {oldVolArea && g.lower && (
          <g opacity={1 - lowerA}>
            <rect x={g.lower.x} y={g.lower.y} width={g.lower.w} height={g.lower.h} rx={24} fill={th.panel} stroke={th.grid} strokeWidth={3} />
            <text x={g.lower.x + 22} y={g.lower.y + 38} fill={th.dim} fontWeight={800} fontSize={24 * g.s} fontFamily={FONT}>Khối lượng</text>
            <Volume c={c} area={oldVolArea} alpha={1} />
          </g>
        )}
        {areas.lower && (
          <g opacity={lowerA}>
            <defs><clipPath id="tc-lower"><rect x={areas.lower.x} y={areas.lower.y} width={areas.lower.w} height={areas.lower.h} rx={24} /></clipPath></defs>
            <g clipPath="url(#tc-lower)">
              {areas.volInLower && <Volume c={c} area={areas.vol} alpha={1} />}
              {areas.subs.rsi && <RsiPane c={c} area={areas.subs.rsi} alpha={1} values={calc.rsi} />}
              {areas.subs.macd && <MacdPane c={c} area={areas.subs.macd} alpha={1} m={calc.macd} />}
            </g>
          </g>
        )}
      </svg>

      {/* số liệu (stat) */}
      {stats.map((o, k) => {
        if (o.type !== 'stat') return null; const r = statBox(g, k, o.label, o.value); const a = alphaOf(o, t); if (a <= 0) return null;
        const col = toneColor(th, o.tone, 'accent'); const sq = g.W === g.H;
        return (
          <div key={o.key} style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, opacity: a, transform: `translateY(${(1 - a) * 18}px)`, borderRadius: 16, border: `3px solid ${col}`, background: th.box, display: 'flex', flexDirection: sq ? 'row' : 'column', alignItems: sq ? 'center' : 'flex-start', justifyContent: 'center', gap: sq ? 14 : 2, padding: '0 22px', boxSizing: 'border-box' }}>
            <div style={{ color: th.dim, fontWeight: 700, fontSize: FONT_SIZES.statLabel * g.s }}>{o.label}</div>
            <div style={{ color: col, fontWeight: 900, fontSize: (sq ? 40 : FONT_SIZES.stat) * g.s, lineHeight: 1.05 }}>{o.value}</div>
          </div>
        );
      })}

      {/* người nói ở góc (video thật, quay sẵn) */}
      {e.corner?.video && (
        <div style={{ position: 'absolute', left: g.corner.cx - g.corner.r, top: g.corner.cy - g.corner.r, width: g.corner.r * 2, height: g.corner.r * 2 }}>
          {e.corner.ring !== false && <div style={{ position: 'absolute', inset: -8, borderRadius: '50%', background: `conic-gradient(${th.accent}, ${th.warn}, ${th.purple}, ${th.accent})`, opacity: talking ? 1 : 0.55 }} />}
          <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden', background: '#000' }}>
            <OffthreadVideo src={src(e.corner.video)} muted={e.corner.muted !== false} startFrom={Math.round((e.corner.offsetSec ?? 0) * fps)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
        </div>
      )}

      {/* phụ đề karaoke */}
      {cap && (
        <div style={{ position: 'absolute', left: g.caption.x, top: g.caption.y, width: g.caption.w, minHeight: g.caption.h, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: Math.min(ramp(t, cap.start - 0.1, 0.15), 1 - ramp(t, cap.end + 0.1, 0.15)) }}>
          <div style={{ background: th.box + 'e6', border: `2px solid ${th.grid}`, borderRadius: 16, padding: '10px 26px', textAlign: 'center', lineHeight: 1.25, maxWidth: g.caption.w }}>
            {cap.words.map((w, k) => <span key={k} style={{ color: t >= w.start ? th.accent : th.text, fontWeight: 800, fontSize: FONT_SIZES.caption * g.s }}>{w.w}{k < cap.words.length - 1 ? ' ' : ''}</span>)}
          </div>
        </div>
      )}
      {e.watermark && <div style={{ position: 'absolute', right: 40, bottom: 18, color: th.dim, opacity: 0.5, fontWeight: 800, fontSize: 22 }}>{e.watermark}</div>}
    </AbsoluteFill>
  );
};

export const _textW = textW;
