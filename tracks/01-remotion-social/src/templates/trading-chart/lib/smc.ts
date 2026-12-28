// Các mốc "Smart Money Concepts" viết từ định nghĩa phổ biến (tự viết, không chép mã bên ngoài):
// swing high/low, BOS, CHoCH, FVG, order block, thanh khoản đỉnh/đáy bằng nhau.
import type { Candle } from './types.ts';

export type Swing = { i: number; price: number; kind: 'high' | 'low' };
export type Break = { i: number; swing: number; level: number; dir: 'up' | 'down'; kind: 'bos' | 'choch' };
export type Gap = { i: number; top: number; bottom: number; dir: 'up' | 'down'; filledAt: number | null };
export type OrderBlock = { i: number; top: number; bottom: number; dir: 'up' | 'down'; breakAt: number; mitigatedAt: number | null };
export type Liquidity = { a: number; b: number; price: number; kind: 'high' | 'low'; sweptAt: number | null };

/** Swing high tại i: high[i] lớn hơn hẳn `len` nến mỗi bên. Swing low tương tự. */
export const swings = (c: Candle[], len = 3): Swing[] => {
  const out: Swing[] = [];
  for (let i = len; i < c.length - len; i++) {
    let isH = true, isL = true;
    for (let k = 1; k <= len; k++) {
      if (!(c[i].h > c[i - k].h && c[i].h > c[i + k].h)) isH = false;
      if (!(c[i].l < c[i - k].l && c[i].l < c[i + k].l)) isL = false;
    }
    if (isH) out.push({ i, price: c[i].h, kind: 'high' });
    if (isL) out.push({ i, price: c[i].l, kind: 'low' });
  }
  return out;
};

/**
 * Cấu trúc: giá ĐÓNG CỬA vượt swing high gần nhất chưa bị phá → phá lên; dưới swing low → phá xuống.
 * Phá cùng chiều xu hướng hiện tại = BOS; phá ngược chiều (lần đầu đổi chiều) = CHoCH.
 * Lần phá đầu tiên (chưa rõ xu hướng) tính là BOS.
 * Swing chỉ được dùng sau khi đã xác nhận (đủ `len` nến bên phải).
 */
export const structure = (c: Candle[], len = 3): Break[] => {
  const sw = swings(c, len);
  const out: Break[] = [];
  let trend: 'up' | 'down' | null = null;
  let lastH: Swing | null = null, lastL: Swing | null = null;
  let si = 0;
  for (let i = 0; i < c.length; i++) {
    while (si < sw.length && sw[si].i + len <= i) {
      if (sw[si].kind === 'high') lastH = sw[si]; else lastL = sw[si];
      si++;
    }
    if (lastH && c[i].c > lastH.price) {
      out.push({ i, swing: lastH.i, level: lastH.price, dir: 'up', kind: trend === 'down' ? 'choch' : 'bos' });
      trend = 'up'; lastH = null;
    } else if (lastL && c[i].c < lastL.price) {
      out.push({ i, swing: lastL.i, level: lastL.price, dir: 'down', kind: trend === 'up' ? 'choch' : 'bos' });
      trend = 'down'; lastL = null;
    }
  }
  return out;
};

/** FVG 3 nến: tăng khi low[i+1] > high[i-1]; giảm khi high[i+1] < low[i-1]. `i` = nến giữa. */
export const fairValueGaps = (c: Candle[], minSize = 0): Gap[] => {
  const out: Gap[] = [];
  for (let i = 1; i < c.length - 1; i++) {
    const a = c[i - 1], b = c[i + 1];
    if (b.l > a.h && b.l - a.h > minSize) out.push({ i, top: b.l, bottom: a.h, dir: 'up', filledAt: null });
    else if (b.h < a.l && a.l - b.h > minSize) out.push({ i, top: a.l, bottom: b.h, dir: 'down', filledAt: null });
  }
  for (const g of out) {
    for (let k = g.i + 2; k < c.length; k++) {
      if ((g.dir === 'up' && c[k].l <= g.bottom) || (g.dir === 'down' && c[k].h >= g.top)) { g.filledAt = k; break; }
    }
  }
  return out;
};

/** Order block: nến ngược màu cuối cùng trước cú phá cấu trúc (tính từ swing bị phá tới nến phá). */
export const orderBlocks = (c: Candle[], len = 3): OrderBlock[] => {
  const out: OrderBlock[] = [];
  for (const br of structure(c, len)) {
    let pick = -1;
    for (let k = br.i - 1; k >= Math.max(0, br.swing - len); k--) {
      const bear = c[k].c < c[k].o, bull = c[k].c > c[k].o;
      if ((br.dir === 'up' && bear) || (br.dir === 'down' && bull)) { pick = k; break; }
    }
    if (pick < 0) continue;
    const ob: OrderBlock = { i: pick, top: c[pick].h, bottom: c[pick].l, dir: br.dir, breakAt: br.i, mitigatedAt: null };
    for (let k = br.i + 1; k < c.length; k++) {
      if ((ob.dir === 'up' && c[k].l <= ob.top) || (ob.dir === 'down' && c[k].h >= ob.bottom)) { ob.mitigatedAt = k; break; }
    }
    out.push(ob);
  }
  return out;
};

/** Thanh khoản: hai swing cùng loại chênh nhau ≤ tol (tỷ lệ giá). Bị quét khi giá sau đó vượt qua. */
export const liquidity = (c: Candle[], len = 3, tol = 0.0025): Liquidity[] => {
  const sw = swings(c, len);
  const out: Liquidity[] = [];
  for (const kind of ['high', 'low'] as const) {
    const s = sw.filter((x) => x.kind === kind);
    for (let a = 0; a < s.length; a++) {
      for (let b = a + 1; b < s.length; b++) {
        if (Math.abs(s[a].price - s[b].price) / s[a].price > tol) continue;
        const price = kind === 'high' ? Math.max(s[a].price, s[b].price) : Math.min(s[a].price, s[b].price);
        // giữa hai đỉnh không được có nến vượt mức (nếu không thì không còn "bằng nhau")
        let clean = true;
        for (let k = s[a].i + 1; k < s[b].i; k++) if ((kind === 'high' && c[k].h > price) || (kind === 'low' && c[k].l < price)) clean = false;
        if (!clean) continue;
        let sweptAt: number | null = null;
        for (let k = s[b].i + 1; k < c.length; k++) if ((kind === 'high' && c[k].h > price) || (kind === 'low' && c[k].l < price)) { sweptAt = k; break; }
        out.push({ a: s[a].i, b: s[b].i, price, kind, sweptAt });
      }
    }
  }
  return out.sort((x, y) => x.b - y.b);
};
