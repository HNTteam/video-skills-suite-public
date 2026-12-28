---
name: trading-chart
description: "Dựng video giải thích biểu đồ giao dịch (Trading Chart: nến, chứng khoán, crypto, forex) bằng Remotion: nến mọc từng cây, volume, volume profile POC/VAH/VAL, hỗ trợ/kháng cự, vùng, trendline, kênh giá, MA/EMA, RSI, MACD, swing/BOS/CHoCH/FVG/order block/thanh khoản, hộp lệnh Entry/SL/TP, nhãn giá, mũi tên, chú thích, camera lướt/zoom theo khoảng nến, biểu đồ đường so sánh. Chữ bám đúng cụm từ trong lời đọc, khung người nói thật ở góc, bộ kiểm tra số liệu và lời hứa lãi. Khung 9:16, 1:1, 16:9; nền tối/sáng. Dùng khi người dùng nói phong cách Trading Chart, biểu đồ nến, phân tích kỹ thuật, candlestick, stock/crypto chart."
---

# Video biểu đồ giao dịch (`trading-chart`)

Engine: `tracks/01-remotion-social/src/templates/trading-chart/` — Composition **`TradingChartReel`** (30 fps, kích thước theo `format`, độ dài theo lời đọc).
Mọi hình vẽ bằng code (SVG), chuyển động tính theo khung hình → render lại ra y hệt. Không emoji, phông có dấu tiếng Việt.

**Luật vàng:** AI chỉ viết **một file dữ liệu tập** `01-research-style/trading-episode.json`. Không sửa engine cho từng tập.

## 1. Quy trình 1 tập
```bash
npm run pipe:new -- --name ten-tap --track trading-chart --title "Tiêu đề"
npm run trading:new -- --project ten-tap        # tập mẫu + voice-script.txt mẫu
# (1) viết voice-script.txt (mỗi câu 1 dòng) → (2) giọng: thu thật / vieneu-tts-voice / tiếng của clip người nói
npm run pipe:align -- --project ten-tap        # faster-whisper → 03-audio-voice/words.json
# (3) viết trading-episode.json: mỗi cảnh + lớp phủ gọi tên CỤM TỪ trong kịch bản
npm run trading:check -- --episode projects/ten-tap/01-research-style/trading-episode.json --words projects/ten-tap/03-audio-voice/words.json --script projects/ten-tap/01-research-style/voice-script.txt
npm run pipe:run -- --project ten-tap --stage render,demo   # tự chạy trading:build (kiểm tra) rồi render
# (5) hỏi duyệt demo bằng nút → pipe:approve → pipe:run --stage master,deliver
```
Xem nhanh 1 khung: `npm run trading:render -- --project ten-tap --still 6.5 [--format 1:1]`.
Chưa có giọng → mốc **ước lượng** từ kịch bản (chỉ để duyệt hình, có cảnh báo).

**Giọng nghe nhầm thuật ngữ** (EMA, RSI, FVG...): `trading:build` căn chữ của `voice-script.txt` lên thời gian của giọng
(giữ chữ kịch bản, lấy giờ của giọng). Khớp < 60 % chữ → dừng (giọng không đọc đúng kịch bản). TTS hay đọc sai từ viết tắt:
viết kịch bản đọc bằng tiếng Việt ("đường trung bình hai mươi") còn nhãn trên biểu đồ vẫn ghi `EMA 20`.

## 2. Nguyên tắc biên tập (tự viết cho suite)
1. **Bám lời, không bám giây:** mọi thứ hiện lên đúng lúc người nói nhắc tới (`at: "phá đỉnh"`). Đổi giọng → tự khớp lại.
2. **Mỗi ý một thứ mới:** không cho 2 thứ có chữ bật cùng lúc (< 0,5 s → cảnh báo).
3. **Mỗi cảnh một biểu đồ**, camera lướt/zoom tới đúng khoảng nến đang nói (`view`).
4. **Ít chữ, chữ to:** tối đa 4 cụm chữ cùng lúc (kể cả tiêu đề cảnh), cỡ tối thiểu 30 px ở khung 1080.
5. **Số trên màn = số trong lời:** "giảm 20%" trên màn thì lời phải nói hai mươi phần trăm.
6. **Dữ liệu phải cho thấy điều kịch bản nói:** khai `claims` — bộ kiểm tra đo trên dữ liệu thật/minh hoạ.
7. **Không hứa lãi, không nêu tỷ lệ thắng**, kết bằng câu "không phải lời khuyên đầu tư" khi nói về kịch bản lệnh.

## 3. Dữ liệu
| `data.source` | Dùng khi | Bắt buộc |
|---|---|---|
| `csv` + `file` | có file giá thật (cột time/open/high/low/close/volume hoặc Ngày/Mở cửa/Cao nhất/Thấp nhất/Đóng cửa/Khối lượng, dấu `,` `;` tab, số `1.234,5`) | `sourceNote` (nguồn + ngày lấy) |
| `json` + `candles` | mảng `[t,o,h,l,c,v]` hoặc `{open,high,...}` | `sourceNote` |
| `illustrative` + `pattern` | minh hoạ một mẫu hình | tự in **"Minh họa — không phải giá thực"** (không tắt được) |

