/**
 * Hướng talking-head-vi: video quay người nói được dựng bằng chuỗi script Python của 10-talking-head-automation
 * (cut-silence → face-zoom-highlight → [B-roll/lớp phủ] → auto-subtitle → add-sfx), kết quả cuối = 04-build-render/rendered.mp4.
 * Các file kế hoạch (JSON) của từng bước để trong 04-build-render/talking-head/ (xem SKILL talking-head-remotion-edit).
 *
 * Dựng lại thành timeline nhiều lớp TRÊN FOOTAGE GỐC (không đụng file gốc):
 *  - mỗi đoạn giữ của cut-silence = 1 clip video thật, `in` = điểm vào trên nguồn → kéo dài / thu ngắn được,
 *    kéo dài ra = lấy lại khoảng lặng đã cắt; tiếng máy quay nằm trong chính clip đó (luôn khớp).
 *  - zoom/punch-in → keyframe scale/x/y (nướng theo từng khung ở đoạn chuyển, đúng công thức zoompan của skill).
 *  - phụ đề (cụm chữ của auto-subtitle) và SFX (add-sfx) gắn `link` với đoạn cắt chứa nó: dời/xoá đoạn thì đi theo.
 *  - B-roll / lớp phủ (PNG/WebM có trong suốt) khai trong talking-head.json → track riêng.
 *  - Lớp âm thanh bước master của dây chuyền sẽ thêm (nhạc nền, whoosh ở điểm cắt, sfx-cues.json) → track riêng.
 */
import fs from 'node:fs';
import path from 'node:path';
import { makeClip, uid } from '../../shared/timeline.mjs';
import { probe } from '../media.mjs';
import { insideWorkspace, toProjectRel } from '../paths.mjs';
import { addAsset, addFont, findAddSfxReport, masterAudioLayers, placeOnFreeTrack, timelineLike } from './kit.mjs';

const TH_DIR = path.join('04-build-render', 'talking-head');
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };

/** Nhận diện file kế hoạch theo NỘI DUNG (tên file tuỳ ý) */
function scanPlans(dir) {
  const out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((x) => x.toLowerCase().endsWith('.json')).sort()) {
    const p = path.join(dir, f);
    const j = readJson(p);
    if (!j) continue;
    if (f.toLowerCase() === 'talking-head.json') out.manifest = { file: p, data: j };
    else if (j.skill === 'cut-silence' && Array.isArray(j.keeps)) out.cut = { file: p, data: j };
    else if (Array.isArray(j.windows) && j.windows.every((w) => 'f_hold_start' in w)) out.zoom = { file: p, data: j };
    else if (Array.isArray(j.chunks) && j.ass !== undefined) out.sub = { file: p, data: j };
    else if (Array.isArray(j.cues) && j.cues.every((c) => 't' in c && 'file' in c)) out.cues = { file: p, data: j };
    else if (j.n_cues !== undefined && j.gain_db !== undefined) out.sfxReport = { file: p, data: j };
  }
  return out;
}

/** ASS &HAABBGGRR → #RRGGBB */
const assToHex = (c, fb) => {
  const m = String(c || '').match(/&H([0-9A-F]{2})?([0-9A-F]{2})([0-9A-F]{2})([0-9A-F]{2})/i);
  return m ? `#${m[4]}${m[3]}${m[2]}`.toUpperCase() : fb;
};

/** zoom + tâm (đã kẹp như zoompan) tại khung f của bản đã cắt */
function zoomAt(plan, f) {
  const sm = (p) => p * p * (3 - 2 * p);
  const ease = plan.ease === 'linear' ? (p) => p : sm;
  for (const w of plan.windows) {
    if (f < w.f_start || f > w.f_end) continue;
    let z;
    if (f < w.f_hold_start) z = 1 + (w.zoom - 1) * (w.f_hold_start > w.f_start ? ease((f - w.f_start) / (w.f_hold_start - w.f_start)) : 1);
    else if (f <= w.f_hold_end) z = w.zoom;
    else z = 1 + (w.zoom - 1) * (w.f_end > w.f_hold_end ? ease((w.f_end - f) / (w.f_end - w.f_hold_end)) : 0);
    return { z, cx: w.cx, cy: w.cy };
  }
  return { z: 1, cx: plan.w / 2, cy: plan.h / 2 };
}

