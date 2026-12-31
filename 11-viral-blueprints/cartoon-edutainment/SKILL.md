---
name: cartoon-edutainment
description: Hướng 11 — Dựng video hoạt hình kể chuyện 9:16 (Reels/TikTok, mặc định) & 16:9 (YouTube) kiểu hai nhân vật đối thoại 100% tự động với Mascot Na & Mít (Auto Sprite Packer V3.0/V3.1 + Lip-Sync tiếng Việt 6 khẩu hình + 6 Scene Primitives Remotion + SFX/BGM -14 LUFS).
---

# Cartoon Edutainment 9:16 Reels/TikTok & 16:9 YouTube (Phong cách hai nhân vật đối thoại — 100% Tự Động)

## 0. Chuẩn khung hình & Vùng an toàn (Safe Zones)
- **Mặc định 9:16 Reels / TikTok (`CartoonEdutainment9x16`, `1080x1920`):**
  - Vùng an toàn chung của bộ (`video-qc.py`): trên `220px`, dưới `450px`, hai bên `64px`, nửa dưới chừa phải `135px`. Khung dọc: phụ đề đặt cách đáy `456px`, chân nhân vật và tiêu đề cũng nằm trong vùng này, đừng kéo xuống thấp hơn. QC chỉ đo được phụ đề khi có bản hình sạch nên vẫn phải tự nhìn. Dự án có `04-build-render/engine/` riêng giữ vị trí cũ của nó.
  - Cảnh `comic_panel_split` tự động chuyển sang **3 khung xếp tầng ngang chéo (Top / Middle / Bottom)** chuẩn truyện tranh dọc điện thoại.
  - Cảnh `explainer_prop_board` tự động xếp bảng biểu đồ ở nửa trên và mascot giải thích ở nửa dưới.
- **Tùy chọn 16:9 YouTube (`CartoonEdutainment16x9`, `1920x1080`):** Dùng chung bộ props JSON, chỉ đổi `width: 1920, height: 1080` và chạy `render:cartoon:16x9`.
- **Quy luật Font Tiếng Việt (Bắt buộc):** Luôn dùng bộ font chuẩn của suite **`Be Vietnam Pro`** (`700/800/900`, nạp qua `ensureFonts()` và `FONT` từ `trading-chart/fonts.ts` & `theme.ts`) để dấu tiếng Việt đồng đều 100%, **tuyệt đối không dùng `Arial Black` hay `Impact`** gây lỗi nhảy font khi có dấu.

## 1. Nguyên tắc Đạo diễn chuẩn *hai nhân vật đối thoại* (V2 — Zero-Manual)
- **Kho `Reference Mascot` là GỐC để sáng tạo theo từng cảnh (Scene-First Creative Workflow):**
  - Trước khi chốt storyboard và sau mỗi lượt xem thử, đọc [quy trình dáng trung gian](references/dang-trung-gian.md). Agent tự kiểm kê, thêm động tác hoặc tranh xen giữa tại điểm giật. Khi thiếu hình, Agent tự tạo theo mẫu gốc và hai dáng kề, kiểm tra rồi lưu riêng cho các tập sau. Dùng `npm run mascot:poses -- --catalog` trong suite để tra kho.
- **Chuẩn FULL-BODY FIRST (Ưu tiên 100% nhân vật toàn thân — tránh lỗi cắt nửa người):**
  - Mọi cảnh đối thoại (`dialogue_two_shot`), giảng biểu đồ (`explainer_prop_board`), comic panel và outro **mặc định dùng `framing: "full_body"`** với sprite toàn thân đủ chân giày (`Dynamic_Actions`, `Acting_Dialogue`, `FullBody_Reactions`, `Wardrobe`).
  - Khi tạo mới bất kỳ bảng Mascot nào (kể cả `Lip_Sync` 6 khẩu hình), **khuyến nghị vẽ TOÀN THÂN** để dùng chung cho mọi khung hình; khi cần cảnh cận mặt (`closeup_punch`), zoom camera vào phần thân trên của sprite toàn thân (triệt tiêu hoàn toàn lỗi cắt ngang bụng/tay áo).
  - Nếu cảnh đứng cần một biểu cảm mới chỉ có ở ảnh bán thân, tìm dáng toàn thân cùng góc hoặc tự tạo phần còn thiếu theo ảnh gốc. Tranh đơn bổ sung dùng PNG trong suốt và quy trình `poseNeeds`. Chỉ dùng `mascot:pack` cho bộ bảng nguồn chuẩn.
  - Tuyệt đối không dùng SVG vẽ bằng code đơn giản làm lệch hình tượng Mascot gốc. Khóa biên `cameraPan` (`±18px` trên 9:16) và gắn `shock`/`sweat` gọn trên đầu nhân vật sở hữu.
