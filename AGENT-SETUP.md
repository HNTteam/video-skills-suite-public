# Dành cho AI Agent: cài đặt hoặc cập nhật bộ dựng video

> For AI agents (Claude Code, Codex, Cursor, Antigravity…): follow these steps exactly, in order. Talk to the user in Vietnamese.

Kho: `https://github.com/HNTteam/video-skills-suite-public` (bộ Edit). Bộ đi kèm: `https://github.com/HNTteam/content-creator-suite-public` (bộ Content).

## Luật

- Không chạy lệnh tải-rồi-chạy-thẳng (`curl … | sh`, `iwr … | iex`). Luôn `git clone` trước, rồi chạy file trong thư mục vừa clone.
- Không đổi Execution Policy hay cài đặt bảo mật của máy, không đòi quyền quản trị (chỉ khi winget tự hỏi thì để người dùng tự bấm).
- Không xoá, không ghi đè dữ liệu của người dùng: `projects/`, `studio-library/voices/`, `studio-library/BRAND_SYSTEM.md`, `studio-library/voice-use.json`, `workspace.local.json`.
- Mỗi máy chỉ một bản bộ Edit. Đã có thì cập nhật bản đó, **không clone bản thứ hai**.
- Lệnh báo `DỪNG` hoặc `LỖI`: dừng lại, đọc nguyên văn cho người dùng, làm theo hướng dẫn in ra. Không tự xoá thư mục để "cài lại cho sạch".

## Bước 1 — Hệ điều hành và thư mục cha

- Windows: thư mục cha = chỗ người dùng nói; không nói thì `D:\Editor` nếu máy có ổ D, không thì `C:\Editor`.
- macOS / Linux: `~/Editor`.
- Windows: đường dẫn thư mục bộ Edit nên ngắn (dưới ~100 ký tự). Windows không mở được file .exe có đường dẫn dài quá 260 ký tự, nên đường dẫn quá dài làm hỏng bước render; khi đó `doctor` báo FAIL. Dấu cách và chữ tiếng Việt thì dùng được.

Bố cục chuẩn (hai bộ nằm cạnh nhau):

```
<cha>/
  video-skills-suite/       bộ Edit (kho này)
    projects/<ma-du-an>/    mọi dự án mới (tạo bằng npm run pipe:new)
  Content Creator/          bộ Content (tùy chọn)
  AGENTS.md, CLAUDE.md      bộ cài tự sinh, mỗi bộ một khối riêng
```

## Bước 2 — Tìm bản đã cài

Dừng ở chỗ đầu tiên có thư mục chứa `pipeline.config.json` của bộ này:

1. Thư mục người dùng nêu.
2. File chỉ đường `~/.editor-suites.json` (Windows: `%USERPROFILE%\.editor-suites.json`), khoá `"edit"`.
3. `D:\Editor\video-skills-suite`, `C:\Editor\video-skills-suite`, `~/Editor/video-skills-suite`.
4. Thư mục hiện tại và thư mục cha của nó.

## Bước 3a — Chưa có: cài

1. Thiếu Git thì cài: Windows `winget install -e --id Git.Git`; macOS `xcode-select --install` (hoặc `brew install git`); Linux `sudo apt-get install -y git`. Cài xong mở terminal mới.
2. Tải về:
   ```
   git clone -c core.longpaths=true https://github.com/HNTteam/video-skills-suite-public.git "<cha>/video-skills-suite"
   ```
3. Chạy lệnh đầu vào (tự cài Node, Python, ffmpeg nếu thiếu):
   - Windows: `"<cha>\video-skills-suite\setup.cmd" --with-content`
   - macOS / Linux: `bash "<cha>/video-skills-suite/setup.sh" --with-content`
   Bỏ `--with-content` nếu người dùng chỉ cần bộ Edit.

## Bước 3b — Đã có: cập nhật

Chạy đúng lệnh `setup.cmd` / `setup.sh` ở thư mục tìm được (hoặc `npm run update` trong thư mục đó). Lệnh tự nhận ra bản đã cài, cập nhật từ GitHub, giữ dữ liệu riêng và phần tự học của máy, rồi chạy lại bộ cài.
Bản cài từ kho cũ khác lịch sử hoặc bản tải zip: lệnh in `DỪNG` kèm các bước chuyển — làm theo, không tự xoá gì.

## Bước 4 — Kiểm tra và báo cáo

Dòng cuối luôn là `KẾT QUẢ: CÀI MỚI OK`, `KẾT QUẢ: CẬP NHẬT OK` hoặc `KẾT QUẢ: CẦN XỬ LÝ: …`. Báo người dùng: thư mục, phiên bản (`package.json`), số skill, các dòng `FAIL` / `MISS` / `LỖI` của doctor và cách sửa doctor gợi ý. Kiểm lại bất cứ lúc nào: `npm run doctor`.

## Bước 5 — Bắt đầu làm việc

- Đọc `MASTER_PROMPT_VI.md` (luật chung, nút bấm, các điểm duyệt) và `SYSTEM_GUIDE_VI.md`.
- Xem phong cách có sẵn: `npm run style:demo -- --list`; xem demo một phong cách: `npm run style:demo -- --style <id>`.
- Dự án mới: `npm run pipe:new -- --name <ma-du-an> --track <huong> [--style <id>]` → tạo `projects/<ma-du-an>/00-intake … 07-delivery`.
- Dự án mang từ máy khác: chép thư mục dự án vào `projects/`, (dùng giọng clone thì chép cả `studio-library/voices/<ten>`), rồi `npm run project -- check <ma-du-an> --fix`.