/** Chuyển zoom (toạ độ khung nguồn W0×H0) sang transform của clip trên khung timeline W×H (video vừa khung, contain) */
function zoomTransform(plan, f, W, H) {
  const { z, cx, cy } = zoomAt(plan, f);
  const iw = plan.w, ih = plan.h;
  // zoompan: x = cx - iw/(2z), kẹp vào [0, iw - iw/z]; tâm vùng cắt = x + iw/(2z)
  const x0 = Math.min(Math.max(0, cx - iw / (2 * z)), iw - iw / z);
  const y0 = Math.min(Math.max(0, cy - ih / (2 * z)), ih - ih / z);
  const ccx = x0 + iw / (2 * z), ccy = y0 + ih / (2 * z);
  const k = Math.min(W / iw, H / ih); // nguồn → điểm ảnh timeline
  return { scale: z, x: (iw / 2 - ccx) * z * k, y: (ih / 2 - ccy) * z * k };
}

/** File ngoài workspace (Xưởng Dựng chỉ phục vụ file trong workspace) → chép 1 bản (chỉ đọc) vào editor/media/<sub>/; trong workspace thì dùng thẳng */
function sourceFile(ctx, src, sub = 'source') {
  if (insideWorkspace(src)) return { abs: src, copied: false };
  const dst = path.join(ctx.ed, 'media', sub, path.basename(src));
  const st = fs.statSync(src);
  if (!fs.existsSync(dst) || fs.statSync(dst).size !== st.size) {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, `${dst}.part`);
    fs.renameSync(`${dst}.part`, dst);
  }
  return { abs: dst, copied: true };
}

