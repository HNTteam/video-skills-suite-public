// Đọc số tiếng Việt trong lời nói → các giá trị có thể có (để so với số in trên màn).
// "hai mươi lăm" 25 · "hai mốt" 21 · "một nghìn hai trăm" 1200 · "một trăm mười tám phẩy chín" 118,9
// "hai phẩy năm mươi" 2,50 · "một triệu rưỡi" 1,5 triệu · "hai rưỡi" 2,5 · "gấp đôi" 2 (×2, +100 %)
// "gấp rưỡi" 1,5 · "một nửa" 0,5 (50 %) · "một phần ba" 1/3 (33,3 %) · "ba phần tư" 0,75 · "năm phần trăm" 5.
import { norm } from './resolve.ts';

const DIG: Record<string, number> = { 'không': 0, 'một': 1, 'mốt': 1, 'hai': 2, 'ba': 3, 'bốn': 4, 'tư': 4, 'năm': 5, 'lăm': 5, 'nhăm': 5, 'sáu': 6, 'bảy': 7, 'bẩy': 7, 'tám': 8, 'chín': 9, 'mười': 10 };
const BIG: Record<string, number> = { 'nghìn': 1e3, 'ngàn': 1e3, 'triệu': 1e6, 'tỷ': 1e9, 'tỉ': 1e9 };
const isNumWord = (w: string) => w in DIG || w === 'mươi' || w === 'trăm' || w in BIG || w === 'lẻ' || w === 'linh' || w === 'rưỡi' || w === 'phẩy';

/** Số viết bằng chữ số kiểu Việt ("1.250", "2,5", "15%") → giá trị. */
export const numbersIn = (s: string): number[] => {
  const out: number[] = [];
  for (const m of s.matchAll(/-?\d{1,3}(?:\.\d{3})+(?:,\d+)?|-?\d+(?:[.,]\d+)?/g)) {
    let x = m[0];
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(x)) x = x.replace(/\./g, '').replace(',', '.');
    else x = x.replace(',', '.');
    out.push(Number(x));
  }
  return out;
};

/** Số lẻ hiển thị của chuỗi "118,90" → 2. */
export const shownDecimals = (s: string): number[] => [...s.matchAll(/\d+(?:[.,](\d+))?/g)].map((m) => (m[1] && !/^\d{3}$/.test(m[1]) ? m[1].length : 0));

type Parsed = { v: number; end: number; digits: string };

/** Đọc một cụm số nguyên bắt đầu ở i (dưới 1000 mỗi nhóm, nhân nghìn/triệu/tỷ). */
const readInt = (t: string[], i: number): Parsed | null => {
  let total = 0, grp = 0, pend: number | null = null, j = i, any = false, digits = '';
  while (j < t.length) {
    const w = t[j];
    if (w in DIG) {
      const d = DIG[w];
      if (d === 10) { grp += 10; pend = null; digits += '10'; }
      else if (pend !== null) {
        // "hai mốt" = 21, "ba lăm" = 35, "hai tư" = 24 (đọc tắt hàng chục)
        if (grp % 100 === 0 && (w === 'mốt' || w === 'lăm' || w === 'tư' || w === 'nhăm')) { grp += pend * 10 + d; pend = null; }
        else break;
      } else pend = d;
      digits += String(d === 10 ? '' : d);
      any = true;
    } else if (w === 'mươi') { grp += (pend ?? 1) * 10; pend = null; }
    else if (w === 'trăm') { grp += (pend ?? 1) * 100; pend = null; }
    else if (w === 'lẻ' || w === 'linh') { if (!any) break; }
    else if (w in BIG) {
      total += (grp + (pend ?? 0) || 1) * BIG[w]; grp = 0; pend = null; any = true;
    } else break;
    j++;
  }
  if (!any) return null;
  return { v: total + grp + (pend ?? 0), end: j, digits };
};

/** Tất cả giá trị số có thể nghe thấy trong một dãy từ. */
export const spokenNumbers = (words: string[]): number[] => {
  const out: number[] = [];
  const t = words.map((w) => norm(w));
  for (const w of words) out.push(...numbersIn(w));
  const push = (...xs: number[]) => { for (const x of xs) if (Number.isFinite(x)) out.push(x); };
  let i = 0;
  while (i < t.length) {
    const w = t[i];
    // gấp đôi / gấp ba / gấp rưỡi / gấp 2 lần
    if (w === 'gấp') {
      const nx = t[i + 1];
      if (nx === 'đôi') { push(2, 100, 200); i += 2; continue; }
      if (nx === 'rưỡi') { push(1.5, 50, 150); i += 2; continue; }
      const p = readInt(t, i + 1); if (p) { push(p.v, (p.v - 1) * 100, p.v * 100); i = p.end; continue; }
    }
    if (w === 'nửa' || (w === 'một' && t[i + 1] === 'nửa')) { push(0.5, 50); i += w === 'nửa' ? 1 : 2; continue; }
    if (!(w in DIG) && w !== 'mươi' && w !== 'trăm') { i++; continue; }
    const p = readInt(t, i); if (!p) { i++; continue; }
    let v = p.v, j = p.end;
    // phân số: "một phần ba", "ba phần tư"; "phần trăm" = %
    if (t[j] === 'phần') {
      if (t[j + 1] === 'trăm') { push(v, v / 100); i = j + 2; continue; }
      const q = readInt(t, j + 1);
      if (q && q.v > 0) { push(v / q.v, (v / q.v) * 100, v, q.v); i = q.end; continue; }
    }
    // thập phân: "hai phẩy năm", "một trăm mười tám phẩy chín", "phẩy không năm"
    if (t[j] === 'phẩy') {
      const q = readInt(t, j + 1);
      if (q) {
        const fracA = Number(`${v}.${q.v}`);
        // đọc từng chữ số: "phẩy không năm" → 0,05
        let k = j + 1, ds = ''; while (k < t.length && t[k] in DIG && DIG[t[k]] < 10) { ds += DIG[t[k]]; k++; }
        push(fracA); if (ds) push(Number(`${v}.${ds}`));
        j = Math.max(q.end, k); v = fracA;
        if (t[j] in BIG) { push(v * BIG[t[j]]); j++; }
        i = j; continue;
      }
    }
    // rưỡi: "hai rưỡi" 2,5 · "một triệu rưỡi" 1,5 triệu · "một trăm rưỡi" 150
    if (t[j] === 'rưỡi') {
      const prevBig = t[j - 1];
      if (prevBig in BIG) push(v + BIG[prevBig] / 2);
      else if (prevBig === 'trăm') push(v + 50);
      else push(v + 0.5);
      i = j + 1; continue;
    }
    push(v);
    i = Math.max(j, i + 1);
  }
  return out;
};

/** Số in trên màn có khớp một số nghe thấy không (cho phép làm tròn theo số lẻ đang hiện). */
export const matchesSpoken = (shown: number, decimals: number, said: number[]) =>
  said.some((x) => {
    if (Math.abs(x - shown) <= Math.max(1e-6, Math.abs(shown) * 1e-6)) return true;
    const f = 10 ** decimals; return Math.round(x * f) / f === shown;
  });

export const _isNumWord = isNumWord;
