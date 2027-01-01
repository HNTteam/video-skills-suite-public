/**
 * So mô tả phong cách với danh mục. Thuần tính toán, không đọc file, không gọi mạng.
 * Bộ Content giữ một bản chép y nguyên của file này (npm run edit:styles -- --dong-bo); sửa ở bộ Edit rồi đồng bộ.
 */
export const LEVELS = { ready: 'LÀM ĐƯỢC NGAY', partial: 'CẦN BỔ SUNG', none: 'CHƯA CÓ', unknown: 'CHƯA KIỂM TRÊN MÁY' };
export const CASTS = { narrator: 'một người kể', dialogue: 'hai nhân vật đối thoại', presenter: 'người quay thật', none: 'không lời' };
export const THRESHOLD = 0.34;

const STOP = new Set(('a an the and or of to in on for with by from is are be this that it as at video videos style styles phong cach kieu dang ' +
  'mot cac nhung va la cua cho voi theo trong tren duoi khi de co khong lam dung giong nhu mau goc skill skills use when using make makes reel reels ' +
  'short shorts clip clips tao edit editing creates create shot shots giay phut minh muon can ve ra noi dung tap anh em').split(' '));
const VI_EN = {
  'hoạt hình': ['animation', 'cartoon'], 'linh vật': ['mascot'], 'giấy': ['paper'], 'phụ đề': ['caption', 'subtitle'],
  'người nói': ['talking', 'head'], 'bản đồ': ['map'], 'đồ thị': ['graph', 'chart'], 'biểu đồ': ['chart', 'graph'],
  'chuyển cảnh': ['transition'], 'khối vuông': ['voxel', 'block'], 'người que': ['stick', 'figure'], 'chữ động': ['kinetic', 'typography'],
  'bình luận': ['comment', 'comments'], 'nấu ăn': ['cooking'], 'trò chơi': ['game', 'gameplay'], 'trộn âm': ['audio', 'mix'],
  'âm thanh': ['sound', 'sfx'], 'nhạc nền': ['music', 'bgm'], 'giọng đọc': ['voice', 'voiceover'], 'cắt ghép': ['cut', 'editing'],
  'điện ảnh': ['cinematic'], 'tay vẽ': ['hand', 'drawn', 'sketch'], 'phấn': ['chalk'], 'hài hước': ['meme', 'funny'],
  'giải thích': ['explainer'], 'sản phẩm': ['product'], 'phỏng vấn': ['interview'], 'tin tức': ['news'], 'du lịch': ['travel', 'vlog'],
  'thể thao': ['sports'], 'tài chính': ['finance'], 'công nghệ': ['tech'], 'màn hình': ['screen', 'ui'], 'con trỏ': ['cursor'],
  'vũ trụ': ['space', 'cosmos'], 'phẳng': ['flat'], 'tối giản': ['minimal', 'minimalistic'], 'đen trắng': ['black', 'white'],
  'hình que': ['stick', 'figure'], 'đồ họa': ['graphics'], 'khám phá': ['explore'],
  'màu nước': ['watercolor'], 'đất sét': ['clay', 'claymation'], 'cắt giấy': ['papercut', 'collage'],
};
// Chất liệu, trường phái hình đặc thù: có trong câu mà phong cách không ghi thì không được coi là khớp.
const DISTINCT = ['màu nước', 'watercolor', 'đất sét', 'claymation', 'clay', 'anime', 'manga', 'stop motion', 'stop-motion', 'thủy mặc', 'thuỷ mặc', 'sơn dầu', 'oil painting',
  'rối', 'puppet', 'lego', 'ghibli', 'pixar', 'disney', 'rotoscope', 'rotoscoping', 'vẽ phấn', 'bảng phấn', 'chalk', 'chalkboard', 'whiteboard', 'bảng trắng',
  'tranh dân gian', 'đông hồ', 'thêu', 'len', 'origami', 'graffiti', 'cyberpunk', 'steampunk', 'glitch', 'neon', 'vhs', 'pixel art', 'pixel', 'vaporwave',
  'chibi', 'minecraft', 'roblox', 'sims', 'ps2', 'kurzgesagt', 'vox', 'cắt giấy', 'người que', 'khói', 'hologram', 'bút chì', 'phác thảo', 'sketch', 'in lụa', 'mosaic', 'tranh kính',
  'bóng đổ', 'múa rối', 'game', 'gameplay', 'flycam', 'drone', 'deepfake', 'ai video', 'sora', 'veo'];

