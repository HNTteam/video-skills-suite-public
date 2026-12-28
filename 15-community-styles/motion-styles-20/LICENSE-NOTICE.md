# Nguồn gốc

Gói "20 Claude Motion Styles: free skill pack" (gói `claude-motion-style.zip` người dùng tìm và cung cấp, 23/12/2026).
Gói không kèm file LICENSE; README của tác giả ghi: "Everything is original code with no external libraries or CDNs …
Free to use, remix and share, including in client work. Please don't resell the pack as-is."

Đã sửa khi gộp vào bộ skill (bản 4.0.0):
- 20 skill riêng → 1 skill `motion-styles-20`; `template.html` giữ nguyên, không sửa.
- `render.py` (cần `pip install playwright`) → `scripts/render.mjs` viết lại bằng Node + Playwright có sẵn; thêm ánh xạ phông Be Vietnam Pro cho chữ có dấu.
- Bỏ video xem trước 7 MB, các file zip "upload-to-claude" và render.py trùng lặp; preview.jpg thu nhỏ còn 360 px.
- `references/style-notes.md` trích mô tả + mặc định từ SKILL.md gốc của từng kiểu.

Quyền sử dụng: theo xác nhận của chủ dự án, 2026-12-23.
Không bán lại gói nguyên trạng.
