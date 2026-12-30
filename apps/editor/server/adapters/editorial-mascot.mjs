/**
 * Hướng editorial-mascot (EditorialMascotReel): hình sạch theo cảnh + phụ đề karaoke + giọng + nhạc (duck) + đúng các SFX
 * engine tự sinh (gọi chính buildAutoSfxCues của engine). Engine tự trộn tiếng (audioEmbedded) nên không thêm lớp master.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import { makeClip } from '../../shared/timeline.mjs';
import { probe } from '../media.mjs';
import { addAsset, addFont, placeOnFreeTrack, renderCleanPicture, timelineLike } from './kit.mjs';

const TEMPLATE_REL = path.join('src', 'templates', 'editorial-mascot');

function templateFiles(engine) {
  return ['EditorialMascotReel.tsx', 'CartoonReel.tsx'].map((f) => path.join(engine, TEMPLATE_REL, f)).filter((f) => fs.existsSync(f));
}

export const editorialMascot = {
  id: 'editorial-mascot',
  label: 'Editorial Mascot (EditorialMascotReel)',
  detect({ info, state }) {
    if (!info.engine || !info.props) return null;
    if (!fs.existsSync(path.join(info.engine, TEMPLATE_REL, 'EditorialMascotReel.tsx'))) return null;
    if (state?.track && state.track !== 'editorial-mascot') return null;
    const supported = templateFiles(info.engine).every((f) => fs.readFileSync(f, 'utf8').includes('hideCaptions'));
    return { needPatch: !supported, switchName: 'hideCaptions' };
  },

  /** Thêm config.hideCaptions (mặc định false → render như cũ). Sao lưu file gốc trước khi sửa. */
  patch({ info, backupDir }) {
    const changed = [];
    const edits = [
      ['EditorialMascotReel.tsx', /<KaraokeCaption captions=\{scene\.captions\} \/>/g, '{!scene.hideCaptions && <KaraokeCaption captions={scene.captions} />}'],
      ['CartoonReel.tsx', /\{cap && <div/g, '{cap && !config.hideCaptions && <div'],
    ];
    for (const [f, re, rep] of edits) {
      const p = path.join(info.engine, TEMPLATE_REL, f);
      if (!fs.existsSync(p)) continue;
      const src = fs.readFileSync(p, 'utf8');
      if (src.includes('hideCaptions')) continue;
      if (!re.test(src)) throw new Error(`không tìm thấy chỗ vẽ phụ đề trong ${f} — template đã khác, cần sửa tay`);
      fs.mkdirSync(backupDir, { recursive: true });
      fs.copyFileSync(p, path.join(backupDir, f));
      fs.writeFileSync(p, src.replace(re, rep));
      changed.push(f);
    }
    const theme = path.join(info.engine, TEMPLATE_REL, 'theme.ts');
    if (fs.existsSync(theme)) {
      const src = fs.readFileSync(theme, 'utf8');
      if (!src.includes('hideCaptions') && /export (type|interface) EditorialReelConfig\s*=?\s*\{/.test(src)) {
        fs.mkdirSync(backupDir, { recursive: true });
        fs.copyFileSync(theme, path.join(backupDir, 'theme.ts'));
        fs.writeFileSync(theme, src
          .replace(/(export (type|interface) EditorialReelConfig\s*=?\s*\{)/, '$1\n  /** Xưởng Dựng: render hình sạch không phụ đề (mặc định false) */\n  hideCaptions?: boolean;')
          .replace(/(export (type|interface) EditorialScene\s*=?\s*\{)/, '$1\n  /** Xưởng Dựng: ẩn phụ đề vẽ sẵn của cảnh này (mặc định false) */\n  hideCaptions?: boolean;'));
        changed.push('theme.ts');
      }
    }
    return changed;
  },

  async build(ctx) {
    const { project, info, report } = ctx;
    const props = JSON.parse(fs.readFileSync(info.props, 'utf8'));
    const config = props.config;
    const fps = 30;
    const meta = info.rendered ? probe(info.rendered) : { width: 1080, height: 1920 };
    const tl = timelineLike(project, meta, fps);

    // 1) hình sạch
    const cleanCfg = { ...config, hideCaptions: true, scenes: (config.scenes || []).map((s) => ({ ...s, hideCaptions: true })), audio: { ...(config.audio || {}), voiceSrc: null, bgmSrc: null, availableSfx: [], autoSfx: false } };
    const clean = await renderCleanPicture({ ctx, compId: 'EditorialMascotReel', props: { ...props, config: cleanCfg }, keyData: cleanCfg });
    const pic = addAsset(tl, project, clean, { origin: 'clean-picture', note: 'Hình render từ engine của dự án, đã tắt phụ đề và tiếng (phụ đề, giọng, SFX, nhạc nằm ở các track riêng).' });
    pic.hasAudio = false;

    let capStyle = makeClip('caption', 'x', 0, 1).caption.style;
    if (addFont(tl, project, path.join(info.engine, 'public', 'fonts', 'BeVietnamPro-ExtraBold.ttf'))) {
      // khớp kiểu phụ đề của template (CartoonReel): BVP 74px, viền 16px #0B0F1A, từ đang đọc #FFD23F
      capStyle = { ...capStyle, font: 'BVP', size: 74, weight: 400, color: '#ffffff', active: '#FFD23F', stroke: '#0B0F1A', strokeWidth: 16, y: 0.793 };
    }
    // CartoonReel safeZone uses a top coordinate. The timeline stores the line centre.
    if (config.safeZone && config.scenes.every(s => s.stage?.type === 'cartoon')) {
      capStyle = { ...capStyle, size: 70, marginX: 135, wordGap: 20 / 70, y: (1364 + 70 * 0.6) / 1920 };
    }
    // 2) cảnh + 3) phụ đề
    const logic = await engineLogic(info.engine);
    let from = 0;
    config.scenes.forEach((s, i) => {
      const dur = Math.round(s.durationSec * fps);
      const sid = s.id || `S${i + 1}`;
      tl.clips.push(makeClip('video', 'tV1', from, dur, { assetId: pic.id, in: from, name: s.id || `Cảnh ${i + 1}`, volume: 0, key: `scene:${sid}` }));
      let prevEnd = 0;
      (s.captions || []).forEach((c, ci) => {
        let st = from + Math.round(c.startSec * fps);
        const en = from + Math.max(Math.round(c.endSec * fps), Math.round(c.startSec * fps) + 1);
        st = Math.max(st, prevEnd);
        if (en <= st) return;
        const times = c.wordTimes || c.words.map(() => c.startSec);
        const words = c.words.map((w, k) => {
          const ws = Math.max(0, from + Math.round(times[k] * fps) - st);
          const we = k + 1 < c.words.length ? Math.max(ws + 1, from + Math.round(times[k + 1] * fps) - st) : en - st;
          return { w, start: ws, end: we };
        });
        tl.clips.push(makeClip('caption', 'tCap', st, en - st, { caption: { words, style: { ...capStyle } }, key: `cap:${sid}:${ci}` }));
        prevEnd = en;
      });
      from += dur;
    });
    const total = logic.getEditorialTotalFrames(config, fps);
    if (total > from) tl.clips.push(makeClip('video', 'tV1', from, total - from, { assetId: pic.id, in: from, name: 'Outro', volume: 0, key: 'outro' }));

    // 4) âm thanh (đúng như engine tự trộn)
    const pub = path.join(info.engine, 'public');
    const a = config.audio || {};
    if (a.voiceSrc && fs.existsSync(path.join(pub, a.voiceSrc))) {
      const v = addAsset(tl, project, path.join(pub, a.voiceSrc), { name: `Giọng — ${path.basename(a.voiceSrc)}` });
      tl.clips.push(makeClip('audio', 'tVoice', 0, Math.min(total, Math.round(v.durationSec * fps)), { assetId: v.id, key: 'voice' }));
    } else report.notes.push('Không thấy file giọng của engine — track Giọng để trống.');
    if (a.bgmSrc && fs.existsSync(path.join(pub, a.bgmSrc))) {
      const b = addAsset(tl, project, path.join(pub, a.bgmSrc), { name: `Nhạc — ${path.basename(a.bgmSrc)}` });
      const hi = Math.min(0.18, a.bgmVolume ?? 0.16), lo = Math.max(0.04, a.bgmDuckVolume ?? 0.07);
      tl.clips.push(makeClip('audio', 'tBgm', 0, total, { assetId: b.id, volume: hi, loop: true, fadeIn: Math.round(0.6 * fps), fadeOut: Math.round(1.2 * fps), key: 'bgm' }));
      tl.ducking = { enabled: true, amount: Number((lo / hi).toFixed(3)) };
    }
    const cues = logic.buildAutoSfxCues({ ...config, audio: { ...a, availableSfx: a.availableSfx } }, fps);
    const sfxAssets = {};
    const seen = {};
    for (const c of cues) {
      const f = path.join(pub, 'sfx', `${c.name}.wav`);
      if (!fs.existsSync(f)) continue;
      sfxAssets[c.name] ||= addAsset(tl, project, f, { name: `SFX ${c.name}` });
      const as = sfxAssets[c.name];
      const dur = Math.max(1, Math.min(Math.round(fps * 1.5), Math.round(as.durationSec * fps)));
      const k = `${c.frame}:${c.name}`;
      placeOnFreeTrack(tl, 'tSfx', makeClip('audio', 'tSfx', c.frame, Math.min(dur, total - c.frame), { assetId: as.id, volume: c.volume, name: c.name, key: `sfx:${k}:${(seen[k] = (seen[k] || 0) + 1)}` }));
    }
    report.mode = 'layered';
    report.counts = {
      scenes: tl.clips.filter((c) => c.trackId === 'tV1').length,
      captions: tl.clips.filter((c) => c.type === 'caption').length,
      sfx: tl.clips.filter((c) => tl.tracks.find((t) => t.id === c.trackId)?.role === 'sfx').length,
      totalSec: Number((total / fps).toFixed(2)),
    };
    report.summary = `${report.counts.scenes} cảnh · ${report.counts.captions} phụ đề · ${report.counts.sfx} SFX · giọng + nhạc tách track`;
    return tl;
  },
};

/** Gọi đúng logic SFX/tổng khung của engine (bundle TSX bằng esbuild, chạy trong Node) */
async function engineLogic(engine) {
  const out = path.join(os.tmpdir(), `vss-engine-logic-${Date.now()}.mjs`);
  const entry = `export { buildAutoSfxCues } from './autoSound';\nexport { getEditorialTotalFrames } from './EditorialMascotReel';\n`;
  await esbuild.build({
    stdin: { contents: entry, resolveDir: path.join(engine, TEMPLATE_REL), loader: 'ts' },
    bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'silent',
    nodePaths: [path.join(engine, 'node_modules')], loader: { '.png': 'empty', '.svg': 'empty', '.jpg': 'empty', '.css': 'empty' },
    jsx: 'automatic', banner: { js: "import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);" },
  });
  try {
    return await import(pathToFileURL(out).href);
  } finally {
    setTimeout(() => fs.rmSync(out, { force: true }), 2000);
  }
}