export function fold(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}
/** Từ khóa bỏ dấu, thêm nghĩa tiếng Anh: dùng để tìm trên GitHub. */
export function tokens(text) {
  const lower = String(text || '').normalize('NFC').toLowerCase();
  const extra = [];
  for (const [vi, en] of Object.entries(VI_EN)) if (lower.includes(vi)) extra.push(...en);
  const words = fold(text).replace(/[^a-z0-9#]+/g, ' ').split(' ').filter((w) => w.length > 1 && !STOP.has(w));
  return [...new Set([...words, ...extra])];
}

const clean = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}:]+/gu, ' ').replace(/(?<!\d):|:(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();
const accented = (s) => fold(s) !== String(s).normalize('NFC').toLowerCase();
const has = (text, phrase) => ` ${text} `.includes(` ${phrase} `);
const words = (s) => s.split(' ').filter((w) => w.length > 1 && !STOP.has(fold(w)));

/** keywords nhận cả mảng cụm từ lẫn chuỗi cũ cách nhau bằng dấu cách. */
export const keywordList = (k) => (Array.isArray(k) ? k : String(k || '').split(/\s+/)).filter(Boolean);

function docOf(e) {
  const phrases = [...new Set([e.label, e.id.replace(/[-_*]+/g, ' ').trim(), ...keywordList(e.keywords)].map(clean).filter(Boolean))];
  const text = clean([...phrases, e.bestFor || ''].join(' . '));
  const extra = tokens([...phrases, e.bestFor || ''].join(' '));
  return { e, phrases, flatPhrases: phrases.map(fold), text, flat: fold(text), words: new Set([...words(text), ...extra]), flatWords: new Set([...words(fold(text)), ...extra]) };
}

/**
 * entries: [{id,label,keywords,bestFor,ratios,cast,history?}]. Trả về {match, results, missing}.
 * match = phong cách khớp nhất nếu đủ điểm, null nếu chưa có; missing = từ trong câu không phong cách nào đáp ứng.
 */
export function matchStyles(query, entries, { cast = null, ratio = null } = {}) {
  const raw = clean(query);
  const useAccent = accented(raw);
  const q = useAccent ? raw : fold(raw);
  const docs = entries.map(docOf);
  const bag = (d) => (useAccent ? d.words : d.flatWords);
  const body = (d) => (useAccent ? d.text : d.flat);
  const terms = [...new Set(words(q))];
  const n = docs.length || 1;
  const idf = new Map(terms.map((t) => [t, Math.log(1 + n / (1 + docs.filter((d) => bag(d).has(t)).length))]));
  const total = terms.reduce((s, t) => s + idf.get(t), 0) || 1;
  const distinct = [...new Set(DISTINCT.map((x) => (useAccent ? clean(x) : fold(clean(x)))))].filter((x) => has(q, x));
  // Từ đứng ngay sau "phong cách"/"kiểu" mà cả danh mục không biết: coi là phong cách lạ.
  const after = [...q.matchAll(useAccent ? /(?:phong cách|kiểu) ([^ ]+)/g : /(?:phong cach|kieu) ([^ ]+)/g)].map((m) => m[1])
    .filter((w) => w.length > 2 && !STOP.has(fold(w)) && !docs.some((d) => bag(d).has(w)));
  const need = [...distinct, ...after];

  const results = docs.map((d) => {
    const hit = terms.filter((t) => bag(d).has(t));
    const cover = hit.reduce((s, t) => s + idf.get(t), 0) / total;
    const found = (useAccent ? d.phrases : d.flatPhrases).filter((p) => p.length > 2 && !STOP.has(p) && has(q, p));
    const phraseWords = new Set(found.flatMap((p) => p.split(' ')));
    const phrase = Math.min(1, phraseWords.size / 3);
    const lack = need.filter((x) => !has(body(d), x));
    const notes = [];
    let score = 0.55 * cover + 0.45 * phrase;
    if (lack.length) { score *= 0.3; notes.push(`không có "${lack.join('", "')}"`); }
    if (cast && d.e.cast?.length && !d.e.cast.includes(cast)) { score *= 0.4; notes.push(`không hợp ${CASTS[cast]}`); }
    if (ratio && d.e.ratios?.length && !d.e.ratios.includes(ratio)) { score *= 0.6; notes.push(`không có khung ${ratio}`); }
    if (score > 0.2 && d.e.delivered) score += Math.min(0.1, 0.03 * d.e.delivered);
    return { id: d.e.id, score: Number(Math.min(1, score).toFixed(3)), found, notes };
  }).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const best = results[0];
  const match = best && best.score >= THRESHOLD ? best.id : null;
  const known = match ? docs.find((d) => d.e.id === match) : null;
  const missing = [...new Set([...need.filter((x) => !known || !has(body(known), x)), ...terms.filter((t) => !docs.some((d) => bag(d).has(t)))])];
  return { match, results, missing };
}

export function parseCast(v) {
  if (v == null || v === '') return null;
  const s = fold(v).trim();
  const map = { 0: 'none', none: 'none', 'khong loi': 'none', 1: 'narrator', solo: 'narrator', narrator: 'narrator', 'mot nguoi ke': 'narrator', 2: 'dialogue', dialogue: 'dialogue', multi: 'dialogue',
    'hai nhan vat': 'dialogue', presenter: 'presenter', quay: 'presenter', 'nguoi quay': 'presenter' };
  if (!map[s]) throw new Error(`--cast nhận 0 (không lời), 1 (một người kể), 2 (hai nhân vật), quay (người quay thật); không nhận "${v}"`);
  return map[s];
}
