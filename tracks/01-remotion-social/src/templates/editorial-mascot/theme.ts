export const EDITORIAL_THEME = {
  colors: {
    bg: '#F5F0E6',
    ink: '#1A1917',
    mutedInk: '#6B655E',
    accent: '#C95A2E',
    accentSoft: '#F9E6DC',
    cardBg: '#FFFFFF',
    cardBorder: '#D8D1C5',
    terminalBg: '#1E1D1B',
    terminalText: '#F3EFE7',
    divider: '#DDD5C8',
    successBg: '#E8F5E9',
    successBorder: '#2E7D32',
    successInk: '#1B5E20',
    dangerBg: '#FDECEC',
    dangerBorder: '#C62828',
    dangerInk: '#B71C1C',
    highlightBg: '#FBE8A6',
    pillBg: '#FFFDF8',
  },
  fonts: {
    // Georgia trên Windows thiếu ắ, ế, ộ… nên dấu bị rời khỏi chữ.
    serif: '"Palatino Linotype", "Noto Serif", "Times New Roman", serif',
    sans: '"Be Vietnam Pro", "Segoe UI", system-ui, -apple-system, sans-serif',
    mono: '"JetBrains Mono", Consolas, "Courier New", monospace',
  },
  zones: {
    headerTop: 56,
    headlineTop: 180,
    stageTop: 430,
    stageHeight: 620,
    captionTop: 1110,
    mascotBottom: 70,
  },
} as const;

export type MascotPose =
  | 'surprised'
  | 'pointing'
  | 'thumbs-up'
  | 'laptop'
  | 'thinking'
  | 'idea'
  | 'magnifying'
  | 'sign'
  | 'shocked'
  | 'confused'
  | 'idle'
  | 'wave'
  | 'celebrate';

export type CaptionChunk = {
  startSec: number;
  endSec: number;
  words: string[];
  /** Index of word highlighted in terracotta; if omitted, cycles automatically across chunk duration */
  highlightIndex?: number;
  /** Mốc bắt đầu từng từ (giây, tính từ đầu cảnh) do faster-whisper xuất ra — karaoke + nhép miệng khớp 100% */
  wordTimes?: number[];
};

/** Đổi pose giữa chừng trong 1 cảnh (giây tính từ đầu cảnh) — mascot chuyển pose mượt bằng spring */
export type MascotBeat = { atSec: number; pose: MascotPose };

/** SFX thêm tay (ngoài bộ SFX tự động) — name là tên file trong public/sfx/ không kèm .wav */
export type SfxCue = { atSec: number; name: string; volume?: number };

export type EpisodeAudio = {
  /** File giọng đọc trong public/ (VD: 'audio/voice.wav'). Bỏ trống = dựng không lời */
  voiceSrc?: string;
  /** File nhạc nền trong public/ (VD: 'audio/bgm.wav'); tự lặp + tự duck dưới giọng đọc */
  bgmSrc?: string;
  /** Âm lượng nhạc nền khi KHÔNG có lời (0.05–0.18, mặc định 0.16) */
  bgmVolume?: number;
  /** Âm lượng nhạc nền khi ĐANG có lời (mặc định 0.07) */
  bgmDuckVolume?: number;
  /** Bật bộ SFX tự động theo sự kiện hình (mặc định true) */
  autoSfx?: boolean;
  /** Danh sách SFX có thật trong public/sfx/ (pipeline tự điền). Cue nào không có file sẽ tự bỏ qua */
  availableSfx?: string[];
  /** Hệ số âm lượng chung cho SFX (mặc định 1) */
  sfxGain?: number;
};

export type StageBlock =
  | {
      type: 'hero-card';
      title: string;
      lines: string[];
      highlightText?: string;
      pill?: { text: string; tone?: 'neutral' | 'success' | 'accent' };
      stamp?: { text: string; tone?: 'danger' | 'accent'; delaySec?: number };
    }
  | {
      type: 'compare';
      stepCurrent?: number;
      stepTotal?: number;
      wrongText: string;
      rightText: string;
      rightSubtext?: string;
    }
  | {
      type: 'terminal';
      badge: string;
      command: string;
      outputLines: string[];
      pill?: { text: string; tone?: 'neutral' | 'success' | 'accent' };
    }
  | {
      type: 'card-stack';
      cards: Array<{ label: string; title: string; badgeColor?: string }>;
      pill?: { text: string; tone?: 'neutral' | 'success' | 'accent' };
    }
  | {
      type: 'checklist';
      items: string[];
    };

export type EditorialScene = {
  /** Xưởng Dựng: ẩn phụ đề vẽ sẵn của cảnh này (mặc định false) */
  hideCaptions?: boolean;
  id: string;
  durationSec: number;
  headlineLine1: string;
  headlineLine2Italic: string;
  mascotPose: MascotPose;
  /** Đổi pose trong cảnh, VD: [{ atSec: 1.2, pose: 'pointing' }] */
  mascotBeats?: MascotBeat[];
  /** Chữ trên bảng khi pose = 'sign' (tối đa ~10 ký tự) */
  mascotSignText?: string;
  /** Ảnh mascot riêng (PNG/SVG tách nền) — vẫn có nhún/thở/đổi pose bằng chuyển động thân */
  mascotImageSrc?: string;
  /** Lời thoại gốc của cảnh (để scene-bounds khớp với faster-whisper) */
  voiceText?: string;
  /** SFX thêm tay cho cảnh này */
  sfx?: SfxCue[];
  stage: StageBlock;
  captions: CaptionChunk[];
};

export type EditorialReelConfig = {
  /** Xưởng Dựng: render hình sạch (tắt phụ đề vẽ sẵn) để tách phụ đề thành track riêng. Mặc định false. */
  hideCaptions?: boolean;
  kickerTag: string;
  kickerTopic: string;
  kickerIcon?: string;
  brandName: string;
  brandHandle: string;
  outroDurationSec?: number;
  /** Màu mascot (mặc định đen than + trắng, miệng cam đất) */
  mascotColors?: { line?: string; fill?: string; hair?: string; accent?: string };
  /** Ẩn mascot (dùng mẫu editorial không nhân vật) */
  hideMascot?: boolean;
  audio?: EpisodeAudio;
  scenes: EditorialScene[];
};
