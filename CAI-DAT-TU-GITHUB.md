# Cài và cập nhật hai bộ skill từ GitHub

Hai kho công khai, tải về **không cần tài khoản GitHub**:

- Bộ Content (viết script + voice over): <https://github.com/HNTteam/content-creator-suite-public>
- Bộ Edit (dựng video): <https://github.com/HNTteam/video-skills-suite-public>

Chỉ viết kịch bản thì cài riêng bộ Content cũng được. Bàn giao dự án và tách lời video mẫu cần thêm bộ Edit.

## Cài lần đầu (Windows, PowerShell)

1. Cài Git nếu máy chưa có, rồi mở cửa sổ PowerShell mới:

   ```powershell
   winget install --id Git.Git -e
   ```

2. Tải hai bộ về **cùng một thư mục cha**, đường dẫn ngắn (ví dụ `D:\Editor`; máy không có ổ D thì dùng `C:\Editor`):

   ```powershell
   git clone -c core.longpaths=true https://github.com/HNTteam/video-skills-suite-public.git "D:\Editor\video-skills-suite"
   git clone -c core.longpaths=true https://github.com/HNTteam/content-creator-suite-public.git "D:\Editor\Content Creator"
   ```

   Nên dùng `git clone`. Bản tải dạng zip vẫn cài được nhưng không cập nhật được bằng `cap-nhat.cmd`.

3. Cài bộ Edit trước, bộ Content sau:

   ```powershell
   & "D:\Editor\video-skills-suite\install.cmd" --yes
   & "D:\Editor\Content Creator\install.cmd" --offline
   ```

   Bộ Edit cài **không** kèm `--offline`: vài skill không được phép chia sẻ lại trong kho (`remotion-*`, `motion*`, `hypit`), nên bộ cài tải chúng từ kho gốc, đúng phiên bản đã ghim chứ không lấy bản mới nhất. Lỡ cài với `--offline` thì chạy `node scripts/fetch-pinned-skills.mjs` trong thư mục bộ Edit, rồi cài lại.

   Bộ Content đã có đủ skill trong kho; `--offline` chỉ bỏ qua việc kéo bản mới của skill cộng đồng. Máy mới **vẫn cần mạng** để tải Node, Python, ffmpeg, các gói npm/pip, và tải model ở lần dùng đầu tiên.

4. Mở Claude Code tại `D:\Editor\Content Creator` để viết kịch bản, hoặc tại `D:\Editor` để dựng video. Bắt đầu bằng Mục A của `MASTER_PROMPT_VI.md`.

Bộ Content tự tìm bộ Edit nằm cạnh nó. Để chỗ khác thì thêm `--video-suite "<đường dẫn bộ Edit>"` vào lệnh cài bộ Content.

macOS/Linux: tải như trên vào `~/Editor`, rồi chạy `bash install.sh --yes` (bộ Edit) và `bash install.sh --offline` (bộ Content).

## Dùng định hướng kênh của riêng bạn (`private/`)

Các file chuẩn biên tập trong kho là **bản mẫu**. Muốn dùng bản riêng, tạo thư mục `private/` trong bộ Content và đặt file theo **đúng đường dẫn** của file mẫu, ví dụ:

```text
Content Creator\private\01-research-and-strategy\ice-auto-research-radar\references\vibe-v3-hct.md
```

Có bản riêng thì AI đọc bản riêng. Git bỏ qua thư mục này, nên nó không lên GitHub và cũng **không tự sang máy khác**: chép tay (USB, ổ đĩa mạng) cả thư mục `private/` vào cùng vị trí. Kiểm tra bằng `npm run doctor`, dòng "Bản riêng (private/)".

## Cập nhật bản mới

Đóng Claude Code, rồi nhấp đúp `cap-nhat.cmd` trong thư mục `video-skills-suite`, hoặc chạy:

```powershell
& "D:\Editor\video-skills-suite\cap-nhat.cmd"
```

Lệnh này cập nhật cả hai bộ rồi chạy lại bộ cài. Điều cần biết:

- Chỉ dùng được với thư mục tải bằng `git clone`.
- File skill bạn đã tự sửa được cất vào `git stash` và **không tự trả lại**. Xem bằng `git stash list` trong thư mục của bộ đó.
- File của bạn trùng tên với file mới được chuyển vào `_cap-nhat-sao-luu/`.
- Máy có commit riêng: lệnh in `DỪNG` và không đổi gì.
- Máy đã cài từ kho riêng cũ: vẫn cập nhật từ kho đó. Nếu lệnh gặp kho khác lịch sử, nó dừng, không đổi gì và in các bước chuyển sang kho công khai (đổi tên thư mục cũ, tải kho mới, chép dữ liệu riêng sang, chạy lại bộ cài).
- Bộ Content: luật tự học riêng của máy (khối "Bài học bắt buộc" trong `SKILL.md`) được gộp lại sau khi cập nhật.
- Dự án, `ice-workspace/` và `private/` được giữ nguyên.

Chỉ có bộ Content: chạy `git pull --ff-only` trong thư mục đó, rồi `install.cmd --offline`. Git báo file bị trùng thay đổi thì máy này đã chạy `npm run skills:sync`, có luật tự học riêng, hoặc cài từ bản 1.10.0. Chạy `git stash`, rồi pull lại; bản cũ vẫn nằm trong `git stash list`.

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
