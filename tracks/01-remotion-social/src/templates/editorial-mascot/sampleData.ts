import { EditorialReelConfig } from './theme';

export const SAMPLE_EDITORIAL_REEL: EditorialReelConfig = {
  kickerIcon: '✦',
  kickerTag: 'MẸO AI',
  kickerTopic: 'Editorial Mascot Template',
  brandName: 'Studio Mẫu',
  brandHandle: '@your_channel_handle',
  outroDurationSec: 2.5,
  // Âm thanh tự động: SFX theo sự kiện hình + nhạc nền tự duck dưới lời (file nằm trong public/, do sync-public tự chép từ studio-library)
  audio: {
    bgmSrc: 'audio/bgm.wav',
    bgmVolume: 0.16,
    bgmDuckVolume: 0.07,
    autoSfx: true,
  },
  scenes: [
    {
      id: 'hook',
      durationSec: 3.5,
      headlineLine1: 'Đừng chỉ dùng AI',
      headlineLine2Italic: 'để hỏi đáp?',
      mascotPose: 'shocked',
      mascotBeats: [{ atSec: 1.7, pose: 'confused' }],
      stage: {
        type: 'hero-card',
        title: 'Quy trình dựng video tự động',
        lines: ['Gõ 1 câu kịch bản -> tự chia shot, canh nhịp và xuất file.'],
        highlightText: 'Giữ nguyên bố cục 4 tầng chuẩn biên tập',
        stamp: { text: 'CHỈ ĐỂ CHAT?', tone: 'danger', delaySec: 1.0 },
      },
      captions: [
        { startSec: 0, endSec: 1.6, words: ['Đừng', 'chỉ', 'dùng', 'AI'] },
        { startSec: 1.6, endSec: 3.5, words: ['chỉ', 'để', 'hỏi', 'đáp?'] },
      ],
    },
    {
      id: 'compare',
      durationSec: 4,
      headlineLine1: '1. So sánh trực quan',
      headlineLine2Italic: 'đúng và sai ngay',
      mascotPose: 'thinking',
      mascotBeats: [{ atSec: 1.9, pose: 'pointing' }],
      stage: {
        type: 'compare',
        stepCurrent: 1,
        stepTotal: 4,
        wrongText: 'Mở bài chung chung: Trong thời đại công nghệ...',
        rightText: 'Vào thẳng nỗi đau hoặc kết quả ngay 3 giây đầu',
        rightSubtext: 'Giữ chân người xem cao gấp đôi',
      },
      captions: [
        { startSec: 0, endSec: 2.0, words: ['Bỏ', 'câu', 'mở', 'rỗng'] },
        { startSec: 2.0, endSec: 4.0, words: ['vào', 'thẳng', 'kết', 'quả'] },
      ],
    },
    {
      id: 'terminal',
      durationSec: 3.5,
      headlineLine1: '2. Chạy lệnh tự động',
      headlineLine2Italic: 'ra video sạch',
      mascotPose: 'laptop',
      stage: {
        type: 'terminal',
        badge: 'Video Skills Suite CLI',
        command: 'npm run track:init -- --track editorial-mascot --name demo',
        outputLines: [
          '✓ Đã tạo bố cục 4 tầng (9:16 30fps)',
          '✓ Đã nối bộ pose Mascot & Karaoke Sub',
          '✓ Sẵn sàng render MP4 chuẩn yuv420p',
        ],
        pill: { text: 'Chưa tới 1 phút', tone: 'success' },
      },
      captions: [
        { startSec: 0, endSec: 1.8, words: ['Chạy', 'một', 'câu', 'lệnh'] },
        { startSec: 1.8, endSec: 3.5, words: ['ra', 'khung', 'video', 'ngay'] },
      ],
    },
    {
      id: 'stack',
      durationSec: 3.5,
      headlineLine1: '3. Đủ loại thẻ',
      headlineLine2Italic: 'cùng 1 phong cách',
      mascotPose: 'idea',
      mascotBeats: [{ atSec: 1.8, pose: 'sign' }],
      mascotSignText: '4 THẺ',
      stage: {
        type: 'card-stack',
        cards: [
          { label: 'Stepper', title: 'Thanh tiến độ 5 bước', badgeColor: '#2E7D32' },
          { label: 'Stamp', title: 'Đóng dấu nhấn mạnh', badgeColor: '#C62828' },
          { label: 'Terminal', title: 'Gõ lệnh Typewriter', badgeColor: '#1A1917' },
          { label: 'Checklist', title: 'Tích xanh chốt bài', badgeColor: '#C95A2E' },
        ],
        pill: { text: '✓ Đồng bộ 100%', tone: 'accent' },
      },
      captions: [
        { startSec: 0, endSec: 1.8, words: ['Đủ', 'mọi', 'loại', 'thẻ'] },
        { startSec: 1.8, endSec: 3.5, words: ['cùng', 'một', 'vibe', 'sạch'] },
      ],
    },
    {
      id: 'checklist',
      durationSec: 3.5,
      headlineLine1: 'Lưu lại mẫu này,',
      headlineLine2Italic: 'dùng cho mọi tập sau',
      mascotPose: 'magnifying',
      mascotBeats: [{ atSec: 2.0, pose: 'thumbs-up' }],
      stage: {
        type: 'checklist',
        items: [
          'Nền giấy kem ấm #F5F0E6 + nhấn cam đất',
          'Tiêu đề Serif đứng + Italic cam đất',
          'Sub karaoke 2–4 từ trên đầu mascot',
          'Đổi pose chibi khớp từng câu thoại',
        ],
      },
      captions: [
        { startSec: 0, endSec: 1.8, words: ['Lưu', 'lại', 'mẫu', 'này'] },
        { startSec: 1.8, endSec: 3.5, words: ['dùng', 'cho', 'mọi', 'tập'] },
      ],
    },
  ],
};
