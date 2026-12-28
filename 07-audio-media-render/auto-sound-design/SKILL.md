---
name: auto-sound-design
description: >-
  Tự động thiết kế âm thanh cho mọi video của dây chuyền: SFX gắn đúng sự kiện hình (đổi cảnh,
  thẻ bật, đóng dấu, gõ phím, tích xanh, outro), nhạc nền tự lặp + tự duck dưới giọng đọc,
  master -14 LUFS / True Peak ≤ -1.5 dBTP. Dùng cho mọi hướng edit có render, khi người dùng
  muốn "có SFX/nhạc tự động", "thêm âm thanh cho mượt", hoặc khách không gửi nhạc/SFX.
---

# Âm thanh tự động (`auto-sound-design`)

## 1. Nguồn âm thanh (luôn có, không cần mạng)
- `npm run sfx:synth` sinh bộ chuẩn vào `studio-library/sfx/` (whoosh, whoosh-soft, swipe, pop, bubble, click, type, tick, thud, impact, ding, riser) và `studio-library/bgm/bed-lofi-90bpm.wav` (lo-fi 90 BPM, vòng lặp 32s). Tự chạy khi thư mục còn trống.
- **Cần âm thanh không có trong bộ chuẩn** → `npm run sfx:find -- "<mô tả, nên tiếng Anh>" --out projects/<du-an>/03-audio-voice/sfx/<ten>.wav`: trùng tên bộ sẵn có thì dùng luôn; không thì **earshot** (MIT, 922 mẫu tạo bằng code, CPU, offline, ghim commit 613c867 ở `.tools/earshot-env`) tạo bản mới, kèm `.license.json`. Không có thì `--online` tìm **Openverse** (chỉ giấy phép cc0/by, mỗi file ghi giấy phép + dòng ghi công; API không khoá ~5 lượt/giờ) — `--take <số>` mới tải. Không lấy lại âm thanh đã có trong `uisfx-glass`/bộ chuẩn.
- Muốn SFX/nhạc "xịn" hơn: thả file cùng tên (`whoosh.wav`, `pop.wav`...) từ Pixabay/Freesound vào `studio-library/sfx/` (ghi đè bản sinh), nhạc vào `studio-library/bgm/`. Nhạc của khách đặt ở `00-intake/sound/` sẽ được ưu tiên.

## 2. Bản đồ SFX theo sự kiện hình (chuẩn chung mọi phong cách)
| Sự kiện hình | SFX | Âm lượng | Lệch thời gian |
|---|---|---|---|
| Mở video / hook | `impact` | 0.5 | +2 frame |
| Đổi cảnh | `whoosh` (cảnh nhanh) / `whoosh-soft` (cảnh chậm) | 0.3–0.45 | **sớm 3–4 frame** trước cắt |
| Thẻ/card bật ra (scale pop) | `pop` | 0.25–0.35 | đúng frame bắt đầu spring |
| Pill/huy hiệu nổi | `bubble` | 0.3 | đúng frame xuất hiện |
| Đóng dấu / nhấn mạnh mạnh | `thud` | 0.6–0.7 | +2 frame sau khi dấu chạm |
| Gạch chữ sai / quẹt highlight | `swipe` | 0.2–0.35 | lúc bắt đầu gạch |
| Đáp án đúng / dòng cuối checklist | `ding` | 0.28–0.32 | lúc hiện |
| Tích từng dòng | `tick` | 0.35 | mỗi dòng |
| Gõ lệnh terminal | `type`/`click` xen kẽ | 0.14–0.2 | mỗi 2 frame khi đang gõ |
| Trước outro / reveal | `riser` | 0.2–0.25 | kết thúc đúng lúc reveal |
| Nút follow/CTA | `pop` + `click` | 0.4–0.5 | lúc bấm |

Luật: không quá 1 SFX mạnh (thud/impact) trong 1 giây; cùng 1 SFX cách nhau ≥ 3 frame; SFX không được át lời (để ≤ 0.35 khi đang có lời, trừ thud).

## 3. Nhạc nền
- Không lời: 0.14–0.16; có lời: duck về 0.06–0.08 (sớm 0.15s trước lời, nhả sau 0.2s, ramp ~0.27s). Luôn trong khoảng **0.05–0.18**.
- Fade-in 0.6s đầu, fade-out 1.2s cuối. Không cắt nhạc giữa phách khi có thể (cắt theo `beat-sync-editing`).

## 4. Cách dây chuyền tự làm (không cần AI viết code âm thanh)
- **`editorial-mascot` (Remotion):** engine tự sinh cue từ dữ liệu cảnh (`autoSound.tsx`) + duck nhạc theo phụ đề; `pipe:run` tự chép SFX/BGM/voice vào `engine/public/` và điền `availableSfx`. Thêm SFX tay: `scenes[i].sfx: [{ atSec, name, volume }]`. Tắt: `audio.autoSfx: false`.
- **Footage / talking-head / fast-media (FFmpeg):** `mix-and-export.mjs` tự duck nhạc bằng `sidechaincompress` theo giọng, tự đặt `whoosh-soft` trước mỗi điểm cắt (`--auto-sfx-cuts`), nhận thêm cue tay qua `03-audio-voice/sfx-cues.json` (`[{ "atSec": 1.2, "file": "...wav", "volume": 0.4 }]`). Talking-head chi tiết hơn (hook weighting, onset) dùng skill `add-sfx`.
- **HyperFrames / anim-***: xuất `sfx-cues.json` theo bảng mục 2 từ timeline của skill đó, rồi để master trộn.

## 5. Master & QC
- `mix-and-export.mjs`: đo Integrated LUFS → bù gain tuyến tính → limiter (trần TP - 1 dB để chừa AAC overshoot) → đo lại & tinh chỉnh. Không dùng `atempo`, không nén gắt giọng.
- QC (`pipe:run --stage master`): đạt khi -16 ≤ LUFS ≤ -13 và True Peak ≤ -0.5 dBFS, `yuv420p`, `+faststart`.
