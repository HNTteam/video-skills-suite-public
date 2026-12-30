---
name: video-pipeline-router
description: >-
  Bộ điều phối trung tâm của dây chuyền dựng video 8 công đoạn (15 bộ phận, ~100 skill, 11 hướng edit).
  Luôn kích hoạt ĐẦU TIÊN khi nhận mọi việc video: edit/dựng, clone theo video gốc, mascot/hoạt hình,
  talking-head, sub karaoke, SFX/nhạc, HyperFrames, 3D, nghiên cứu kịch bản YouTube — để chọn đúng
  hướng edit + phong cách và chỉ nạp đúng skill cần thiết; phong cách chưa có → skill-hunter tìm trên GitHub;
  mọi feedback → feedback-learning tự học; giao tiếp bằng Tiếng Việt.
---

# Bộ Điều Phối Dây Chuyền Dựng Video (`video-pipeline-router`)

Đọc kèm: `SYSTEM_GUIDE_VI.md` (vai trò 15 bộ phận) và `MASTER_PROMPT_VI.md` (quy trình 5 bước). **Không nạp cùng lúc ~100 skill** — chỉ nạp `tracks.<huong>.skills` trong `pipeline.config.json`.

```text
[0] 00-intake        Kiểm kê 8 đầu vào → Chế độ A (đủ) / B (thiếu, tự sáng tạo bù)
[1] 01-research-style Học video gốc (library:learn → clone.json) + rea-video + kịch bản/episode.json
[2] 02-assets        SVGO + Satori, font/SFX/BGM bù từ studio-library
[3] 03-audio-voice   1 giọng cố định → faster-whisper → sceneBounds (pipe:align)
[4] 04-build-render  Engine có sẵn của hướng edit (chỉ thay dữ liệu, < 400 dòng)
[5] 05-client-demo   demo-vN.mp4 (watermark+timecode) + storyboard + so sánh với gốc (nhịp + chuyển động ms) → nút duyệt
[6] 06-master-qa     (chỉ khi APPROVED) -14 LUFS, TP ≤ -0.5, yuv420p, faststart
[7] 07-delivery      → Nghiệm thu/
```

## Bước 0 — Đọc bài học cũ (bắt buộc, skill `feedback-learning`)
Trước khi chọn hướng: đọc `studio-library/LESSONS.md` + `references/lessons.md` của các skill sẽ dùng. Mục `[BẮT BUỘC]` là luật cứng, ưu tiên hơn mặc định của skill.

## Bước 1 — Nhận diện yêu cầu → chọn hướng edit + skill bổ trợ bắt buộc

