/**
 * Đồ nghề dùng chung cho các bộ chuyển đổi (adapter) "dự án dây chuyền → timeline nhiều lớp".
 * Mỗi adapter chỉ mô tả CÁCH ĐỌC dữ liệu của một hướng edit; phần render hình sạch, đổi dải màu, thêm tư liệu,
 * xếp SFX vào track trống, lớp âm thanh mà bước master của dây chuyền sẽ thêm … nằm ở đây.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { toProjectRel } from '../paths.mjs';
import { probe } from '../media.mjs';
import { emptyTimeline, makeClip, uid } from '../../shared/timeline.mjs';

export function runAsync(cmd, args, signal) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { windowsHide: true });
    let stderr = '';
    p.stderr.on('data', (d) => { stderr += d; });
    const kill = () => p.kill();
    signal?.addEventListener('abort', kill);
    p.on('close', (status) => { signal?.removeEventListener('abort', kill); resolve({ status, stderr }); });
  });
}

export function runRender(engine, compId, propsFile, outFile, onProgress, signal) {
  return new Promise((resolve, reject) => {
    const cli = path.join(engine, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
    const args = [cli, 'render', 'src/index.ts', compId, outFile, ...(propsFile ? [`--props=${propsFile}`] : []), '--muted', '--log=info', '--concurrency=50%'];
    const proc = spawn(process.execPath, args, { cwd: engine, stdio: ['ignore', 'pipe', 'pipe'] });
    let tail = '';
    const onData = (d) => {
      const s = d.toString();
      tail = (tail + s).slice(-4000);
      const m = s.match(/Rendered (\d+)\/(\d+)/g);
      if (m) { const [a, b] = m[m.length - 1].match(/\d+/g).map(Number); onProgress?.(a / b); }
    };
    proc.stdout.on('data', onData);
    proc.stderr.on('data', onData);
    signal?.addEventListener('abort', () => proc.kill());
    proc.on('error', reject);
    proc.on('close', (code) => (code === 0 ? resolve() : reject(new Error(signal?.aborted ? 'đã huỷ' : `remotion render lỗi (${code}): ${tail.slice(-800)}`))));
  });
}

export function newestMtime(d) {
  if (!fs.existsSync(d)) return 0;
  return fs.readdirSync(d, { withFileTypes: true }).reduce((m, e) => Math.max(m, e.isDirectory() ? newestMtime(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).mtimeMs), 0);
}

/** Remotion ra yuvj420p (full range) → đổi 1 lần về yuv420p dải tv để trình duyệt xem đúng màu */
async function toTvRange(file, signal) {
  const pix = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=pix_fmt,color_range', '-of', 'csv=p=0', file], { encoding: 'utf8' }).stdout;
  if (!/yuvj|,pc/.test(pix)) return;
  const tv = file.replace(/\.mp4$/, '.tv.mp4');
  const r = await runAsync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-color_range', 'tv', '-c:v', 'libx264', '-crf', '16', '-preset', 'fast', '-g', '30', '-an', '-movflags', '+faststart', tv], signal);
  if (r.status !== 0) throw new Error(`đổi dải màu lỗi: ${r.stderr.slice(-300)}`);
  fs.rmSync(file, { force: true });
  fs.renameSync(tv, file);
}

/**
 * Render một lượt HÌNH SẠCH bằng engine của dự án (props đã tắt chữ/phụ đề/tiếng), dùng lại khi dữ liệu + mã engine
 * không đổi (so bằng mã băm). Trả về đường dẫn file trong editor/media/.
 */
export async function renderCleanPicture({ ctx, compId, props, keyData, fileName = 'clean-picture.mp4' }) {
  const { ed, info, rerender, signal, onProgress, log, report } = ctx;
  const clean = path.join(ed, 'media', fileName);
  // keyData: dữ liệu quyết định hình (mặc định = compId + props) — giữ đúng công thức 3.1 để không render lại vô cớ
  const key = crypto.createHash('sha1').update(JSON.stringify(keyData ?? { compId, props: props ?? null })).update(String(newestMtime(path.join(info.engine, 'src')))).digest('hex');
  const keyFile = `${clean}.key`;
  const stale = !fs.existsSync(clean) || !fs.existsSync(keyFile) || fs.readFileSync(keyFile, 'utf8').trim() !== key;
  report.cleanReused = !(rerender || stale);
  if (!report.cleanReused) {
    log('Đang render lượt HÌNH SẠCH (không chữ/phụ đề, không tiếng) từ engine của dự án…');
    const pf = path.join(ed, 'cache', `clean-props-${compId}.json`);
    fs.mkdirSync(path.dirname(pf), { recursive: true });
    if (props) fs.writeFileSync(pf, JSON.stringify(props));
    const tmp = clean.replace(/\.mp4$/, '.part.mp4');
    const t0 = Date.now();
    await runRender(info.engine, compId, props ? pf : null, tmp, (p) => onProgress?.(p * 0.9), signal);
    await toTvRange(tmp, signal);
    onProgress?.(0.95);
    fs.renameSync(tmp, clean);
    fs.writeFileSync(keyFile, key);
    report.cleanRenderSec = Math.round((Date.now() - t0) / 1000);
    report.notes.push(`Render hình sạch: ${report.cleanRenderSec} s`);
  }
  return clean;
}

