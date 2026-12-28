/**
 * Mô hình dữ liệu timeline của Xưởng Dựng (dùng chung cho giao diện, máy chủ, CLI của agent và bản render).
 *
 * File: projects/<du-an>/editor/timeline.json — TÁCH RIÊNG khỏi episode.json/props.json, pipeline.mjs không đọc file này.
 * Đơn vị thời gian: KHUNG HÌNH (frame) theo settings.fps.
 *
 * {
 *   schema: "vss-timeline", version: 1, revision: <số tăng dần mỗi lần lưu>, updatedAt, project,
 *   settings: { aspect: "9:16"|"16:9"|"1:1", width, height, fps, background },
 *   fonts?:  [ { family, assetId } ]  (asset kind font: .ttf/.otf/.woff2)
 *   assets:  { <id>: { id, kind: video|image|audio|font, path, name, durationSec, width, height, hasAudio,
 *                      origin?: "import"|"project"|"library"|"camera-motion"|"clean-picture"|"flattened", note? } },
 *   tracks:  [ { id, kind: video|audio|text|caption, name, role?: voice|bgm|sfx, muted, hidden, locked } ]  (trên cùng = lớp trước nhất)
 *   clips:   [ { id, trackId, type: video|image|audio|text|caption, assetId?, start, duration, in, speed,
 *                volume, fadeIn, fadeOut, transform, keyframes, transitionIn, text?, caption? } ],
 *   ducking: { enabled, amount }   — nhạc nền (track role bgm) tự hạ khi có lời (caption hoặc track voice)
 * }
 */

export const SCHEMA = 'vss-timeline';
export const VERSION = 1;
export const ASPECTS = { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080] };
export const EASINGS = ['linear', 'ease-in', 'ease-out', 'ease-in-out', 'back-out', 'spring'];
export const TRANSITIONS = ['none', 'fade', 'slide-left', 'slide-right', 'slide-up', 'zoom', 'wipe', 'iris'];
export const KEYFRAME_PROPS = ['x', 'y', 'scale', 'rotation', 'opacity'];
const TRACK_KINDS = ['video', 'audio', 'text', 'caption'];
const CLIP_TYPES = { video: ['video', 'image'], audio: ['audio'], text: ['text'], caption: ['caption'] };

export const uid = (p = 'c') => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export const clone = (o) => JSON.parse(JSON.stringify(o));

export const defaultTransform = () => ({ x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, cropL: 0, cropR: 0, cropT: 0, cropB: 0, fit: 'contain' });
export const defaultTextStyle = () => ({
  content: 'Chữ mới', font: 'Be Vietnam Pro, Arial, sans-serif', size: 72, color: '#ffffff', weight: 800, italic: false,
  stroke: '#000000', strokeWidth: 8, bg: '', align: 'center', y: 0.5, animIn: 'pop',
});
export const defaultCaptionStyle = () => ({
  font: 'Be Vietnam Pro, Arial, sans-serif', size: 70, color: '#ffffff', active: '#FFD23F', stroke: '#111111', strokeWidth: 14,
  weight: 900, y: 0.77, uppercase: false,
});

export function emptyTimeline(project, aspect = '9:16', fps = 30) {
  const [width, height] = ASPECTS[aspect] || ASPECTS['9:16'];
  return {
    schema: SCHEMA, version: VERSION, revision: 0, updatedAt: new Date().toISOString(), project,
    settings: { aspect, width, height, fps, background: '#000000' },
    assets: {},
    tracks: [
      { id: 'tCap', kind: 'caption', name: 'Phụ đề', muted: false, hidden: false, locked: false },
      { id: 'tText', kind: 'text', name: 'Chữ', muted: false, hidden: false, locked: false },
      { id: 'tV2', kind: 'video', name: 'Lớp phủ', muted: false, hidden: false, locked: false },
      { id: 'tV1', kind: 'video', name: 'Hình chính', muted: false, hidden: false, locked: false },
      { id: 'tVoice', kind: 'audio', role: 'voice', name: 'Giọng đọc', muted: false, hidden: false, locked: false },
      { id: 'tSfx', kind: 'audio', role: 'sfx', name: 'SFX', muted: false, hidden: false, locked: false },
      { id: 'tBgm', kind: 'audio', role: 'bgm', name: 'Nhạc nền', muted: false, hidden: false, locked: false },
    ],
    clips: [],
    ducking: { enabled: true, amount: 0.35 },
  };
}