| Người dùng nói / gửi | Hướng (`--track`) | Skill bổ trợ BẮT BUỘC đọc thêm |
|---|---|---|
| "làm giống video này", "clone", "remake", gửi link/file mẫu | `reference-remake` (hoặc hướng của phong cách gốc) | `reference-clone`, `rea-video`, `reanimate` (đo chuyển động) |
| "clone đúng hiệu ứng/animation này" từ một trang web, Lottie, GIF UI (từng phần tử) | hướng đang làm | `npm run web:capture` / `web:easing` (bọc `reanimate`, chạy được trên Windows; chưa cài → hỏi người dùng rồi `node install.mjs --with-web-capture`, ~250 MB) |
| **Hoạt hình kể chuyện** kiểu hai nhân vật đối thoại, mascot **Na & Mít**, đối thoại 2 nhân vật có nhép miệng (9:16 mặc định, 16:9 YouTube) | `cartoon-edutainment` | `cartoon-edutainment` (+ `rhubarb-lipsync-2d`, `cutout-rig-2d`) |
| Có **mascot/nhân vật** (không phải Na & Mít), mẹo AI/kiến thức 30–60s không lộ mặt, nền giấy | `editorial-mascot` | `editorial-mascot-reel` (+ `11-viral-blueprints/editorial-mascot-reel/references/mascot-animation.md`) |
| **Phong cách Trading Chart**: biểu đồ nến, chứng khoán, crypto, forex, phân tích kỹ thuật (hỗ trợ/kháng cự, volume profile, RSI/MACD, SMC), người nói thật ở góc | `trading-chart` | `trading-chart` (chữ bám cụm từ trong lời, `trading:check` trước khi render; mặt thật chỉ từ clip quay sẵn, không sửa miệng bằng AI) |
| Video người nói thô, cắt ậm ừ, sub karaoke, zoom mặt | `talking-head-vi` | `cut-silence` → `auto-subtitle` → `face-zoom-highlight` → `add-sfx` |
| Blueprint "N mẹo AI", listicle khung tròn | `talking-head-vi` | `ai-tips-talking-head` / `ai-listicle-talking-head` / `ai-tips-remotion` |
| Đọc bình luận trên gameplay / nấu ăn | `remotion-social` | `short-` / `long-comments-over-gameplay`, `comments-over-cooking-broll` |
| Reels hoạt hình thuần code (Kurzgesagt, Vox, Sims, PS2, stick-figure...) | `code-reel-animations` | đúng 1 skill `anim-*` |
| YouTube dài từ voiceover theo design system, màn hình GitHub/Terminal/Web có con trỏ | `youtube-hyperframes` | `ytb-kit-*`, `ytb-script` |
| Shorts/Promo/UI demo/kinetic typography bằng React | `remotion-social` | `remotion-*`, `caption-animation` |
| Video giảm giá/flash sale, lower-third, biểu đồ động, đếm ngược, audiogram, chat tin nhắn, intro/outro, testimonial, logo reveal | `remotion-social` | `remotion-motion-recipes` (đúng 1 công thức) |
| Reel ưu đãi 15 s từ JSON (câu mở, 3 lợi ích, giá cũ/mới VNĐ, kêu gọi + hạn) | `remotion-social` | `reel-uu-dai-15s` (`npm run render:offer`) |
| Thẻ chữ/motion graphic dựng sẵn (split-flap, neon, glitch, typewriter, ticker…), lớp trong suốt | hướng đang làm | `motion-styles-20` |
| Vẽ ranh / chia lô đất lên ảnh hoặc video flycam, nhãn diện tích/giá, mốc khoảng cách | `remotion-social` | `ve-lo-dat-flycam` (`npm run render:plot`) |
| Clone giọng của tôi / đọc kịch bản bằng giọng tôi (trước khi dựng) | hướng đang làm | `vieneu-tts-voice` → Mục 0 `MASTER_PROMPT_VI.md` (`clone-voice.py`, chờ người dùng duyệt giọng) |
| Giải thích kỹ thuật, sơ đồ, thuật toán | `motion-canvas-tech` | `motion-canvas-engine` |
| 3D product reveal, vật lý, bloom | `3d-cinematic` | `three-r3f-scene`, `r3f-physics-postprocessing` |
| Cắt ghép footage có sẵn, đổi tỉ lệ, trộn nhạc | `fast-media` | `beat-sync-editing`, `match-cut`, `cut-on-action` |
| Video mẫu có **phong cách chưa có** trong bảng trên (anime, claymation, màu nước, glitch...) | hướng gần nhất | `skill-hunter`: `skills:hunt` → ĐÃ CÓ thì dùng luôn / CHƯA CÓ → nút chọn ứng viên GitHub → người dùng xác nhận → `skills:adopt` |

**Mọi hướng có render đều đọc thêm `auto-sound-design`** (SFX theo sự kiện hình + nhạc duck + master -14 LUFS) và tuân `video-delivery-specs`.

Phong cách → hướng → engine → preset chuyển động/SFX: xem `styleMatrix` trong `pipeline.config.json`.

## Bước 2 — Hỏi bằng nút click (`ask_question` / `AskUserQuestion`), đề xuất đặt đầu
Tối đa 2–4 câu/bảng, mỗi câu 1 dòng. Ví dụ sau `pipe:intake`:
1. Hướng edit: `<hướng đề xuất> (Đề xuất)` | 2–3 hướng gần nhất
2. Tỉ lệ: `9:16 (Đề xuất)` | `16:9`
3. Thiếu nguyên liệu: `Tự sáng tạo + lấy bù studio-library (Đề xuất)` | `Dừng để tôi bổ sung`
4. (có video gốc) Mức giống gốc: `Giống nhịp + bố cục, nội dung mới (Đề xuất)` | `Gần như y hệt, đổi thương hiệu` | `Chỉ lấy cảm hứng`

