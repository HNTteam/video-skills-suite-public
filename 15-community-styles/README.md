# 15-community-styles — Kho skill phong cách cộng đồng (tự nhận từ GitHub)

Nhóm này **trống khi mới cài**. Skill chỉ vào đây qua quy trình của skill `skill-hunter`:

1. `npm run skills:hunt -- --project <du-an> --style "<mô tả phong cách video mẫu>"`
   - Phong cách đã có trong bộ skill → báo **ĐÃ CÓ** + skill nên dùng, dừng tại đây.
   - Chưa có → tìm trên GitHub công khai, ghi `projects/<du-an>/skill-candidates.md`.
2. Agent hiện bảng ứng viên bằng nút chọn, **người dùng xác nhận từng skill**.
3. `npm run skills:adopt -- --repo owner/name --path thu-muc/skill --style-id <ma> --track <huong> --confirmed`
   - Tải đúng thư mục skill ở **commit cố định**, chỉ giữ `.md`/tài liệu/ảnh/âm thanh/font.
   - Mã thực thi (`.js/.py/.sh/.ps1/.html`, `package.json`...) bị **cách ly** ở `_quarantine/<ten>/`, không chạy, không nối vào agent.
   - Quét dấu hiệu prompt-injection / đánh cắp dữ liệu → có dấu hiệu nguy hiểm thì **từ chối cài**.
   - Ghi nguồn gốc (repo, commit, giấy phép, ngày) cuối `SKILL.md`, đăng ký `sources.registry.json › communitySkills` + `pipeline.config.json › styleMatrix`.

Xem: `npm run skills:hunt -- list` · Gỡ: `npm run skills:hunt -- remove --name <ten>` (chuyển vào `_removed/`, không xóa hẳn).
Nhóm này không bị `skills:sync` ghi đè (không có nguồn upstream).
