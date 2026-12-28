# Mẫu dự án trống

Cấu trúc một dự án của bộ dựng video. **Không chép tay thư mục này** — tạo dự án mới bằng lệnh, lệnh tạo đúng cấu trúc này trong `projects/<ma-du-an>/` kèm brief và trạng thái:

```bash
npm run pipe:new -- --name <ma-du-an> --track <huong> [--style <id>] [--title "..."] [--ref <video-mau.mp4>]
```

| Thư mục | Công đoạn | Bỏ gì vào |
| --- | --- | --- |
| `00-intake/` | Kiểm kê | `footage/`, `sound/`, `voice/`, `script/`, `voiceover/`, `fonts/`, `vfx-sfx-notes/`, `reference/` (video mẫu) |
| `01-research-style/` | Kịch bản & phong cách | `episode.json`, ghi chú phong cách |
| `02-assets/` | Tư liệu hình | SVG gốc/sạch, thẻ, mascot |
| `03-audio-voice/` | Giọng & âm thanh | `voice.wav`, `words.json`, nhạc, SFX |
| `04-build-render/` | Dựng | engine của dự án, `rendered.mp4` |
| `05-client-demo/` | Duyệt Demo | `demo-vN.mp4` có watermark |
| `06-master-qa/` | Master & QC | `master.mp4`, báo cáo QC |
| `07-delivery/` | Bàn giao | bản cuối |

Dự án đã làm chỉ nằm trên máy của bạn (`projects/` không bao giờ lên GitHub). Đổi máy: chép `projects/<ma-du-an>/` sang máy mới rồi chạy `npm run project -- check <ma-du-an> --fix`.