`pattern`: danh sách đoạn `{kind: up|down|range|spike-up|spike-down|pullback-up|pullback-down, bars, move (%), vol (%)}` + `seed`.
Cùng seed → cùng nến. Đổi seed tới khi hình đúng ý, rồi để bộ kiểm tra xác nhận `claims`.

## 4. File tập `trading-episode.json`
```json
{
  "format": "9:16", "theme": "dark", "title": "Đọc biểu đồ nến",
  "data": { "source": "illustrative", "seed": 7, "symbol": "MẪU/USD", "timeframe": "H4", "pattern": [{ "kind": "up", "bars": 22, "move": 12 }] },
  "startVisible": 0,
  "corner": { "video": "02-assets/nguoi-noi.mp4", "muted": true, "offsetSec": 0 },
  "scenes": [
    { "id": "xu-huong", "at": { "sec": 0 }, "headline": "ĐỈNH SAU CAO HƠN", "view": { "from": 0, "to": 34 },
      "reveal": { "to": 22, "perCandle": 0.07 }, "panes": ["volume"],
      "overlays": [{ "type": "callout", "at": "đỉnh sau", "text": "ĐỈNH CAO DẦN", "target": { "i": 21, "at": "high" }, "tone": "up" }],
      "claims": [{ "kind": "trend", "dir": "up", "from": 0, "to": 21 }] }
  ]
}
```
- `at` / `until`: cụm từ trong lời (`"phá đỉnh"`), hoặc `{ "phrase": "phá đỉnh", "occurrence": 2, "edge": "end", "offset": 0.2 }`, hoặc `{ "sec": 3.5 }`. Lớp phủ mặc định tắt khi hết cảnh.
- Cảnh: `view` (khoảng nến, camera chuyển mượt 0,8 s), `reveal` (nến mọc dần tới chỉ số `to`), `panes` (`volume`, `rsi`, `macd`), `chart: "line"` (dùng `lines` của tập), `headline`.
- Chỉ số nến bắt đầu từ 0. Điểm `{ "i": 21, "at": "high" | "low" | "close" | "open" }` hoặc `{ "i": 21, "price": 112.5 }`.
- Số tự sinh trên hình phải được đọc: giá VÀO/SL/TP (`position.showPrices:false` để ẩn), R:R (`showRR:false`), giá trị RSI ở ô chỉ báo
  (`paneValues:false` của tập), giá cuối đường (`lines.endValues:false`). Bộ kiểm tra cảnh báo (`autoNumbers: "warn" | "error" | "off"`).
- 9:16: ô dưới biểu đồ tự dùng cho số liệu (`stat`) → RSI/MACD → khối lượng; `scene.lower: "none"` để bỏ.
- Âm thanh (`sound`, mặc định bật): SFX theo sự kiện (đổi cảnh, chữ bật, kẻ mức, đánh dấu, lệnh, cảnh cuối; ≥ 0,35 s một tiếng, tối đa
  ~1 tiếng/0,9 s) từ `studio-library/sfx/uisfx-glass` (CC0); thiếu thì dùng SFX tự sinh. Nhạc nền: `03-audio-voice/bgm.(wav|mp3)` nếu có,
  không thì `bed-chart-pulse-100bpm.wav` tự sinh (không bản quyền), 0,14 khi nghỉ, 0,05 dưới lời.
  `{ "sfx": false, "bgm": false, "bgmVolume": 0.14, "duckVolume": 0.05, "sfxVolume": 1 }`.

### Lớp phủ (`overlays[].type`)
| type | trường chính | vẽ |
|---|---|---|
| `ma` | `period`, `kind: ema/sma`, `label` | đường trung bình vẽ dần |
| `level` | `price`, `role: support/resistance/neutral`, `label`, `from/to` | đường ngang nét đứt + nhãn giá trên trục |
| `zone` | `top`, `bottom`, `from/to`, `label`, `tone` | vùng tô mờ |
| `trendline` / `channel` | `a`, `b`, `extend`, `offset` (kênh) | đường xu hướng / kênh giá vẽ dần |
| `volumeProfile` | `from`, `to`, `rows`, `showLevels` | thanh khối lượng theo giá, POC/VAH/VAL (VA 70 %) |
| `smc` | `marks: swings,bos,choch,fvg,ob,liquidity`, `from/to`, `swingLen` | đánh dấu tự tính từ dữ liệu |
| `position` | `side: long/short`, `entry`, `sl`, `tp`, `from`, `to` | hộp lệnh xanh/đỏ, nhãn VÀO/SL/TP, R:R |
| `priceTag` | `i` hoặc `price`, `label` | nhãn giá trên trục + đường chấm |
| `callout` | `text`, `target`, `side`, `tone` | hộp chữ có dây chỉ vào nến |
| `arrow` | `from`, `to`, `dashed` | mũi tên vẽ dần |
| `marker` | `target`, `shape: circle/buy/sell`, `text` | vòng tròn / tam giác MUA-BÁN |
| `stat` | `label`, `value` | ô số liệu ngoài biểu đồ |