- **Quy luật Ref-First Sáng tạo & Chống chồng đè (Bắt buộc):**
  - Giữ nguyên kho nhận diện gốc, trang phục và tỷ lệ. Dùng `via` cùng `leadSec` cho các dáng trung gian. Chạy `npm run mascot:poses -- --project <tập>` trước bước tài nguyên. Nếu còn yêu cầu, Agent tự dùng công cụ tạo ảnh tích hợp, xem và kiểm tra từng hình theo hướng dẫn liên kết ở trên, rồi tiếp tục dựng.
  - **Không để nhân vật/FX đè nhau:** Trong `dialogue_two_shot` 9:16, giữ khoảng thở giữa 2 nhân vật; ưu tiên `framing: "full_body"` cho cảnh đối thoại rộng; chỉ dùng sprite bán thân trong `closeup_punch` (neo sát đáy khung) hoặc `framing: "desk"` (giấu sâu đáy sprite sau bàn tiền cảnh, không hở góc cong tay áo). Hiệu ứng `shock`/`sweat` luôn neo trên đỉnh đầu nhân vật sở hữu.
- Giữ kiểu nhân vật mà cảnh đã chọn. Với tranh gốc, chọn dáng có điểm neo miệng đúng góc mặt khi nói. Chỉ dùng `useRig` khi cảnh yêu cầu nhân vật có khớp. Không cần cài thêm công cụ hay tạo dự án riêng.
- Đặt `atSec` theo giây trong cảnh, tại nhịp đổi ý hoặc phản ứng. Mẫu tự lấy đà trước mốc, giảm tốc khi tới đích và dùng `visemeFrames` để nhấn theo lời. Đừng chồng thêm rung lặp. Kiểm tra khép môi ở `mbp` và `rest` ngay cả lúc nhân vật hoảng.
- Với `actionFrames`, xếp tranh theo thứ tự bước chân và căn chân trụ cùng mặt sàn. Mẫu tăng giảm tốc theo quãng đường. Cảnh dùng `actionVideo` giữ chuyển động của clip.
- Dùng `gesture` trong `cungBeats` và `cauBeats` để diễn bằng ánh mắt, tay, đầu theo nhịp câu. Giữ góc mặt khi nói, đổi dáng toàn thân vào nhịp nghỉ. Không nhảy giữa các tranh chỉ vì đủ số giây. Mỗi lần đổi tranh, nhân vật tự nhún nhẹ khoảng 1/3 giây để che chỗ đổi; vẫn giật thì thêm dáng trung gian.
- **Bối cảnh luôn có chiều sâu (Depth-of-Field):** Luôn bật `bgBlur: 3.5–4.5` + vignette cho nền 2D để nhân vật tiền cảnh bật nét như quay phim thật.
- **Không dùng hộp thoại trắng to đùng che nhân vật:** Mặc định dùng `captionStyle: "karaoke"` (sub 3–4 từ nổi bật màu vàng `#FFE033`, viền đen dày) và dùng **`thoughtBubble`** (đám mây suy nghĩ có tranh/đạo cụ bên trong) để minh họa ẩn dụ.
- **Ngôn ngữ máy quay điện ảnh:**
  - Máy quay mặc định `cameraPan: "zoom_in"` (tiến chậm). `left_to_right` / `right_to_left` chỉ lệch nhẹ, dùng khi có lý do.
  - Dùng `insertProp` (cắt cận đạo cụ 0.8–1.2s) xen giữa cảnh đối thoại.
  - Chuyển cảnh theo `BRAND_SYSTEM.md`: mặc định cắt thẳng (`transitionOut: "none"`), dùng `flash` ở nhịp mạnh. Kênh cấm kéo ngang thì không dùng `whip_pan`.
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
- Mặc định dùng tranh gốc với `useRig: false` ở cả hai tỉ lệ. Chỉ dùng hoạt hình khớp khi người dùng yêu cầu rõ.
- Hoặc tạo Lip-Sync từ file align của `pipe:align` (faster-whisper):
  ```bash
  npm --prefix "video-skills-suite" run mascot:lipsync -- --words <align.json> --out <lipsync.json> --speaker cung
  ```
- Để dựng tự động, dùng `npm run pipe:run -- --project <tên> --stage audio,render` trong thư mục suite. Đầu vào ưu tiên `04-build-render/props.json`, sau đó tới `01-research-style/episode.json`. Mỗi cảnh cần kind và durationSec. Mặc định 1080×1920. Với bản ngang đặt width 1920 và height 1080.
- Đặt voice.wav, words.json và speakers.json nếu có tại `03-audio-voice/`. Các lượt thoại dùng who (cung hoặc cau), start, end theo giây toàn tập. Tách cảnh ở điểm đổi người nói. Nếu không có speakers.json thì đặt speaker cho từng cảnh thoại. Kiểm tra giấy phép giọng gốc trước khi xuất bản.
- Pipeline tách mốc theo cảnh và ghi `04-build-render/cartoon-render.json` cùng `rendered.mp4`. Khi chạy Remotion trực tiếp, chỉ gắn đoạn frames tương ứng vào visemeFrames của mỗi cảnh. Không lặp nguyên mảng toàn tập. Từ trong scene.words dùng word, start, end theo giây tính từ đầu cảnh.
- Dùng đúng điểm neo miệng của từng góc mặt. Giữ tỉ lệ hai trục, khép đúng đường gốc. Na giữ một đường giáp xanh–trắng, lưỡi trong khoang. Mít dùng khẩu hình theo điểm neo. Kiểm dải khung liên tục ở sáu trạng thái. Tranh bổ sung chưa có neo chỉ được dùng ở khung nghỉ hoặc vai im lặng. Đọc quy chuẩn chi tiết trong [dáng trung gian](references/dang-trung-gian.md).
- Kiểm tra sau khi sửa bằng `node --test scripts/tests/cartoon.test.mjs scripts/tests/mascot-motion.test.mjs scripts/tests/mascot-poses.test.mjs` và `python scripts/tests/test_mascot_packer.py`.

