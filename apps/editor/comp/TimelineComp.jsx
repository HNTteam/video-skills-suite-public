/**
 * Composition DUY NHẤT cho cả xem trước (Remotion Player) và xuất file (Remotion renderer) → xem trước = bản xuất.
 * Props (phải tuần tự hoá được): { timeline, media: { base, token, project, proxy } }
 */
import React, { useMemo } from 'react';
import { AbsoluteFill, Sequence, OffthreadVideo, Audio, Img, useCurrentFrame, useVideoConfig, interpolate, spring, delayRender, continueRender } from 'remotion';
import { propAt, ease, speechMask, clipEnd } from '../shared/timeline.mjs';

export const mediaUrl = (media, assetId, kind) => {
  const q = media.proxy && kind === 'video' ? 'proxy' : 'orig';
  return `${media.base}/media/${encodeURIComponent(media.project)}/${encodeURIComponent(assetId)}?q=${q}&t=${media.token}${media.rev ? `&r=${media.rev}` : ''}`;
};

const transitionStyle = (tr, f, W, H) => {
  if (!tr || tr.type === 'none' || !tr.duration || f >= tr.duration) return null;
  const p = ease('ease-in-out', f / tr.duration);
  switch (tr.type) {
    case 'fade': return { opacity: p };
    case 'slide-left': return { transform: `translateX(${(1 - p) * W}px)` };
    case 'slide-right': return { transform: `translateX(${-(1 - p) * W}px)` };
    case 'slide-up': return { transform: `translateY(${(1 - p) * H}px)` };
    case 'zoom': return { opacity: Math.min(1, p * 1.6), transform: `scale(${1.15 - 0.15 * p})` };
    case 'wipe': return { clipPath: `inset(0 ${(1 - p) * 100}% 0 0)` };
    case 'iris': return { clipPath: `circle(${p * 75}% at 50% 50%)` };
    default: return null;
  }
};

const envelope = (c, f, fps) => {
  let v = c.volume ?? 1;
  if (c.fadeIn > 0) v *= Math.min(1, f / c.fadeIn);
  if (c.fadeOut > 0) v *= Math.min(1, Math.max(0, (c.duration - f) / c.fadeOut));
  return v;
};
// hiện dần / mờ dần của HÌNH (tách khỏi fade âm thanh)
const visFade = (c, f) => {
  let v = 1;
  if (c.fadeInV > 0) v *= Math.min(1, f / c.fadeInV);
  if (c.fadeOutV > 0) v *= Math.min(1, Math.max(0, (c.duration - f) / c.fadeOutV));
  return v;
};

