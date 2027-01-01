/**
 * Sổ bài học: một ý là một bài, `skill` là danh sách skill phụ trách. Vẫn đọc được dạng cũ (`skill` là chuỗi, mỗi skill một bản ghi).
 */
import { createHash } from 'node:crypto';

const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
export const normalizeLesson = (t) => fold(t).replace(/\[\d{1,2}:\d{2}(:\d{2})?\]/g, ' ').replace(/[^a-z0-9#]+/g, ' ').trim();
export const skillsOf = (l) => [].concat(l?.skill ?? []).filter(Boolean);
export const idsOf = (l) => [l.id, ...(l.oldIds || [])];
export const lessonId = (norm) => createHash('sha1').update(norm).digest('hex').slice(0, 10);
export const MERGE_AT = 0.75;
export const SUSPECT_AT = 0.45;

// Cách nói khác nhau của cùng một ý trong góp ý dựng video.
const SYN = [
  [/\b(linh vat|mascot|chibi)\b/g, 'nhan vat'], [/\b(sub|subtitle|caption|karaoke)\b/g, 'phu de'], [/\b(sfx|hieu ung am thanh|hieu ung am|sound effect)\b/g, 'tieng dong'],
  [/\b(bgm|music|nhac)\b(?! nen)/g, 'nhac nen'], [/\b(transition)\b/g, 'chuyen canh'], [/\b(voice|giong doc|giong noi)\b/g, 'giong'],
  [/\b(ngang|lon|to) qua\b/g, 'qua to'], [/\b(be|nho) qua\b/g, 'qua nho'], [/\b(mo mo|mo nhat|nhoe)\b/g, 'mo'], [/\b(cat mat|bi cat|ló goc|lo goc|bi che)\b/g, 'bi cat'],
  [/\b(giat cuc|giat lag|khung khung|chua muot|khong muot)\b/g, 'giat'], [/\b(mieng noi|nhep mieng|khau hinh|lip sync|lipsync)\b/g, 'mieng'],
];
const FILLER = new Set('va la cua cho voi thi ma o bi duoc dang cung con van nen can hon nua rat qua khong co mot cac nhung nay do khi'.split(' '));
function bag(norm) {
  const s = SYN.reduce((t, [re, to]) => t.replace(re, to), norm);
  return new Set(s.split(' ').filter((w) => w.length > 1 && !FILLER.has(w)));
}
// Phủ định làm đổi hẳn nghĩa: "nên dùng X" và "không dùng X" không bao giờ được tự gộp.
const negated = (text) => /(?<!\p{L})(không|đừng|tránh|cấm|bỏ)(?!\p{L})/u.test(String(text).normalize('NFC').toLowerCase());
const OPPOSITE = [['to', 'nho'], ['nhanh', 'cham'], ['tang', 'giam'], ['dai', 'ngan'], ['nhieu', 'it'], ['sang', 'toi'], ['them', 'bot']];
function opposite(a, b) {
  const A = new Set(a.split(' ')), B = new Set(b.split(' '));
  return OPPOSITE.some(([x, y]) => (A.has(x) && !A.has(y) && B.has(y) && !B.has(x)) || (A.has(y) && !A.has(x) && B.has(x) && !B.has(y)));
}
export function similarity(a, b) {
  if (a === b) return 1;
  const A = bag(a), B = bag(b);
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const w of A) if (B.has(w)) n += 1;
  return n / (A.size + B.size - n);
}
const cats = (l) => new Set(String(l.category || '').split('+').filter((c) => c && c !== 'general'));
const shareCat = (a, b) => { const B = cats(b); return [...cats(a)].some((c) => B.has(c)); };

/** {same} = cùng ý, cộng lần; {suspect} = gần giống, chỉ đánh dấu để người dùng quyết. */
export function findSame(lessons, probe) {
  let same = null, suspect = null;
  for (const l of lessons) {
    const s = similarity(l.norm || normalizeLesson(l.text), probe.norm);
    const safe = s === 1 || (negated(l.text) === negated(probe.text) && !opposite(l.norm, probe.norm));
    if (s >= MERGE_AT && safe) { if (!same || s > same.score) same = { lesson: l, score: s }; }
    else if (s >= SUSPECT_AT && (shareCat(l, probe) || s >= MERGE_AT)) { if (!suspect || s > suspect.score) suspect = { lesson: l, score: s }; }
  }
  return { same, suspect };
}

const srcKey = (s) => `${s.date}|${s.project}|${s.version}|${normalizeLesson(s.note)}`;
function absorb(into, l) {
  into.skill = [...new Set([...skillsOf(into), ...skillsOf(l)])];
  into.oldIds = [...new Set([...idsOf(into), ...idsOf(l)])].filter((x) => x !== into.id);
  into.hits = Math.max(into.hits || 1, l.hits || 1);
  into.category = [...new Set(`${into.category || ''}+${l.category || ''}`.split('+').filter(Boolean))].join('+');
  if (String(l.firstSeen) < String(into.firstSeen)) into.firstSeen = l.firstSeen;
  if (String(l.lastSeen) > String(into.lastSeen)) into.lastSeen = l.lastSeen;
  const seen = new Set((into.sources || []).map(srcKey));
  into.sources = [...(into.sources || []), ...(l.sources || []).filter((s) => !seen.has(srcKey(s)))].slice(-10);
  const pk = (p) => JSON.stringify([p.key, p.from, p.to, p.date, p.styleId, p.project]);
  const have = new Set((into.paramChanges || []).map(pk));
  into.paramChanges = [...(into.paramChanges || []), ...(l.paramChanges || []).filter((p) => !have.has(pk(p)))];
  if (!into.oldIds.length) delete into.oldIds;
  return into;
}
/** Gộp các bản ghi trùng chữ của dạng cũ. Không tự gộp bản chỉ "gần giống". */
export function upgradeDb(db) {
  const out = []; const byNorm = new Map();
  for (const l of db?.lessons || []) {
    const c = { ...l, skill: skillsOf(l), norm: l.norm || normalizeLesson(l.text) };
    const t = byNorm.get(c.norm);
    if (t) absorb(t, c); else { byNorm.set(c.norm, c); out.push(c); }
  }
  return { ...db, schemaVersion: 2, lessons: out };
}
/** Gộp sổ của máy này vào sổ vừa tải về; trả về số bài thêm mới. */
export function mergeDb(db, mine) {
  const base = upgradeDb(db); let added = 0;
  for (const l of upgradeDb(mine).lessons) {
    const t = base.lessons.find((x) => x.norm === l.norm || idsOf(x).some((i) => idsOf(l).includes(i)));
    if (t) absorb(t, l); else { base.lessons.push(l); added += 1; }
  }
  return { db: base, added };
}
export function mergePair(db, id, into) {
  const a = db.lessons.find((l) => idsOf(l).includes(id)); const b = db.lessons.find((l) => idsOf(l).includes(into));
  if (!a || !b || a === b) throw new Error('Cần hai mã bài học khác nhau và đang có trong sổ.');
  const hits = (a.hits || 1) + (b.hits || 1);
  absorb(b, a); b.hits = hits;
  db.lessons = db.lessons.filter((l) => l !== a);
  for (const l of db.lessons) if (l.nghiTrung && idsOf(b).includes(l.nghiTrung.id)) { if (l === b) delete l.nghiTrung; else l.nghiTrung.id = b.id; }
  return b;
}
