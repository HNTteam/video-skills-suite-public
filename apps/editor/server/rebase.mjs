/**
 * Mang chỉnh tay sang bản dựng mới từ chat (không ghi đè im lặng).
 *
 *   oldBase  = timeline lúc nhập lần trước (editor/import-baseline.json)
 *   current  = timeline người dùng đã chỉnh tay
 *   newBase  = timeline vừa nhập từ bản dựng mới
 *
 * Mỗi clip nhập từ dây chuyền có khoá ổn định `key` (scene:<id>, cap:<id>:<n>, voice, bgm, sfx:<frame>:<tên>, outro).
 * Với từng khoá: người dùng KHÔNG sửa → lấy bản mới. Người dùng CÓ sửa và chat KHÔNG đổi phần đó → giữ chỉnh tay.
 * Người dùng có sửa nhưng chat cũng đổi phần đó → lấy bản mới + liệt kê là "không mang sang được".
 * Clip người dùng tự thêm (không có key) → mang sang nguyên vẹn (kèm tư liệu), trừ khi đè lên clip khác.
 */
import { clone, validate } from '../shared/timeline.mjs';

const sig = (tl, c) => {
  const { id, trackId, assetId, key, ...rest } = c;
  return JSON.stringify({ ...rest, asset: assetId ? tl.assets[assetId]?.path : null });
};
const groupSig = (tl, list) => list.map((c) => sig(tl, c)).sort().join('|');
const byKey = (tl) => {
  const m = new Map();
  for (const c of tl.clips) if (c.key) (m.get(c.key) || m.set(c.key, []).get(c.key)).push(c);
  return m;
};
const describe = (tl, key, list) => {
  const c = list[0];
  if (!c) return key;
  const t = (c.start / tl.settings.fps).toFixed(2);
  if (c.type === 'caption') return `phụ đề "${c.caption.words.map((w) => w.w).join(' ')}" (${t}s)`;
  if (key.startsWith('scene:')) return `cảnh ${key.slice(6)} (${t}s)`;
  if (key.startsWith('sfx:') || key.startsWith('thsfx:') || key.startsWith('cutsfx:') || key.startsWith('cue:')) return `SFX ${c.name || ''} (${t}s)`;
  if (key.startsWith('cut:')) return `đoạn cắt ${key.slice(4)} (${t}s)`;
  if (key.startsWith('text:')) return `chữ "${String(c.text?.content || '').split('\n')[0]}" (${t}s)`;
  if (key.startsWith('broll:')) return `B-roll ${key.slice(6)} (${t}s)`;
  if (key.startsWith('overlay:')) return `lớp phủ ${key.slice(8)} (${t}s)`;
  return `${key} (${t}s)`;
};

