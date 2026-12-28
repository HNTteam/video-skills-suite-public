/**
 * Hướng remotion-social. Dây chuyền hiện render composition "MainVideo" (thẻ tiêu đề + phụ đề, chữ là DỮ LIỆU: title/subtitle)
 * và KHÔNG tự trộn tiếng — bước master trộn giọng + nhạc nền (duck) + whoosh ở điểm cắt + sfx-cues.json.
 *  - Hình: render 1 lượt nền sạch (hideText) → 1 clip.
 *  - Chữ: 1 clip chữ nhiều dòng (tiêu đề + phụ đề), cùng bố cục / phông / màu / spring như MainVideo, sửa được nội dung.
 *  - Âm thanh: đúng các lớp bước master sẽ trộn, mỗi lớp 1 track.
 * MainVideo đã được viết riêng cho dự án (khác mẫu gốc) → không tách được, rơi về "ĐÃ GỘP" và ghi rõ lý do.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { makeClip } from '../../shared/timeline.mjs';
import { probe } from '../media.mjs';
import { addAsset, masterAudioLayers, renderCleanPicture, timelineLike } from './kit.mjs';

// mã băm (bỏ khoảng trắng) của MainVideo.tsx mẫu gốc: bản ≤ 3.1 (chưa có công tắc) và bản 3.2 (có hideText, mặc định tắt)
const STOCK_OLD = '1fe2b13056148e4851cfd181e4801491fa418853';
const STOCK_NEW = '61c3e668097402427ddae0ecfb955c2ed7e27185';
const sig = (f) => crypto.createHash('sha1').update(fs.readFileSync(f, 'utf8').replace(/\s+/g, '')).digest('hex');

/** defaultProps của MainVideo trong Root.tsx (dây chuyền render không truyền --props cho hướng này) */
function mainVideoDefaults(engine) {
  const root = fs.readFileSync(path.join(engine, 'src', 'Root.tsx'), 'utf8');
  const m = root.match(/id="MainVideo"[\s\S]*?durationInFrames=\{(\d+)\}[\s\S]*?fps=\{(\d+)\}[\s\S]*?width=\{(\d+)\}[\s\S]*?height=\{(\d+)\}[\s\S]*?defaultProps=\{\{([\s\S]*?)\}\}/);
  if (!m) return null;
  const str = (k) => { const r = m[5].match(new RegExp(`${k}:\\s*(['"\`])((?:\\\\.|(?!\\1).)*)\\1`)); return r ? r[2].replace(/\\(.)/g, '$1') : null; };
  const title = str('title'), subtitle = str('subtitle');
  if (title == null || subtitle == null) return null;
  return { durationInFrames: Number(m[1]), fps: Number(m[2]), width: Number(m[3]), height: Number(m[4]), title, subtitle };
}

export const remotionSocial = {
  id: 'remotion-social',
  label: 'Remotion Social (MainVideo)',
  detect({ info, state }) {
    if (state?.track !== 'remotion-social' || !info.engine) return null;
    const mv = path.join(info.engine, 'src', 'MainVideo.tsx');
    if (!fs.existsSync(mv)) return { flatten: 'Engine của dự án không có MainVideo.tsx.' };
    const s = sig(mv);
    if (s !== STOCK_OLD && s !== STOCK_NEW) return { flatten: 'MainVideo.tsx của dự án đã được viết riêng (khác mẫu gốc) — chưa có dữ liệu để tách chữ khỏi hình.' };
    if (!mainVideoDefaults(info.engine)) return { flatten: 'Không đọc được title/subtitle của MainVideo trong Root.tsx.' };
    return { needPatch: s === STOCK_OLD, switchName: 'hideText' };
  },

  /** Thay MainVideo.tsx mẫu gốc cũ bằng bản có công tắc hideText (mặc định false → hình y hệt). Có sao lưu. */
  patch({ info, backupDir, suiteRoot }) {
    const mv = path.join(info.engine, 'src', 'MainVideo.tsx');
    if (sig(mv) !== STOCK_OLD) return [];
    const stock = path.join(suiteRoot, 'tracks', '01-remotion-social', 'src', 'MainVideo.tsx');
    if (sig(stock) !== STOCK_NEW) throw new Error('MainVideo.tsx mẫu của bộ đã khác bản 3.2 — không vá tự động');
    fs.mkdirSync(backupDir, { recursive: true });
    fs.copyFileSync(mv, path.join(backupDir, 'MainVideo.tsx'));
    fs.copyFileSync(stock, mv);
    return ['MainVideo.tsx'];
  },

  async build(ctx) {
    const { project, info, report } = ctx;
    const d = mainVideoDefaults(info.engine);
    const fps = d.fps;
    const meta = info.rendered ? probe(info.rendered) : { width: d.width, height: d.height };
    const tl = timelineLike(project, meta, fps);
    const total = info.rendered ? Math.round(probe(info.rendered).durationSec * fps) : d.durationInFrames;

    const clean = await renderCleanPicture({ ctx, compId: 'MainVideo', props: { title: d.title, subtitle: d.subtitle, hideText: true } });
    const pic = addAsset(tl, project, clean, { origin: 'clean-picture', note: 'Nền render từ MainVideo của dự án, đã tắt chữ (chữ nằm ở track Chữ, sửa được).' });
    pic.hasAudio = false;
    tl.clips.push(makeClip('video', 'tV1', 0, total, { assetId: pic.id, name: 'Nền', volume: 0, key: 'scene:main' }));

    // chữ: cùng CSS với MainVideo (khung đệm 80px, căn giữa, sans-serif; h1 84px đậm cam, p 40px cách 24px, lề dưới mặc định 1em)
    const text = makeClip('text', 'tText', 0, total, { name: 'Tiêu đề + phụ đề', key: 'text:main' });
    text.text = {
      ...text.text, content: `${d.title}\n${d.subtitle}`, font: 'sans-serif', size: 84, weight: 700, color: '#f97316', stroke: '', strokeWidth: 0,
      align: 'center', y: 0.5, padX: 80, animIn: 'spring-soft',
      lines: [
        { content: d.title, size: 84, weight: 700, color: '#f97316', marginTop: 0, marginBottom: 0 },
        { content: d.subtitle, size: 40, weight: 400, color: '#cbd5e1', marginTop: 24, marginBottom: 40 },
      ],
    };
    tl.clips.push(text);

    const audio = masterAudioLayers(tl, ctx, { video: info.rendered, total });
    report.notes.push(...audio.notes);
    report.notes.push('Âm thanh = đúng các lớp bước master của dây chuyền sẽ trộn (giọng, nhạc nền, whoosh ở điểm cắt, sfx-cues.json). Nhạc nền hạ dưới lời theo mặt nạ của Xưởng Dựng — gần giống, không trùng tuyệt đối với bộ nén sidechain của master.');
    report.mode = 'layered';
    report.counts = { scenes: 1, texts: 1, captions: 0, sfx: tl.clips.filter((c) => tl.tracks.find((t) => t.id === c.trackId)?.role === 'sfx').length, totalSec: Number((total / fps).toFixed(2)) };
    report.summary = `nền sạch + 1 khối chữ sửa được${tl.clips.some((c) => c.key === 'voice') ? ' · giọng' : ''}${audio.hasBgm ? ' · nhạc nền' : ''} · ${report.counts.sfx} SFX`;
    report.layers = { separated: ['nền (hình)', 'tiêu đề + phụ đề (chữ sửa được)', 'giọng', 'nhạc nền', 'SFX'], inPicture: [] };
    return tl;
  },
};
