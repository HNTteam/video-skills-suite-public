// Tập mẫu cho Remotion Studio (không giọng: mốc từ ước lượng 4,5 âm tiết/giây).
// Bản render thật dùng words.json từ giọng đọc (CLI: node scripts/trading-chart.mjs build).
import type { TradingEpisode } from './lib/types.ts';
import { estimateWords } from './lib/resolve.ts';

export const SAMPLE_SCRIPT = [
  'Giá đi lên, đỉnh sau cao hơn đỉnh trước.',
  'Đường trung bình hai mươi đỡ giá.',
  'Rồi giá phá vỡ cấu trúc, để lại vùng lệnh lớn.',
  'Khối lượng dồn nhiều nhất ở đây.',
  'Giờ giá về hỗ trợ, sức mạnh dưới năm mươi.',
  'Kịch bản mẫu: vào ở hỗ trợ, cắt lỗ dưới đáy, rủi ro một phần trăm.',
  'Ví dụ minh họa, không phải lời khuyên đầu tư.',
].join(' ');

export const SAMPLE_EPISODE: TradingEpisode = {
  format: '9:16',
  theme: 'dark',
  paneValues: false,
  title: 'Đọc biểu đồ nến',
  data: {
    source: 'illustrative', seed: 7, startPrice: 100, symbol: 'MẪU/USD', timeframe: 'H4',
    pattern: [
      { kind: 'up', bars: 22, move: 12, vol: 1.1 },
      { kind: 'pullback-down', bars: 7, move: 4 },
      { kind: 'spike-up', bars: 4, move: 7 },
      { kind: 'up', bars: 6, move: 3 },
      { kind: 'pullback-down', bars: 8, move: 6 },
      { kind: 'range', bars: 6, vol: 0.8 },
    ],
  },
  startVisible: 0,
  scenes: [
    {
      id: 'xu-huong', at: { sec: 0 }, headline: 'ĐỈNH SAU CAO HƠN', view: { from: 0, to: 34 }, panes: ['volume'],
      reveal: { to: 22, perCandle: 0.07 },
      overlays: [{ type: 'callout', at: 'đỉnh sau', text: 'ĐỈNH CAO DẦN', target: { i: 21, at: 'high' }, tone: 'up', side: 'above' }],
      claims: [{ kind: 'trend', dir: 'up', from: 0, to: 21 }, { kind: 'higher-highs', from: 0, to: 21 }],
    },
    {
      id: 'ema', at: 'Đường trung bình', view: { from: 0, to: 34 }, panes: ['volume'], reveal: { to: 28, perCandle: 0.08 },
      overlays: [{ type: 'ma', at: 'Đường trung bình', period: 20, kind: 'ema', color: 'info', label: 'EMA 20' }],
      claims: [{ kind: 'ma', op: 'above', period: 20, ma: 'ema', i: 21 }],
    },
    {
      id: 'cau-truc', at: 'phá vỡ', headline: 'PHÁ VỠ CẤU TRÚC', view: { from: 8, to: 44 }, panes: ['volume'], reveal: { to: 38, perCandle: 0.09 },
      overlays: [{ type: 'smc', at: 'phá vỡ', marks: ['swings', 'bos', 'choch', 'fvg', 'ob'], from: 8 }],
      claims: [{ kind: 'breakout', dir: 'up', level: 112.9, i: 32 }],
    },
    {
      id: 'profile', at: 'Khối lượng', headline: 'VOLUME PROFILE', view: { from: 0, to: 44 }, panes: ['volume'],
      overlays: [{ type: 'volumeProfile', at: 'Khối lượng', from: 0, to: 38, rows: 26 }],
    },
    {
      id: 'rsi', at: 'Giờ giá', headline: 'VỀ VÙNG HỖ TRỢ', view: { from: 18, to: 52 }, panes: ['volume', 'rsi'], reveal: { to: 52, perCandle: 0.09 },
      overlays: [{ type: 'level', at: 'về hỗ trợ', price: 110.2, role: 'support', label: 'HỖ TRỢ', from: 40, to: 52 }],
      claims: [{ kind: 'rsi', op: 'below', value: 50, i: 52 }],
      // RSI hiện ở ô dưới; nhãn không ghi số nên không cần khớp số trong lời
    },
    {
      id: 'ke-hoach', at: 'Kịch bản', headline: 'KỊCH BẢN MẪU', view: { from: 24, to: 52 }, panes: ['volume'],
      overlays: [
        { type: 'position', showPrices: false, showRR: false, at: 'vào ở', side: 'long', entry: 110.5, sl: 108.8, tp: 118.9, from: 44, to: 52 },
        { type: 'stat', at: 'rủi ro', label: 'Rủi ro mỗi lệnh', value: '1%', tone: 'warn' },
      ],
    },
    {
      id: 'luu-y', at: 'Ví dụ', headline: 'KHÔNG PHẢI LỜI KHUYÊN ĐẦU TƯ', view: { from: 0, to: 52 },
      overlays: [],
    },
  ],
};

export const SAMPLE_WORDS = estimateWords(SAMPLE_SCRIPT);
