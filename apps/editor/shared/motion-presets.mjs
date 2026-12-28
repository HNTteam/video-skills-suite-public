/**
 * Ảnh tĩnh → CHUYỂN ĐỘNG MÁY QUAY (cục bộ, miễn phí, không phải video AI).
 * Mỗi kiểu là keyframe trên clip ảnh (sửa tiếp được trong ô Thuộc tính). parallax = 2 lớp: nền mờ chạy chậm + lớp trước
 * (mặt nạ tròn mềm) chạy nhanh hơn → cảm giác chiều sâu.
 */
import { makeClip } from './timeline.mjs';

export const MOTION_PRESETS = {
  'zoom-in': 'Đẩy vào (zoom in)',
  'zoom-out': 'Kéo ra (zoom out)',
  'pan-left': 'Lia trái',
  'pan-right': 'Lia phải',
  'pan-up': 'Lia lên',
  'pan-down': 'Lia xuống',
  'ken-burns': 'Ken Burns (zoom + lia chéo)',
  parallax: 'Parallax 2 lớp',
};

const kf = (d, a, b, e = 'ease-in-out') => [{ f: 0, v: a }, { f: d, v: b, ease: e }];

/** Trả về danh sách clip (1 hoặc 2) thay cho clip ảnh gốc */
export function motionClips(base, preset, W, H) {
  const d = base.duration;
  const mk = (extra) => ({ ...base, transform: { ...base.transform, fit: 'cover' }, ...extra, label: 'camera-motion', note: `Chuyển động máy quay: ${MOTION_PRESETS[preset]}` });
  const dx = Math.round(W * 0.08), dy = Math.round(H * 0.06);
  switch (preset) {
    case 'zoom-in': return [mk({ keyframes: { scale: kf(d, 1, 1.18) } })];
    case 'zoom-out': return [mk({ keyframes: { scale: kf(d, 1.2, 1) } })];
    case 'pan-left': return [mk({ keyframes: { scale: kf(d, 1.18, 1.18), x: kf(d, dx, -dx) } })];
    case 'pan-right': return [mk({ keyframes: { scale: kf(d, 1.18, 1.18), x: kf(d, -dx, dx) } })];
    case 'pan-up': return [mk({ keyframes: { scale: kf(d, 1.18, 1.18), y: kf(d, dy, -dy) } })];
    case 'pan-down': return [mk({ keyframes: { scale: kf(d, 1.18, 1.18), y: kf(d, -dy, dy) } })];
    case 'ken-burns': return [mk({ keyframes: { scale: kf(d, 1.05, 1.22, 'linear'), x: kf(d, -dx / 2, dx / 2, 'linear'), y: kf(d, dy / 3, -dy / 3, 'linear') } })];
    case 'parallax': {
      const bg = mk({ transform: { ...base.transform, fit: 'cover', blur: 6 }, keyframes: { scale: kf(d, 1.25, 1.3, 'linear'), x: kf(d, -dx / 3, dx / 3, 'linear') } });
      const fg = mk({ id: `${base.id}fg`, transform: { ...base.transform, fit: 'cover', mask: 'radial' }, keyframes: { scale: kf(d, 1.05, 1.16, 'linear'), x: kf(d, -dx, dx, 'linear') }, overlay: true });
      return [bg, fg];
    }
    default: throw new Error(`không có kiểu chuyển động "${preset}"`);
  }
}
export { makeClip };
