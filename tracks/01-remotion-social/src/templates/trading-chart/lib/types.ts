// Kiểu dữ liệu chung của bộ trading-chart (dùng cho cả Remotion lẫn CLI kiểm tra chạy bằng Node).
// Chỉ dùng cú pháp TypeScript "xoá được" để Node 22.6+ chạy thẳng file .ts.

export type Candle = { t?: string; o: number; h: number; l: number; c: number; v: number };

export type Word = { w: string; start: number; end: number; p?: number };
export type WordsFile = { durationSec?: number; words: Word[] };

/** Mốc thời gian: một cụm từ trong lời đọc ("phá đỉnh"), hoặc giây cố định. */
export type Anchor =
  | string
  | { phrase: string; occurrence?: number; edge?: 'start' | 'end'; offset?: number }
  | { sec: number };

export type Format = '9:16' | '1:1' | '16:9';
export type ThemeName = 'dark' | 'light';
export type Tone = 'up' | 'down' | 'accent' | 'info' | 'neutral' | 'warn';

/** Điểm trên biểu đồ: chỉ số nến + giá (hoặc lấy high/low/close của nến đó). */
export type Pt = { i: number; price?: number; at?: 'high' | 'low' | 'close' | 'open' };

export type PatternSeg = {
  kind: 'up' | 'down' | 'range' | 'spike-up' | 'spike-down' | 'pullback-up' | 'pullback-down';
  bars: number;
  /** % thay đổi tổng của đoạn (up/down), mặc định 8. */
  move?: number;
  /** biên độ dao động mỗi nến, % giá, mặc định 1. */
  vol?: number;
};

export type DataSpec = {
  source: 'csv' | 'json' | 'illustrative';
  /** csv: nội dung file (CLI tự đọc từ `file`). */
  csvText?: string;
  file?: string;
  candles?: Candle[] | (number | string)[][];
  pattern?: PatternSeg[];
  seed?: number;
  startPrice?: number;
  symbol?: string;
  timeframe?: string;
  /** Bắt buộc với dữ liệu thật: ghi nguồn (sàn, ngày lấy). */
  sourceNote?: string;
  /** Giá hiển thị bao nhiêu số lẻ (mặc định tự chọn). */
  decimals?: number;
};

type Base = { at: Anchor; until?: Anchor; id?: string };

export type Overlay =
  | (Base & { type: 'ma'; period: number; kind?: 'sma' | 'ema'; color?: Tone; label?: string })
  | (Base & { type: 'level'; price: number; role?: 'support' | 'resistance' | 'neutral'; label?: string; from?: number; to?: number })
  | (Base & { type: 'zone'; top: number; bottom: number; from?: number; to?: number; label?: string; tone?: Tone })
  | (Base & { type: 'trendline'; a: Pt; b: Pt; extend?: boolean; label?: string; tone?: Tone; role?: 'support' | 'resistance' })
  | (Base & { type: 'channel'; a: Pt; b: Pt; offset: number; extend?: boolean; role?: 'support' | 'resistance'; label?: string; tone?: Tone })
  | (Base & { type: 'volumeProfile'; from: number; to: number; rows?: number; showLevels?: boolean })
  | (Base & { type: 'smc'; marks: ('swings' | 'bos' | 'choch' | 'fvg' | 'ob' | 'liquidity')[]; from?: number; to?: number; swingLen?: number })
  | (Base & { type: 'position'; side: 'long' | 'short'; entry: number; sl: number; tp: number; from: number; to: number; showRR?: boolean; showPrices?: boolean })
  | (Base & { type: 'priceTag'; i?: number; price?: number; label?: string; tone?: Tone })
  | (Base & { type: 'callout'; text: string; target: Pt; tone?: Tone; side?: 'above' | 'below' | 'left' | 'right' })
  | (Base & { type: 'arrow'; from: Pt; to: Pt; tone?: Tone; dashed?: boolean })
  | (Base & { type: 'marker'; target: Pt; text?: string; tone?: Tone; shape?: 'circle' | 'buy' | 'sell' })
  | (Base & { type: 'stat'; label: string; value: string; tone?: Tone });

