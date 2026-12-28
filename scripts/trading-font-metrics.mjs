#!/usr/bin/env node
// Đọc bề rộng thật của từng ký tự trong font Be Vietnam Pro (bảng cmap + hmtx của file .ttf)
// → ghi lib/fontMetrics.ts để bộ dựng và bộ kiểm tra đo chữ giống hệt nhau.
// Chạy lại khi đổi font: node scripts/trading-font-metrics.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'tracks/01-remotion-social/src/templates/trading-chart');
const FILES = { 700: 'fonts/BeVietnamPro-Bold.ttf', 800: 'fonts/BeVietnamPro-ExtraBold.ttf', 900: 'fonts/BeVietnamPro-Black.ttf' };

const VI = 'aàáảãạăằắẳẵặâầấẩẫậbcdđeèéẻẽẹêềếểễệfghiìíỉĩịjklmnoòóỏõọôồốổỗộơờớởỡợpqrstuùúủũụưừứửữựvwxyỳýỷỹỵz';
const CHARS = [...new Set([...Array.from({ length: 95 }, (_, k) => String.fromCharCode(32 + k)), ...VI, ...VI.toUpperCase(), ...'·—–…“”‘’×−→←↑↓•%'])].join('');

const readFont = (file) => {
  const b = fs.readFileSync(file);
  const n = b.readUInt16BE(4); const tab = {};
  for (let k = 0; k < n; k++) { const o = 12 + k * 16; tab[b.toString('latin1', o, o + 4)] = b.readUInt32BE(o + 8); }
  const upm = b.readUInt16BE(tab.head + 18);
  const nH = b.readUInt16BE(tab.hhea + 34);
  const adv = (gid) => b.readUInt16BE(tab.hmtx + 4 * Math.min(gid, nH - 1));
  // cmap: ưu tiên format 12 (3,10), rồi format 4 (3,1)
  const cm = tab.cmap; const nt = b.readUInt16BE(cm + 2); let f4 = null, f12 = null;
  for (let k = 0; k < nt; k++) {
    const pid = b.readUInt16BE(cm + 4 + k * 8), eid = b.readUInt16BE(cm + 6 + k * 8), off = cm + b.readUInt32BE(cm + 8 + k * 8);
    const fmt = b.readUInt16BE(off);
    if (fmt === 12 && pid === 3 && eid === 10) f12 = off;
    if (fmt === 4 && pid === 3 && eid === 1) f4 = off;
  }
  const gidOf = (cp) => {
    if (f12 !== null) {
      const ng = b.readUInt32BE(f12 + 12);
      for (let k = 0; k < ng; k++) { const o = f12 + 16 + k * 12; const s = b.readUInt32BE(o), e = b.readUInt32BE(o + 4); if (cp >= s && cp <= e) return b.readUInt32BE(o + 8) + cp - s; }
      return 0;
    }
    const seg = b.readUInt16BE(f4 + 6) / 2; const ends = f4 + 14, starts = ends + seg * 2 + 2, deltas = starts + seg * 2, ranges = deltas + seg * 2;
    for (let k = 0; k < seg; k++) {
      const e = b.readUInt16BE(ends + k * 2), s = b.readUInt16BE(starts + k * 2);
      if (cp < s || cp > e) continue;
      const d = b.readInt16BE(deltas + k * 2), ro = b.readUInt16BE(ranges + k * 2);
      if (!ro) return (cp + d) & 0xffff;
      const g = b.readUInt16BE(ranges + k * 2 + ro + (cp - s) * 2); return g ? (g + d) & 0xffff : 0;
    }
    return 0;
  };
  // kerning cặp cơ bản (bảng 'kern' format 0, nếu font có)
  return { upm, w: (ch) => { const g = gidOf(ch.codePointAt(0)); return g ? adv(g) : -1; } };
};

const out = { chars: CHARS, upm: 0, w: {} };
for (const [wt, f] of Object.entries(FILES)) {
  const font = readFont(path.join(dir, f)); out.upm = font.upm;
  out.w[wt] = [...CHARS].map((ch) => font.w(ch));
  const miss = [...CHARS].filter((ch, k) => out.w[wt][k] < 0);
  if (miss.length) console.log(`  ! ${wt}: font không có ${miss.join('')}`);
}
const ts = `// TỰ SINH bởi scripts/trading-font-metrics.mjs từ fonts/BeVietnamPro-*.ttf — đừng sửa tay.
// Bề rộng tiến (advance) của từng ký tự, đơn vị font (upm = ${out.upm}). -1 = font không có ký tự đó.
export const FONT_METRICS: { chars: string; upm: number; w: Record<number, number[]> } = ${JSON.stringify(out)};
`;
fs.writeFileSync(path.join(dir, 'lib/fontMetrics.ts'), ts);
console.log(`✓ lib/fontMetrics.ts: ${CHARS.length} ký tự × ${Object.keys(FILES).length} độ đậm`);
