# Cài và cập nhật hai bộ skill từ GitHub

Hai kho công khai, tải về **không cần tài khoản GitHub**:

- Bộ Content (viết script + voice over): <https://github.com/HNTteam/content-creator-suite-public>
- Bộ Edit (dựng video): <https://github.com/HNTteam/video-skills-suite-public>

Chỉ viết kịch bản thì cài riêng bộ Content cũng được. Bàn giao dự án và tách lời video mẫu cần thêm bộ Edit.

## Cách nhanh nhất: đưa link cho AI Agent

```text
Cài (hoặc cập nhật) bộ skill này giúp mình: https://github.com/HNTteam/content-creator-suite-public
```

Agent sẽ làm theo [AGENT-SETUP.md](./AGENT-SETUP.md): tìm bản đã cài, chưa có thì tải về đúng chỗ, cài, kiểm tra rồi báo lại. Các mục dưới đây dành cho người muốn tự làm.

## Tự cài (Windows, PowerShell)

1. Cài Git nếu máy chưa có, rồi mở cửa sổ PowerShell mới:

   ```powershell
   winget install --id Git.Git -e
   ```

2. Tải về đường dẫn ngắn (máy không có ổ D thì dùng `C:\Editor`):

   ```powershell
   git clone -c core.longpaths=true https://github.com/HNTteam/content-creator-suite-public.git "D:\Editor\Content Creator"
   ```

3. Cài. `--with-edit` tải kèm bộ Edit vào thư mục `video-skills-suite` bên cạnh; chỉ viết kịch bản thì bỏ đi:

   ```powershell
   & "D:\Editor\Content Creator\setup.cmd" --with-edit
   ```

   Máy mới cần mạng để tải Node, Python, ffmpeg, các gói npm/pip, và tải model ở lần dùng đầu tiên. Dòng cuối là `KẾT QUẢ: …`; thấy `CẦN XỬ LÝ` thì làm theo các dòng phía trên nó.

4. Mở Claude Code tại `D:\Editor\Content Creator` để viết kịch bản, hoặc tại `D:\Editor` để dựng video. Bắt đầu bằng Mục A của `MASTER_PROMPT_VI.md`.

macOS/Linux: tải vào `~/Editor/Content Creator`, rồi chạy `bash setup.sh --with-edit`.

Bộ Edit nằm chỗ khác thì chạy `node install.mjs --video-suite "<đường dẫn bộ Edit>"`. Vị trí hai bộ được ghi ở `~/.editor-suites.json` để Agent không tải bản thứ hai.

## Dùng định hướng kênh của riêng bạn (`private/`)

Các file chuẩn biên tập trong kho là **bản mẫu**. Muốn dùng bản riêng, tạo thư mục `private/` trong bộ Content và đặt file theo **đúng đường dẫn** của file mẫu, ví dụ:

```text
Content Creator\private\01-research-and-strategy\ice-auto-research-radar\references\vibe-v3-hct.md
```

Có bản riêng thì AI đọc bản riêng. Git bỏ qua thư mục này, nên nó không lên GitHub và cũng **không tự sang máy khác**: chép tay (USB, ổ đĩa mạng) cả thư mục `private/` vào cùng vị trí. Kiểm tra bằng `npm run doctor`, dòng "Bản riêng (private/)".

## Cập nhật bản mới

Đóng ứng dụng AI, rồi nhấp đúp `cap-nhat.cmd`, hoặc chạy trong thư mục bộ Content:

```powershell
npm run update
```

Lệnh này cập nhật bộ Content, cập nhật luôn bộ Edit nếu có, rồi chạy lại bộ cài. Đừng dùng `git pull`: skill cộng đồng tự cập nhật nên git có thể báo trùng thay đổi.

- **Giữ nguyên:** `private/`, `ice-workspace/`, cấu hình máy và luật tự học riêng (khối "Bài học bắt buộc").
- **File bạn tự sửa** được cất vào `_cap-nhat-sao-luu/<thời điểm>/` và in tên ra, vì bản mới sẽ thay chúng.
- **Lệnh in `DỪNG`** thì chưa có gì thay đổi, kèm các bước cần làm. Gặp khi máy có commit riêng, tải bằng zip, hoặc cài từ kho cũ có lịch sử khác.
- **Đang ở bản 1.10.x** (chưa có lệnh này): chạy `git stash`, `git pull --ff-only`, rồi `setup.cmd`. Thay đổi cũ vẫn nằm trong `git stash list`.

Skill cộng đồng tự lên bản mới nhất từ link GitHub của tác giả (danh sách ở `README.md`). Tắt: `node install.mjs --no-auto-sync`. Bật lại: `--auto-sync`.

## Chuyển dự án sang máy mới

Kho GitHub chỉ có bộ skill, bài học chung và tập mẫu, **không có các dự án đã làm**. Muốn làm tiếp trên máy mới:

1. Cài bộ skill trên máy mới như trên.
2. Chép bằng USB hoặc ổ mạng, vào đúng vị trí tương ứng:
   - Bộ Content: `ice-workspace/` (các tập, góp ý, mẫu chuẩn) và `private/` (định hướng kênh).
   - Bộ Edit: các thư mục cần dùng trong `projects/`.
3. Chạy `npm run learn:sync`, rồi `npm run ice -- status <ID>` để kiểm tra.

Khác ổ đĩa hay tên thư mục vẫn dùng được. Máy mới đã có tập riêng thì chép từng thư mục trong `ice-workspace/projects/`, đừng ghi đè tập trùng mã.

## Dành cho chủ kho: đăng bản mới

> **Mọi thứ đã đẩy lên kho công khai thì ai cũng xem được, kể cả lịch sử cũ và thông điệp commit.** Xóa file ở bản sau không gỡ được nó khỏi lịch sử. Không đẩy thẳng từ kho làm việc riêng lên kho công khai.

Trong bộ Content, commit thay đổi như bình thường rồi chạy thử:

```powershell
npm run publish:public
```

Lệnh kiểm tra file cấm, khóa bí mật, email cá nhân, chạy test, rồi liệt kê những gì sẽ công khai, gồm cả các bài học trong `SKILL.md`. Đọc kỹ danh sách, ổn thì đẩy thật:

```powershell
npm run publish:public -- --push
```

Lệnh chỉ đưa lên một commit mới, không kèm lịch sử của kho riêng và không bao giờ ghi đè kho công khai.