export function makeClip(type, trackId, start, duration, extra = {}) {
  const c = {
    id: uid('c'), trackId, type, start: Math.max(0, Math.round(start)), duration: Math.max(1, Math.round(duration)),
    in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0, transform: defaultTransform(), keyframes: {},
    transitionIn: { type: 'none', duration: 0 },
  };
  if (type === 'text') c.text = defaultTextStyle();
  if (type === 'caption') c.caption = { words: [], style: defaultCaptionStyle() };
  return Object.assign(c, extra);
}

export const clipEnd = (c) => c.start + c.duration;
export const totalFrames = (tl) => Math.max(1, ...tl.clips.map(clipEnd));
export const trackOf = (tl, c) => tl.tracks.find((t) => t.id === c.trackId);

// ------------------------------------------------------------------ kiểm tra
export function validate(tl) {
  const errors = [];
  const warn = [];
  if (!tl || typeof tl !== 'object') return { ok: false, errors: ['không phải object'], warnings: [] };
  if (tl.schema !== SCHEMA) errors.push(`schema phải là "${SCHEMA}"`);
  if (tl.version !== VERSION) errors.push(`version phải là ${VERSION}`);
  const s = tl.settings || {};
  if (!(s.width > 0 && s.height > 0 && s.width % 2 === 0 && s.height % 2 === 0)) errors.push('settings.width/height phải là số chẵn > 0');
  if (!(s.fps >= 12 && s.fps <= 60)) errors.push('settings.fps phải trong 12–60');
  if (!Array.isArray(tl.tracks) || !tl.tracks.length) errors.push('cần ít nhất 1 track');
  const trackIds = new Set();
  for (const t of tl.tracks || []) {
    if (!t.id || trackIds.has(t.id)) errors.push(`track id trùng/thiếu: ${t.id}`);
    trackIds.add(t.id);
    if (!TRACK_KINDS.includes(t.kind)) errors.push(`track ${t.id}: kind "${t.kind}" không hợp lệ`);
  }
  const clipIds = new Set();
  for (const c of tl.clips || []) {
    const where = `clip ${c.id}`;
    if (!c.id || clipIds.has(c.id)) errors.push(`${where}: id trùng/thiếu`);
    clipIds.add(c.id);
    const t = (tl.tracks || []).find((x) => x.id === c.trackId);
    if (!t) { errors.push(`${where}: trackId "${c.trackId}" không tồn tại`); continue; }
    if (!CLIP_TYPES[t.kind]?.includes(c.type)) errors.push(`${where}: loại "${c.type}" không đặt được trên track ${t.kind}`);
    if (!Number.isInteger(c.start) || c.start < 0) errors.push(`${where}: start phải là số nguyên ≥ 0 (frame)`);
    if (!Number.isInteger(c.duration) || c.duration < 1) errors.push(`${where}: duration phải là số nguyên ≥ 1 (frame)`);
    if (!(c.speed > 0.05 && c.speed <= 8)) errors.push(`${where}: speed phải trong (0,05; 8]`);
    if (['video', 'image', 'audio'].includes(c.type)) {
      const a = tl.assets?.[c.assetId];
      if (!a) errors.push(`${where}: assetId "${c.assetId}" không có trong assets`);
      else if (c.type !== 'image' && a.durationSec) {
        const usedSec = ((c.in || 0) + c.duration * (c.speed || 1)) / s.fps;
        if (usedSec > a.durationSec + 0.05 && !c.loop) warn.push(`${where}: dùng quá độ dài nguồn (${usedSec.toFixed(2)}s > ${a.durationSec.toFixed(2)}s) — phần thừa sẽ đứng hình/im lặng`);
      }
    }
    if (c.type === 'caption' && !Array.isArray(c.caption?.words)) errors.push(`${where}: caption.words phải là mảng`);
    for (const [p, ks] of Object.entries(c.keyframes || {})) {
      if (!KEYFRAME_PROPS.includes(p)) errors.push(`${where}: keyframe cho "${p}" không hỗ trợ`);
      if (!Array.isArray(ks)) errors.push(`${where}: keyframes.${p} phải là mảng`);
      else for (const k of ks) if (!Number.isFinite(k.f) || !Number.isFinite(k.v)) errors.push(`${where}: keyframe ${p} cần f, v là số`);
    }
    if (c.transitionIn && !TRANSITIONS.includes(c.transitionIn.type)) errors.push(`${where}: chuyển cảnh "${c.transitionIn.type}" không hỗ trợ`);
  }
  // chồng lấn trên cùng track
  for (const t of tl.tracks || []) {
    const cs = (tl.clips || []).filter((c) => c.trackId === t.id).sort((a, b) => a.start - b.start);
    for (let i = 1; i < cs.length; i++) if (cs[i].start < clipEnd(cs[i - 1])) errors.push(`track ${t.id}: clip ${cs[i - 1].id} và ${cs[i].id} chồng lên nhau`);
  }
  return { ok: errors.length === 0, errors, warnings: warn };
}