export type Claim =
  | { kind: 'trend'; dir: 'up' | 'down' | 'range'; from: number; to: number }
  | { kind: 'breakout'; dir: 'up' | 'down'; level: number; i: number }
  | { kind: 'rsi'; op: 'above' | 'below'; value: number; i: number; period?: number }
  | { kind: 'ma'; op: 'above' | 'below'; period: number; i: number; ma?: 'sma' | 'ema' }
  | { kind: 'higher-highs' | 'lower-lows'; from: number; to: number }
  /** biểu đồ đường: một chuỗi tăng/giảm/đi ngang (±3 %), hoặc mạnh hơn chuỗi khác */
  | { kind: 'series'; name: string; dir?: 'up' | 'down' | 'flat'; beats?: string };

export type Scene = {
  id: string;
  at: Anchor;
  headline?: string;
  chart?: 'candles' | 'line';
  /** khoảng nến đang nhìn (camera) — chuyển mượt giữa các cảnh. */
  view?: { from: number; to: number };
  /** cho nến mọc dần tới chỉ số `to`, mỗi nến `perCandle` giây. */
  reveal?: { to: number; at?: Anchor; perCandle?: number };
  panes?: ('volume' | 'rsi' | 'macd')[];
  /** 9:16: ô phụ dưới biểu đồ — mặc định tự chọn (số liệu > RSI/MACD > khối lượng); 'none' để trống */
  lower?: 'auto' | 'none';
  overlays?: Overlay[];
  claims?: Claim[];
};

export type LineSeries = { name: string; values: number[]; tone?: Tone };

export type TradingEpisode = {
  format?: Format;
  theme?: ThemeName;
  title?: string;
  data: DataSpec;
  /** dùng cho cảnh chart: 'line' (so sánh). Giá trị đã chuẩn hoá theo % hoặc giá. */
  lines?: { series: LineSeries[]; mode?: 'percent' | 'price'; labels?: string[]; endValues?: boolean };
  scenes: Scene[];
  corner?: { video: string; muted?: boolean; offsetSec?: number; position?: 'br' | 'bl'; ring?: boolean };
  voice?: string;
  captions?: boolean;
  watermark?: string;
  /** Nếu bỏ trống: lấy từ words.durationSec. */
  durationSec?: number;
  illustrativeLabel?: boolean;
  /** Khi có cảnh dùng reveal: số nến hiện sẵn trước lần mọc đầu tiên (mặc định 0). */
  startVisible?: number;
  limits?: { maxTexts?: number; minFont?: number };
  /** số máy tự in (VÀO/SL/TP, R:R, RSI…) mà lời không nói: 'warn' (mặc định) | 'error' | 'off' */
  autoNumbers?: 'warn' | 'error' | 'off';
  /** hiện giá trị số trong ô RSI/MACD (mặc định có) */
  paneValues?: boolean;
  /** âm thanh: SFX theo sự kiện biểu đồ + nhạc nền tự hạ khi có lời */
  sound?: SoundSpec;
};

export type SoundSpec = {
  sfx?: boolean;
  /** thư mục SFX trong public (mặc định 'sfx') */
  pack?: string;
  bgm?: string | false;
  bgmVolume?: number;
  duckVolume?: number;
  sfxVolume?: number;
  /** đuôi file SFX trong pack: 'mp3' (uisfx) hoặc 'wav' (SFX tự tổng hợp dự phòng) */
  ext?: 'mp3' | 'wav';
};
export type SfxCue = { t: number; file: string; vol: number; why: string };

/* ---------- sau khi giải mốc thời gian ---------- */

export type ROverlay = Overlay & { t0: number; t1: number; key: string };
export type RScene = Omit<Scene, 'overlays' | 'reveal' | 'at'> & {
  t0: number; t1: number;
  overlays: ROverlay[];
  reveal?: { to: number; t: number; perCandle: number };
};
export type Caption = { text: string; start: number; end: number; words: Word[] };

export type ResolvedEpisode = {
  format: Format;
  theme: ThemeName;
  title?: string;
  candles: Candle[];
  illustrative: boolean;
  sourceNote?: string;
  symbol?: string;
  timeframe?: string;
  decimals: number;
  lines?: TradingEpisode['lines'];
  scenes: RScene[];
  total: number;
  captions: Caption[];
  corner?: TradingEpisode['corner'];
  voice?: string;
  watermark?: string;
  limits: { maxTexts: number; minFont: number };
  startVisible: number;
  paneValues: boolean;
  sound?: SoundSpec;
  spokenText: string;
  words: Word[];
};
