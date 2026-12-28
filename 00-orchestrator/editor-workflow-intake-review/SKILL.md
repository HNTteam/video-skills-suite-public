---
name: editor-workflow-intake-review
description: >-
  Quy trình nghiệp vụ thực chiến của một Editor chuyên nghiệp: (1) Kiểm kê đủ 8 nhóm nguyên
  liệu đầu vào (Footage, Sound, Voice, Script, Voiceover, Font, Yêu cầu VFX/SFX, Video mẫu),
  (2) Tự phân loại Chế độ Đủ nguyên liệu vs Chế độ Thiếu nguyên liệu cần AI tự sáng tạo bù,
  (3) Tự học phong cách & nhịp cắt/âm thanh từ Video mẫu vào style-library/ và studio-library/,
  (4) Bắt buộc xuất bản Demo (watermark + timecode + storyboard) để khách duyệt trước khi mở
  khóa Master Full-HD và lưu bài học feedback cho các dự án sau.
---

# Quy trình Nghiệp vụ Editor Thực chiến (`editor-workflow-intake-review`)

Luôn chạy song hành cùng `video-pipeline-router` khi nhận bất kỳ dự án dựng video nào từ khách hàng hoặc Phòng Content.

## Quy tắc Giao diện Hỏi – Đáp (Bắt buộc dùng Lựa chọn Click chuột)
- **KHÔNG BAO GIỜ viết một đoạn câu hỏi dài trên khung chat** khi cần người dùng chọn Hướng Edit, Phong cách (`style-library`), Tỉ lệ khung hình, Cách bù nguyên liệu thiếu, hoặc Quyết định sau khi xem Demo.
- **BẮT BUỘC gọi công cụ câu hỏi tương tác dạng nút bấm (`ask_question` / `AskUserQuestion`)** để người dùng click chọn nhanh:
  - Mỗi câu hỏi ngắn gọn 1 dòng, tối đa 2–4 câu trong 1 bảng chọn.
  - Luôn đặt phương án phù hợp nhất lên đầu kèm nhãn `(Recommended)` / `(Đề xuất)`.
  - Ví dụ bảng chọn chuẩn ngay sau `pipe:intake`:
    1. *Hướng Edit:* `editorial-mascot (Recommended)` | `remotion-social` | `talking-head-vi` | `youtube-hyperframes` | `3d-cinematic`
    2. *Tỉ lệ khung hình:* `9:16 Dọc TikTok/Reels (Recommended)` | `16:9 Ngang YouTube`
    3. *Khi thiếu nguyên liệu (Chế độ B):* `Tự sáng tạo hình + lấy bù từ studio-library (Recommended)` | `Dừng lại để tôi bổ sung file`
  - Ví dụ bảng chọn chuẩn ngay sau khi xuất `demo-v1.mp4`:
    - *Duyệt bản Demo v1:* `Chốt duyệt & Xuất Master Nghiệm thu (Recommended)` | `Mở Xưởng Dựng để tự chỉnh vài điểm rồi Xuất hoàn thiện` | `Sửa lại theo góp ý (ra Demo v2)` | `Đổi phong cách dựng khác`

## 0. Đọc bài học từ các dự án trước (skill `feedback-learning`, bắt buộc)
- Đọc `studio-library/LESSONS.md` và `references/lessons.md` của mọi skill trong hướng edit sắp dùng. Mục `[BẮT BUỘC]` là luật cứng.
- `pipe:new` / `pipe:intake` / `pipe:run` tự in "Bài học cần nhớ" — áp dụng ngay vào kế hoạch dựng.

## 1. Kiểm kê 8 Hạng mục Đầu vào (`00-intake/`)
Trước khi dựng, chạy `npm run pipe:intake -- --project <ten-du-an>` để quét đủ 8 thư mục con trong `00-intake/`:
1. `footage/` — Video quay thô, B-roll, quay màn hình.
2. `sound/` — Nhạc nền (BGM), hiệu ứng âm thanh (SFX).
3. `voice/` — File thu giọng trực tiếp.
4. `script/` — Kịch bản chữ.
5. `voiceover/` — File đọc lời bình hoàn chỉnh.
6. `fonts/` — Font chữ thương hiệu.
7. `vfx-sfx-notes/` — Yêu cầu hiệu ứng VFX / SFX / Effect cụ thể.
8. `reference/` — **Video mẫu** (nếu có → hệ thống tự `library:learn` vào hồ sơ riêng `<du-an>-ref`: nhịp cắt, bảng màu, LUFS, contact-sheet + hook-sheet, `clone.json`; KHÔNG ghi đè phong cách gốc). Muốn dựng giống gốc → làm tiếp theo skill `reference-clone`. Phong cách mẫu chưa có trong bộ skill → `skill-hunter` (`skills:hunt` → người dùng xác nhận → `skills:adopt`).