// ------------------------------------------------------------------ thao tác (dùng chung cho UI + CLI)
export function splitClip(tl, clipId, atFrame) {
  const c = tl.clips.find((x) => x.id === clipId);
  if (!c || atFrame <= c.start || atFrame >= clipEnd(c)) return null;
  const left = atFrame - c.start;
  const b = clone(c);
  b.id = uid('c');
  b.start = atFrame;
  b.duration = c.duration - left;
  b.in = (c.in || 0) + Math.round(left * (c.speed || 1));
  b.fadeIn = 0;
  b.fadeInV = 0;
  b.transitionIn = { type: 'none', duration: 0 };
  c.duration = left;
  c.fadeOut = 0;
  c.fadeOutV = 0;
  // keyframes: chia theo mốc
  const kfL = {}, kfR = {};
  for (const [p, ks] of Object.entries(c.keyframes || {})) {
    kfL[p] = ks.filter((k) => k.f <= left);
    kfR[p] = ks.filter((k) => k.f >= left).map((k) => ({ ...k, f: k.f - left }));
  }
  c.keyframes = kfL;
  b.keyframes = kfR;
  if (c.type === 'caption') {
    const words = c.caption.words;
    c.caption.words = words.filter((w) => w.start < left);
    b.caption.words = words.filter((w) => w.start >= left).map((w) => ({ ...w, start: w.start - left, end: w.end - left }));
  }
  tl.clips.push(b);
  return b;
}

/**
 * Clip GẮN với một đoạn cắt (talking-head): phụ đề / SFX có `link` = key của đoạn cắt và bắt đầu trong đoạn đó.
 * Dời / xoá đoạn cắt thì các clip gắn đi theo; cắt gọn đoạn thì phần chữ rơi ra ngoài tự ẩn khi render (không mất dữ liệu).
 */
export function linkedTo(tl, clip, at = clip) {
  if (!clip?.key) return [];
  return tl.clips.filter((x) => x.link === clip.key && x.id !== clip.id && x.start >= at.start && x.start < clipEnd(at));
}

/**
 * Sau khi dồn (ripple) đoạn cắt: một cụm phụ đề có thể vắt sang đoạn đã bỏ/đã dời và chồng lên cụm sau.
 * Cắt cụm trước cho kết thúc trước cụm sau (bỏ các từ rơi ra ngoài) — chỉ cho phụ đề gắn đoạn cắt (`link`).
 */
