# Dành cho AI Agent

- Cài đặt hoặc cập nhật bộ này: làm đúng theo [AGENT-SETUP.md](./AGENT-SETUP.md).
- Dựng video: chạy `npm run -s pipe:next -- --project <du-an>` (chưa có dự án thì bỏ `--project`), làm đúng bước lệnh in ra và chỉ đọc các file lệnh liệt kê. [MASTER_PROMPT_VI.md](./MASTER_PROMPT_VI.md) và [SYSTEM_GUIDE_VI.md](./SYSTEM_GUIDE_VI.md) chỉ để tra cứu.
- Chọn phong cách: tìm trước bằng `npm run -s style:find -- "<mô tả>"`, không có mới tìm GitHub, cuối cùng mới tự thiết kế. Dọn dữ liệu: `npm run clean` chỉ liệt kê; hỏi người dùng rồi mới thêm `--apply`.
- Dừng chờ người dùng ở ba cổng duyệt, không tự duyệt thay. Trao đổi bằng tiếng Việt, ngắn gọn.