## 2. Tự động phân nhánh 2 Chế độ Làm việc
Dựa trên `00-intake/inventory.json`:
- **Chế độ A (`full-assets` — Đủ nguyên liệu):** Đã có Footage + Voice/Voiceover → chọn đúng Style Profile trong `style-library/` rồi tiến hành dựng thẳng.
- **Chế độ B (`creative-from-partial` — Thiếu nguyên liệu, VD chỉ có Script + Voiceover hoặc chỉ có Voiceover + Video mẫu):**
  - Chọn phong cách dựng khớp Video mẫu (hoặc tự học mới từ `reference/`).
  - **Tự sáng tạo bù phần thiếu:** Dựng hình hoàn toàn bằng code/motion/3D/template (Remotion, Editorial Mascot, HyperFrames, 16 phong cách Reels, Motion Canvas); lấy bù Font/BGM/SFX từ `studio-library/`; nếu thiếu cả Voice thì tạo kế hoạch/sinh Voice TTS vào `03-audio-voice/`.

## 3. Tự học & Cập nhật Kho Phong Cách (`style-library/`) và Kho Nguyên liệu (`studio-library/`)
- Học từ video mẫu mới bất cứ lúc nào:
  ```bash
  npm run library:learn -- --video <duong-dan-video.mp4> --style <ma-phong-cach> --name "Tên phong cách"
  ```
- Xem kho phong cách & kho nguyên liệu dự phòng hiện có:
  ```bash
  npm run library:list
  ```
- Lưu bài học từ góp ý khách hàng để lần sau không lặp lại lỗi (skill `feedback-learning` — ghi vào LESSONS.md + skill phụ trách + chỉnh thông số style, lặp ≥ 2 lần thành luật bắt buộc):
  ```bash
  npm run feedback -- --project <ten-du-an> --note "[00:12] ..." [--skill <ten-skill>]
  ```

## 3b. Khớp giọng & Âm thanh tự động (trước khi render)
- `npm run pipe:align -- --project <ten-du-an>` → faster-whisper lấy mốc từng từ → `04-build-render/sceneBounds.json` + `props.json` (độ dài cảnh + phụ đề 2–4 từ khớp lời). Chưa có giọng → sinh `01-research-style/voice-script.txt` để thu/TTS 1 giọng cố định, rồi chạy lại với `--force`.
- SFX/nhạc: tự động theo skill `auto-sound-design` (thiếu file → `npm run sfx:synth`).

## 4. Cổng Duyệt Demo cho Khách (`05-client-demo/`) — Bắt buộc trước khi chốt
1. Sau khi render xong bản dựng ở `04-build-render/rendered.mp4`, **KHÔNG xuất thẳng vào `Nghiệm thu/`**.
2. Chạy `npm run pipe:demo -- --project <ten-du-an>` để tạo:
   - `demo-v1.mp4` (540p nhẹ dễ gửi khách, có watermark `DEMO v1 - CHUA CHOT` + timecode chạy góc trên phải để khách chấm giây góp ý).
   - `storyboard-v1.jpg` (lưới ảnh 3×3 duyệt nhanh bố cục).
   - `feedback-v1.md` (ghi chú sửa của khách).
   - `compare-vs-ref-v1.jpg/.json` (nếu dự án có video gốc): lệch nhịp > 25% → tự sửa rồi xuất lại trước khi hỏi khách.
3. Nếu khách yêu cầu sửa → **ghi feedback & tự học TRƯỚC khi sửa**: `npm run pipe:revise -- --project <ten-du-an> --note "[00:12] ...; [01:05] ..."` → đọc bài học + `paramOverrides` vừa in → sửa module dữ liệu → `pipe:run --stage render,demo` (tự tăng lên `v2`, `v3`...).
4. Khi khách chốt → chạy:
   ```bash
   npm run pipe:approve -- --project <ten-du-an> --note "Khách đã chốt v1" --learn-rule "<bài học rút ra>"
   npm run pipe:run -- --project <ten-du-an> --stage master,deliver
   ```
   Hệ thống sẽ tự mở khóa Công đoạn 6 (Master Full-HD + `-14/-15 LUFS` + QC `ffprobe`/`ebur128`) và Công đoạn 7 (Bàn giao vào `Nghiệm thu/`).

