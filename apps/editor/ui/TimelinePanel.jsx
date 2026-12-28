import React, { useEffect, useRef, useState } from 'react';
import { clipEnd, clone, fits, linkedTo, isMagnetic, rippleTrim } from '../shared/timeline.mjs';
import { thumbUrl, waveUrl } from './api.js';
import { Icon } from './icons.jsx';

const HEAD_W = 168;
export const trackHeight = (t) => (t.kind === 'video' ? 62 : t.kind === 'audio' ? 44 : 34);
const KIND_OK = { video: ['video', 'image'], audio: ['audio'], text: ['text'], caption: ['caption'] };

const waveCache = new Map();
function Wave({ project, asset, clip, zoom, fps }) {
  const ref = useRef(null);
  const [data, setData] = useState(waveCache.get(asset.id) || null);
  useEffect(() => {
    if (data || !asset) return;
    fetch(waveUrl(project, asset.id)).then((r) => (r.status === 200 ? r.json() : null)).then((d) => { if (d) { waveCache.set(asset.id, d); setData(d); } }).catch(() => {});
  }, [asset?.id]);
  const w = Math.max(1, Math.round(clip.duration * zoom));
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !data) return;
    const h = cv.height;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, h);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    const sp = clip.speed || 1;
    const srcDur = asset.durationSec || 1;
    for (let x = 0; x < cv.width; x++) {
      let sec = ((clip.in || 0) + (x / zoom) * sp) / fps;
      if (clip.loop) sec %= srcDur;
      const v = data.peaks[Math.floor(sec * data.perSec)] || 0;
      const bh = Math.max(1, (v / 100) * h * (clip.volume ?? 1) * 0.95);
      ctx.fillRect(x, (h - bh) / 2, 1, bh);
    }
  }, [data, w, clip.in, clip.speed, clip.volume, clip.loop]);
  return <canvas ref={ref} width={Math.min(w, 8000)} height={30} className="wave" style={{ width: w }} />;
}

