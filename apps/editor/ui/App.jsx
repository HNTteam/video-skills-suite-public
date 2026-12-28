import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Player } from '@remotion/player';
import { TimelineComp } from '../comp/TimelineComp.jsx';
import { clone, clipEnd, totalFrames, splitClip, deleteClips, duplicateClip, makeClip, fits, uid } from '../shared/timeline.mjs';
import { motionClips } from '../shared/motion-presets.mjs';
import { api, TOKEN, initialProject, events, thumbUrl, coverUrl } from './api.js';
import { TimelinePanel } from './TimelinePanel.jsx';
import { Inspector } from './Inspector.jsx';
import { Icon, Logo } from './icons.jsx';

const fmtTime = (f, fps) => { const s = f / fps; const m = Math.floor(s / 60); return `${String(m).padStart(2, '0')}:${(s - m * 60).toFixed(2).padStart(5, '0')}`; };

export function App() {
  const [project, setProject] = useState(initialProject);
  const [projects, setProjects] = useState([]);
  const [tl, setTl] = useState(null);
  const [engine, setEngine] = useState(null);
  const [selection, setSelection] = useState([]);
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(2);
  const [snapping, setSnapping] = useState(true);
  const [toasts, setToasts] = useState([]);
  const [jobs, setJobs] = useState({});
  const [saveState, setSaveState] = useState('saved');
  const [mediaRev, setMediaRev] = useState(0);
  const [tab, setTab] = useState('media');
  const [draftBanner, setDraftBanner] = useState(null);
  const undo = useRef([]), redo = useRef([]);
  const lastCommit = useRef({ label: '', at: 0 });
  const baseRev = useRef(0);
  const dirty = useRef(false);
  const tlRef = useRef(null);
  const playerRef = useRef(null);
  tlRef.current = tl;

  const toast = useCallback((msg, opts = {}) => {
    const id = uid('n');
    setToasts((t) => [...t, { id, msg, ...opts }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), opts.ms || 4200);
  }, []);

  // ------------------------------------------------------------ nạp dự án
  const loadProject = useCallback(async (name) => {
    if (!name) return;
    const r = await api.timeline(name);
    localStorage.setItem('xd.project', name);
    history.replaceState(null, '', `/?t=${TOKEN}&project=${encodeURIComponent(name)}`);
    setProject(name);
    setEngine(r.engine);
    setTl(r.timeline);
    if (!r.timeline) {
      // chưa có timeline → tự chuẩn bị từ bản đã dựng trên chat (render hình sạch ở nền)
      try { await api.importProject(name); } catch (e) { if (e.status !== 409) toast(e.message, { ms: 8000 }); }
    }
    baseRev.current = r.timeline?.revision ?? 0;
    dirty.current = false;
    undo.current = []; redo.current = [];
    setSelection([]);
    setSaveState('saved');
  }, []);
  useEffect(() => { if (initialProject) loadProject(initialProject).catch((e) => toast(e.message)); }, []);
  useEffect(() => { if (!tl) api.projects().then((r) => setProjects(r.projects)).catch(() => {}); }, [!tl]);

  // ------------------------------------------------------------ sửa + hoàn tác
  const commit = useCallback((fn, label = 'Sửa', before = null) => {
    liveActive.current = false;
    setTl((cur) => {
      const base = before || cur;
      const next = clone(cur);
      fn(next);
      const now = Date.now();
      // gộp các lần gõ liên tục cùng một ô thành 1 bước hoàn tác
      if (!(lastCommit.current.label === label && now - lastCommit.current.at < 700 && !before)) {
        undo.current.push(base);
        if (undo.current.length > 150) undo.current.shift();
        redo.current = [];
      }
      lastCommit.current = { label, at: now };
      dirty.current = true;
      setSaveState('dirty');
      return next;
    });
  }, []);
  const liveActive = useRef(false);
  const live = useCallback((fn) => { liveActive.current = true; setTl((cur) => { const n = clone(cur); fn(n); return n; }); }, []);
  const doUndo = () => { const p = undo.current.pop(); if (!p) return toast('Hết bước hoàn tác'); redo.current.push(tlRef.current); setTl(p); dirty.current = true; setSaveState('dirty'); lastCommit.current = { label: '', at: 0 }; };
  const doRedo = () => { const n = redo.current.pop(); if (!n) return; undo.current.push(tlRef.current); setTl(n); dirty.current = true; setSaveState('dirty'); };

  // ------------------------------------------------------------ tự lưu + nhận thay đổi từ agent
  const reloadExternal = useCallback(async (why) => {
    const r = await api.timeline(project);
    if (dirty.current && tlRef.current) {
      const d = await api.draft(project, tlRef.current);
      setDraftBanner({ file: d.file, why });
    }
    setTl(r.timeline);
    baseRev.current = r.timeline.revision;
    dirty.current = false;
    undo.current = []; redo.current = [];
    setSaveState('saved');
    toast(`Đã tải thay đổi từ bên ngoài (rev ${r.timeline.revision}${r.timeline.lastSource ? `, ${r.timeline.lastSource}` : ''})`);
  }, [project]);

  useEffect(() => {
    if (!tl || !dirty.current || liveActive.current) return;
    const h = setTimeout(async () => {
      setSaveState('saving');
      const snap = tlRef.current;
      const r = await api.save(project, snap, baseRev.current).catch((e) => ({ status: 0, error: e.message }));
      if (r.status === 200) {
        baseRev.current = r.timeline.revision;
        if (tlRef.current === snap) { dirty.current = false; setSaveState('saved'); }
        setTl((cur) => (cur === snap ? { ...cur, revision: r.timeline.revision } : { ...cur, revision: r.timeline.revision }));
        if (r.warnings?.length) setSaveState('saved-warn');
      } else if (r.status === 409) {
        reloadExternal('xung đột khi lưu');
      } else {
        setSaveState('error');
        toast(`Chưa lưu được: ${(r.errors || [r.error]).join('; ')}`, { ms: 8000 });
      }
    }, 700);
    return () => clearTimeout(h);
  }, [tl]);

  useEffect(() => {
    const es = events();
    es.addEventListener('timeline', (e) => {
      const d = JSON.parse(e.data);
      if (d.project === project && d.revision > baseRev.current && d.source !== 'asset' && d.source !== 'ui') reloadExternal(d.source);
    });
    es.addEventListener('job', (e) => {
      const d = JSON.parse(e.data);
      setJobs((j) => ({ ...j, [d.id]: d }));
      if (d.kind === 'import' && d.state === 'done' && d.project === project) loadProject(project);
    });
    es.addEventListener('proxy', () => setMediaRev((v) => v + 1));
    return () => es.close();
  }, [project, reloadExternal]);

  // ------------------------------------------------------------ phát + đầu đọc
  const fps = tl?.settings.fps || 30;
  const dur = tl ? totalFrames(tl) : 30;
  const seek = useCallback((f) => { const ff = Math.max(0, Math.min(dur - 1, Math.round(f))); setPlayhead(ff); playerRef.current?.seekTo(ff); }, [dur]);
  useEffect(() => {
    const p = playerRef.current;
    if (!p) return;
    const onF = (e) => setPlayhead(e.detail.frame);
    const onPlay = () => setPlaying(true), onPause = () => setPlaying(false);
    p.addEventListener('frameupdate', onF); p.addEventListener('play', onPlay); p.addEventListener('pause', onPause);
    return () => { p.removeEventListener('frameupdate', onF); p.removeEventListener('play', onPlay); p.removeEventListener('pause', onPause); };
  }, [tl ? 1 : 0, project]);
  const togglePlay = () => playerRef.current?.toggle();

  // ------------------------------------------------------------ thao tác clip
  const editable = (t, c) => !t.tracks.find((k) => k.id === c.trackId)?.locked;
  const splitAt = () => commit((t) => {
    const targets = selection.length ? t.clips.filter((c) => selection.includes(c.id)) : t.clips.filter((c) => c.start < playhead && clipEnd(c) > playhead);
    let n = 0;
    for (const c of targets) if (editable(t, c) && splitClip(t, c.id, playhead)) n++;
    if (!n) toast('Đầu đọc không nằm trong clip nào để cắt');
  }, 'Cắt');
  const remove = (ripple) => { if (!selection.length) return; commit((t) => deleteClips(t, selection.filter((id) => editable(t, t.clips.find((c) => c.id === id))), ripple), ripple ? 'Xoá + dồn' : 'Xoá'); setSelection([]); };
  const duplicate = () => commit((t) => { const ids = []; for (const id of selection) { const d = duplicateClip(t, id); if (d) ids.push(d.id); } setTimeout(() => setSelection(ids)); }, 'Nhân bản');

  const freeTrack = (t, kind, start, duration, prefer) => {
    const ok = (k) => k && !k.locked && (kind === 'video' || kind === 'image' ? k.kind === 'video' : k.kind === kind) && fits(t, k.id, start, duration);
    const p = t.tracks.find((k) => k.id === prefer);
    if (ok(p)) return p.id;
    const found = t.tracks.find(ok);
    if (found) return found.id;
    const tk = { id: uid('t'), kind: kind === 'image' ? 'video' : kind, name: kind === 'audio' ? 'Âm thanh' : kind === 'text' ? 'Chữ' : kind === 'caption' ? 'Phụ đề' : 'Lớp phủ', muted: false, hidden: false, locked: false };
    const idx = kind === 'audio' ? t.tracks.length : 0;
    t.tracks.splice(idx, 0, tk);
    return tk.id;
  };
  const addAssetClip = (assetId, at = playhead, preferTrack) => commit((t) => {
    const a = t.assets[assetId];
    const d = a.kind === 'image' ? fps * 4 : Math.max(1, Math.round(a.durationSec * fps));
    const kind = a.kind;
    const trackId = freeTrack(t, kind, at, d, preferTrack);
    const c = makeClip(kind, trackId, at, d, { assetId });
    if (a.origin === 'library' && /^Nhạc/.test(a.name)) { c.volume = 0.16; c.loop = true; c.fadeIn = Math.round(fps * 0.6); c.fadeOut = Math.round(fps * 1.2); }
    if (kind === 'image' || kind === 'video') c.transform.fit = 'cover';
    t.clips.push(c);
    setTimeout(() => setSelection([c.id]));
  }, 'Thêm clip');
  const addText = () => commit((t) => { const d = fps * 3; const c = makeClip('text', freeTrack(t, 'text', playhead, d, 'tText'), playhead, d); t.clips.push(c); setTimeout(() => setSelection([c.id])); }, 'Thêm chữ');
  const addCaption = () => commit((t) => { const d = fps * 2; const c = makeClip('caption', freeTrack(t, 'caption', playhead, d, 'tCap'), playhead, d, { caption: { ...makeClip('caption', 'x', 0, 1).caption, words: [{ w: 'Phụ', start: 0, end: 20 }, { w: 'đề', start: 20, end: d }] } }); t.clips.push(c); setTimeout(() => setSelection([c.id])); }, 'Thêm phụ đề');
  const applyMotion = (clipId, preset) => commit((t) => {
    const c = t.clips.find((x) => x.id === clipId);
    const [bg, fg] = motionClips(c, preset, t.settings.width, t.settings.height);
    Object.assign(c, bg);
    if (fg) {
      const trackIdx = t.tracks.findIndex((k) => k.id === c.trackId);
      let above = t.tracks.slice(0, trackIdx).reverse().find((k) => k.kind === 'video' && fits(t, k.id, c.start, c.duration));
      if (!above) { above = { id: uid('t'), kind: 'video', name: 'Lớp trước (parallax)', muted: false, hidden: false, locked: false }; t.tracks.splice(trackIdx, 0, above); }
      t.clips.push({ ...fg, id: uid('c'), trackId: above.id });
    }
  }, 'Chuyển động máy quay');

  // ------------------------------------------------------------ nhập tư liệu (kéo thả từ máy)
  const uploadFiles = async (files) => {
    for (const f of files) {
      toast(`Đang chép ${f.name}…`);
      try {
        const r = await api.upload(project, f);
        if (r.asset) {
          // hợp vào timeline đang sửa, không ghi đè thay đổi chưa lưu
          setTl((cur) => ({ ...cur, assets: { ...cur.assets, [r.asset.id]: r.asset }, revision: r.timeline.revision }));
          baseRev.current = r.timeline.revision;
          toast(`Đã thêm ${f.name} vào thư viện`);
        }
      } catch (e) { toast(`Không nhập được ${f.name}: ${e.message}`, { ms: 8000 }); }
    }
  };
  const addLibrary = async (kind, name) => {
    const r = await api.libraryAdd(project, kind, name);
    setTl((cur) => ({ ...cur, assets: { ...cur.assets, [r.asset.id]: r.asset }, revision: r.timeline.revision }));
    baseRev.current = r.timeline.revision;
    setTimeout(() => addAssetClip(r.asset.id, playhead, kind === 'bgm' ? 'tBgm' : 'tSfx'));
  };

  // ------------------------------------------------------------ phím tắt
  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === ' ') { e.preventDefault(); togglePlay(); }
      else if ((k === 'z' && e.ctrlKey && e.shiftKey) || (k === 'y' && e.ctrlKey)) { e.preventDefault(); doRedo(); }
      else if (k === 'z' && e.ctrlKey) { e.preventDefault(); doUndo(); }
      else if ((k === 'b' && e.ctrlKey) || (k === 's' && !e.ctrlKey)) { e.preventDefault(); splitAt(); }
      else if (k === 'delete' || k === 'backspace') { e.preventDefault(); remove(e.shiftKey); }
      else if (k === 'd' && e.ctrlKey) { e.preventDefault(); duplicate(); }
      else if (k === 'arrowleft') { e.preventDefault(); seek(playhead - (e.shiftKey ? fps : 1)); }
      else if (k === 'arrowright') { e.preventDefault(); seek(playhead + (e.shiftKey ? fps : 1)); }
      else if (k === 'home') seek(0);
      else if (k === 'end') seek(dur - 1);
      else if (k === '+' || k === '=') setZoom((z) => Math.min(40, z * 1.25));
      else if (k === '-') setZoom((z) => Math.max(0.15, z / 1.25));
      else if (k === 'n') setSnapping((s) => !s);
      else if (k === 't') addText();
      else if (k === 'escape') setSelection([]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // móc kiểm thử/agent: đọc trạng thái hiện tại (chỉ đọc + tua), không ghi
  window.__xd = { tl, playhead, seek, saveState, revision: tl?.revision, selection, zoom };
  const ed = { tl, project, zoom, setZoom, playhead, seek, selection, setSelection, commit, live, snapping, toast, splitAt, remove, duplicate, addAssetClip, applyMotion };
  const media = useMemo(() => ({ base: '', token: TOKEN, project, proxy: true, rev: mediaRev }), [project, mediaRev]);
  const inputProps = useMemo(() => (tl ? { timeline: tl, media } : null), [tl, media]);

  const running = Object.values(jobs).filter((j) => j.project === project).sort((a, b) => (b.elapsed || 0) - (a.elapsed || 0));
  const finalJob = running.find((j) => j.kind === 'finalize');
  const previewJob = running.find((j) => j.kind === 'preview');
  const importJob = running.find((j) => j.kind === 'import');
  const busy = [finalJob, previewJob].some((j) => j?.state === 'running');
  const finalizeNow = async () => {
    if (saveState !== 'saved' && saveState !== 'saved-warn') return toast('Đang lưu thay đổi — thử lại sau 1 giây');
    const ok = confirm(`XUẤT HOÀN THIỆN "${project}" (timeline rev ${tl.revision})\n\nBấm OK nghĩa là bạn DUYỆT bản đã chỉnh này: xuất full HD → master -14 LUFS + QC → bàn giao vào 06-master-qa / 07-delivery và thư mục Nghiệm thu (thay bản demo cũ). Mất vài phút.`);
    if (!ok) return;
    try { await api.finalize(project); } catch (e) { toast(e.message, { ms: 8000 }); }
  };

  if (!project || !tl) return <ProjectPicker projects={projects} onOpen={loadProject} current={project} importJob={importJob} />;

  return (
    <div className="app" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { if (e.dataTransfer.files?.length) { e.preventDefault(); uploadFiles([...e.dataTransfer.files]); } }}>
      <header className="topbar">
        <div className="brand"><Logo /> <b>Xưởng Dựng</b></div>
        <button className="proj" onClick={() => (dirty.current ? toast('Đang lưu thay đổi — thử lại sau 1 giây') : setTl(null))} title="Đổi dự án"><Icon n="folder" /> {project}</button>
        <span className={`save ${saveState}`}>{{ saved: 'Đã lưu', 'saved-warn': 'Đã lưu (có cảnh báo)', dirty: 'Chưa lưu…', saving: 'Đang lưu…', error: 'Lỗi lưu' }[saveState]} · rev {tl.revision}</span>
        <div className="grow" />
        <button onClick={doUndo} title="Hoàn tác (Ctrl+Z)"><Icon n="undo" /></button>
        <button onClick={doRedo} title="Làm lại (Ctrl+Y)"><Icon n="redo" /></button>
        <button disabled={busy} title="Xuất nhanh nửa độ phân giải để xem lại (không bàn giao)" onClick={async () => { try { await api.quickExport(project); } catch (e) { toast(e.message); } }}><Icon n="play" /> Xem nhanh</button>
        <button className="primary" disabled={busy} title="Duyệt bản đã chỉnh: xuất → master + QC → bàn giao" onClick={finalizeNow}><Icon n="export" /> Xuất hoàn thiện</button>
      </header>
      <div className="bars">
      {draftBanner && <div className="banner">Có thay đổi từ bên ngoài ({draftBanner.why || 'agent/CLI'}) — bản đang sửa của bạn đã được cất thành <code>{draftBanner.file}</code>.
        <button onClick={async () => { const r = await api.historyFile(project, draftBanner.file); undo.current.push(tlRef.current); setTl({ ...r.timeline, revision: baseRev.current }); dirty.current = true; setSaveState('dirty'); setDraftBanner(null); }}>Khôi phục bản của tôi</button>
        <button onClick={() => setDraftBanner(null)}>Giữ bản mới</button></div>}
      {finalJob && <JobBar job={finalJob} title="Xuất hoàn thiện" />}
      {previewJob && <JobBar job={previewJob} title="Xem nhanh" />}
      {importJob && importJob.state === 'running' && <JobBar job={importJob} title="Cập nhật từ bản dựng" />}
      <ImportBanners tl={tl} />
      </div>
      <main className="work">
        <aside className="bin">
          <nav className="tabs">
            {[['media', 'media', 'Tư liệu'], ['audio', 'music', 'Âm thanh'], ['text', 'text', 'Chữ'], ['project', 'history', 'Dự án']].map(([k, ic, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><Icon n={ic} /> {l}</button>)}
          </nav>
          {tab === 'media' && <MediaBin tl={tl} project={project} onAdd={addAssetClip} onFiles={uploadFiles} />}
          {tab === 'audio' && <LibraryBin onAdd={addLibrary} />}
          {tab === 'text' && <div className="pane"><button className="big" onClick={addText}><Icon n="text" /> Thêm chữ ở đầu đọc</button><button className="big" onClick={addCaption}><Icon n="cc" /> Thêm phụ đề karaoke</button><p className="hint">Phụ đề có mốc từng từ — sửa chữ và mốc trong ô Thuộc tính.</p></div>}
          {tab === 'project' && <ProjectPane ed={ed} engine={engine} importJob={importJob} reload={() => loadProject(project)} />}
        </aside>
        <section className="viewer">
          <div className="stage">
            {inputProps && (
              <Player
                ref={playerRef}
                component={TimelineComp}
                inputProps={inputProps}
                durationInFrames={dur}
                fps={fps}
                compositionWidth={tl.settings.width}
                compositionHeight={tl.settings.height}
                style={{ width: '100%', height: '100%' }}
                acknowledgeRemotionLicense
                clickToPlay={false}
                spaceKeyToPlayOrPause={false}
                renderLoading={() => <div className="loading">Đang tải…</div>}
              />
            )}
          </div>
          <div className="transport">
            <button onClick={() => seek(0)} title="Về đầu"><Icon n="back" /></button>
            <button className="play" onClick={togglePlay} title="Phát/dừng (Space)"><Icon n={playing ? 'pause' : 'play'} s={18} /></button>
            <button onClick={() => seek(dur - 1)} title="Tới cuối"><Icon n="fwd" /></button>
            <span className="tc">{fmtTime(playhead, fps)} / {fmtTime(dur, fps)}</span>
            <div className="grow" />
            <span className="hint">{tl.settings.aspect} · {tl.settings.width}×{tl.settings.height} · xem trước bằng proxy</span>
          </div>
        </section>
        <aside className="side"><Inspector ed={ed} /></aside>
      </main>
      <div className="tl-toolbar">
        <button onClick={splitAt} title="Cắt (S)"><Icon n="split" /> Cắt</button>
        <button onClick={() => remove(false)} title="Xoá (Delete)"><Icon n="trash" /></button>
        <button onClick={() => remove(true)} title="Xoá + dồn (Shift+Delete)"><Icon n="trash" /><small>dồn</small></button>
        <button onClick={duplicate} title="Nhân bản (Ctrl+D)"><Icon n="copy" /></button>
        <button className={snapping ? 'on' : ''} onClick={() => setSnapping(!snapping)} title="Hút dính (N)"><Icon n="magnet" /></button>
        <div className="grow" />
        <button onClick={() => setZoom((z) => Math.max(0.15, z / 1.25))}><Icon n="zoomout" /></button>
        <input type="range" min={-2} max={3.6} step={0.01} value={Math.log(zoom)} onChange={(e) => setZoom(Math.exp(Number(e.target.value)))} />
        <button onClick={() => setZoom((z) => Math.min(40, z * 1.25))}><Icon n="zoomin" /></button>
      </div>
      <TimelinePanel ed={ed} />
      <div className="toasts">{toasts.map((t) => <div key={t.id} className="toast">{t.msg}</div>)}</div>
    </div>
  );
}

function JobBar({ job, title }) {
  const pct = Math.round((job.progress || 0) * 100);
  return (
    <div className={`jobbar ${job.state}`}>
      <b>{title}</b>
      {job.state === 'running' && <><div className="bar"><div style={{ width: `${pct}%` }} /></div><span>{pct}% · {Math.round(job.elapsed || 0)}s</span><span className="hint">{job.log?.[job.log.length - 1]}</span><button onClick={() => api.cancel(job.id)}>Huỷ</button></>}
      {job.state === 'done' && job.kind === 'finalize' && <span className={job.result.qc?.passed && job.result.qc?.loudnessPassed ? '' : 'err'}>QC {job.result.qc?.passed && job.result.qc?.loudnessPassed ? 'ĐẠT' : 'CHƯA ĐẠT'} · {job.result.qc?.durationSec}s · {job.result.qc?.lufs} LUFS / {job.result.qc?.truePeak} dBTP · {job.result.qc?.pix} · {Math.round(job.elapsed || 0)}s · đã bàn giao <button onClick={() => api.reveal(job.result.delivered || job.result.master)}>Mở thư mục</button></span>}
      {job.state === 'done' && job.kind === 'preview' && <span>Xong trong {job.result.totalSec.toFixed(0)}s · {job.result.durationSec.toFixed(2)}s video · {job.result.lufs ?? '—'} LUFS / {job.result.truePeak ?? '—'} dBTP <button onClick={() => api.reveal(job.result.file)}>Mở thư mục</button></span>}
      {job.state === 'done' && job.kind === 'import' && <span>Đã nhập xong.</span>}
      {job.state === 'error' && <span className="err">Lỗi: {job.error}</span>}
      {job.state === 'cancelled' && <span>Đã huỷ.</span>}
    </div>
  );
}

function MediaBin({ tl, project, onAdd, onFiles }) {
  const inp = useRef(null);
  const assets = Object.values(tl.assets).filter((a) => a.origin !== 'library' && a.kind !== 'font');
  return (
    <div className="pane">
      <div className="drop" onClick={() => inp.current.click()}>Kéo thả video · ảnh · âm thanh vào đây<br /><small>(file được CHÉP vào dự án, file gốc giữ nguyên)</small></div>
      <input ref={inp} type="file" multiple hidden accept="video/*,image/*,audio/*" onChange={(e) => onFiles([...e.target.files])} />
      <div className="assets">
        {assets.map((a) => (
          <div key={a.id} className={`asset ${a.origin || ''}`} draggable onDragStart={(e) => e.dataTransfer.setData('text/x-asset', a.id)} title={`${a.name}${a.note ? `\n${a.note}` : ''}`}>
            {a.kind !== 'audio' ? <div className="thumb" style={{ backgroundImage: `url(${thumbUrl(project, a.id)})` }} /> : <div className="thumb audio"><Icon n="music" s={22} /></div>}
            <div className="aname">{a.name}</div>
            <div className="ameta">{a.kind === 'image' ? 'ảnh' : `${a.durationSec.toFixed(1)}s`}{a.origin === 'flattened' ? ' · ĐÃ GỘP' : a.origin === 'clean-picture' ? ' · hình sạch' : ''}</div>
            <button className="add" onClick={() => onAdd(a.id)} title="Thêm vào đầu đọc"><Icon n="plus" /></button>
          </div>
        ))}
        {!assets.length && <p className="hint">Chưa có tư liệu. Kéo file vào, hoặc mở tab Dự án → Nhập từ dây chuyền.</p>}
      </div>
    </div>
  );
}

function LibraryBin({ onAdd }) {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  useEffect(() => { api.library().then((r) => setItems(r.items)); }, []);
  const audioRef = useRef(null);
  return (
    <div className="pane">
      <input className="search" placeholder="Tìm SFX / nhạc…" value={q} onChange={(e) => setQ(e.target.value)} />
      {['bgm', 'sfx'].map((k) => (
        <div key={k}>
          <h4>{k === 'bgm' ? 'Nhạc nền' : 'Hiệu ứng âm thanh (SFX)'}</h4>
          {items.filter((i) => i.kind === k && i.name.includes(q)).map((i) => (
            <div key={i.name} className="libitem">
              <span>{i.name}</span>
              <button onClick={() => onAdd(i.kind, i.name)} title="Thêm vào đầu đọc"><Icon n="plus" /></button>
            </div>
          ))}
        </div>
      ))}
      <audio ref={audioRef} hidden />
      <p className="hint">Kho: studio-library/sfx, studio-library/bgm (thêm bằng <code>npm run sfx:synth</code>).</p>
    </div>
  );
}

function ProjectPane({ ed, engine, importJob, reload }) {
  const { project, toast } = ed;
  const [hist, setHist] = useState([]);
  useEffect(() => { api.history(project).then((r) => setHist(r.history)); }, [project, ed.tl.revision]);
  return (
    <div className="pane">
      <h4>Bản dựng từ chat</h4>
      <p className="hint">Timeline này lấy từ bản đã dựng trên chat (demo). Chat dựng lại bản mới → bấm cập nhật: bản đang chỉnh vẫn nằm trong lịch sử, chỉnh tay ở cảnh/phụ đề không đổi được mang sang, phần không mang sang được sẽ được liệt kê.</p>
      <button className="big" disabled={importJob?.state === 'running'} onClick={async () => { try { await api.importProject(project); } catch (e) { toast(e.message); } }}>Cập nhật từ bản dựng mới nhất</button>
      {importJob?.state === 'error' && <p className="err">{importJob.error}</p>}
      <h4>Lịch sử bản lưu</h4>
      <div className="hist">
        {hist.slice(0, 40).map((h) => (
          <div key={h.file} className="hitem">
            <span>rev {h.rev}{h.draft ? ' (nháp)' : ''}</span><small>{new Date(h.at).toLocaleString('vi-VN')}</small>
            <button onClick={async () => { const r = await api.historyFile(project, h.file); ed.commit((t) => { Object.assign(t, { ...r.timeline, revision: t.revision }); }, 'Khôi phục bản cũ'); toast(`Đã khôi phục rev ${h.rev} (hoàn tác được)`); }}>Dùng</button>
          </div>
        ))}
      </div>
    </div>
  );
}

const STATUS_CLASS = { 'chờ chỉnh': 'wait', 'đang chỉnh': 'edit', 'đã xuất': 'done', 'chưa chuẩn bị': 'wait' };
function ProjectPicker({ projects, onOpen, current, importJob }) {
  const preparing = importJob?.state === 'running';
  return (
    <div className="picker">
      <div className="pbox">
        <div className="brand big"><Logo /> <b>Xưởng Dựng</b><small>chỉnh lại bản đã dựng trên chat, rồi xuất hoàn thiện</small></div>
        {preparing && <JobBar job={importJob} title={`Đang chuẩn bị timeline cho ${importJob.project}`} />}
        {importJob?.state === 'error' && <p className="err">Chưa chuẩn bị được: {importJob.error}</p>}
        <div className="plist">
          {projects.map((p) => (
            <button key={p.name} className={`pcard${p.name === current ? ' cur' : ''}`} disabled={preparing} onClick={() => onOpen(p.name)}>
              <img src={coverUrl(p.name)} alt="" loading="lazy" />
              <div className="pinfo">
                <b>{p.title}</b>
                <small>{p.name} · demo v{p.demoVersion}{p.mode === 'flattened' ? ' · ĐÃ GỘP (không tách lớp)' : ''}</small>
                <small>{new Date(p.updatedAt).toLocaleString('vi-VN')}</small>
              </div>
              <span className={`pstat ${STATUS_CLASS[p.status] || ''}`}>{p.status}{p.outdated ? ' · có bản dựng mới' : ''}</span>
            </button>
          ))}
          {!projects.length && <p className="hint">Chưa có dự án nào đã dựng. Dựng trên chat trước (pipe:run … --stage render,demo), xong demo sẽ hiện ở đây để chỉnh.</p>}
        </div>
      </div>
    </div>
  );
}

function ImportBanners({ tl }) {
  const rep = tl.importReport || {};
  const key = `xd.dismiss.${tl.project}.${rep.at}`;
  const [hide, setHide] = useState(() => localStorage.getItem(key) === '1');
  useEffect(() => setHide(localStorage.getItem(key) === '1'), [key]);
  const close = () => { localStorage.setItem(key, '1'); setHide(true); };
  if (hide) return null;
  if (rep.mode === 'flattened') return (
    <div className="banner flat">Dự án này dựng bằng engine chưa tách lớp được → video <b>ĐÃ GỘP</b> sẵn chữ, giọng, SFX, nhạc trong 1 clip. Chỉnh được: cắt bớt/cắt đôi đoạn, chuyển cảnh, chèn ảnh/clip/chữ phủ lên, thêm SFX/nhạc, chỉnh âm lượng/fade. Không sửa được chữ/phụ đề hay tiếng nằm sẵn trong hình.{rep.flattenReason ? <> <br /><small>Lý do không tách được: {rep.flattenReason}</small></> : null} <button onClick={close}>Đã hiểu</button></div>
  );
  if (rep.layers?.inPicture?.length && !rep.rebase) return (
    <div className="banner flat">Đã tách lớp ({(rep.layers.separated || []).join(' · ')}). <b>Còn nằm sẵn trong hình, không sửa riêng được:</b> {rep.layers.inPicture.join(' · ')}. <button onClick={close}>Đã hiểu</button></div>
  );
  if (rep.rebase && (rep.rebase.notCarried.length || rep.rebase.dropped.length || rep.rebase.carried)) return (
    <div className="banner">Bản dựng mới từ chat đã được nạp. Bản chỉnh trước (rev {rep.rebase.fromRevision}) vẫn ở tab Dự án › Lịch sử. Đã mang sang {rep.rebase.carried} chỉnh tay + {rep.rebase.addedByUser} clip tự thêm.
      {(rep.rebase.notCarried.length > 0 || rep.rebase.dropped.length > 0) && <details><summary>{rep.rebase.notCarried.length + rep.rebase.dropped.length} chỉnh tay KHÔNG mang sang được — làm lại tay</summary><ul>{rep.rebase.notCarried.map((n) => <li key={n.key}>{n.what} — {n.reason}</li>)}{rep.rebase.dropped.map((d, i) => <li key={i}>{d} — đè lên phần mới</li>)}</ul></details>}
      <button onClick={close}>Đóng</button></div>
  );
  return null;
}
