// Nạp Be Vietnam Pro (OFL, kèm fonts/OFL.txt) vào trình duyệt render để chữ trên video
// đúng với bảng đo lib/fontMetrics.ts mà bộ kiểm tra dùng. Render chờ font nạp xong mới chụp khung.
import { continueRender, delayRender } from 'remotion';
import bold from './fonts/BeVietnamPro-Bold.ttf';
import extra from './fonts/BeVietnamPro-ExtraBold.ttf';
import black from './fonts/BeVietnamPro-Black.ttf';

export const FONT_FAMILY = 'TC Be Vietnam Pro';
let started = false;
export const ensureFonts = () => {
  if (started || typeof document === 'undefined') return;
  started = true;
  const h = delayRender('Nạp font Be Vietnam Pro');
  const faces = ([[bold, '700'], [extra, '800'], [black, '900']] as const).map(([u, w]) => new FontFace(FONT_FAMILY, `url(${u}) format('truetype')`, { weight: w }));
  Promise.all(faces.map((f) => f.load()))
    .then((ls) => { ls.forEach((f) => document.fonts.add(f)); continueRender(h); })
    .catch((err) => { console.error('Không nạp được font Be Vietnam Pro', err); continueRender(h); });
};