export function clampLinkedCaptions(tl) {
  const drop = new Set();
  for (const t of tl.tracks.filter((x) => x.kind === 'caption')) {
    const cs = tl.clips.filter((c) => c.trackId === t.id).sort((a, b) => a.start - b.start);
    for (let i = 0; i + 1 < cs.length; i++) {
      const a = cs[i], b = cs[i + 1];
      if (!a.link || clipEnd(a) <= b.start) continue;
      const room = b.start - a.start;
      const words = (a.caption?.words || []).filter((w) => w.start < room).map((w) => ({ ...w, end: Math.min(w.end, room) }));
      if (room < 1 || !words.length) drop.add(a.id);
      else { a.duration = room; a.caption.words = words; }
    }
  }
  if (drop.size) tl.clips = tl.clips.filter((c) => !drop.has(c.id));
  // SFX dời theo đoạn có thể chồng SFX khác trên cùng track → chuyển sang track SFX còn trống (thêm track nếu cần)
  for (const t of tl.tracks.filter((x) => x.kind === 'audio' && x.role === 'sfx')) {
    const cs = tl.clips.filter((c) => c.trackId === t.id).sort((a, b) => a.start - b.start);
    for (let i = 1; i < cs.length; i++) {
      const c = cs[i];
      if (!cs.slice(0, i).some((p) => p.trackId === t.id && clipEnd(p) > c.start)) continue;
      const sfxTracks = tl.tracks.filter((x) => x.kind === 'audio' && x.role === 'sfx');
      let dest = sfxTracks.find((x) => x.id !== t.id && fits(tl, x.id, c.start, c.duration, [c.id]));
      if (!dest) {
        let n = sfxTracks.length + 1;
        while (tl.tracks.some((x) => x.id === `tSfx${n}`)) n++;
        dest = { ...t, id: `tSfx${n}`, name: `SFX ${sfxTracks.length + 1}`, parentRole: 'tSfx' };
        tl.tracks.splice(tl.tracks.indexOf(sfxTracks[sfxTracks.length - 1]) + 1, 0, dest);
      }
      c.trackId = dest.id;
    }
  }
}

/** Xoá clip (kèm clip gắn với nó); ripple = kéo các clip phía sau trên CÙNG track (và clip gắn với chúng) lùi lại đúng khoảng trống */
export function deleteClips(tl, ids, ripple = false) {
  const all = new Set(ids);
  for (const c of tl.clips.filter((x) => ids.includes(x.id))) for (const l of linkedTo(tl, c)) all.add(l.id);
  const del = tl.clips.filter((c) => all.has(c.id) && ids.includes(c.id));
  tl.clips = tl.clips.filter((c) => !all.has(c.id));
  if (ripple) {
    for (const d of del.sort((a, b) => b.start - a.start)) {
      const after = tl.clips.filter((c) => c.trackId === d.trackId && c.start >= clipEnd(d));
      const moving = new Set(after.map((c) => c.id));
      for (const c of after) for (const l of linkedTo(tl, c)) moving.add(l.id);
      for (const c of tl.clips) if (moving.has(c.id)) c.start -= d.duration;
    }
    clampLinkedCaptions(tl);
  }
}

/** Đoạn cắt "từ tính" (talking-head): cắt gọn / kéo dài thì các đoạn phía sau dồn theo, như track chính của CapCut */
export const isMagnetic = (c) => !!c?.key?.startsWith('cut:');

/**
 * Cắt gọn / kéo dài một đoạn cắt có dồn (ripple), tính lại từ bản gốc `base` lúc bắt đầu kéo.
 * edge 'R': kéo mép phải df khung (âm = ngắn lại). edge 'L': kéo mép trái df khung (dương = bỏ bớt đầu, âm = lấy lại phần đã cắt).
 * Đoạn giữ nguyên chỗ bắt đầu; tiếng máy quay đi cùng hình; phụ đề/SFX gắn với đoạn đi theo nội dung;
 * phần nào rơi ra ngoài đoạn (vd chữ của khúc vừa bỏ) thì bỏ; các đoạn phía sau + clip gắn với chúng dời đúng độ dài thay đổi.
 */
