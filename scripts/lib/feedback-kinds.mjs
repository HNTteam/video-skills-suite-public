/** Góp ý thuộc loại nào và skill nào phụ trách. Dùng cho sổ bài học và lịch sử phong cách. */
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const CATEGORIES = [
  { id: 'pacing', label: 'Nhịp dựng', re: /\b(nhip|cham|nhanh qua|gap|canh dai|cat (som|muon|tre)|pace|pacing|slow|too fast|lag|lê thê|le the|dai dong)\b/, skills: ['beat-sync-editing', 'reference-clone'] },
  { id: 'caption', label: 'Phụ đề / chữ', re: /\b(phu de|sub|subtitle|caption|karaoke|chu (nho|to|be)|co chu|font)\b/, skills: ['caption-animation', 'auto-subtitle'] },
  { id: 'text-density', label: 'Mật độ chữ (chống slide)', re: /\b(nhieu chu|qua nhieu chu|doan van|slide|powerpoint|chu dai|wall of text|nhoi chu)\b/, skills: ['video-pipeline-router'] },
  { id: 'sfx', label: 'SFX', re: /\b(sfx|hieu ung am|whoosh|pop|ting|ding|tieng dong|sound effect|on ao)\b/, skills: ['auto-sound-design', 'add-sfx'] },
  { id: 'bgm', label: 'Nhạc nền', re: /\b(nhac nen|nhac|bgm|music|beat)\b/, skills: ['auto-sound-design'] },
  { id: 'loudness', label: 'Âm lượng tổng / LUFS', re: /\b(lufs|am luong tong|nho tieng|to tieng|ro tieng|clip|meo tieng|re tieng|loudness|ve am)\b/, skills: ['ffmpeg-render-export'] },
  { id: 'transition', label: 'Chuyển cảnh', re: /\b(chuyen canh|transition|dissolve|hoa tan|match cut|cat cung|giat|cut on action|pop swap)\b/, skills: ['cross-dissolve-opacity', 'match-cut', 'cut-on-action', 'scale-pop-swap'] },
  { id: 'motion', label: 'Chuyển động / animation', re: /\b(chuyen dong|animation|anim|muot|giat lag|easing|spring|bat nay|khung hinh dung|tinh qua|dung hinh)\b/, skills: ['motion-animate', 'gsap-timeline'] },
  { id: 'color', label: 'Màu sắc', re: /(#[0-9a-f]{6}\b|\bmau (nen|nhan|chu)|\bcolor\b|\btong mau|\bmau sac)/, skills: ['video-pipeline-router'] },
  { id: 'mascot', label: 'Mascot / nhân vật', re: /\b(mascot|linh vat|nhan vat|chibi|nhep mieng|khop xuong|pose)\b/, skills: ['editorial-mascot-reel'] },
  { id: 'voice', label: 'Giọng đọc', re: /\b(giong (doc |noi )?(nhanh|cham|meo|robot|may|kho nghe|khong tu nhien|re|vap|ngat)|voice (robot|meo)|phat am|tts|doc sai|doc vap)\b/, skills: ['vieneu-tts-voice'] },
  { id: 'emoji', label: 'Emoji / icon rẻ tiền', re: /\b(emoji|icon re tien|sticker)\b/, skills: ['video-pipeline-router'] },
  { id: 'clone', label: 'Độ giống video gốc', re: /\b(khong giong|giong goc|video goc|video mau|clone|remake)\b/, skills: ['reference-clone'] },
];

const TRANSITION_SKILL = [[/dissolve|hoa tan/, 'cross-dissolve-opacity'], [/match cut/, 'match-cut'], [/cut on action|theo hanh dong/, 'cut-on-action'], [/pop|bat ra|thu nho/, 'scale-pop-swap']];

export function classify(note) {
  const f = fold(note);
  let cats = CATEGORIES.filter((c) => c.re.test(f));
  // "giọng đọc nhanh quá" là lỗi giọng, không phải nhịp cắt cảnh
  if (cats.some((c) => c.id === 'voice') && /\bgiong\b/.test(f)) cats = cats.filter((c) => c.id !== 'pacing');
  // Chuyển cảnh: nêu đúng kiểu → chỉ giao cho skill của kiểu đó
  cats = cats.map((c) => {
    if (c.id !== 'transition') return c;
    const hit = TRANSITION_SKILL.filter(([re]) => re.test(f)).map(([, s]) => s);
    return hit.length ? { ...c, skills: hit } : c;
  });
  return cats.length ? cats : [{ id: 'general', label: 'Chung', skills: [] }];
}