## 4. Style Lock Prompt khi sinh bối cảnh 2D / đạo cụ mới
Khi kịch bản cần bối cảnh chưa có trong kho (quán cà phê, cảng biển, nông trại, kho hàng...), dùng đúng khóa nét V3.1:
> `Polished studio hand-inked 2D cartoon background, clean bold black outlines and restrained cel shading, warm cohesive palette matching Na & Mit mascot V3.1, 16:9 widescreen composition, empty foreground floor space for characters, no text, no watermark.`

## 5. Render & Kiểm định QA Tự Động
- Khởi tạo dự án mẫu chuẩn: `npm --prefix "video-skills-suite" run pipe:new -- --name <ten-tap> --track cartoon-edutainment --title "<Tiêu đề>"`
- Thay ba cảnh mẫu trong `episode.json` bằng cảnh của tập. Ghép `caption` các cảnh lại phải đúng nguyên lời đã duyệt; chữ kêu gọi trên nút để ở `ctaText`.
- Khớp nhạc nền, chạy **sau khi viết xong `episode.json` và trước Cổng 2**. Ghi `scene.bgmVibe` ở 2–4 cảnh đổi không khí, cảnh khác để trống:
  ```bash
  npm --prefix "video-skills-suite" run bgm:gen -- --project <ten-tap> --apply --free
  ```
- Kiểm dữ liệu trước Cổng 2 và trước khi dựng (cân dòng tiếng Việt, khóa khẩu hình `checkSpeech`, mức nhạc). Lệnh này không đo vùng an toàn:
  ```bash
  npm --prefix "video-skills-suite" run cartoon:qa -- check --project <ten-tap>
  ```
- **SFX tự động (`autoSfx: true`)** lấy tiếng thật theo `studio-library/cartoon-fx-map.json`: cận mặt và sốc → record scratch, hiện con số → máy tính tiền, bong bóng nghĩ → pop. Cùng một tiếng thật chỉ lặp lại sau 8 giây, trong khoảng đó dùng tiếng cơ bản. Tiếng `boing` không tự gắn, đặt tay bằng `sfxCues` ở câu hài. Mốc hoặc file sai thì bước dựng dừng và báo tên cảnh.
- **Lớp hiệu ứng `vfxOverlays`:** MP4 nền đen (mặc định ghép `screen`) hoặc WebM có nền trong. Nhận cả Lottie `.json` (một file, không kèm ảnh ngoài; `.lottie` nén thì xuất lại thành `.json`). `filmGrain: true` thêm vân giấy cho cả tập. Mỗi tập chỉ nên 2–4 chỗ có hiệu ứng, không che mặt và phụ đề.
- **Cắt giữa hai câu thoại cùng bối cảnh:** nhân vật đứng yên (`actorEnter: "none"`, tự đặt). Muốn nhân vật nhảy vào lại thì ghi `actorEnter: "spring"`.
- Hiệu ứng nhấn nhịp hỗ trợ sẵn trên từng cảnh: `impactShakeAtSec` (rung máy va chạm tắt dần `0.22s`), `punchlineDipSec` (hạ nhạc nền đúng nhịp trước câu chốt hài), `callout: { text, atSec, color }` (nhảy con số/từ khóa đúng nhịp nói).
- Dựng tập: `npm --prefix "video-skills-suite" run pipe:run -- --project <ten-tap> --stage assets,audio,render`. `render:cartoon` chỉ dùng xem thử lẻ, không tính là bản dựng của dự án.
- Xuất **Contact Sheet QA** (1 ảnh lưới toàn bộ các cảnh để soi lỗi nhanh trước khi gửi khách, đối chiếu [mistakes-qa.md](references/mistakes-qa.md)):
  ```bash
  npm --prefix "video-skills-suite" run cartoon:qa -- sheet --video <path/to/rendered.mp4>
  ```
- Kiểm định âm thanh & chuẩn xuất: `auto-sound-design` (-14 LUFS) + `media:probe` (`yuv420p` + `+faststart`).