export function addAsset(tl, project, abs, extra = {}) {
  const meta = probe(abs);
  const id = extra.id || uid('a');
  tl.assets[id] = { id, kind: meta.kind, path: toProjectRel(project, abs), name: path.basename(abs), durationSec: meta.durationSec, width: meta.width, height: meta.height, hasAudio: meta.hasAudio, origin: 'project', ...(meta.rotation ? { rotation: meta.rotation } : {}), ...(meta.vfr ? { vfr: true } : {}), ...extra };
  return tl.assets[id];
}

/** Đặt clip vào track (vd SFX) còn trống, thêm track cùng loại nếu chồng */
export function placeOnFreeTrack(tl, baseTrackId, clip) {
  const same = tl.tracks.filter((t) => t.id === baseTrackId || t.parentRole === baseTrackId);
  for (const t of same) {
    if (!tl.clips.some((c) => c.trackId === t.id && c.start < clip.start + clip.duration && c.start + c.duration > clip.start)) { clip.trackId = t.id; tl.clips.push(clip); return; }
  }
  const base = tl.tracks.find((t) => t.id === baseTrackId);
  let n = same.length + 1;
  while (tl.tracks.some((t) => t.id === `${baseTrackId}${n}`)) n++;
  const nt = { ...base, id: `${baseTrackId}${n}`, name: `${base.name} ${same.length + 1}`, parentRole: baseTrackId };
  tl.tracks.splice(tl.tracks.indexOf(same[same.length - 1]) + 1, 0, nt);
  clip.trackId = nt.id;
  tl.clips.push(clip);
}

/** Timeline rỗng đúng khổ của một video mẫu */
export function timelineLike(project, meta, fps = 30) {
  const aspect = meta.width > meta.height ? '16:9' : meta.width === meta.height ? '1:1' : '9:16';
  const tl = emptyTimeline(project, aspect, fps);
  if (meta.width && meta.height) { tl.settings.width = meta.width; tl.settings.height = meta.height; }
  return tl;
}

/** Phông Be Vietnam Pro ExtraBold của engine/skill (nếu có) → khai báo trong tl.fonts, trả tên họ phông */
export function addFont(tl, project, fontFile, family = 'BVP') {
  if (!fontFile || !fs.existsSync(fontFile)) return null;
  const fid = uid('a');
  tl.assets[fid] = { id: fid, kind: 'font', path: toProjectRel(project, fontFile), name: path.basename(fontFile), durationSec: 0, width: 0, height: 0, hasAudio: false, origin: 'project' };
  tl.fonts = [...(tl.fonts || []).filter((f) => f.family !== family), { family, assetId: fid }];
  return family;
}

const findFirst = (dir, names) => {
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir);
  for (const n of names) {
    if (n.startsWith('.')) { const f = files.find((x) => x.toLowerCase().endsWith(n)); if (f) return path.join(dir, f); }
    else if (files.includes(n)) return path.join(dir, n);
  }
  return null;
};

/** Quét điểm đổi cảnh y như mix-and-export.mjs --auto-sfx-cuts (scene > 0,35, whoosh trước 0,12 s, cách nhau ≥ 1,2 s, âm lượng 0,28) */
export function detectCutCues(video, sfxDir) {
  const sfx = ['whoosh-soft.wav', 'whoosh.wav', 'swipe.wav'].map((f) => path.join(sfxDir, f)).find((f) => fs.existsSync(f));
  if (!sfx) return [];
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', video, '-vf', "select='gt(scene,0.35)',showinfo", '-an', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 << 20 });
  const cues = [];
  let last = -9;
  for (const m of (r.stderr || '').matchAll(/pts_time:([\d.]+)/g)) {
    const t = Number(m[1]);
    if (t - last >= 1.2 && t >= 0.5) { cues.push({ atSec: Math.max(0, t - 0.12), file: sfx, volume: 0.28 }); last = t; }
  }
  return cues;
}

/** Giống scripts/pipeline.mjs › findAddSfxReport: báo cáo add-sfx (n_cues + gain_db) trong 04-build-render, bỏ qua engine/. */
export function findAddSfxReport(projectDir) {
  const walk = (dir, depth) => {
    let ents = [];
    try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return null; }
    for (const e of ents) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (depth < 3 && !['engine', 'node_modules', 'editor'].includes(e.name)) { const r = walk(p, depth + 1); if (r) return r; } continue; }
      if (!e.name.endsWith('.json') || e.name === 'props.json') continue;
      try { const j = JSON.parse(fs.readFileSync(p, 'utf8')); if (j && j.n_cues !== undefined && j.gain_db !== undefined) return p; } catch {}
    }
    return null;
  };
  return walk(path.join(projectDir, '04-build-render'), 0);
}

