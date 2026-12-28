---
name: short-comments-over-gameplay
description: "Lên blueprint video ngắn (~30 s) đọc chuỗi bình luận mạng xã hội trên nền gameplay chạy liên tục: tấm biển câu chủ đề ở khung đầu, mỗi bình luận một thẻ ảnh chụp có giọng TTS đọc, sticker meme ở câu chốt, nút Like/Follow cuối. Dùng khi có một câu chủ đề + danh sách bình luận và muốn video tổng hợp bình luận."
---

# short-comments-over-gameplay

Video "bình luận dạo": không có người nói, nền gameplay (Minecraft parkour, Subway Surfers...) chạy suốt, phía trên lần lượt từng ảnh chụp bình luận được đọc bằng TTS.

## Cần có

- Câu chủ đề (1 câu gây tranh luận) và danh sách bình luận nguyên văn kèm nền tảng (Facebook, Instagram, Threads...). Bắt buộc, không tự bịa bình luận.
- Clip gameplay dọc 9:16, sticker meme cho câu chốt (thiếu thì skill gợi ý tên meme).
- Giọng TTS: tự tạo trong CapCut hoặc để blueprint ghi sẵn lời từng câu.

## Nhịp phong cách

| Phần | Cách làm |
|---|---|
| Hook | Tấm biển trắng chữ đen đậm, cắt cứng, giữ ~0,23 s |
| Thân | Mỗi thẻ giữ đúng thời lượng TTS đọc + 0,3 s; câu chốt thêm sticker; nền không cắt |
| Kết | Thẻ cuối giữ + cụm nút đỏ Like/Subscribe/Follow, ~1,5 s cuối chỉ nhạc |

Chưa có audio thì ước lượng ~4,5 âm tiết/giây + 0,3 s đệm mỗi câu.

## Đầu ra

Timeline theo thẻ, danh sách chuyển thẻ, nguồn cần chuẩn bị, lời TTS, nhạc/màu, checklist.

## Hợp với

- Video tổng hợp bình luận về một câu nói viral
- Video "dân mạng nói gì về..."
- Kênh không lộ mặt, làm số lượng nhiều

Số đo đầy đủ và cách dựng bằng HyperFrames trong `references/chi-tiet.md`.


## Chuẩn dây chuyền (video-skills-suite 2.5.0)

- **Hướng edit:** `remotion-social` · **Engine:** Remotion hoặc HyperFrames; nền gameplay chạy liên tục, thẻ bình luận là lớp trên. Blueprint chỉ là bảng dựng; render bằng engine có sẵn, AI chỉ viết dữ liệu (< 400 dòng).
- **Chuyển động mượt:** Thẻ bình luận bật bằng spring overshoot 104%→100% đúng lúc TTS bắt đầu đọc, sticker meme pop + lắc nhẹ, nền không cắt. Mọi xuất hiện/biến mất dùng spring hoặc easing, không nhảy cóc.
- **SFX/nhạc tự động** (theo `auto-sound-design`): pop mỗi thẻ (sớm 2 frame trước TTS), impact + sticker ở câu chốt, click ở nút Like/Follow. Nhạc nền duck 0.06–0.08 dưới lời, 0.14–0.16 khi không lời; master -14 LUFS.
- **Clone theo video gốc:** có video mẫu → `npm run library:learn -- --video <goc.mp4> --style <ma-moi>` lấy nhịp/màu/LUFS (`clone.json`), dựng theo nhịp đó, rồi `npm run library:compare` (lệch nhịp ≤ 25%) trước khi gửi Demo. Quy trình đầy đủ: skill `reference-clone`.
- **Có mascot/nhân vật:** dùng mascot của `editorial-mascot-reel` (13 pose, nhép miệng theo từ, đổi pose spring) — không dùng emoji thay nhân vật.
- **Giọng:** 1 giọng cố định cả kênh, cấm `atempo`; mốc từng từ bằng `pipe:align` (faster-whisper → sceneBounds).

Skill này được Hải Đăng biên soạn lại