export const talkingHead = {
  id: 'talking-head',
  label: 'Talking-head (chuỗi script cut-silence / zoom / sub / SFX)',
  detect({ dir, state }) {
    if (state?.track !== 'talking-head-vi') return null;
    const plans = scanPlans(path.join(dir, TH_DIR));
    if (!plans.cut) return { flatten: `Chưa có kế hoạch cắt (cut.plan.json của cut-silence) trong ${TH_DIR.replace(/\\/g, '/')}/ — chưa biết đoạn nào lấy từ footage gốc nên chưa tách được.` };
    const src = plans.cut.data.video?.path;
    if (!src || !fs.existsSync(src)) return { flatten: `Không thấy footage gốc mà cut.plan.json trỏ tới (${src || 'trống'}).` };
    return { needPatch: false };
  },

  async build(ctx) {
    const { project, dir, info, report, log } = ctx;
    const plans = scanPlans(path.join(dir, TH_DIR));
    const cut = plans.cut.data;
    const rendered = info.rendered && fs.existsSync(info.rendered) ? probe(info.rendered) : null;
    const fpsSrc = cut.video.fps_float || 30;
    const fps = Math.round(fpsSrc * 1000) / 1000;
    const meta = rendered || { width: cut.video.width, height: cut.video.height };
    const tl = timelineLike(project, meta, fps);
    const W = tl.settings.width, H = tl.settings.height;
    const notes = report.notes;
    const layers = { separated: [], inPicture: [] };

    // ---- footage gốc
    log('Đọc footage gốc (không sửa file gốc)…');
    const { abs: srcAbs, copied } = sourceFile(ctx, cut.video.path);
    if (copied) notes.push(`Footage gốc nằm ngoài workspace — đã chép 1 bản chỉ-đọc vào editor/media/source/ (file gốc không bị đụng).`);
    const src = addAsset(tl, project, srcAbs, { origin: 'source', name: `Footage gốc — ${path.basename(cut.video.path)}`, note: 'Footage quay gốc, chưa cắt. Mỗi đoạn trên track Hình chính lấy 1 khúc của file này — kéo mép để lấy lại phần đã cắt.' });
    if (src.vfr) notes.push('Footage gốc có tốc độ khung thay đổi (VFR) — xem trước dùng proxy CFR, bản xuất đọc theo thời gian thật.');
    if (src.rotation) notes.push(`Footage có cờ xoay ${src.rotation}° (quay điện thoại) — đã hiển thị đúng chiều.`);
    src.timelineFps = fps;

    // ---- âm lượng: add-sfx chuẩn hoá cả bản trộn bằng 1 mức gain (+ limiter) → áp gain đó cho tiếng máy quay và SFX
    const gainDb = plans.sfxReport?.data.gain_db ?? 0;
    const g = 10 ** (gainDb / 20);
    if (gainDb) notes.push(`add-sfx đã nâng/hạ cả bản trộn ${gainDb > 0 ? '+' : ''}${gainDb.toFixed(1)} dB rồi qua limiter — Xưởng Dựng áp đúng mức gain cho từng track; limiter thì không (bước Xuất hoàn thiện chuẩn hoá lại -14 LUFS).`);

    // ---- các đoạn cắt
    const keeps = cut.keeps;
    const cutClips = keeps.map((k, i) => {
      const start = Math.round(k.new_start_frame * (fps / fpsSrc));
      const dur = Math.max(1, Math.round((k.new_end_frame - k.new_start_frame) * (fps / fpsSrc)));
      const c = makeClip('video', 'tV1', start, dur, { assetId: src.id, in: Math.round(k.old_start * fps), volume: Number(g.toFixed(4)), name: `Đoạn ${i + 1}`, key: `cut:${i + 1}` });
      return c;
    });
    // nối liền: làm tròn không được để hở/chồng 1 khung
    for (let i = 1; i < cutClips.length; i++) cutClips[i].start = cutClips[i - 1].start + cutClips[i - 1].duration;
    tl.clips.push(...cutClips);
    layers.separated.push(`${cutClips.length} đoạn cắt trên footage gốc (kèm tiếng máy quay)`);
    const cutAt = (frame) => cutClips.find((c) => frame >= c.start && frame < c.start + c.duration) || (frame >= 0 ? cutClips[cutClips.length - 1] : cutClips[0]);

    // ---- zoom → keyframe
    if (plans.zoom) {
      const zp = { ...plans.zoom.data, ease: plans.zoom.data.ease };
      let nk = 0;
      for (const c of cutClips) {
        const a = c.start, b = c.start + c.duration - 1;
        if (!zp.windows.some((w) => w.f_end >= a && w.f_start <= b)) continue;
        const frames = new Set([a, b]);
        for (const w of zp.windows) {
          for (const f of [w.f_start - 1, w.f_start, w.f_hold_start, w.f_hold_end, w.f_end, w.f_end + 1]) frames.add(f);
          for (let f = w.f_start; f <= w.f_hold_start; f++) frames.add(f);
          for (let f = w.f_hold_end; f <= w.f_end; f++) frames.add(f);
        }
        const list = [...frames].filter((f) => f >= a && f <= b).sort((x, y) => x - y);
        c.keyframes = { scale: [], x: [], y: [] };
        for (const f of list) {
          const t = zoomTransform(zp, f, W, H);
          c.keyframes.scale.push({ f: f - a, v: Number(t.scale.toFixed(5)) });
          c.keyframes.x.push({ f: f - a, v: Number(t.x.toFixed(2)) });
          c.keyframes.y.push({ f: f - a, v: Number(t.y.toFixed(2)) });
        }
        nk += list.length;
      }
      layers.separated.push(`${zp.windows.length} lần zoom/punch-in → keyframe (${nk} mốc)`);
      if (zp.che_do === 'tong-hop-thu-nghiem') notes.push('Kế hoạch zoom là MẪU TỔNG HỢP (không đo mặt).');
      else if (!zp.track || !fs.existsSync(zp.track) || !zp.windows.every((w) => 'cx' in w && 'cy' in w)) notes.push('Kế hoạch zoom KHÔNG có vị trí mặt đo thật (thiếu track.json của face-zoom-highlight) — zoom theo toạ độ ghi trong plan / giữa khung, không bám mặt.');
    }

    // ---- B-roll / lớp phủ (talking-head.json)
    const man = plans.manifest?.data || {};
    const manDir = plans.manifest ? path.dirname(plans.manifest.file) : dir;
    const resolveFile = (f) => (path.isAbsolute(f) ? f : path.join(manDir, f));
    const addVisual = (item, trackName, keyPrefix, n) => {
      const f0 = resolveFile(item.file);
      if (!fs.existsSync(f0)) { notes.push(`${trackName}: không thấy ${item.file} — bỏ qua.`); return null; }
      const f = sourceFile(ctx, f0, 'assets').abs;
      let t = tl.tracks.find((x) => x.name === trackName);
      if (!t) { t = { id: uid('t'), kind: 'video', name: trackName, muted: false, hidden: false, locked: false }; tl.tracks.splice(tl.tracks.findIndex((x) => x.id === 'tV1'), 0, t); }
      const a = addAsset(tl, project, f, { name: `${trackName} — ${path.basename(f)}` });
      const st = Math.round(item.atSec * fps);
      const dur = Math.max(1, Math.round((item.durSec ?? (a.durationSec || 2)) * fps));
      const c = makeClip(a.kind === 'image' ? 'image' : 'video', t.id, st, dur, { assetId: a.id, in: Math.round((item.inSec || 0) * fps), volume: item.volume ?? 0, name: item.name || path.basename(f), key: `${keyPrefix}:${n}` });
      c.transform = { ...c.transform, x: item.x || 0, y: item.y || 0, scale: item.scale ?? 1, opacity: item.opacity ?? 1, fit: item.fit || 'contain' };
      if (item.link !== false) c.link = cutAt(st).key;
      tl.clips.push(c);
      return c;
    };
    (man.broll || []).forEach((b, i) => addVisual(b, 'B-roll', 'broll', i + 1));
    (man.overlays || []).forEach((o, i) => addVisual(o, 'Lớp phủ', 'overlay', i + 1));
    if (man.broll?.length) layers.separated.push(`${man.broll.length} B-roll`);
    if (man.overlays?.length) layers.separated.push(`${man.overlays.length} lớp phủ (giữ trong suốt)`);

    // ---- phụ đề
    if (plans.sub) {
      const sp = plans.sub.data;
      const k = H / (sp.video_h || H);
      let style = makeClip('caption', 'x', 0, 1).caption.style;
      const fam = addFont(tl, project, sp.font_file && fs.existsSync(sp.font_file) ? sourceFile(ctx, sp.font_file, 'fonts').abs : null);
      // libass: cỡ chữ = chiều cao dòng (ascender+descender) ≈ 1,52 em của Be Vietnam Pro → đổi sang px CSS (đo so khung burn-in)
      style = {
        ...style, font: fam || 'Be Vietnam Pro, Arial, sans-serif', size: Math.round((sp.font_size || H / 24) * k / 1.52), weight: fam ? 400 : 800,
        color: assToHex(sp.base_color, '#FFFFFF'), active: assToHex(sp.active_color, '#FFD600'), stroke: '#000000',
        strokeWidth: Math.round((sp.outline || 7) * k * 2), y: (sp.default_y || H * 0.8) / (sp.video_h || H), anchor: 'bottom', pop: false, marginX: Math.round((sp.margin || W * 0.06) * k), wordGap: 0.25,
      };
      let n = 0;
      for (const ch of sp.chunks) {
        const st = Math.round(ch.start * fps), en = Math.max(st + 1, Math.round(ch.end * fps));
        const words = ch.words.map((w, i) => {
          const ws = Math.max(0, Math.round(Math.max(w.start, ch.start) * fps) - st);
          const we = i + 1 < ch.words.length ? Math.max(ws + 1, Math.round(ch.words[i + 1].start * fps) - st) : en - st;
          return { w: w.w, start: ws, end: Math.min(we, en - st) };
        });
        const cs = { ...style, ...(ch.y && ch.y !== sp.default_y ? { y: ch.y / (sp.video_h || H) } : {}) };
        tl.clips.push(makeClip('caption', 'tCap', st, en - st, { caption: { words, style: cs }, key: `cap:th:${++n}`, link: cutAt(st).key }));
      }
      layers.separated.push(`${n} cụm phụ đề karaoke (sửa chữ được, gắn với đoạn cắt)`);
    } else notes.push('Không có kế hoạch phụ đề (.plan.json của auto-subtitle) — track Phụ đề để trống.');

    // ---- SFX của add-sfx (cắt theo độ dài hình, như bản trộn của add-sfx)
    const totalF = cutClips.at(-1).start + cutClips.at(-1).duration;
    let nSfx = 0;
    if (plans.cues) {
      const sfxDir = plans.sfxReport?.data.sfx_dir || plans.cues.data.sfx_dir;
      const cand = [sfxDir, path.join(ctx.suiteRoot, 'studio-library', 'sfx'), path.join(ctx.suiteRoot, '10-talking-head-automation', 'add-sfx', 'assets', 'sfx')].filter(Boolean);
      const sfxAssets = {};
      for (const c of plans.cues.data.cues) {
        const f0 = cand.map((d) => path.join(d, c.file)).find((p) => fs.existsSync(p));
        if (!f0) { notes.push(`SFX ${c.file}: không thấy file — bỏ qua.`); continue; }
        const f = sourceFile(ctx, f0, 'sfx').abs;
        sfxAssets[f] ||= addAsset(tl, project, f, { name: `SFX ${path.basename(f, path.extname(f))}` });
        const a = sfxAssets[f];
        const dur = Math.max(1, Math.round((c.dur || a.durationSec) * fps));
        const tSec = c.align === 'end' ? c.t - (c.dur || a.durationSec) : c.t;
        const st = Math.max(0, Math.round(tSec * fps));
        if (st >= totalF) continue;
        const vol = 10 ** (((c.gain_db || 0) + gainDb) / 20);
        placeOnFreeTrack(tl, 'tSfx', makeClip('audio', 'tSfx', st, Math.min(dur, totalF - st), {
          assetId: a.id, in: Math.round((c.offset || 0) * fps), volume: Number(vol.toFixed(4)), fadeIn: Math.round((c.fade_in || 0) * fps), fadeOut: Math.round((c.fade_out || 0) * fps),
          name: path.basename(c.file, path.extname(c.file)), key: `thsfx:${Math.round(c.t * fps)}:${c.file}`, link: cutAt(st).key,
        }));
        nSfx++;
      }
      layers.separated.push(`${nSfx} SFX của add-sfx (gắn với đoạn cắt)`);
    }

    // ---- lớp bước master của dây chuyền sẽ trộn thêm (giọng rời, nhạc nền, whoosh ở điểm cắt, sfx-cues.json)
    const total = cutClips.at(-1).start + cutClips.at(-1).duration;
    const audio = masterAudioLayers(tl, ctx, { video: info.rendered, total, withVoice: true, cutCueLink: (st) => cutAt(st).key, autoCuts: !(plans.sfxReport || findAddSfxReport(dir)) });
    notes.push(...audio.notes);
    if (audio.hasBgm) layers.separated.push('nhạc nền (bước master)');

    // ---- kiểm tra độ dài so với bản dây chuyền
    if (rendered) {
      const rf = Math.round(rendered.durationSec * fps);
      if (Math.abs(rf - total) > 1) notes.push(`Độ dài timeline ${total} khung khác bản dây chuyền ${rf} khung — kiểm tra lại các file kế hoạch có đúng của lần dựng này không.`);
      const missing = [];
      if (!plans.sub) missing.push('phụ đề');
      if (missing.length) layers.inPicture.push(...missing.map((m) => `${m}: không có dữ liệu → không có lớp riêng`));
    }
    report.mode = 'layered';
    report.layers = layers;
    report.counts = { scenes: cutClips.length, captions: tl.clips.filter((c) => c.type === 'caption').length, sfx: tl.clips.filter((c) => tl.tracks.find((t) => t.id === c.trackId)?.role === 'sfx').length, totalSec: Number((total / fps).toFixed(2)) };
    report.summary = `${cutClips.length} đoạn cắt trên footage gốc · ${report.counts.captions} phụ đề · ${report.counts.sfx} SFX${plans.zoom ? ` · ${plans.zoom.data.windows.length} zoom` : ''}`;
    return tl;
  },
};

export { scanPlans };
