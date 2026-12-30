---
name: cartoon-edutainment
description: Hướng 11 — Dựng video hoạt hình kể chuyện 9:16 (Reels/TikTok, mặc định) & 16:9 (YouTube) kiểu hai nhân vật đối thoại 100% tự động với Mascot Na & Mít (Auto Sprite Packer V3.0/V3.1 + Lip-Sync tiếng Việt 6 khẩu hình + 6 Scene Primitives Remotion + SFX/BGM -14 LUFS).
---

# Cartoon Edutainment 9:16 Reels/TikTok & 16:9 YouTube (Phong cách hai nhân vật đối thoại — 100% Tự Động)

## 0. Chuẩn khung hình & Vùng an toàn (Safe Zones)
- **Mặc định 9:16 Reels / TikTok (`CartoonEdutainment9x16`, `1080x1920`):**
  - Chừa vùng an toàn trên `130px`, vùng an toàn dưới `290–320px` (tránh thanh mô tả/nhạc của TikTok & Reels), lề phải `110px` (tránh cụm nút Like/Comment/Share).
  - Cảnh `comic_panel_split` tự động chuyển sang **3 khung xếp tầng ngang chéo (Top / Middle / Bottom)** chuẩn truyện tranh dọc điện thoại.
  - Cảnh `explainer_prop_board` tự động xếp bảng biểu đồ ở nửa trên và mascot giải thích ở nửa dưới.
- **Tùy chọn 16:9 YouTube (`CartoonEdutainment16x9`, `1920x1080`):** Dùng chung bộ props JSON, chỉ đổi `width: 1920, height: 1080` và chạy `render:cartoon:16x9`.
- **Quy luật Font Tiếng Việt (Bắt buộc):** Luôn dùng bộ font chuẩn của suite **`Be Vietnam Pro`** (`700/800/900`, nạp qua `ensureFonts()` và `FONT` từ `trading-chart/fonts.ts` & `theme.ts`) để dấu tiếng Việt đồng đều 100%, **tuyệt đối không dùng `Arial Black` hay `Impact`** gây lỗi nhảy font khi có dấu.

## 1. Nguyên tắc Đạo diễn chuẩn *hai nhân vật đối thoại* (V2 — Zero-Manual)
- **Kho `Reference Mascot` là GỐC để sáng tạo theo từng cảnh (Scene-First Creative Workflow):**
  - Khi nhận kịch bản Edit, **không chỉ chọn cứng trong các ảnh có sẵn** — Agent dùng toàn bộ hình ảnh trong `Phòng Edit/Reference Mascot/Mascot` làm **Ref gốc** và **chủ động dùng mô hình AI tạo ảnh tích hợp sẵn để sáng tạo thêm dáng người, biểu cảm, đạo cụ và hoàn thiện toàn thân** cho phù hợp nhất với từng tình huống cảnh quay, rồi chạy `mascot:pack` (`v1.4.0`) tự tách nền sạch và đưa vào Remotion.
- **Chuẩn FULL-BODY FIRST (Ưu tiên 100% nhân vật toàn thân — tránh lỗi cắt nửa người):**
  - Mọi cảnh đối thoại (`dialogue_two_shot`), giảng biểu đồ (`explainer_prop_board`), comic panel và outro **mặc định dùng `framing: "full_body"`** với sprite toàn thân đủ chân giày (`Dynamic_Actions`, `Acting_Dialogue`, `FullBody_Reactions`, `Wardrobe`).
  - Khi tạo mới bất kỳ bảng Mascot nào (kể cả `Lip_Sync` 6 khẩu hình), **khuyến nghị vẽ TOÀN THÂN** để dùng chung cho mọi khung hình; khi cần cảnh cận mặt (`closeup_punch`), zoom camera vào phần thân trên của sprite toàn thân (triệt tiêu hoàn toàn lỗi cắt ngang bụng/tay áo).
  - **Bắt buộc hoàn thiện bản nửa người bằng AI sẵn có của Agent:** Bất cứ khi nào cần dùng một biểu cảm/khẩu hình hiện chỉ có thiết kế nửa người (`Lip_Sync`, `Expressions`, `Comedy_Expressions`), **Agent phải chủ động dùng mô hình AI tạo ảnh tích hợp sẵn** (kèm Ref ảnh nửa người + `00_Master_Reference`) để **vẽ hoàn thiện hết phần thân, tay, chân, giày thành bản TOÀN THÂN** trên nền `#FAF5EB`, lưu vào kho và chạy `mascot:pack` (v1.4.0) trước khi đưa vào Remotion.
  - Tuyệt đối không dùng SVG vẽ bằng code đơn giản làm lệch hình tượng Mascot gốc. Khóa biên `cameraPan` (`±18px` trên 9:16) và gắn `shock`/`sweat` gọn trên đầu nhân vật sở hữu.