export function rippleTrim(base, clipId, edge, df, fps) {
  const tl = clone(base);
  const c = tl.clips.find((x) => x.id === clipId);
  if (!c) return { timeline: tl, ids: [] };
  const sp = c.speed || 1;
  const a = tl.assets?.[c.assetId];
  const srcFrames = a?.durationSec ? Math.floor(a.durationSec * fps) : Infinity;
  const own = linkedTo(tl, c);
  const after = tl.clips.filter((x) => x.trackId === c.trackId && x.id !== c.id && x.start >= clipEnd(c));
  const afterAll = new Set(after.map((x) => x.id));
  for (const x of after) for (const l of linkedTo(tl, x)) afterAll.add(l.id);
  let delta, contentShift = 0;
  if (edge === 'R') {
    const maxDur = Math.max(1, Math.floor((srcFrames - (c.in || 0)) / sp));
    const nd = Math.max(1, Math.min(maxDur, c.duration + Math.round(df)));
    delta = nd - c.duration;
    c.duration = nd;
  } else {
    const d = Math.max(-Math.floor((c.in || 0) / sp), Math.min(c.duration - 1, Math.round(df)));
    c.in = Math.max(0, (c.in || 0) + Math.round(d * sp));
    c.duration -= d;
    for (const [p, ks] of Object.entries(c.keyframes || {})) c.keyframes[p] = ks.map((k) => ({ ...k, f: k.f - d }));
    delta = -d;
    contentShift = -d;
  }
  const lo = c.start, hi = clipEnd(c);
  const drop = new Set();
  for (const l of own) {
    l.start += contentShift;
    if (l.type === 'caption') {
      const words = l.caption.words.map((w) => ({ ...w, abs: l.start + w.start })).filter((w) => w.abs >= lo && w.abs < hi);
      if (!words.length) { drop.add(l.id); continue; }
      const ns = Math.max(l.start, lo);
      const ne = Math.min(clipEnd(l), hi);
      l.caption.words = words.map(({ abs, ...w }) => ({ ...w, start: abs - ns, end: Math.min(ne - ns, w.end + (l.start - ns)) }));
      l.start = ns;
      l.duration = Math.max(1, ne - ns);
    } else if (l.start < lo || l.start >= hi) drop.add(l.id);
    else if (clipEnd(l) > hi && l.type !== 'audio') l.duration = hi - l.start;
  }
  for (const x of tl.clips) if (afterAll.has(x.id)) x.start = Math.max(0, x.start + delta);
  tl.clips = tl.clips.filter((x) => !drop.has(x.id));
  clampLinkedCaptions(tl);
  return { timeline: tl, ids: [c.id, ...own.map((l) => l.id).filter((id) => !drop.has(id)), ...afterAll], delta, dropped: drop.size };
}

export function duplicateClip(tl, clipId) {
  const c = tl.clips.find((x) => x.id === clipId);
  if (!c) return null;
  const d = clone(c);
  d.id = uid('c');
  // đặt ngay sau, nếu chỗ đó trống; không thì đặt cuối track
  const sameTrack = tl.clips.filter((x) => x.trackId === c.trackId);
  const want = clipEnd(c);
  const free = !sameTrack.some((x) => x.start < want + d.duration && clipEnd(x) > want);
  d.start = free ? want : Math.max(...sameTrack.map(clipEnd));
  tl.clips.push(d);
  return d;
}

/** Có chỗ trống cho clip (start, duration) trên track không (bỏ qua các id trong ignore) */
export function fits(tl, trackId, start, duration, ignore = []) {
  return !tl.clips.some((x) => x.trackId === trackId && !ignore.includes(x.id) && x.start < start + duration && clipEnd(x) > start);
}