### 4b. Chỉnh tay sau demo (tuỳ chọn) — Xưởng Dựng
Xưởng Dựng **không dùng để dựng từ đầu**: nó chỉ mở bản đã dựng trên chat để người dùng chỉnh lại vài điểm.
- `pipe:demo` tự chuẩn bị timeline (hình sạch + giọng + phụ đề + SFX + nhạc tách track; dữ liệu cảnh không đổi thì dùng lại hình sạch, ~2 s). Lỗi chuẩn bị chỉ cảnh báo, demo vẫn dùng được.
- Sau demo, đưa người dùng 2 lựa chọn bằng nút: **Duyệt luôn** (`pipe:approve` → master như cũ) | **Mở trình edit để chỉnh** (`npm run pipe:edit -- --project <du-an>` hoặc bấm đúp `editor.cmd`, dự án mới dựng nằm đầu danh sách).
- Trong trình edit, người dùng bấm **"Xuất hoàn thiện"** + xác nhận = duyệt đúng bản đã chỉnh → xuất → master + QC → bàn giao (`06-master-qa`, `07-delivery`, `Nghiệm thu/`), trạng thái ghi "bản chỉnh trong Xưởng Dựng". **Agent không bấm/không gọi thay người dùng.**
- Khách sửa qua chat sau khi đã chỉnh tay → dựng lại bình thường; timeline KHÔNG bị ghi đè im lặng: bản đã chỉnh nằm trong lịch sử, chỉnh tay ở cảnh/phụ đề không đổi được mang sang, phần không mang sang được được liệt kê để báo người dùng.
- Duyệt bằng `pipe:approve` khi timeline có chỉnh tay chưa xuất hoàn thiện → lệnh in cảnh báo; báo người dùng chọn (dùng bản demo hay vào Xưởng Dựng xuất hoàn thiện).

## 5. 5 Luật Vàng Sản Xuất Video Chuyên Nghiệp (Bắt buộc tuân thủ)
1. **Khóa Quy Chuẩn Thương Hiệu (`BRAND_SYSTEM.md`):** Nếu kênh/dự án chưa có `BRAND_SYSTEM.md`, hỏi 5 câu ngắn dạng nút click chuột (bảng màu, font tiếng Việt, giới hạn 6–10 chữ lớn/khung, kiểu màn hình thật + con trỏ, tông giọng) rồi lưu lại (mẫu tại `studio-library/BRAND_SYSTEM.template.md`) và **bắt buộc đọc trước mỗi tập**.
2. **Giải phẫu sâu Video mẫu:** Ngoài thông số kỹ thuật (`library:learn`), luôn phân tích 4 lớp nội dung: nỗi đau 30s đầu, công thức Thumbnail, nhịp đổi cảnh trung bình, và **5 câu phàn nàn/thắc mắc lặp lại nhiều nhất dưới phần bình luận**.
3. **1 Giọng đồng nhất & Khớp `sceneBounds` từng mili-giây:** Chia video dài thành từng chương ~2 phút, khóa cố định 1 mã giọng duy nhất (`vieneu-tts-voice` hoặc thu thật), **CẤM dùng `atempo` hay nén gắt làm méo giọng**, dùng `faster-whisper` xuất mốc từ (ms) thành mảng `sceneBounds`.
4. **Chống slide PowerPoint & Cấm Emoji rẻ tiền:** Tối đa **6–10 chữ lớn/khung hình**, không xếp đoạn văn dài, không dùng emoji hoạt hình rẻ tiền (với kênh tech/editorial); ưu tiên thẻ số liệu bật nảy vật lý + cửa sổ GitHub/Terminal/Web thật có con trỏ chuột mượt (`window.renderAt(t)` 24/30fps hoặc Remotion).
5. **Luật Vàng Tách Việc Nặng Sang Node.js & FFmpeg:** AI chỉ viết **module dữ liệu kịch bản gọn dưới 400 dòng** cho mỗi tập mới, tái sử dụng bộ máy render có sẵn. Mọi tác vụ nặng (chụp chuỗi frame, trộn nhạc nền `0.05`–`0.18`, SFX chuyển cảnh, chuẩn hóa `-14` đến `-15 LUFS`) chạy hoàn toàn bằng script Node.js + FFmpeg trên máy — **tuyệt đối không đổ log dài hay dữ liệu nhị phân vào khung chat AI**.