/**
 * Lớp âm thanh mà BƯỚC MASTER của dây chuyền sẽ trộn cho hướng không tự trộn tiếng trong engine
 * (scripts/pipeline.mjs › master: giọng, nhạc nền 0,14 + duck, whoosh ở điểm cắt, sfx-cues.json).
 * Đưa thành track riêng để bản "Xuất hoàn thiện" (chỉ chuẩn hoá) nghe đúng như bản dây chuyền giao.
 */
export function masterAudioLayers(tl, ctx, { video, total, withVoice = true, cutCueLink = null, autoCuts = true }) {
  const { project, dir, suiteRoot } = ctx;
  const fps = tl.settings.fps;
  const audioDir = path.join(dir, '03-audio-voice');
  const intake = path.join(dir, '00-intake');
  const studio = path.join(suiteRoot, 'studio-library');
  const notes = [];
  const sfxN = {};
  if (withVoice) {
    const voice = findFirst(audioDir, ['voice.wav', 'voice.mp3', 'voice.m4a']) || findFirst(path.join(intake, 'voiceover'), ['.wav', '.mp3', '.m4a']) || findFirst(path.join(intake, 'voice'), ['.wav', '.mp3', '.m4a']);
    if (voice) {
      const v = addAsset(tl, project, voice, { name: `Giọng — ${path.basename(voice)}` });
      tl.clips.push(makeClip('audio', 'tVoice', 0, Math.min(total, Math.round(v.durationSec * fps)), { assetId: v.id, key: 'voice' }));
      if (v.durationSec * fps > total + 1) notes.push(`Giọng dài ${v.durationSec.toFixed(1)} s hơn hình ${(total / fps).toFixed(1)} s — cắt theo hình như bước master.`);
    }
  }
  const bgm = findFirst(audioDir, ['bgm.mp3', 'bgm.wav', 'bgm.m4a']) || findFirst(path.join(intake, 'sound'), ['.mp3', '.wav', '.m4a']) || findFirst(path.join(studio, 'bgm'), ['.mp3', '.wav']);
  if (bgm) {
    const b = addAsset(tl, project, bgm, { name: `Nhạc — ${path.basename(bgm)}` });
    tl.clips.push(makeClip('audio', 'tBgm', 0, total, { assetId: b.id, volume: 0.14, loop: true, fadeIn: Math.round(0.6 * fps), fadeOut: Math.round(1.2 * fps), key: 'bgm' }));
    // master dùng sidechaincompress (ratio 8) dưới giọng → xấp xỉ: hạ còn ~35% khi có lời; không có giọng thì không duck
    tl.ducking = { enabled: !!tl.clips.find((c) => c.key === 'voice'), amount: 0.35 };
  }
  const assets = {};
  const add = (c, key, link) => {
    if (!fs.existsSync(c.file)) return;
    assets[c.file] ||= addAsset(tl, project, c.file, { name: `SFX ${path.basename(c.file, path.extname(c.file))}` });
    const a = assets[c.file];
    const st = Math.round(c.atSec * fps);
    if (st >= total) return;
    const dur = Math.max(1, Math.min(total - st, Math.round(a.durationSec * fps)));
    const k = `${key}:${(sfxN[key] = (sfxN[key] || 0) + 1)}`;
    placeOnFreeTrack(tl, 'tSfx', makeClip('audio', 'tSfx', st, dur, { assetId: a.id, volume: Math.min(1, c.volume ?? 0.4), name: a.name.replace(/^SFX /, ''), key: k, ...(link ? { link: link(st) } : {}) }));
  };
  // giống master: không tự thêm whoosh khi add-sfx đã đặt SFX (autoCuts=false)
  if (autoCuts && !ctx.state?.noAutoSfx && video) for (const c of detectCutCues(video, path.join(studio, 'sfx'))) add(c, `cutsfx:${Math.round(c.atSec * fps)}`, cutCueLink);
  const cuesFile = path.join(audioDir, 'sfx-cues.json');
  if (fs.existsSync(cuesFile)) {
    try { for (const c of JSON.parse(fs.readFileSync(cuesFile, 'utf8'))) add({ ...c, file: path.isAbsolute(c.file) ? c.file : path.join(suiteRoot, c.file) }, `cue:${Math.round(c.atSec * fps)}`, cutCueLink); } catch { notes.push('sfx-cues.json không đọc được — bỏ qua.'); }
  }
  return { notes, hasBgm: !!bgm };
}
