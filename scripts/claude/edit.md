---
description: Gọi bộ Edit (video-skills-suite) để dựng, clone, sửa hoặc xuất video
argument-hint: "[việc cần làm, vd: dựng video từ brief cà phê, 9:16]"
---

Vận hành bộ Edit cho yêu cầu sau: $ARGUMENTS

Thư mục bộ: `{{suite}}` (tính từ thư mục gốc workspace). Chạy lệnh dạng `npm --prefix "{{suite}}" run <lệnh> -- <tham số>`.

1. Chạy `npm --prefix "{{suite}}" run -s pipe:next -- --project <tên>` (chưa rõ dự án thì bỏ `--project`, lệnh in danh sách). Làm đúng bước lệnh in ra, chỉ đọc các file lệnh liệt kê (đường dẫn tính từ `{{suite}}`), mỗi file một lần. Xong bước thì chạy lại với `--gon`. Không đọc cả MASTER_PROMPT_VI.md hay SYSTEM_GUIDE_VI.md.
2. Yêu cầu để trống: hỏi bằng nút `Dự án mới (Đề xuất)` | `Làm tiếp dự án dở` | `Clone video mẫu` | `Sửa theo góp ý`.
3. Yêu cầu đã rõ thì không hỏi lại điều đã nói. Chỉ hỏi bằng nút phần còn thiếu: phong cách, tỉ lệ, mức giống gốc. Phong cách thì chạy `style:find -- "<mô tả>"` trước, không tự nghĩ ra.
4. Việc lẻ (clone video, kho phong cách, sửa sau góp ý…): `pipe:next -- --muc B2` in đúng một mục. Trả lời ngắn, không kể lại các bước, không đổ log.
5. Dừng ở từng cổng. Chỉ sau khi người dùng xác nhận, ghi nhận bằng `pipe:approve` với `--gate plan`, `--gate voice`, rồi `--gate demo --version N` và lời duyệt thật trong `--note`. Không tự duyệt thay.

Yêu cầu là viết kịch bản, tìm chủ đề hoặc hook thì đó là việc của bộ Content: làm theo `.claude/commands/content.md`.
