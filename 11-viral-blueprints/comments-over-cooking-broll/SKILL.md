---
name: comments-over-cooking-broll
description: "Lên blueprint video ~60 s: mở bằng ảnh chụp đoạn chat lộ dần từng tin, rồi chuỗi ảnh chụp bình luận Facebook thật được đọc bằng giọng TTS, trên nền B-roll nấu ăn/ASMR chạy liên tục, có meme reaction và sticker chữ. Dùng khi có ảnh chụp một đoạn chat drama + bình luận và muốn video kiểu bình luận trên nền nấu ăn."
---

# comments-over-cooking-broll

Cùng họ với `short-comments-over-gameplay` nhưng nền là B-roll nấu ăn, pha đồ uống (hoặc cận cảnh bắt mắt khác), mở đầu bằng đoạn chat thật.

## Cần có

- Ảnh chụp đoạn chat (tốt nhất nhiều bản chụp, bản sau dài hơn; chỉ có 1 ảnh thì skill cắt thành nhiều lát).
- Ảnh chụp bình luận thật, giữ nguyên avatar, tên, số like. Không tự bịa hội thoại hay bình luận.
- 1 clip B-roll filler (không cần khớp chủ đề), tùy chọn 1 clip meme reaction đã tách nền.
- Giọng TTS (mặc định 1 giọng nữ, ví dụ `vi-VN-HoaiMyNeural`).

## Nhịp phong cách

| Phần | Tỉ trọng | Cách làm |
|---|---|---|
| Hook | ~34% | Ảnh chụp chat lộ dần: mỗi nhịp thay bằng ảnh dài hơn, neo mép trên, tin cũ đứng yên |
| Chèn | ~5% | Meme reaction góc dưới trái, sticker chữ chơi chữ |
| Thân | ~60% | Mỗi bình luận một ảnh chụp, reply lồng chồng lệch lên thẻ trước, thẻ giữ theo độ dài câu |

Khoảng 40 lần đổi thẻ trong 60 s; nền không cắt theo thẻ.

## Đầu ra

Mặc định blueprint 6 phần (timeline, cắt, nguồn, lời TTS, nhạc/màu, checklist). Muốn render thì dựng HyperFrames khi đã đủ tài nguyên.

## Hợp với

- Video drama mạng xã hội, "hóng biến"
- Video tổng hợp bình luận hài
- Kênh nấu ăn muốn thêm dạng nội dung giải trí

Che thông tin cá nhân nếu cần; nội dung nhắm quấy rối một người thì dừng. Số đo đầy đủ trong `references/chi-tiet.md`.


## Chuẩn dây chuyền (video-skills-suite 2.5.0)

- **Hướng edit:** `remotion-social` · **Engine:** Remotion hoặc HyperFrames; b-roll nấu ăn + khung chat lộ dần. Blueprint chỉ là bảng dựng; render bằng engine có sẵn, AI chỉ viết dữ liệu (< 400 dòng).
- **Chuyển động mượt:** Tin nhắn chat trượt lên + bubble scale 0.9→1 mỗi tin, b-roll cắt theo beat (beat-sync-editing). Mọi xuất hiện/biến mất dùng spring hoặc easing, không nhảy cóc.
- **SFX/nhạc tự động** (theo `auto-sound-design`): bubble mỗi tin nhắn, pop bình luận, whoosh-soft khi đổi b-roll. Nhạc nền duck 0.06–0.08 dưới lời, 0.14–0.16 khi không lời; master -14 LUFS.
- **Clone theo video gốc:** có video mẫu → `npm run library:learn -- --video <goc.mp4> --style <ma-moi>` lấy nhịp/màu/LUFS (`clone.json`), dựng theo nhịp đó, rồi `npm run library:compare` (lệch nhịp ≤ 25%) trước khi gửi Demo. Quy trình đầy đủ: skill `reference-clone`.
- **Có mascot/nhân vật:** dùng mascot của `editorial-mascot-reel` (13 pose, nhép miệng theo từ, đổi pose spring) — không dùng emoji thay nhân vật.
- **Giọng:** 1 giọng cố định cả kênh, cấm `atempo`; mốc từng từ bằng `pipe:align` (faster-whisper → sceneBounds).

Skill này được Hải Đăng biên soạn lại