- **Quy luật Ref-First Sáng tạo & Chống chồng đè (Bắt buộc):**
  - Kho `Phòng Edit/Reference Mascot/Mascot` chỉ là **Ref nhận diện gốc** — **không bê y nguyên** một cách cứng nhắc. Nếu tình huống kịch bản cần biểu cảm/hành động chưa có hoặc chỉ mới có bản nửa người (bust), Agent **chủ động dùng Mascot Master làm Ref để sinh mới hoàn thiện đủ thân–tay–chân–đạo cụ** phù hợp khung hình, rồi chạy `mascot:pack` (v1.4.0) tự tách nền và nạp vào cảnh.
  - **Không để nhân vật/FX đè nhau:** Trong `dialogue_two_shot` 9:16, giữ khoảng thở giữa 2 nhân vật; ưu tiên `framing: "full_body"` cho cảnh đối thoại rộng; chỉ dùng sprite bán thân trong `closeup_punch` (neo sát đáy khung) hoặc `framing: "desk"` (giấu sâu đáy sprite sau bàn tiền cảnh, không hở góc cong tay áo). Hiệu ứng `shock`/`sweat` luôn neo trên đỉnh đầu nhân vật sở hữu.
- **Không để nhân vật đứng tĩnh quá 1.2–1.5 giây (Micro-Acting):** Bắt buộc dùng mảng `cungBeats` / `cauBeats` để đổi pose (`Acting_Dialogue`, `Expressions_A/B/C`) + kích hoạt `emotionFx` (`shock`, `sweat`, `blush`, `aura`, `sparkle`) ngay giữa câu nói.
- **Bối cảnh luôn có chiều sâu (Depth-of-Field):** Luôn bật `bgBlur: 3.5–4.5` + vignette cho nền 2D để nhân vật tiền cảnh bật nét như quay phim thật.
- **Không dùng hộp thoại trắng to đùng che nhân vật:** Mặc định dùng `captionStyle: "karaoke"` (sub 3–4 từ nổi bật màu vàng `#FFE033`, viền đen dày) và dùng **`thoughtBubble`** (đám mây suy nghĩ có tranh/đạo cụ bên trong) để minh họa ẩn dụ.
- **Ngôn ngữ máy quay điện ảnh:**
  - Dùng `cameraPan: "left_to_right" | "right_to_left"` để lướt ngang giữa Na và Mít trên cùng 1 bối cảnh.
  - Dùng `insertProp` (cắt cận đạo cụ 0.8–1.2s) xen giữa cảnh đối thoại.
  - Dùng `transitionOut: "whip_pan"` để lướt nhòe chuyển cảnh mượt mà.
- **Kể chuyện kiểu Nhân hóa (Personification):** Không đọc lý thuyết khô; biến các thực thể thị trường (OPEC, Fed, Nông dân Brazil, Cảng biển) thành tình huống đối thoại, tranh luận, hoặc nhân vật đầu logo mặc vest.
- **Không dùng cảnh vẽ tay frame-by-frame.** Mọi cảnh quay ánh xạ vào **6 Scene Primitives** tại `tracks/01-remotion-social/src/templates/cartoon-edutainment/CartoonEdutainment16x9.tsx`:
  1. `dialogue_two_shot`: Đối thoại Na & Mít trên bối cảnh 2D, người nói nhép miệng 6 khẩu hình + nhún nhẹ.
  2. `closeup_punch`: Cắt cận mặt nhanh (zoom punch-in + speedlines + flash) tạo nhịp hài.
  3. `comic_panel_split`: Chia 2–3 khung chéo viền đen dày + camera shake + flash trắng + chữ viền đen nghiêng.
  4. `explainer_prop_board`: Bảng trắng / biểu đồ hàng hóa + Na giải thích ở góc.
  5. `auto_action_scene`: Chuỗi `Walk_Keyposes` / `Motion_Keyposes` tự động hoặc ghép clip AI Image-to-Video (`actionVideo`).
  6. `cartoon_outro`: Na & Mít cổ vũ + nút Subscribe bóng viền đen.
- **Nhịp dựng chuẩn:** Trung bình **2.5–4.0 giây/cảnh**, không để shot tĩnh quá 4 giây.

