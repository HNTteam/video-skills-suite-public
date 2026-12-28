import React from 'react';
import { propAt, KEYFRAME_PROPS, EASINGS, TRANSITIONS, clipEnd } from '../shared/timeline.mjs';
import { MOTION_PRESETS } from '../shared/motion-presets.mjs';
import { Icon } from './icons.jsx';

const TR_LABEL = { none: 'Không', fade: 'Hoà tan', 'slide-left': 'Trượt từ phải', 'slide-right': 'Trượt từ trái', 'slide-up': 'Trượt lên', zoom: 'Phóng', wipe: 'Gạt', iris: 'Mở tròn' };
const EASE_LABEL = { linear: 'Đều', 'ease-in': 'Chậm → nhanh', 'ease-out': 'Nhanh → chậm', 'ease-in-out': 'Mượt hai đầu', 'back-out': 'Vượt nhẹ', spring: 'Lò xo' };
const PROP_LABEL = { x: 'Vị trí X', y: 'Vị trí Y', scale: 'Tỉ lệ', rotation: 'Xoay (°)', opacity: 'Độ mờ' };
const PROP_STEP = { x: 1, y: 1, scale: 0.01, rotation: 1, opacity: 0.01 };

const Num = ({ label, value, onChange, step = 1, min, max, suffix }) => (
  <label className="field">
    <span>{label}</span>
    <input type="number" value={Number.isFinite(value) ? Number(value.toFixed(3)) : ''} step={step} min={min} max={max} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) onChange(v); }} />
    {suffix && <em>{suffix}</em>}
  </label>
);
const Sel = ({ label, value, options, onChange }) => (
  <label className="field"><span>{label}</span>
    <select value={value} onChange={(e) => onChange(e.target.value)}>{Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
  </label>
);
const Color = ({ label, value, onChange }) => (
  <label className="field"><span>{label}</span><input type="color" value={value || '#000000'} onChange={(e) => onChange(e.target.value)} /><input className="hex" value={value || ''} onChange={(e) => onChange(e.target.value)} /></label>
);
const Section = ({ title, children }) => <div className="sect"><h4>{title}</h4>{children}</div>;

export function Inspector({ ed }) {
  const { tl, selection, playhead, commit } = ed;
  const fps = tl.settings.fps;
  const c = tl.clips.find((x) => x.id === selection[0]);
  if (!c) return <ProjectSettings ed={ed} />;
  const a = tl.assets[c.assetId];
  const local = Math.min(c.duration, Math.max(0, playhead - c.start));
  const set = (patch, label = 'Sửa thuộc tính') => commit((t) => Object.assign(t.clips.find((x) => x.id === c.id), patch), label);
  const setT = (k, v) => commit((t) => { t.clips.find((x) => x.id === c.id).transform[k] = v; }, 'Sửa biến đổi');
  const setDeep = (key, k, v) => commit((t) => { t.clips.find((x) => x.id === c.id)[key][k] = v; }, 'Sửa');
  const isVisual = ['video', 'image', 'text'].includes(c.type);
  const hasSound = c.type === 'audio' || (c.type === 'video' && a?.hasAudio);

  const setProp = (p, v) => commit((t) => {
    const cc = t.clips.find((x) => x.id === c.id);
    const ks = cc.keyframes?.[p];
    if (ks && ks.length) {
      const k = ks.find((x) => x.f === local);
      if (k) k.v = v; else { ks.push({ f: local, v, ease: 'ease-in-out' }); ks.sort((x, y) => x.f - y.f); }
    } else cc.transform[p] = v;
  }, `Sửa ${PROP_LABEL[p]}`);
  const toggleKey = (p) => commit((t) => {
    const cc = t.clips.find((x) => x.id === c.id);
    cc.keyframes ||= {};
    const ks = cc.keyframes[p] || [];
    const at = ks.findIndex((k) => k.f === local);
    if (at >= 0) ks.splice(at, 1);
    else ks.push({ f: local, v: propAt(cc, p, local), ease: 'ease-in-out' });
    cc.keyframes[p] = ks.sort((x, y) => x.f - y.f);
  }, 'Keyframe');

  return (
    <div className="inspector">
      <div className="insp-title">{c.type === 'video' ? 'Video' : c.type === 'image' ? 'Ảnh' : c.type === 'audio' ? 'Âm thanh' : c.type === 'text' ? 'Chữ' : 'Phụ đề'} <small>{c.name || a?.name || ''}</small></div>
      {a?.note && <div className={`note ${a.origin}`}>{a.note}</div>}
      {c.note && <div className="note camera-motion">{c.note}</div>}

      <Section title="Thời gian">
        <Num label="Bắt đầu" value={c.start / fps} step={1 / fps} suffix="s" onChange={(v) => set({ start: Math.max(0, Math.round(v * fps)) }, 'Dời clip')} />
        <Num label="Độ dài" value={c.duration / fps} step={1 / fps} suffix="s" onChange={(v) => set({ duration: Math.max(1, Math.round(v * fps)) }, 'Đổi độ dài')} />
        {(c.type === 'video' || c.type === 'audio') && <Num label="Tốc độ" value={c.speed || 1} step={0.05} min={0.1} max={8} suffix="x" onChange={(v) => {
          const sp = Math.min(8, Math.max(0.1, v));
          set({ speed: sp, duration: Math.max(1, Math.round((c.duration * (c.speed || 1)) / sp)) }, 'Đổi tốc độ');
        }} />}
        {c.type === 'audio' && <label className="field chk"><input type="checkbox" checked={!!c.loop} onChange={(e) => set({ loop: e.target.checked }, 'Lặp')} /> Lặp lại</label>}
      </Section>

      {hasSound && (
        <Section title="Âm thanh">
          <label className="field"><span>Âm lượng</span><input type="range" min={0} max={2} step={0.01} value={c.volume ?? 1} onChange={(e) => set({ volume: Number(e.target.value) }, 'Âm lượng')} /><em>{Math.round((c.volume ?? 1) * 100)}%</em></label>
          <Num label="Hiện dần" value={(c.fadeIn || 0) / fps} step={0.1} suffix="s" onChange={(v) => set({ fadeIn: Math.max(0, Math.round(v * fps)) }, 'Fade vào')} />
          <Num label="Tắt dần" value={(c.fadeOut || 0) / fps} step={0.1} suffix="s" onChange={(v) => set({ fadeOut: Math.max(0, Math.round(v * fps)) }, 'Fade ra')} />
          {tl.tracks.find((t) => t.id === c.trackId)?.role === 'bgm' && <p className="hint">Track Nhạc nền tự hạ còn {Math.round((tl.ducking?.amount ?? 0.35) * 100)}% khi có lời (chỉnh ở Cài đặt dự án).</p>}
        </Section>
      )}

      {isVisual && (
        <Section title="Biến đổi + keyframe">
          <Num label="Hình hiện dần" value={(c.fadeInV || 0) / fps} step={0.1} suffix="s" onChange={(v) => set({ fadeInV: Math.max(0, Math.round(v * fps)) }, 'Hình hiện dần')} />
          <Num label="Hình mờ dần" value={(c.fadeOutV || 0) / fps} step={0.1} suffix="s" onChange={(v) => set({ fadeOutV: Math.max(0, Math.round(v * fps)) }, 'Hình mờ dần')} />
          <p className="hint">◆ = thêm/bỏ keyframe ở vị trí đầu đọc ({(local / fps).toFixed(2)}s trong clip).</p>
          {KEYFRAME_PROPS.map((p) => {
            const ks = c.keyframes?.[p] || [];
            const onKey = ks.some((k) => k.f === local);
            return (
              <div className="kfrow" key={p}>
                <Num label={PROP_LABEL[p]} value={propAt(c, p, local)} step={PROP_STEP[p]} onChange={(v) => setProp(p, v)} />
                <button className={`kbtn${onKey ? ' on' : ks.length ? ' has' : ''}`} title="Keyframe" onClick={() => toggleKey(p)}><Icon n="key" s={13} /></button>
                {ks.length > 0 && (
                  <div className="klist">
                    {ks.map((k, i) => (
                      <span key={i} className="kitem">
                        <button onClick={() => ed.seek(c.start + k.f)} title="Tới keyframe">{(k.f / fps).toFixed(2)}s</button>
                        {i > 0 && <select value={k.ease || 'linear'} onChange={(e) => commit((t) => { t.clips.find((x) => x.id === c.id).keyframes[p][i].ease = e.target.value; }, 'Easing')}>{EASINGS.map((x) => <option key={x} value={x}>{EASE_LABEL[x]}</option>)}</select>}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {c.type !== 'text' && (
            <>
              <Sel label="Khớp khung" value={c.transform.fit || 'contain'} options={{ contain: 'Vừa khung', cover: 'Phủ kín' }} onChange={(v) => setT('fit', v)} />
              <div className="grid4">
                {[['cropL', 'Cắt trái'], ['cropR', 'Cắt phải'], ['cropT', 'Cắt trên'], ['cropB', 'Cắt dưới']].map(([k, l]) => <Num key={k} label={l} value={(c.transform[k] || 0) * 100} step={1} min={0} max={95} suffix="%" onChange={(v) => setT(k, Math.min(0.95, Math.max(0, v / 100)))} />)}
              </div>
            </>
          )}
        </Section>
      )}

      {isVisual && (
        <Section title="Chuyển cảnh vào">
          <Sel label="Kiểu" value={c.transitionIn?.type || 'none'} options={Object.fromEntries(TRANSITIONS.map((t) => [t, TR_LABEL[t]]))} onChange={(v) => set({ transitionIn: { type: v, duration: v === 'none' ? 0 : c.transitionIn?.duration || Math.round(fps * 0.4) } }, 'Chuyển cảnh')} />
          {c.transitionIn?.type && c.transitionIn.type !== 'none' && <Num label="Độ dài" value={c.transitionIn.duration / fps} step={0.05} suffix="s" onChange={(v) => set({ transitionIn: { ...c.transitionIn, duration: Math.max(1, Math.round(v * fps)) } }, 'Chuyển cảnh')} />}
          <p className="hint">Nối liền clip trước trên cùng track → hai hình chồng nhau trong lúc chuyển (giữ nhịp, không đẩy timeline).</p>
        </Section>
      )}

      {c.type === 'image' && (
        <Section title="Chuyển động máy quay (từ ảnh tĩnh)">
          <p className="hint">Tạo chuyển động bằng keyframe ngay trên máy — <b>không phải video AI</b>. Sửa tiếp được ở mục Biến đổi.</p>
          <div className="btngrid">{Object.entries(MOTION_PRESETS).map(([k, v]) => <button key={k} onClick={() => ed.applyMotion(c.id, k)}>{v}</button>)}</div>
        </Section>
      )}

      {c.type === 'text' && (
        <Section title="Kiểu chữ">
          <textarea value={c.text.content} rows={3} onChange={(e) => setDeep('text', 'content', e.target.value)} />
          {Array.isArray(c.text.lines) && <p className="hint">Khối chữ nhiều dòng lấy từ bản dựng: mỗi dòng ở ô trên là 1 dòng. Cỡ / độ đậm / màu bên dưới áp cho <b>dòng 1</b>; các dòng sau giữ kiểu gốc ({c.text.lines.slice(1).map((l) => `${l.size}px ${l.color}`).join(', ')}).</p>}
          <Num label="Cỡ" value={c.text.size} onChange={(v) => setDeep('text', 'size', v)} />
          <Num label="Độ đậm" value={c.text.weight} step={100} min={100} max={900} onChange={(v) => setDeep('text', 'weight', v)} />
          <Color label="Màu" value={c.text.color} onChange={(v) => setDeep('text', 'color', v)} />
          <Color label="Viền" value={c.text.stroke} onChange={(v) => setDeep('text', 'stroke', v)} />
          <Num label="Độ dày viền" value={c.text.strokeWidth} onChange={(v) => setDeep('text', 'strokeWidth', v)} />
          <Color label="Nền chữ" value={c.text.bg} onChange={(v) => setDeep('text', 'bg', v)} />
          <label className="field chk"><input type="checkbox" checked={!c.text.bg} onChange={(e) => setDeep('text', 'bg', e.target.checked ? '' : '#000000')} /> Không nền</label>
          <Num label="Vị trí dọc" value={(c.text.y ?? 0.5) * 100} suffix="%" onChange={(v) => setDeep('text', 'y', v / 100)} />
          <label className="field chk"><input type="checkbox" checked={!!c.text.italic} onChange={(e) => setDeep('text', 'italic', e.target.checked)} /> Nghiêng</label>
          <Sel label="Hiện ra" value={c.text.animIn || 'none'} options={{ none: 'Không', pop: 'Bật', 'spring-soft': 'Nảy mềm + hiện dần', fade: 'Mờ dần', type: 'Gõ chữ' }} onChange={(v) => setDeep('text', 'animIn', v)} />
        </Section>
      )}

      {c.type === 'caption' && <CaptionEditor ed={ed} c={c} local={local} />}

      <div className="insp-actions">
        <button onClick={() => ed.splitAt()}><Icon n="split" /> Cắt ở đầu đọc</button>
        <button onClick={() => ed.duplicate()}><Icon n="copy" /> Nhân bản</button>
        <button onClick={() => ed.remove(false)}><Icon n="trash" /> Xoá</button>
        <button onClick={() => ed.remove(true)} title="Xoá và kéo clip phía sau lùi lại"><Icon n="trash" /> Xoá + dồn</button>
      </div>
      <p className="hint">Clip: {(c.start / fps).toFixed(2)}s → {(clipEnd(c) / fps).toFixed(2)}s</p>
    </div>
  );
}

function CaptionEditor({ ed, c, local }) {
  const fps = ed.tl.settings.fps;
  const st = c.caption.style;
  const upd = (fn, label) => ed.commit((t) => fn(t.clips.find((x) => x.id === c.id).caption), label);
  return (
    <>
      <Section title="Chữ phụ đề (từng từ)">
        <p className="hint">Sửa chữ, mốc bắt đầu/kết thúc của từng từ (giây, tính từ đầu clip). Từ đang sáng = vàng.</p>
        <div className="words">
          {c.caption.words.map((w, i) => (
            <div key={i} className={`word${local >= w.start && local < w.end ? ' act' : ''}`}>
              <input className="w" value={w.w} onChange={(e) => upd((cap) => { cap.words[i].w = e.target.value; }, 'Sửa chữ phụ đề')} />
              <input type="number" step={1 / fps} value={Number((w.start / fps).toFixed(3))} onChange={(e) => upd((cap) => { cap.words[i].start = Math.max(0, Math.round(Number(e.target.value) * fps)); }, 'Mốc từ')} />
              <input type="number" step={1 / fps} value={Number((w.end / fps).toFixed(3))} onChange={(e) => upd((cap) => { cap.words[i].end = Math.max(cap.words[i].start + 1, Math.round(Number(e.target.value) * fps)); }, 'Mốc từ')} />
              <button title="Xoá từ" onClick={() => upd((cap) => { cap.words.splice(i, 1); }, 'Xoá từ')}><Icon n="close" s={12} /></button>
            </div>
          ))}
        </div>
        <div className="row">
          <button onClick={() => upd((cap) => { const last = cap.words[cap.words.length - 1]; const s = last ? last.end : 0; cap.words.push({ w: 'từ', start: s, end: Math.min(c.duration, s + Math.round(fps * 0.3)) }); }, 'Thêm từ')}><Icon n="plus" /> Thêm từ</button>
          <button onClick={() => {
            const txt = prompt('Gõ lại cả câu (cách nhau bằng dấu cách) — mốc thời gian chia đều theo độ dài clip:', c.caption.words.map((w) => w.w).join(' '));
            if (txt == null) return;
            const ws = txt.trim().split(/\s+/).filter(Boolean);
            upd((cap) => { const n = ws.length; cap.words = ws.map((w, i) => ({ w, start: Math.round((i * c.duration) / n), end: Math.round(((i + 1) * c.duration) / n) })); }, 'Gõ lại phụ đề');
          }}>Gõ lại câu</button>
        </div>
      </Section>
      <Section title="Kiểu phụ đề">
        <Num label="Cỡ" value={st.size} onChange={(v) => upd((cap) => { cap.style.size = v; }, 'Kiểu phụ đề')} />
        <Color label="Màu chữ" value={st.color} onChange={(v) => upd((cap) => { cap.style.color = v; }, 'Kiểu phụ đề')} />
        <Color label="Từ đang đọc" value={st.active} onChange={(v) => upd((cap) => { cap.style.active = v; }, 'Kiểu phụ đề')} />
        <Color label="Viền" value={st.stroke} onChange={(v) => upd((cap) => { cap.style.stroke = v; }, 'Kiểu phụ đề')} />
        <Num label="Vị trí dọc" value={(st.y ?? 0.77) * 100} suffix="%" onChange={(v) => upd((cap) => { cap.style.y = v / 100; }, 'Kiểu phụ đề')} />
        <label className="field chk"><input type="checkbox" checked={!!st.uppercase} onChange={(e) => upd((cap) => { cap.style.uppercase = e.target.checked; }, 'Kiểu phụ đề')} /> IN HOA</label>
        <button onClick={() => ed.commit((t) => { for (const x of t.clips) if (x.type === 'caption') x.caption.style = { ...st }; }, 'Áp kiểu cho mọi phụ đề')}>Áp kiểu này cho mọi phụ đề</button>
      </Section>
    </>
  );
}

function ProjectSettings({ ed }) {
  const { tl, commit } = ed;
  const s = tl.settings;
  return (
    <div className="inspector">
      <div className="insp-title">Cài đặt dự án <small>{tl.project}</small></div>
      {tl.importReport && <div className={`note ${tl.importReport.mode === 'flattened' ? 'flattened' : 'clean-picture'}`}>
        {tl.importReport.mode === 'flattened' ? `Nhập từ video ĐÃ GỘP SẴN: chữ/giọng/SFX/nhạc nằm chung trong 1 clip, không tách được lớp.${tl.importReport.flattenReason ? ` Lý do: ${tl.importReport.flattenReason}` : ''}` : `Nhập từ bản dựng${tl.importReport.adapter ? ` (${tl.importReport.adapter})` : ''}: ${tl.importReport.summary || `${tl.importReport.counts?.scenes} cảnh hình sạch · ${tl.importReport.counts?.captions} phụ đề · ${tl.importReport.counts?.sfx} SFX · giọng + nhạc ở track riêng`}.`}
        {tl.importReport.layers?.separated?.length > 0 && <div>Đã tách thành lớp riêng: {tl.importReport.layers.separated.join(' · ')}</div>}
        {tl.importReport.layers && <div>Còn nằm sẵn trong hình: {tl.importReport.layers.inPicture?.length ? tl.importReport.layers.inPicture.join(' · ') : 'không có'}</div>}
        {(tl.importReport.notes || []).map((n, i) => <div key={i}>• {n}</div>)}
      </div>}
      <Section title="Khung hình">
        <Sel label="Tỉ lệ" value={s.aspect} options={{ '9:16': '9:16 dọc', '16:9': '16:9 ngang', '1:1': '1:1 vuông' }} onChange={(v) => commit((t) => { const m = { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080] }[v]; Object.assign(t.settings, { aspect: v, width: m[0], height: m[1] }); }, 'Đổi tỉ lệ')} />
        <p className="hint">{s.width}×{s.height} · {s.fps} fps</p>
        <Color label="Nền" value={s.background} onChange={(v) => commit((t) => { t.settings.background = v; }, 'Màu nền')} />
      </Section>
      <Section title="Tự hạ nhạc nền khi có lời">
        <label className="field chk"><input type="checkbox" checked={!!tl.ducking?.enabled} onChange={(e) => commit((t) => { t.ducking = { ...(t.ducking || {}), enabled: e.target.checked }; }, 'Ducking')} /> Bật</label>
        <label className="field"><span>Còn lại</span><input type="range" min={0.05} max={1} step={0.01} value={tl.ducking?.amount ?? 0.35} onChange={(e) => commit((t) => { t.ducking = { ...(t.ducking || {}), amount: Number(e.target.value) }; }, 'Ducking')} /><em>{Math.round((tl.ducking?.amount ?? 0.35) * 100)}%</em></label>
        <p className="hint">Dựa vào phụ đề (mốc từng từ); không có phụ đề thì dựa vào track Giọng đọc.</p>
      </Section>
      <Section title="Phím tắt">
        <div className="keys">
          <span>Space</span>Phát / dừng<span>S · Ctrl+B</span>Cắt ở đầu đọc<span>Delete</span>Xoá<span>Shift+Delete</span>Xoá + dồn<span>Ctrl+D</span>Nhân bản<span>Ctrl+Z / Ctrl+Y</span>Hoàn tác / làm lại<span>← →</span>Lùi/tiến 1 khung (Shift: 1 giây)<span>Home / End</span>Về đầu / cuối<span>+ / −</span>Phóng to/thu nhỏ timeline (Ctrl+lăn chuột)<span>N</span>Bật/tắt hút dính<span>T</span>Thêm chữ ở đầu đọc
        </div>
      </Section>
    </div>
  );
}