export function TimelinePanel({ ed }) {
  const { tl, project, zoom, setZoom, playhead, seek, selection, setSelection, commit, live, snapping, toast } = ed;
  const fps = tl.settings.fps;
  const scrollRef = useRef(null);
  const total = Math.max(...tl.clips.map(clipEnd), fps * 10);
  const width = (total + fps * 8) * zoom;
  const [drag, setDrag] = useState(null);

  // vị trí y của từng track
  let yAcc = 26;
  const rows = tl.tracks.map((t) => { const r = { t, y: yAcc, h: trackHeight(t) }; yAcc += r.h + 2; return r; });

  const snapPoints = (ignore) => {
    const pts = [0, playhead];
    for (const c of tl.clips) if (!ignore.includes(c.id)) pts.push(c.start, clipEnd(c));
    return pts;
  };
  const snap = (f, ignore, extraEdge = 0) => {
    if (!snapping) return Math.round(f);
    const th = 9 / zoom;
    let best = Math.round(f), bd = th;
    for (const p of snapPoints(ignore)) {
      for (const cand of [p, p - extraEdge]) {
        const d = Math.abs(cand - f);
        if (d < bd) { bd = d; best = cand; }
      }
    }
    return Math.round(best);
  };

  const xToFrame = (clientX) => {
    const el = scrollRef.current;
    const r = el.getBoundingClientRect();
    return Math.max(0, (clientX - r.left - HEAD_W + el.scrollLeft) / zoom);
  };
  const rowAtY = (clientY) => {
    const el = scrollRef.current;
    const y = clientY - el.getBoundingClientRect().top + el.scrollTop;
    return rows.find((r) => y >= r.y && y < r.y + r.h + 2);
  };

  function startDrag(e, clip, mode) {
    e.stopPropagation();
    e.preventDefault();
    const track = tl.tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) return toast('Track đang khoá');
    let sel = selection;
    if (e.shiftKey || e.ctrlKey) sel = selection.includes(clip.id) ? selection.filter((x) => x !== clip.id) : [...selection, clip.id];
    else if (!selection.includes(clip.id)) sel = [clip.id];
    setSelection(sel);
    if (mode === 'select') return;
    let moving = mode === 'move' ? sel : [clip.id];
    // dời đoạn cắt → phụ đề / SFX gắn với nó đi theo (giữ khớp tiếng–chữ)
    if (mode === 'move') moving = [...new Set([...moving, ...moving.flatMap((id) => linkedTo(tl, tl.clips.find((c) => c.id === id)).map((l) => l.id))])];
    setDrag({ mode, id: clip.id, x0: e.clientX, f0: xToFrame(e.clientX), snapshot: clone(tl), moving, origin: Object.fromEntries(tl.clips.filter((c) => moving.includes(c.id)).map((c) => [c.id, clone(c)])) });
  }

  useEffect(() => {
    if (!drag) return;
    const onMove = (e) => {
      const df = xToFrame(e.clientX) - drag.f0;
      live((t) => {
        const o = drag.origin[drag.id];
        const c = t.clips.find((x) => x.id === drag.id);
        if (drag.mode === 'move') {
          const ns = Math.max(0, snap(o.start + df, drag.moving, o.duration));
          const delta = ns - o.start;
          let targetTrack = o.trackId;
          if (drag.moving.length === 1 || drag.moving.every((id) => id === drag.id || t.clips.find((x) => x.id === id)?.link)) {
            const row = rowAtY(e.clientY);
            if (row && KIND_OK[row.t.kind].includes(o.type) && !row.t.locked) targetTrack = row.t.id;
          }
          for (const id of drag.moving) {
            const cc = t.clips.find((x) => x.id === id);
            cc.start = Math.max(0, drag.origin[id].start + delta);
            if (id === drag.id) cc.trackId = targetTrack;
          }
        } else if ((drag.mode === 'trimL' || drag.mode === 'trimR') && isMagnetic(o)) {
          // đoạn cắt talking-head: dồn các đoạn sau, kéo dài = lấy lại phần đã cắt trên footage gốc
          const r = rippleTrim(drag.snapshot, o.id, drag.mode === 'trimL' ? 'L' : 'R', df, fps);
          t.clips = r.timeline.clips;
          drag.moving = r.ids;
        } else if (drag.mode === 'trimL') {
          const sp = o.speed || 1;
          const media = ['video', 'audio'].includes(o.type) && !o.loop;
          const minStart = media ? o.start - Math.floor((o.in || 0) / sp) : 0;
          const ns = Math.min(clipEnd(o) - 1, Math.max(minStart, 0, snap(o.start + df, [o.id])));
          const d = ns - o.start;
          c.start = ns;
          c.duration = o.duration - d;
          c.in = Math.max(0, (o.in || 0) + Math.round(d * sp));
          if (o.type === 'caption') c.caption.words = o.caption.words.map((w) => ({ ...w, start: w.start - d, end: w.end - d })).filter((w) => w.end > 0).map((w) => ({ ...w, start: Math.max(0, w.start) }));
          for (const [p, ks] of Object.entries(o.keyframes || {})) c.keyframes[p] = ks.map((k) => ({ ...k, f: k.f - d }));
        } else if (drag.mode === 'trimR') {
          const a = t.assets[o.assetId];
          const sp = o.speed || 1;
          const media = ['video', 'audio'].includes(o.type) && !o.loop && a?.durationSec;
          const maxEnd = media ? o.start + Math.floor((a.durationSec * fps - (o.in || 0)) / sp) : Infinity;
          const ne = Math.max(o.start + 1, Math.min(maxEnd, snap(clipEnd(o) + df, [o.id])));
          c.duration = ne - o.start;
        }
      });
    };
    const onUp = () => {
      setDrag(null);
      commit((t) => {
        // kiểm tra chồng lấn; chồng → trả về như cũ
        for (const id of drag.moving) {
          const c = t.clips.find((x) => x.id === id);
          if (!fits(t, c.trackId, c.start, c.duration, drag.moving)) {
            toast('Chỗ đó đã có clip — đặt lại vị trí cũ');
            t.clips = drag.snapshot.clips;
            return;
          }
        }
      }, drag.mode === 'move' ? 'Dời clip' : 'Cắt gọn clip', drag.snapshot);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
  }, [drag, zoom, snapping, playhead]);

  // kéo thả tư liệu từ thư viện vào track
  const onDrop = (e) => {
    const id = e.dataTransfer.getData('text/x-asset');
    if (!id) return;
    e.preventDefault();
    ed.addAssetClip(id, Math.round(xToFrame(e.clientX)), rowAtY(e.clientY)?.t.id);
  };

  const onWheel = (e) => {
    if (e.ctrlKey) {
      e.preventDefault();
      setZoom((z) => Math.min(40, Math.max(0.15, z * (e.deltaY < 0 ? 1.15 : 1 / 1.15))));
    }
  };

  // vạch thước
  const step = [1, 5, 10, 15, 30, 60, 150, 300, 600, 1800].map((s) => s).find((s) => s * zoom >= 60) || 1800;
  const ticks = [];
  for (let f = 0; f <= total + fps * 8; f += step) ticks.push(f);
  const fmt = (f) => { const s = f / fps; const m = Math.floor(s / 60); const r = s - m * 60; return step < fps ? `${m}:${r.toFixed(2).padStart(5, '0')}` : `${m}:${String(Math.floor(r)).padStart(2, '0')}`; };

  const seekFromRuler = (e) => {
    seek(Math.round(xToFrame(e.clientX)));
    const mv = (ev) => seek(Math.round(xToFrame(ev.clientX)));
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', () => window.removeEventListener('pointermove', mv), { once: true });
  };

  return (
    <div className="timeline">
      <div className="tl-scroll" ref={scrollRef} onWheel={onWheel} onDragOver={(e) => e.preventDefault()} onDrop={onDrop} onPointerDown={(e) => { if (e.target.classList.contains('tl-lane') || e.target.classList.contains('tl-scroll')) setSelection([]); }}>
        <div className="tl-inner" style={{ width: width + HEAD_W, height: yAcc + 10 }}>
          <div className="tl-ruler" style={{ left: HEAD_W, width }} onPointerDown={seekFromRuler}>
            {ticks.map((f) => <div key={f} className="tick" style={{ left: f * zoom }}><span>{fmt(f)}</span></div>)}
          </div>
          {rows.map(({ t, y, h }) => (
            <React.Fragment key={t.id}>
              <div className={`tl-head kind-${t.kind}`} style={{ top: y, height: h }}>
                <span className="tname" title={t.name}>{t.name}</span>
                <button title={t.muted ? 'Bật tiếng' : 'Tắt tiếng'} className={t.muted ? 'on' : ''} onClick={() => commit((x) => { x.tracks.find((k) => k.id === t.id).muted = !t.muted; }, 'Tắt/bật tiếng track')}><Icon n={t.muted ? 'mute' : 'vol'} /></button>
                {t.kind !== 'audio' && <button title={t.hidden ? 'Hiện' : 'Ẩn'} className={t.hidden ? 'on' : ''} onClick={() => commit((x) => { x.tracks.find((k) => k.id === t.id).hidden = !t.hidden; }, 'Ẩn/hiện track')}><Icon n={t.hidden ? 'eyeoff' : 'eye'} /></button>}
                <button title={t.locked ? 'Mở khoá' : 'Khoá'} className={t.locked ? 'on' : ''} onClick={() => commit((x) => { x.tracks.find((k) => k.id === t.id).locked = !t.locked; }, 'Khoá track')}><Icon n={t.locked ? 'lock' : 'unlock'} /></button>
              </div>
              <div className={`tl-lane kind-${t.kind}${t.locked ? ' locked' : ''}`} style={{ top: y, height: h, left: HEAD_W, width }} />
            </React.Fragment>
          ))}
          {tl.clips.map((c) => {
            const row = rows.find((r) => r.t.id === c.trackId);
            if (!row) return null;
            const a = tl.assets[c.assetId];
            const sel = selection.includes(c.id);
            const sp = c.speed || 1;
            const style = { left: HEAD_W + c.start * zoom, top: row.y + 1, width: Math.max(3, c.duration * zoom), height: row.h - 2 };
            let bg = null;
            if (a && (c.type === 'video' || c.type === 'image')) {
              const full = c.type === 'image' ? c.duration * zoom : (a.durationSec * fps / sp) * zoom;
              bg = { backgroundImage: `url(${thumbUrl(project, a.id)})`, backgroundSize: c.type === 'image' ? `auto 100%` : `${full}px 100%`, backgroundRepeat: c.type === 'image' ? 'repeat-x' : 'no-repeat', backgroundPositionX: c.type === 'image' ? 0 : -((c.in || 0) / sp) * zoom };
            }
            const label = c.name || (c.type === 'text' ? c.text?.content : c.type === 'caption' ? c.caption.words.map((w) => w.w).join(' ') : a?.name) || c.type;
            return (
              <div key={c.id} data-id={c.id} className={`clip type-${c.type}${sel ? ' sel' : ''}${a?.origin === 'flattened' ? ' flat' : ''}`} style={style} onPointerDown={(e) => startDrag(e, c, 'move')} onDoubleClick={() => seek(c.start)} title={`${label}\n${(c.start / fps).toFixed(2)}s → ${(clipEnd(c) / fps).toFixed(2)}s${sp !== 1 ? ` · ${sp}x` : ''}`}>
                {bg && <div className="filmstrip" style={bg} />}
                {c.type === 'audio' && a && <Wave project={project} asset={a} clip={c} zoom={zoom} fps={fps} />}
                {c.transitionIn?.type && c.transitionIn.type !== 'none' && <div className="tr-badge" style={{ width: Math.max(8, c.transitionIn.duration * zoom) }} title={`Chuyển cảnh: ${c.transitionIn.type}`} />}
                {(c.fadeIn > 0) && <div className="fade-in" style={{ width: c.fadeIn * zoom }} />}
                {(c.fadeOut > 0) && <div className="fade-out" style={{ width: c.fadeOut * zoom }} />}
                {Object.values(c.keyframes || {}).some((k) => k.length) && <span className="kf-dot" title="Có keyframe">◆</span>}
                <span className="clabel">{sp !== 1 ? `${sp}x · ` : ''}{label}</span>
                <div className="handle l" onPointerDown={(e) => startDrag(e, c, 'trimL')} />
                <div className="handle r" onPointerDown={(e) => startDrag(e, c, 'trimR')} />
              </div>
            );
          })}
          <div className="playhead" style={{ left: HEAD_W + playhead * zoom, height: yAcc }}><div className="ph-knob" /></div>
        </div>
      </div>
    </div>
  );
}