/**
 * Áp dụng danh sách thao tác (CLI của agent). Mỗi op: { op, ... }
 *  add-clip {clip} · update-clip {id, patch} · delete-clip {id, ripple?} · move-clip {id, start, trackId?, withLinked?=true}
 *  ripple-trim {id, edge: "L"|"R", frames} — đoạn cắt talking-head: kéo dài (lấy lại khoảng lặng đã cắt) / thu ngắn, đoạn sau dồn theo
 *  (đoạn cắt talking-head: dời/xoá thì phụ đề + SFX gắn `link` đi theo)
 *  split-clip {id, at} · duplicate-clip {id} · add-track {track} · update-track {id, patch} · set-settings {patch}
 *  add-asset {asset} · set-caption-words {id, words}
 */
export function applyOps(tlIn, ops) {
  const tl = clone(tlIn);
  const log = [];
  for (const [i, o] of ops.entries()) {
    const get = (id) => {
      const c = tl.clips.find((x) => x.id === id);
      if (!c) throw new Error(`op #${i} (${o.op}): không có clip ${id}`);
      return c;
    };
    switch (o.op) {
      case 'add-clip': {
        const base = makeClip(o.clip.type, o.clip.trackId, o.clip.start ?? 0, o.clip.duration ?? 30);
        const c = { ...base, ...o.clip, id: o.clip.id || base.id, transform: { ...base.transform, ...(o.clip.transform || {}) } };
        if (base.text) c.text = { ...base.text, ...(o.clip.text || {}) };
        if (base.caption) c.caption = { words: o.clip.caption?.words || [], style: { ...base.caption.style, ...(o.clip.caption?.style || {}) } };
        tl.clips.push(c);
        log.push(`thêm ${c.type} ${c.id}`);
        break;
      }
      case 'update-clip': {
        const c = get(o.id);
        if (!o.patch || typeof o.patch !== 'object') throw new Error(`update-clip ${o.id}: thiếu "patch" (vd {"op":"update-clip","id":"…","patch":{"volume":0.5}})`);
        for (const [k, v] of Object.entries(o.patch)) {
          if (v && typeof v === 'object' && !Array.isArray(v) && c[k] && typeof c[k] === 'object') c[k] = { ...c[k], ...v };
          else c[k] = v;
        }
        log.push(`sửa ${o.id}`);
        break;
      }
      case 'delete-clip': deleteClips(tl, [get(o.id).id], !!o.ripple); log.push(`xoá ${o.id}`); break;
      case 'move-clip': { const c = get(o.id); const lk = o.withLinked === false ? [] : linkedTo(tl, c); const d = Math.round(o.start) - c.start; c.start = Math.round(o.start); for (const l of lk) l.start = Math.max(0, l.start + d); if (o.trackId) c.trackId = o.trackId; log.push(`dời ${o.id}${lk.length ? ` (+${lk.length} clip gắn theo)` : ''}`); break; }
      case 'ripple-trim': { const r = rippleTrim(tl, get(o.id).id, o.edge === 'L' ? 'L' : 'R', Number(o.frames) || 0, tl.settings.fps); tl.clips = r.timeline.clips; log.push(`cắt gọn có dồn ${o.id} (${o.edge || 'R'} ${o.frames} khung → timeline ${r.delta >= 0 ? '+' : ''}${r.delta})`); break; }
      case 'split-clip': { const b = splitClip(tl, get(o.id).id, Math.round(o.at)); if (!b) throw new Error(`op #${i}: điểm cắt ngoài clip`); log.push(`cắt ${o.id} → ${b.id}`); break; }
      case 'duplicate-clip': { const d = duplicateClip(tl, get(o.id).id); log.push(`nhân bản ${o.id} → ${d.id}`); break; }
      case 'add-track': tl.tracks.splice(o.index ?? tl.tracks.length, 0, { muted: false, hidden: false, locked: false, ...o.track, id: o.track.id || uid('t') }); log.push('thêm track'); break;
      case 'update-track': { const t = tl.tracks.find((x) => x.id === o.id); if (!t) throw new Error(`op #${i}: không có track ${o.id}`); Object.assign(t, o.patch); log.push(`sửa track ${o.id}`); break; }
      case 'set-settings': Object.assign(tl.settings, o.patch); if (o.patch.aspect && ASPECTS[o.patch.aspect]) [tl.settings.width, tl.settings.height] = ASPECTS[o.patch.aspect]; log.push('đổi cài đặt'); break;
      case 'add-asset': tl.assets[o.asset.id] = o.asset; log.push(`thêm tư liệu ${o.asset.id}`); break;
      case 'set-caption-words': { const c = get(o.id); c.caption.words = o.words; log.push(`sửa chữ phụ đề ${o.id}`); break; }
      default: throw new Error(`op #${i}: không biết thao tác "${o.op}"`);
    }
  }
  return { timeline: tl, log };
}

