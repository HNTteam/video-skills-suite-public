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

Đang làm dở một dự án thì không cần đọc file này: `npm run -s pipe:next -- --project <du-an>` in đúng bước, bài học và file cần đọc.
Dùng bảng dưới để chọn hướng cho dự án mới, rồi chỉ mở skill của hướng đó (`tracks.<huong>.skills` trong `pipeline.config.json`). Lệnh đầy đủ và luật vận hành: [references/lenh-va-luat.md](references/lenh-va-luat.md), chỉ mở khi cần tra một lệnh lạ.

## Bước 1 — Nhận diện yêu cầu → chọn hướng edit + skill bổ trợ bắt buộc

**Tìm trước, nghĩ sau.** Gói Content có `edit_style` thì dùng đúng phong cách đó. Chưa có thì chạy `npm run -s style:find -- "<mô tả>"`: lệnh trả hướng, skill, mức LÀM ĐƯỢC NGAY / CẦN BỔ SUNG / CHƯA CÓ, luật viết và việc không làm được. CHƯA CÓ mới sang `skill-hunter`; cả hai đều không có mới tự thiết kế. Bảng dưới để tra skill đọc thêm.

| Người dùng nói / gửi | Hướng (`--track`) | Skill bổ trợ BẮT BUỘC đọc thêm |
|---|---|---|
| "làm giống video này", "clone", "remake", gửi link/file mẫu | `reference-remake` (hoặc hướng của phong cách gốc) | `reference-clone`, `rea-video`, `reanimate` (đo chuyển động) |
| "clone đúng hiệu ứng/animation này" từ một trang web, Lottie, GIF UI (từng phần tử) | hướng đang làm | `npm run web:capture` / `web:easing` (bọc `reanimate`, chạy được trên Windows; chưa cài → hỏi người dùng rồi `node install.mjs --with-web-capture`, ~250 MB) |
| **Hoạt hình kể chuyện** kiểu hai nhân vật đối thoại, mascot **Na & Mít**, đối thoại 2 nhân vật có nhép miệng (9:16 mặc định, 16:9 YouTube) | `cartoon-edutainment` | `cartoon-edutainment` + `rhubarb-lipsync-2d` + [dáng trung gian](../../11-viral-blueprints/cartoon-edutainment/references/dang-trung-gian.md). Chỉ dùng `cutout-rig-2d` khi yêu cầu khớp xương. |
| **Hoạt hình 3D cel-shaded**, kể chuyện lịch sử, POV "Cuộc đời của…" (không dùng Na & Mít) | `3d-cinematic` + `--style cel-story-3d-viet` | `15-community-styles/cel-story-viet`: dựng bằng CLI riêng của skill, rồi `pipe:run --stage render,demo --input-render <mp4>`. `cel-story-viet` không phải tên hướng. |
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
1. Phong cách: `<kết quả style:find> (Đề xuất)` | 2 phong cách gần kề
2. Tỉ lệ: `9:16 (Đề xuất)` | `16:9`
3. Thiếu nguyên liệu: `Tự sáng tạo + lấy bù studio-library (Đề xuất)` | `Dừng để tôi bổ sung`
4. (có video gốc) Mức giống gốc: `Giống nhịp + bố cục, nội dung mới (Đề xuất)` | `Gần như y hệt, đổi thương hiệu` | `Chỉ lấy cảm hứng`