## Bước 3 — Lệnh dây chuyền
```bash
npm run pipe:new     -- --name <du-an> --track <huong> --title "<tieu-de>" [--ref <video-goc.mp4>]
npm run pipe:intake  -- --project <du-an>          # quét 8 đầu vào; có video gốc → tự library:learn vào <du-an>-ref
npm run pipe:align   -- --project <du-an>          # faster-whisper → sceneBounds → 04-build-render/props.json
npm run pipe:run     -- --project <du-an> --stage all   # assets → audio → render → demo (dừng chờ duyệt)
npm run pipe:revise  -- --project <du-an> --note "[00:12] ...; [01:05] ..."   # khách SỬA → tự học (feedback-learning) → dựng v(N+1)
npm run pipe:approve -- --project <du-an> --learn-rule "<bài học>"
npm run pipe:run     -- --project <du-an> --stage master,deliver
npm run library:learn   -- --video <goc.mp4> --style <ma-moi>      # học DNA (không ghi đè phong cách khác)
npm run library:compare -- --ref <goc.mp4> --video <demo.mp4>      # so nhịp + contact-sheet
npm run library:motion  -- --ref <goc.mp4> --video <demo.mp4>      # so chuyển động khung-theo-khung + từng VÙNG nhỏ + easing (≤ 80 ms; pipe:demo tự chạy)
npm run library:motion  -- --ref <goc.mp4> --easing-only            # đọc easing từng chuyển động của gốc → gợi ý Remotion interpolate/spring
npm run web:capture     -- ...  /  web:compare / web:easing          # quay trang web (reanimate) — số easing chính xác từ CSS
npm run sfx:synth                                                   # bộ SFX/BGM dự phòng không bản quyền
npm run skills:hunt  -- --project <du-an> --style "<phong cách>"     # đã có → dùng; chưa có → ứng viên GitHub
npm run skills:adopt -- --repo <o/r> --path <dir> --style-id <ma> --track <huong> --confirmed   # CHỈ sau khi người dùng chọn
npm run feedback     -- --project <du-an> --note "[00:12] ..."        # ghi bài học lẻ
npm run pipe:edit  -- --project <du-an>                             # SAU demo: mở Xưởng Dựng chỉnh tay (pipe:demo đã tự chuẩn bị timeline)
npm run editor:cli -- show|validate|apply --project <du-an> [--ops ops.json]   # agent sửa CÙNG timeline đang mở
```

## Luật vận hành
- Tiếng Việt thống nhất trong kế hoạch/báo cáo (giữ nguyên tên lệnh, file, thuật ngữ).
- 5 Luật Vàng (chi tiết `editor-workflow-intake-review`): đọc `BRAND_SYSTEM.md` · giải phẫu mẫu 4 lớp · 1 giọng cố định + sceneBounds (cấm `atempo`) · ≤ 6–10 chữ lớn/khung, cấm emoji rẻ tiền · AI chỉ viết dữ liệu < 400 dòng, việc nặng chạy Node.js/FFmpeg, không đổ log dài vào chat.
- Chuyển động phải mượt: mọi xuất hiện/biến mất dùng spring hoặc easing (không nhảy cóc), đổi cảnh có chuyển tiếp ≥ 6 frame, mascot luôn có idle (thở/chớp mắt) và đổi pose bằng nội suy.
- Không bàn giao khi chưa `APPROVED` và chưa qua QC (`yuv420p`, `+faststart`, -16..-13 LUFS, TP ≤ -0.5 dBFS).
- Skill cộng đồng (`15-community-styles/`) chỉ là tài liệu phong cách: thực thi bằng engine có sẵn, không chạy file bị cách ly.
- Sau MỌI feedback: ghi bằng `pipe:revise`/`feedback` TRƯỚC khi sửa, rồi mới dựng lại.
- Có video gốc: đọc `05-client-demo/motion-vs-ref-vN/report.md` trước khi gửi khách; lệch > 80 ms → sửa đoạn lệch nhất, dựng lại, so lại (tối đa 5 vòng), không tự nới ngưỡng. Không cài `--with-web-capture` / `--with-anim-kit` khi người dùng chưa đồng ý. `pipe:align` mặc định whisper `small`; bản clone/bản cuối dùng `--model medium`. Skill `anim-*` trên Windows: gọi `python` thay cho `python3`.
- Sau mỗi demo đưa 2 nút: **Duyệt luôn** | **Mở trình edit để chỉnh** (skill `editor-studio`, `pipe:edit`). Xưởng Dựng chỉ để chỉnh bản đã dựng, không dựng từ đầu. Người dùng bấm "Xuất hoàn thiện" = duyệt bản đã chỉnh (agent không bấm thay). Khi đang mở Xưởng Dựng: agent chỉ sửa bằng `editor:cli apply` (validate trước). Chat dựng lại sau chỉnh tay → báo danh sách chỉnh tay không mang sang được. **Tách lớp được (v3.2):** `editorial-mascot` · `remotion-social` (mẫu MainVideo: nền + chữ sửa được + lớp âm thanh master) · `talking-head-vi` (đoạn cắt thật trên footage gốc, zoom = keyframe, sub/SFX gắn đoạn — cần file kế hoạch JSON trong `04-build-render/talking-head/`, xem `editor-studio`); hướng khác / MainVideo đã viết riêng → 1 clip ĐÃ GỘP (giao diện ghi lý do).
- Tự cập nhật skill từ GitHub: `pipe:new`/`pipe:run` tự gọi `skills:auto` (cooldown 60 phút, `--offline` để tắt).