## 2. Tự động nạp mọi ảnh Mascot & Quy chuẩn tạo Mascot mới
- **Máy chưa có ảnh Mascot** (kho công khai không kèm ảnh): đặt ảnh của bạn vào `Phòng Edit/Reference Mascot/Mascot` rồi chạy `mascot:pack` trước khi dựng.
- **Quy chuẩn tạo Mascot chuẩn cho Agent:** Luôn đọc `Phòng Edit/Reference Mascot/MASCOT_PRODUCTION_STANDARD.md` khi cần tạo thêm biểu cảm/hành động mới hoặc tạo một Mascot hoàn toàn mới từ ảnh Master.
- Chạy `npm --prefix "video-skills-suite" run mascot:pack` (hoặc chạy tự động khi mở studio/render).
- Script đọc toàn bộ `Phòng Edit\Reference Mascot\Mascot` (chỉ đọc, không sửa file gốc), tự tách nền kem, tự cắt lưới, căn tâm đầu/mắt cho bộ `Lip_Sync`, và xuất `rig-manifest.json` vào:
  - `video-skills-suite/workspace/assets/mascots/hai-nhan-vat/rig-manifest.json`
  - `video-skills-suite/tracks/01-remotion-social/public/mascots/hai-nhan-vat/rig-manifest.json`
- Khi có ảnh mascot mới thêm vào thư mục Reference, chỉ cần chạy lại `mascot:pack` (chỉ xử lý file mới/đổi, giữ nguyên cache cũ).

## 3. Tự động Lip-Sync tiếng Việt (6 khẩu hình V3.1) & Rig 2D (Nhóm 1)
- **Lip-Sync trực tiếp từ Audio bằng Rhubarb CLI** (chi tiết tại `04-animation-vector-interactive/rhubarb-lipsync-2d/SKILL.md`):
  ```bash
  npm --prefix "video-skills-suite" run mascot:setup
  npm --prefix "video-skills-suite" run mascot:lipsync -- --audio <voice.wav|m4a|mp3> --out <lipsync.json> --speaker cung
  ```
- **Diễn hoạt xương 2D / Cut-out toàn thân (Rigby2D + SyncToon):** xem quy trình chuẩn tách lớp & nối MCP tại `04-animation-vector-interactive/cutout-rig-2d/SKILL.md`.
- Hoặc tạo Lip-Sync từ file align của `pipe:align` (faster-whisper):
  ```bash
  npm --prefix "video-skills-suite" run mascot:lipsync -- --words <align.json> --out <lipsync.json> --speaker cung
  ```
- Để dựng tự động, dùng `npm run pipe:run -- --project <tên> --stage audio,render` trong thư mục suite. Đầu vào ưu tiên `04-build-render/props.json`, sau đó tới `01-research-style/episode.json`. Mỗi cảnh cần kind và durationSec. Mặc định 1080×1920. Với bản ngang đặt width 1920 và height 1080.
- Đặt voice.wav, words.json và speakers.json nếu có tại `03-audio-voice/`. Các lượt thoại dùng who (cung hoặc cau), start, end theo giây toàn tập. Tách cảnh ở điểm đổi người nói. Nếu không có speakers.json thì đặt speaker cho từng cảnh thoại. Kiểm tra giấy phép giọng gốc trước khi xuất bản.
- Pipeline tách mốc theo cảnh và ghi `04-build-render/cartoon-render.json` cùng `rendered.mp4`. Khi chạy Remotion trực tiếp, chỉ gắn đoạn frames tương ứng vào visemeFrames của mỗi cảnh. Không lặp nguyên mảng toàn tập. Từ trong scene.words dùng word, start, end theo giây tính từ đầu cảnh.
- Lớp miệng đã đặt điểm neo cho 24 dáng Acting Dialogue V3.1 và Dynamic Actions V3.2. Khi người nói có dữ liệu khẩu hình nhưng ảnh chưa có điểm neo, mẫu dùng dáng neutral toàn thân. Để sử dụng dáng mới khi nói, khai báo tọa độ theo ảnh đã cắt trong MouthLayer.tsx và kiểm tra ít nhất hai trạng thái nghỉ, mở miệng. Giữ useRig tắt nếu dùng hình gốc.
- Kiểm tra sau khi sửa bằng `node --test scripts/tests/cartoon.test.mjs` và `python scripts/tests/test_mascot_packer.py`.

## 4. Style Lock Prompt khi sinh bối cảnh 2D / đạo cụ mới
Khi kịch bản cần bối cảnh chưa có trong kho (quán cà phê, cảng biển, nông trại, kho hàng...), dùng đúng khóa nét V3.1:
> `Polished studio hand-inked 2D cartoon background, clean bold black outlines and restrained cel shading, warm cohesive palette matching Na & Mit mascot V3.1, 16:9 widescreen composition, empty foreground floor space for characters, no text, no watermark.`

## 5. Render & Kiểm định QA
- Render: `npm --prefix "video-skills-suite" run render:cartoon -- --props=<episode.props.json>`
- Kiểm định âm thanh & chuẩn xuất: `auto-sound-design` (-14 LUFS) + `media:probe` (`yuv420p` + `+faststart`).
