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
- **Cần âm thanh không có trong bộ chuẩn** → `npm run -s sfx:find -- "<1–3 từ tiếng Anh>" --pick --out studio-library/sfx/cartoon/<ten>.mp3`: có trong kho thì dùng luôn, thiếu thì tìm Freesound (cần `FREESOUND_API_KEY`) rồi Openverse, tự chọn một tiếng hợp tên, ngắn, CC0/CC BY, bỏ file câm, ghi `.license.json` và in đúng một dòng. Thêm `--online` để bỏ qua kho, `--max-sec 3` cho tiếng nhấn ngắn. Muốn tự chọn: `--online` để xem danh sách rồi `--online --take N --out …`. Không mạng: bỏ `--pick` để tạo bằng **earshot** (MIT).
- **Dùng có chừng mực:** tìm trong kho trước, mỗi nhu cầu gọi mạng tối đa hai lần, nghe lại rồi mới gắn. Tiếng tải về đặt ở `sfx/cartoon/` để tập sau dùng lại, khỏi tìm lần nữa. Kết quả có chữ "PHẢI GHI CÔNG" thì đưa tên tác giả vào phần bàn giao.
- **Nhạc nền động theo kịch bản & Vibe (không bó cứng 5 mood mặc định)**:
  - Bộ Content ghi gợi ý nhạc ở cuối trường `delivery` của từng đoạn: `; nhạc: <cụm ngắn>` và `; ngắt nhạc trước: "<từ>"`. Đây không phải thẻ đọc, không đưa vào `voice_text`.
  - **Hướng `cartoon-edutainment`:** chép cụm nhạc vào `scene.bgmVibe` ở những cảnh đổi không khí (2–4 lần mỗi tập, cảnh để trống giữ nhạc đang chạy); chỗ ngắt nhạc thành `punchlineDipSec`. Rồi chạy `npm run bgm:gen -- --project <tập> --apply --free` **trước Cổng 2**, vì lệnh ghi vào bảng cảnh. Các cảnh liền nhau cùng bài được nối thành một khối, bài khác nhau đan chéo 12 khung.
  - **Hướng khác:** mỗi tập một bài: `npm run bgm:gen -- --vibe "<mô tả>" --free --out projects/<tập>/03-audio-voice/bgm.mp3`, chạy trước khi dựng.
  - Cụm nhạc nên có một từ lệnh hiểu được: mộc mạc, căng thẳng, dí dỏm, công nghệ, giải thích, ấm áp, bí ẩn, kịch tính, buồn, tươi sáng. Cụm lạ thì tìm thường không ra.
  - Nghe lại bài đã tải trước khi dùng. Nhạc giấy phép CC BY phải ghi công tác giả khi đăng, lấy thông tin ở `<file>.license.json`.
  - *(Nếu có Gemini API bản trả phí, bỏ `--free` để sinh nhạc mới bằng Lyria 4.)*
- **Kho VFX Overlay (MP4 screen/multiply, WebM alpha, Lottie)**: `npm run vfx:find -- list` xem kho; thiếu thì `npm run -s vfx:find -- "smoke black background" --pick` (cần `PIXABAY_API_KEY`): tải thử vài clip, đo nền, chỉ giữ clip nền tối ghép được kiểu `screen` → lưu vào `studio-library/vfx/overlays/`. Clip Pixabay là MP4, không có nền trong. Lottie `.json` để ở `lottie/`, hướng hoạt hình 2D dùng được ngay. Mỗi tập 2–4 chỗ, không che mặt và phụ đề, `sync-public.mjs` tự đồng bộ sang `public/vfx/`.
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
- **`cartoon-edutainment` (Remotion):** nhạc giữ một mức suốt tập, engine không tự hạ dưới lời, nên đặt `bgmVolume: 0.07`. SFX tự động khi `autoSfx: true`; thêm tay bằng `scenes[i].sfxCues: [{ "atSec", "file", "volume" }]`, `file` tính từ `public/`. Tiếng thật trong `sfx/cartoon/` được tự đưa về cùng độ lớn và cắt khoảng lặng đầu khi đồng bộ.
- **Footage / talking-head / fast-media (FFmpeg):** `mix-and-export.mjs` tự duck nhạc bằng `sidechaincompress` theo giọng, tự đặt `whoosh-soft` trước mỗi điểm cắt (`--auto-sfx-cuts`), nhận thêm cue tay qua `03-audio-voice/sfx-cues.json` (`[{ "atSec": 1.2, "file": "...wav", "volume": 0.4 }]`). Lệnh giọng ghi ra file trùng tên nhưng chỉ có `giay` và `moTa`; phải tìm tiếng rồi đổi sang ba trường trên, cue thiếu `file` sẽ bị bỏ qua. Talking-head chi tiết hơn (hook weighting, onset) dùng skill `add-sfx`.
- **HyperFrames / anim-***: xuất `sfx-cues.json` theo bảng mục 2 từ timeline của skill đó, rồi để master trộn.

## 5. Master & QC
- `mix-and-export.mjs`: đo Integrated LUFS → bù gain tuyến tính → limiter (trần TP - 1 dB để chừa AAC overshoot) → đo lại & tinh chỉnh. Không dùng `atempo`, không nén gắt giọng.
- QC (`pipe:run --stage master`): đạt khi -16 ≤ LUFS ≤ -13 và True Peak ≤ -0.5 dBFS, `yuv420p`, `+faststart`.