const Visual = ({ c, asset, media, track, W, H }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const x = propAt(c, 'x', f), y = propAt(c, 'y', f), s = propAt(c, 'scale', f), r = propAt(c, 'rotation', f), o = propAt(c, 'opacity', f) * visFade(c, f);
  const t = c.transform || {};
  const tr = transitionStyle(c.transitionIn, f, W, H);
  const crop = (t.cropT || t.cropR || t.cropB || t.cropL) ? { clipPath: `inset(${(t.cropT || 0) * 100}% ${(t.cropR || 0) * 100}% ${(t.cropB || 0) * 100}% ${(t.cropL || 0) * 100}%)` } : null;
  const fit = t.fit || 'contain';
  // camera-motion: lớp làm mờ (nền) và mặt nạ tròn mềm (lớp trước) cho parallax giả 2 lớp
  const look = {};
  if (t.blur) look.filter = `blur(${t.blur}px)`;
  if (t.mask === 'radial') { look.WebkitMaskImage = 'radial-gradient(ellipse 46% 42% at 50% 52%, #000 55%, transparent 100%)'; look.maskImage = look.WebkitMaskImage; }
  let inner = null;
  if (c.type === 'video' && asset) {
    inner = (
      <OffthreadVideo
        src={mediaUrl(media, c.assetId, 'video')}
        startFrom={Math.max(0, Math.round(c.in || 0))}
        playbackRate={c.speed || 1}
        muted={track.muted || !asset.hasAudio || (c.volume ?? 1) === 0}
        volume={(vf) => envelope(c, vf, fps)}
        style={{ width: '100%', height: '100%', objectFit: fit, ...crop }}
        pauseWhenBuffering
      />
    );
  } else if (c.type === 'image' && asset) {
    inner = <Img src={mediaUrl(media, c.assetId, 'image')} style={{ width: '100%', height: '100%', objectFit: fit, ...crop }} />;
  }
  return (
    <AbsoluteFill style={tr && tr.clipPath ? { clipPath: tr.clipPath } : undefined}>
      <AbsoluteFill style={{ transform: `${tr?.transform || ''} translate(${x}px, ${y}px) rotate(${r}deg) scale(${s})`, opacity: o * (tr?.opacity ?? 1), ...look }}>
        {inner}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const TextLayer = ({ c, W, H }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const st = c.text || {};
  const x = propAt(c, 'x', f), y = propAt(c, 'y', f), s = propAt(c, 'scale', f), r = propAt(c, 'rotation', f), o = propAt(c, 'opacity', f) * visFade(c, f);
  let animS = 1, animO = 1, shown = st.content || '';
  if (st.animIn === 'pop') animS = spring({ frame: f, fps, config: { damping: 12, stiffness: 180 } });
  else if (st.animIn === 'spring-soft') { animS = spring({ frame: f, fps, config: { damping: 14, stiffness: 120 } }); animO = interpolate(f, [0, 20], [0, 1], { extrapolateRight: 'clamp' }); }
  else if (st.animIn === 'fade') animO = interpolate(f, [0, 8], [0, 1], { extrapolateRight: 'clamp' });
  else if (st.animIn === 'type') shown = shown.slice(0, Math.floor(f * 1.2));
  const tr = transitionStyle(c.transitionIn, f, W, H);
  if (Array.isArray(st.lines) && st.lines.length) {
    // khối chữ nhiều dòng (vd tiêu đề + phụ đề của MainVideo): mỗi dòng của nội dung có kiểu riêng; dòng 1 theo kiểu chung của clip
    const rows = String(shown).split('\n');
    const styleOf = (i) => (i === 0 ? { ...st.lines[0], size: st.size, weight: st.weight, color: st.color } : st.lines[Math.min(i, st.lines.length - 1)]);
    return (
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: st.padX ?? 60, fontFamily: st.font, opacity: o * (tr?.opacity ?? 1), clipPath: tr?.clipPath }}>
        <div style={{ transform: `${tr?.transform || ''} translate(${x}px, ${(y) + ((st.y ?? 0.5) - 0.5) * H}px) rotate(${r}deg) scale(${s * animS})`, opacity: animO, textAlign: st.align || 'center', fontStyle: st.italic ? 'italic' : 'normal' }}>
          {rows.map((row, i) => {
            const L = styleOf(i);
            return (
              <div key={i} style={{ fontSize: L.size, fontWeight: L.weight, color: L.color, marginTop: L.marginTop ?? 0, marginBottom: L.marginBottom ?? 0, whiteSpace: 'pre-wrap', WebkitTextStroke: st.strokeWidth ? `${st.strokeWidth}px ${st.stroke}` : undefined, paintOrder: 'stroke fill' }}>
                {st.bg ? <span style={{ background: st.bg, padding: '0.1em 0.35em', borderRadius: 16 }}>{row}</span> : row || '\u00a0'}
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', opacity: o * animO * (tr?.opacity ?? 1), clipPath: tr?.clipPath }}>
      <div
        style={{
          position: 'absolute', left: 60, right: 60, top: `${(st.y ?? 0.5) * 100}%`,
          transform: `translateY(-50%) ${tr?.transform || ''} translate(${x}px, ${y}px) rotate(${r}deg) scale(${s * animS})`,
          textAlign: st.align || 'center', fontFamily: st.font, fontSize: st.size, fontWeight: st.weight, fontStyle: st.italic ? 'italic' : 'normal',
          color: st.color, WebkitTextStroke: st.strokeWidth ? `${st.strokeWidth}px ${st.stroke}` : undefined, paintOrder: 'stroke fill',
          lineHeight: 1.15, whiteSpace: 'pre-wrap',
        }}
      >
        <span style={st.bg ? { background: st.bg, padding: '0.1em 0.35em', borderRadius: 16, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' } : undefined}>{shown}</span>
      </div>
    </AbsoluteFill>
  );
};

const CaptionLayer = ({ c, linkWin }) => {
  const f = useCurrentFrame();
  const st = c.caption?.style || {};
  const words = c.caption?.words || [];
  // phụ đề gắn với đoạn cắt: không hiện trên khoảng trống không còn đoạn cắt nào
  if (linkWin && !linkWin.some(([a, b]) => c.start + f >= a && c.start + f < b)) return null;
  const act = words.reduce((k, w, i) => (f >= w.start - 1 ? i : k), -1);
  const pop = st.pop === false ? 1 : interpolate(f, [0, 3, 6], [0.86, 1.05, 1], { extrapolateRight: 'clamp' });
  // anchor 'bottom': y = mép DƯỚI khối chữ (như sub ASS \an2 của auto-subtitle); mặc định: y = tâm
  const ty = st.anchor === 'bottom' ? '-100%' : '-50%';
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: st.marginX ?? 60, right: st.marginX ?? 60, top: `${(st.y ?? 0.77) * 100}%`, transform: `translateY(${ty}) scale(${pop})`, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: `0 ${Math.round((st.size || 70) * (st.wordGap ?? 0.27))}px` }}>
        {words.map((w, i) => (
          <span key={i} style={{ fontFamily: st.font, fontSize: st.size, fontWeight: st.weight, lineHeight: 1.2, color: i === act ? st.active : st.color, WebkitTextStroke: `${st.strokeWidth}px ${st.stroke}`, paintOrder: 'stroke fill', textTransform: st.uppercase ? 'uppercase' : 'none' }}>
            {w.w}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const AudioClip = ({ c, media, track, tl, mask }) => {
  const { fps } = useVideoConfig();
  const isBgm = track.role === 'bgm' && tl.ducking?.enabled;
  const amount = tl.ducking?.amount ?? 0.35;
  return (
    <Audio
      src={mediaUrl(media, c.assetId, 'audio')}
      startFrom={Math.max(0, Math.round(c.in || 0))}
      playbackRate={c.speed || 1}
      loop={!!c.loop}
      volume={(vf) => {
        let v = envelope(c, vf, fps);
        if (isBgm) v *= 1 - (1 - amount) * (mask[Math.min(mask.length - 1, c.start + vf)] || 0);
        return v;
      }}
    />
  );
};

// phông chữ của dự án (timeline.fonts = [{ family, assetId }]) — chờ nạp xong mới render khung
const loadedFonts = new Set();
const useFonts = (tl, media) => {
  const key = (tl.fonts || []).map((f) => `${f.family}:${f.assetId}`).join('|');
  useMemo(() => {
    for (const f of tl.fonts || []) {
      const k = `${f.family}:${f.assetId}`;
      if (loadedFonts.has(k) || typeof FontFace === 'undefined') continue;
      loadedFonts.add(k);
      const h = delayRender(`font ${f.family}`);
      new FontFace(f.family, `url(${mediaUrl(media, f.assetId, 'font')})`).load()
        .then((ff) => { document.fonts.add(ff); continueRender(h); })
        .catch(() => continueRender(h));
    }
  }, [key]);
};

export const TimelineComp = ({ timeline: tl, media }) => {
  const { width: W, height: H } = useVideoConfig();
  useFonts(tl, media);
  const mask = useMemo(() => speechMask(tl), [tl]);
  // các khoảng [start, end) có đoạn cắt talking-head: phụ đề gắn đoạn (`link`) chỉ ẩn ở chỗ KHÔNG còn đoạn nào
  // (cụm chữ vắt qua mối nối 2 đoạn vẫn hiện đủ)
  const cutWins = useMemo(() => tl.clips.filter((c) => c.key && c.key.startsWith('cut:')).map((c) => [c.start, clipEnd(c)]), [tl]);
  // vẽ từ track DƯỚI CÙNG lên (track đầu danh sách = lớp trước nhất)
  const visualTracks = tl.tracks.filter((t) => t.kind !== 'audio' && !t.hidden).slice().reverse();
  const audioTracks = tl.tracks.filter((t) => (t.kind === 'audio' || t.kind === 'video') && !t.muted);
  return (
    <AbsoluteFill style={{ backgroundColor: tl.settings.background || '#000' }}>
      {visualTracks.map((t) => {
        const cs = tl.clips.filter((c) => c.trackId === t.id).sort((a, b) => a.start - b.start);
        return (
          <AbsoluteFill key={t.id}>
            {cs.map((c, i) => {
              // nếu clip sau có chuyển cảnh vào và nối liền → giữ clip này thêm d frame để 2 hình chồng nhau
              const nx = cs[i + 1];
              const hold = nx && nx.start === clipEnd(c) && nx.transitionIn?.type !== 'none' ? nx.transitionIn.duration || 0 : 0;
              return (
                <Sequence key={c.id} from={c.start} durationInFrames={c.duration + hold} layout="none">
                  <AbsoluteFill>
                    {(c.type === 'video' || c.type === 'image') && <Visual c={c} asset={tl.assets[c.assetId]} media={media} track={t} W={W} H={H} />}
                    {c.type === 'text' && <TextLayer c={c} W={W} H={H} />}
                    {c.type === 'caption' && <CaptionLayer c={c} linkWin={c.link && cutWins.length ? cutWins : null} />}
                  </AbsoluteFill>
                </Sequence>
              );
            })}
          </AbsoluteFill>
        );
      })}
      {audioTracks.flatMap((t) =>
        tl.clips
          .filter((c) => c.trackId === t.id && c.type === 'audio')
          .map((c) => (
            <Sequence key={c.id} from={c.start} durationInFrames={c.duration} layout="none">
              <AudioClip c={c} media={media} track={t} tl={tl} mask={mask} />
            </Sequence>
          )),
      )}
    </AbsoluteFill>
  );
};