`tone`: `up` `down` `accent` `info` `neutral` `warn`.

### Định nghĩa đánh dấu (tự viết, theo định nghĩa phổ biến)
- **Swing high/low:** high (low) cao (thấp) hơn hẳn `swingLen` nến mỗi bên (mặc định 3).
- **BOS / CHoCH:** giá **đóng cửa** vượt swing gần nhất chưa bị phá; cùng chiều xu hướng = BOS, đổi chiều lần đầu = CHoCH.
- **FVG:** 3 nến, low nến 3 > high nến 1 (tăng) hoặc ngược lại; bỏ gap < 30 % biên độ nến trung bình; tắt khi bị lấp.
- **Order block:** nến ngược màu cuối cùng trước cú phá cấu trúc; tắt khi giá quay lại chạm.
- **Thanh khoản (EQH/EQL):** hai swing chênh ≤ 0,25 %, giữa chúng không có nến vượt; đánh dấu khi bị quét.
- **RSI 14** kiểu Wilder, **MACD 12 26 9**, **EMA** khởi tạo bằng SMA, **ATR** Wilder.

### `claims` (bộ kiểm tra đo trên dữ liệu)
`trend {dir: up/down/range, from, to}` (độ dốc ≥ 2 ATR) · `breakout {dir, level, i}` (nến i đóng cửa qua mức, 5 nến trước chưa qua) ·
`rsi {op: above/below, value, i}` · `ma {op, period, i, ma}` · `higher-highs` / `lower-lows {from, to}`.
`level` có `role: support/resistance` tự được kiểm: ≥ 2 lần chạm, ≤ 15 % nến đóng cửa xuyên qua.

## 5. Người nói ở góc
- Clip **quay thật** của người nói (đã đồng ý), đặt trong khung tròn góc dưới (`corner.position: br | bl`).
- `muted: true` (mặc định) khi giọng là file riêng; `muted: false` khi dùng luôn tiếng của clip (khi đó bỏ `voice`).
  Clip phải nói đúng lời đọc — **không sửa miệng/ghép mặt bằng AI trên mặt người thật.** Cần nhân vật vẽ thì dùng hướng mascot.
- Chữ/ô số liệu không được đè khung góc và vùng phụ đề (bộ kiểm tra chặn).

## 6. Bộ kiểm tra (`npm run trading:check`, tự chạy trong `trading:build` và `pipe:run --stage render`)
Lỗi (chặn render): thiếu cụm từ · chỉ số nến ngoài dữ liệu · cảnh sai thứ tự · > 4 cụm chữ cùng lúc · cỡ chữ < tối thiểu ·
chữ đè phụ đề / khung góc · chữ không vừa khung (đo bằng bảng độ rộng font Be Vietnam Pro thật) · số trên màn không có trong lời · `claims` sai với dữ liệu · lệnh sai thứ tự SL/Entry/TP ·
tắt nhãn minh hoạ · dữ liệu thật thiếu nguồn · lời/chữ hứa lãi, tỷ lệ thắng, "không rủi ro".
Cảnh báo: 2 thứ bật cùng lúc · chữ chồng chữ · số tự sinh (giá lệnh, R:R, RSI) chưa được đọc.
Số đọc được hiểu: "hai mốt", "một trăm linh năm", "phẩy", "rưỡi", "gấp đôi/gấp rưỡi", "một nửa", "một phần ba", "X phần trăm", nghìn/triệu/tỷ;
số trên màn khớp lời sau khi làm tròn theo số chữ số thập phân hiển thị.
Giới hạn chỉnh được: `limits: { maxTexts, minFont }` (không nên nới).

## 7. Khung hình
| format | kích thước | bố cục |
|---|---|---|
| `9:16` | 1080×1920 | tiêu đề trên · biểu đồ giữa · ô dưới (số liệu / RSI / khối lượng) · phụ đề + người nói góc phải đáy |
| `1:1` | 1080×1080 | biểu đồ trên · hàng số liệu · phụ đề trái dưới · người nói góc phải dưới |
| `16:9` | 1920×1080 | biểu đồ trái · người nói + số liệu cột phải · phụ đề dưới biểu đồ |

## 8. Hạn chế (nói thật)
- Không phải nền tảng biểu đồ: không tự tải giá từ sàn, không tính phiên/giờ giao dịch, trục thời gian không ghi ngày.
- Đánh dấu SMC là định nghĩa đơn giản, có thể khác chỉ báo trên TradingView của người xem.
- Độ rộng chữ đo theo bảng font thật nhưng không tính kerning → sai số vài %; vẫn phải xem khung hình. Ký tự ngoài font (mũi tên) tính gần đúng.
- Bộ đọc số không hiểu cách nói vòng ("chưa tới một nửa", "gần gấp ba") — khi đó dùng số chính xác hoặc ẩn số.
- Nhạc nền tự sinh đơn giản (pad + pluck 100 BPM) — đủ làm nền, không thay được nhạc thật có giấy phép.

Nguồn tham khảo và giấy phép: `references/NGUON-THAM-KHAO.md`.
