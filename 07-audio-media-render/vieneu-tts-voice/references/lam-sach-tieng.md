# Làm sạch tiếng (`voice:clean`)

| Cần | Lệnh | Cần gì |
|---|---|---|
| Lọc ồn nền đều (quạt, máy lạnh, xì) | `npm run voice:clean -- --in <file> [--muc nhe\|vua\|manh]` | ffmpeg |
| Như trên, giữ hình của video | thêm `--ghep-video` | ffmpeg |
| Tách giọng khỏi nhạc nền | `npm run voice:clean -- --in <file> --tach-nhac` | VoiceStudio kèm Demucs, mô hình `htdemucs` 84 MB |
| Xem máy có đủ chưa | `npm run voice:clean -- --kiem` | |

- File gốc chỉ đọc. Kết quả ở `workspace/voice-clean/<tên>/` hoặc `--out`: `tieng-sach.wav`, hoặc `giong.wav` + `nhac-nen.wav`, kèm `bao-cao.json` (mức nền và lời trước/sau, độ lệch thời lượng, công cụ, giấy phép).
- Bắt đầu bằng `vua`. Giọng nghe méo, như dưới nước thì xuống `nhe`. Lọc không chữa được tiếng vang hay tiếng người khác nói chen.
- Lọc ồn chạy bằng ffmpeg, không qua VoiceStudio: bộ làm sạch của VoiceStudio cắt khoảng lặng đầu cuối, làm lệch tiếng với hình.
- Mô hình tách nhạc: `htdemucs` (`adefossez/HTDemucs`, 84 MB), đặt trong `cache/` của VoiceStudio; xóa thì bỏ thư mục `cache/models--adefossez--HTDemucs`. Mã Demucs là MIT nhưng trọng số không ghi giấy phép riêng, nên không mặc định coi giọng và nhạc tách ra là dùng thương mại được. Chạy bằng CPU, mất khoảng vài lần thời lượng của file.
- Thiếu mô hình thì lệnh dừng và in nguồn, không tự tải. Hỏi người dùng rồi mới tải.
- Video của người khác: thêm `--video-mau`. Nhạc và giọng tách ra chỉ để phân tích nhịp, không đưa vào thành phẩm; không clone giọng khi người nói chưa đồng ý.
