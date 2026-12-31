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

# Quy trình Nghiệp vụ Editor (`editor-workflow-intake-review`)

Từng bước làm việc đã có trong `npm run -s pipe:next -- --project <du-an>`. File này chỉ giữ phần dễ quên; giải thích đầy đủ ở [references/chi-tiet.md](references/chi-tiet.md), mở khi cần.

- **Hỏi bằng nút** (`ask_question` / `AskUserQuestion`), gộp tối đa 4 câu một bảng, phương án đề xuất đặt đầu.
- **8 nhóm đầu vào** trong `00-intake/`: `footage`, `sound`, `voice`, `script`, `voiceover`, `fonts`, `vfx-sfx-notes`, `reference`. `pipe:intake` tự quét và xếp Chế độ A (đủ) hoặc B (thiếu, tự bù bằng hình dựng và `studio-library/`).
- **Có video mẫu:** `pipe:intake` tự học vào hồ sơ `<du-an>-ref`, làm tiếp theo skill `reference-clone`.
- **Ba cổng:** kế hoạch trước khi làm giọng, giọng và bảng cảnh trước khi dựng, demo trước khi xuất bản cuối. Không tự duyệt, không xuất thẳng vào `Nghiệm thu/`.
- **Khách góp ý:** `pipe:revise` ghi nguyên văn TRƯỚC khi sửa.
- **Chỉnh tay (Xưởng Dựng):** chỉ sửa bản đã dựng; người dùng tự bấm "Xuất hoàn thiện".
- **Dữ liệu tập dưới 400 dòng**, tái dùng engine có sẵn; việc nặng chạy bằng Node.js và FFmpeg, không đưa log dài vào chat.
