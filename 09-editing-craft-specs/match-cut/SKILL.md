---
name: match-cut
description: "Match cut: cắt nối hai cảnh khác nơi nhưng cùng dáng, cùng động tác, cùng vị trí và cỡ chủ thể trong khung, nên mắt người xem thấy liền mạch. Dùng khi đổi địa điểm, đổi đồ, đổi thời gian mà giữ một 'nhịp' chung."
---

# match-cut

## Thông số
Chủ thể lệch vị trí dưới 5% khung và lệch cỡ dưới 10%; cắt giữa động tác; mỗi đoạn 0,8-2 s.

## ffmpeg
```bash
ffmpeg -sseof -0.04 -i a.mp4 -frames:v 1 a_cuoi.png ; ffmpeg -i b.mp4 -frames:v 1 b_dau.png   # so cạnh nhau
ffmpeg -i b.mp4 -vf "scale=iw*1.06:-2,crop=720:1280:<x>:<y>" b_khop.mp4   # chỉnh cỡ, vị trí cho khớp A
ffmpeg -f concat -safe 0 -i ds.txt -c:v libx264 -crf 18 out.mp4
```

## CapCut
Quay cùng một tư thế hoặc động tác ở nhiều nơi. Đặt các clip liền nhau, bật lớp phủ mờ của clip trước để chỉnh vị trí, cỡ clip sau cho khớp, rồi cắt mỗi đoạn 1-2 giây.

## Hợp với
- Video đổi trang phục, đổi kiểu tóc
- Vlog du lịch: cùng câu nói hoặc cùng dáng ở nhiều địa điểm
- Video kể chuyện: cùng nhân vật qua các thời kỳ


## Chuẩn dây chuyền (video-skills-suite 2.5.0)

- **Hướng edit:** `fast-media / reference-remake` · **Engine:** FFmpeg / Remotion. Blueprint chỉ là bảng dựng; render bằng engine có sẵn, AI chỉ viết dữ liệu (< 400 dòng).
- **Chuyển động mượt:** Khớp vị trí + kích thước vật thể 2 cảnh (sai lệch < 3% khung), có thể kèm zoom nhẹ 1.0→1.05. Mọi xuất hiện/biến mất dùng spring hoặc easing, không nhảy cóc.
- **SFX/nhạc tự động** (theo `auto-sound-design`): whoosh hoặc impact nhẹ đúng frame cắt. Nhạc nền duck 0.06–0.08 dưới lời, 0.14–0.16 khi không lời; master -14 LUFS.
- **Clone theo video gốc:** có video mẫu → `npm run library:learn -- --video <goc.mp4> --style <ma-moi>` lấy nhịp/màu/LUFS (`clone.json`), dựng theo nhịp đó, rồi `npm run library:compare` (lệch nhịp ≤ 25%) trước khi gửi Demo. Quy trình đầy đủ: skill `reference-clone`.
- **Có mascot/nhân vật:** dùng mascot của `editorial-mascot-reel` (13 pose, nhép miệng theo từ, đổi pose spring) — không dùng emoji thay nhân vật.
- **Giọng:** 1 giọng cố định cả kênh, cấm `atempo`; mốc từng từ bằng `pipe:align` (faster-whisper → sceneBounds).

Skill này được tạo bởi Hải Đăng
