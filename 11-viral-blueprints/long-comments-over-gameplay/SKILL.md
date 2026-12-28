---
name: long-comments-over-gameplay
description: "Dựng video đọc 2-4 bài đăng hoặc bình luận DÀI trên nền game endless-runner: thẻ đen câu hỏi mở đầu, mỗi bài một thẻ ảnh chụp được giọng TTS đọc trọn 25-40 s, không sticker, không nút kêu gọi. Mặc định build video bằng HyperFrames, hoặc xuất blueprint. Dùng khi có một câu hỏi chủ đề + vài bài tâm sự/kể chuyện dài."
---

# long-comments-over-gameplay

Video "đọc tâm sự trên nền game": ít thẻ, mỗi thẻ dài, chỉ 3 lần cắt trong ~100 s.

## Cần có

- Câu hỏi chủ đề (cho thẻ mở đầu) và 2-4 bài dài nguyên văn (giữ sai chính tả, emoji), có ảnh chụp càng tốt. Bắt buộc, không tự bịa.
- Clip nền endless-runner dọc 9:16 không bản quyền, dài hơn tổng video.
- Giọng TTS nam (ví dụ `edge-tts --voice vi-VN-NamMinhNeural --rate=+15%`, cần internet).
- Muốn render: Node + HyperFrames (`npx hyperframes`).

## Nhịp phong cách

| Phần | Cách làm |
|---|---|
| Thẻ 1 | Thẻ đen bo góc, chữ trắng đậm canh trái, câu hỏi chủ đề |
| Thẻ 2…N | Ảnh chụp nguyên bài, pop vào 0,2 s rồi đứng yên, TTS đọc hết bài |
| Kết | Không outro, thẻ cuối giữ tới hết, ~2 s nhạc |

1 bài = 1 thẻ, không chia nhỏ.

## Chạy

Build: dựng project HyperFrames, `npx hyperframes check` rồi `npx hyperframes render -q high`. Chỉ muốn blueprint thì xuất 6 phần như `short-comments-over-gameplay`, bỏ sticker và nút.

## Hợp với

- Video đọc confession, góc khuất nghề nghiệp
- Video kể chuyện dài từ bài đăng mạng xã hội
- Kênh không lộ mặt

Nội dung thù ghét, quấy rối cá nhân, khiêu dâm thì không dựng. Số đo đầy đủ trong `references/chi-tiet.md`.


## Chuẩn dây chuyền (video-skills-suite 2.5.0)

- **Hướng edit:** `remotion-social` · **Engine:** Remotion hoặc HyperFrames; chữ bài tâm sự cuộn theo TTS. Blueprint chỉ là bảng dựng; render bằng engine có sẵn, AI chỉ viết dữ liệu (< 400 dòng).
- **Chuyển động mượt:** Cuộn chữ tuyến tính theo mốc từ (sceneBounds), đoạn mới fade-up 8 frame, không nhảy cóc. Mọi xuất hiện/biến mất dùng spring hoặc easing, không nhảy cóc.
- **SFX/nhạc tự động** (theo `auto-sound-design`): thưa: whoosh-soft khi đổi đoạn, riser trước plot-twist. Nhạc nền duck 0.06–0.08 dưới lời, 0.14–0.16 khi không lời; master -14 LUFS.
- **Clone theo video gốc:** có video mẫu → `npm run library:learn -- --video <goc.mp4> --style <ma-moi>` lấy nhịp/màu/LUFS (`clone.json`), dựng theo nhịp đó, rồi `npm run library:compare` (lệch nhịp ≤ 25%) trước khi gửi Demo. Quy trình đầy đủ: skill `reference-clone`.
- **Có mascot/nhân vật:** dùng mascot của `editorial-mascot-reel` (13 pose, nhép miệng theo từ, đổi pose spring) — không dùng emoji thay nhân vật.
- **Giọng:** 1 giọng cố định cả kênh, cấm `atempo`; mốc từng từ bằng `pipe:align` (faster-whisper → sceneBounds).

Skill này được Hải Đăng biên soạn lại