export function rebase(oldBase, current, newBase) {
  const out = clone(newBase);
  const report = { carried: [], notCarried: [], addedByUser: 0, dropped: [] };
  const mapAsset = (assetId) => {
    if (!assetId) return assetId;
    const a = current.assets[assetId];
    if (!a) return assetId;
    const same = Object.values(out.assets).find((x) => x.path === a.path && x.kind === a.kind);
    if (same) return same.id;
    out.assets[a.id] = clone(a);
    return a.id;
  };
  const mapTrack = (c) => {
    if (out.tracks.some((t) => t.id === c.trackId)) return c.trackId;
    const src = current.tracks.find((t) => t.id === c.trackId);
    const role = src?.parentRole || src?.id;
    const alt = out.tracks.find((t) => t.id === role || (src?.role && t.role === src.role && t.kind === src.kind));
    if (alt) return alt.id;
    const nt = clone(src || { id: c.trackId, kind: c.type === 'audio' ? 'audio' : 'video', name: 'Track' });
    out.tracks.splice(nt.kind === 'audio' ? out.tracks.length : 0, 0, nt);
    return nt.id;
  };
  const bring = (c) => ({ ...clone(c), assetId: mapAsset(c.assetId), trackId: mapTrack(c) });

  const oK = byKey(oldBase), cK = byKey(current), nK = byKey(newBase);
  const keys = new Set([...oK.keys(), ...cK.keys()]);
  for (const k of keys) {
    const o = oK.get(k) || [], c = cK.get(k) || [], n = nK.get(k) || [];
    if (groupSig(oldBase, o) === groupSig(current, c)) continue; // người dùng không sửa
    const chatUnchanged = groupSig(oldBase, o) === groupSig(newBase, n);
    if (!chatUnchanged) {
      report.notCarried.push({ key: k, what: describe(current, k, c.length ? c : o), reason: n.length ? 'bản dựng mới từ chat đã đổi phần này' : 'bản dựng mới không còn phần này' });
      continue;
    }
    out.clips = out.clips.filter((x) => x.key !== k);
    for (const x of c) out.clips.push(bring(x));
    report.carried.push({ key: k, what: describe(current, k, c.length ? c : o), action: c.length ? 'giữ chỉnh tay' : 'giữ thao tác xoá' });
  }
  // phần chat đổi mà gắn với đoạn cắt (talking-head): đặt bản mới theo đúng chỗ người dùng đã dời/cắt gọn đoạn đó
  // (neo theo khung nguồn: start - in), đoạn đã bị người dùng xoá → bỏ luôn phần gắn với nó
  for (const nc of report.notCarried) {
    for (const x of out.clips.filter((c) => c.key === nc.key && c.link)) {
      const cur = (cK.get(x.link) || [])[0], nw = (nK.get(x.link) || [])[0];
      if (!nw) continue;
      if (!cur) { out.clips = out.clips.filter((c) => c !== x); nc.reason += ' (đoạn cắt chứa nó đã bị xoá tay → bỏ)'; continue; }
      const d = (cur.start - (cur.in || 0)) - (nw.start - (nw.in || 0));
      if (d) { x.start = Math.max(0, x.start + d); nc.reason += ' — đã đặt bản mới theo vị trí đoạn cắt bạn chỉnh'; }
    }
  }
  // clip người dùng tự thêm
  for (const x of current.clips.filter((c) => !c.key)) { out.clips.push(bring(x)); report.addedByUser++; }
  // cờ track (tắt tiếng/ẩn/khoá) + cài đặt người dùng đổi
  for (const t of current.tracks) {
    const ot = oldBase.tracks.find((x) => x.id === t.id), nt = out.tracks.find((x) => x.id === t.id);
    if (ot && nt) for (const f of ['muted', 'hidden', 'locked', 'name']) if (t[f] !== ot[f]) nt[f] = t[f];
  }
  for (const f of ['aspect', 'width', 'height', 'background']) if (current.settings[f] !== oldBase.settings[f]) out.settings[f] = current.settings[f];
  if (JSON.stringify(current.ducking) !== JSON.stringify(oldBase.ducking)) out.ducking = clone(current.ducking);
  for (const f of current.fonts || []) if (!(out.fonts || []).some((x) => x.family === f.family)) (out.fonts ||= []).push({ ...f, assetId: mapAsset(f.assetId) });

  // chỉnh tay đè lên clip mới → bỏ phần mang sang gây chồng, liệt kê
  for (let guard = 0; guard < 50; guard++) {
    const v = validate(out);
    const ov = v.errors.find((e) => /chồng lên nhau/.test(e));
    if (!ov) break;
    const ids = (ov.match(/clip (\S+) và (\S+) chồng/) || []).slice(1);
    const victim = out.clips.find((x) => ids.includes(x.id) && (!x.key || report.carried.some((r) => r.key === x.key)));
    if (!victim) break;
    out.clips = out.clips.filter((x) => x !== victim);
    report.dropped.push(describe(out, victim.key || 'clip thêm tay', [victim]));
  }
  return { timeline: out, report };
}
