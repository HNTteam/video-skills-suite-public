# Nguồn tham khảo — skill `trading-chart` (suite 4.2.0 → 4.3.0)

**Không chép mã, chữ hay hình từ dự án nào bên dưới.** Toàn bộ engine (`tracks/01-remotion-social/src/templates/trading-chart/`)
được viết mới cho suite, dựa trên định nghĩa phổ biến của chỉ báo và mốc SMC, và trên một bản chart vẽ tay làm mẫu.
Vì không chép mã nên không kèm giấy phép/NOTICE của bên thứ ba. Danh sách để biết đã xem những gì (tra ngày 24/12/2026, commit ghim):

| Dự án | Giấy phép | Commit đã xem | Đã dùng gì |
|---|---|---|---|
| theodorcont-art/trading-reels | GPL-3.0 | `48a2960` | Chỉ ý tưởng chung, viết lại bằng lời của suite: chữ bám từ trong lời thay cho mốc giây, mỗi ý một thứ mới, mỗi cảnh một biểu đồ, ít chữ có cỡ tối thiểu, số trên màn = số trong lời, kiểm tra dữ liệu có thật sự cho thấy điều kịch bản nói. **Không chép, không chuyển mã/chữ** (GPL không hợp với bản portable được chia sẻ). Là công cụ riêng (plugin Claude Code), **không cài** — ai muốn dùng thì tự cài ngoài suite. |
| joshyattridge/smart-money-concepts | MIT | `1b62fd6` | Đối chiếu khái niệm swing, BOS/CHoCH, FVG, order block, thanh khoản. Mã TypeScript `lib/smc.ts` tự viết, quy tắc có thể khác thư viện này. |
| ke11/longbridge-remotion-charts | MIT | `0725d86` | Đối chiếu cách dựng biểu đồ đường động trong Remotion. Không dùng tài khoản môi giới, không chép mã. |
| tradingview/lightweight-charts | Apache-2.0 | `f095ffc` | Đối chiếu cách trình bày volume profile, trendline, hộp vùng giá. Engine vẽ bằng SVG riêng để khung hình luôn giống nhau. |
| npm `trading-signals` | MIT | 8.4.1 | Không dùng: RSI/MACD/EMA/ATR tự viết (ít mã hơn thêm phụ thuộc). |

Kiểm tra đúng: RSI khớp ví dụ Wilder quen thuộc (44,34 … → 70,46; bảng in sẵn làm tròn giữa chừng ghi 70,53) — xem `scripts/tests/trading-chart.test.mjs`.

Đã bỏ qua: jayadevrana/remotion-trading-documentary-studio (dựa vào dịch vụ trả phí, không có mã nến),
NnamdiCode/trading-reel2 và michaelonchainx/replayedtrade (không thấy file giấy phép).

## Thêm ở suite 4.3.0 (tra 24/12/2026)

| Thành phần | Giấy phép | Phiên bản / commit | Dùng thế nào |
|---|---|---|---|
| Be Vietnam Pro (Bold/ExtraBold/Black) | SIL OFL 1.1 (`fonts/OFL.txt`) | bản đã có trong suite | Kèm font trong engine (`fonts/`) + bảng độ rộng ký tự tự sinh (`lib/fontMetrics.ts`, `scripts/trading-font-metrics.mjs`) để đo chữ. |
| romainsimon/uisfx — gói "glass" | Âm thanh CC0 1.0, mã MIT | `9950fe6` | 7 file mp3 chép nguyên vào `studio-library/sfx/uisfx-glass/` kèm `LICENSE-AUDIO.txt` + `NGUON.md`. Không dùng mã. |
| Nhạc nền `bed-chart-pulse-100bpm.wav` | Tự sinh bằng `scripts/sfx-synth.mjs` | — | Không có nguồn ngoài. |

Bộ đọc số tiếng Việt (`lib/vnum.ts`) tự viết, không dựa trên thư viện nào.