// ------------------------------------------------------------------ nội suy keyframe (dùng trong composition)
const bez = (x1, y1, x2, y2) => (t) => {
  let lo = 0, hi = 1, u = t;
  for (let i = 0; i < 24; i++) {
    u = (lo + hi) / 2;
    const x = 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u ** 2 * x2 + u ** 3;
    if (x < t) lo = u; else hi = u;
  }
  return 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u ** 2 * y2 + u ** 3;
};
const EASE_FN = {
  linear: (t) => t,
  'ease-in': bez(0.42, 0, 1, 1),
  'ease-out': bez(0, 0, 0.58, 1),
  'ease-in-out': bez(0.42, 0, 0.58, 1),
  'back-out': bez(0.34, 1.56, 0.64, 1),
  spring: (t) => 1 - Math.exp(-6 * t) * Math.cos(9 * t),
};
export const ease = (name, t) => (EASE_FN[name] || EASE_FN.linear)(Math.min(1, Math.max(0, t)));

/** Giá trị thuộc tính p ở frame cục bộ f (keyframe nếu có, không thì transform) */
export function propAt(clip, p, f) {
  const ks = (clip.keyframes?.[p] || []).slice().sort((a, b) => a.f - b.f);
  if (!ks.length) return clip.transform?.[p] ?? defaultTransform()[p];
  if (f <= ks[0].f) return ks[0].v;
  for (let i = 1; i < ks.length; i++) {
    if (f <= ks[i].f) {
      const a = ks[i - 1], b = ks[i];
      return a.v + (b.v - a.v) * ease(b.ease || 'linear', (f - a.f) / Math.max(1, b.f - a.f));
    }
  }
  return ks[ks.length - 1].v;
}

/** Mặt nạ "đang có lời" theo frame (để duck nhạc nền) — từ caption, không có thì từ track voice */
export function speechMask(tl) {
  const total = totalFrames(tl);
  const m = new Float32Array(total + 1);
  const caps = tl.clips.filter((c) => c.type === 'caption' && !trackOf(tl, c)?.muted);
  if (caps.length) {
    for (const c of caps) for (const w of c.caption.words) for (let f = Math.max(0, c.start + Math.floor(w.start)); f < Math.min(total, c.start + Math.ceil(w.end)); f++) m[f] = 1;
  } else {
    for (const c of tl.clips) if (c.type === 'audio' && trackOf(tl, c)?.role === 'voice') for (let f = c.start; f < Math.min(total, clipEnd(c)); f++) m[f] = 1;
  }
  // mở sớm/nhả trễ + làm mượt (~0,25s)
  const fps = tl.settings.fps;
  const pre = Math.round(0.15 * fps), post = Math.round(0.2 * fps), r = Math.max(1, Math.round(0.12 * fps));
  const d = new Float32Array(total + 1);
  for (let f = 0; f <= total; f++) if (m[f]) for (let g = Math.max(0, f - pre); g <= Math.min(total, f + post); g++) d[g] = 1;
  const out = new Float32Array(total + 1);
  for (let f = 0; f <= total; f++) {
    let a = 0, n = 0;
    for (let g = f - r; g <= f + r; g++) if (g >= 0 && g <= total) { a += d[g]; n++; }
    out[f] = a / n;
  }
  return out;
}
