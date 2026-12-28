---
name: ai-tips-talking-head
description: "Lên kế hoạch dựng (blueprint) cho video talking-head dạng 'N mẹo dùng AI': từ file giọng đọc + transcript, xuất timeline theo giây, điểm cắt, thẻ prompt, chữ trên hình, gợi ý nhạc, SFX, màu và checklist để tự dựng bằng CapCut. Dùng khi có voice-over + transcript của video mẹo AI và cần bảng dựng."
---

# ai-tips-talking-head

Biến giọng đọc + transcript của video "3 mẹo dùng AI" thành bảng dựng chi tiết để tự dựng CapCut. Skill chỉ viết bảng, không render.

## Cần có

- File giọng đọc (mp3/wav) và transcript (có mốc giờ càng tốt; chỉ có chữ thì skill ước lượng ~2,2-2,8 âm tiết/giây và ghi rõ là ước lượng).
- ffprobe để đo tổng thời lượng.
- Thiếu audio hoặc transcript thì hỏi lại, không tự bịa lời.

## Nhịp phong cách

| Phần | Tỉ trọng | Cách làm |
|---|---|---|
| Hook | ~12% | Cắt nhanh ~1,4 giây/cảnh, tiêu đề chữ hoa đè lên người nói, B-roll chớp, đồ họa kết quả to, số "1" mở mẹo đầu |
| Thân (mỗi mẹo) | ~82% | Người nói dẫn 2-4 s → thẻ prompt gõ chữ dần 5-7 s → ảnh demo có mũi tên input/output 5-7 s → câu chốt lợi ích |
| Kết | ~6% | Chỉ người nói, chữ kêu gọi theo dõi |

Màu kem, nâu, cam; chữ Be Vietnam Pro.

## Đầu ra (luôn đủ 6 phần)

A. Timeline theo nhịp · B. Điểm cắt · C. Prompt tìm hoặc tạo B-roll · D. Kịch bản chữ trên hình · E. Nhạc, SFX, màu · F. Checklist QC.

## Hợp với

- Video mẹo dùng ChatGPT, Claude, Gemini
- Video "3 cách làm X nhanh hơn" có người nói
- Video hướng dẫn phần mềm ngắn

Số đo đầy đủ, mẫu bảng và cách dựng bằng HyperFrames trong `references/chi-tiet.md`.


## Chuẩn dây chuyền (video-skills-suite 2.5.0)

- **Hướng edit:** `talking-head-vi` · **Engine:** cut-silence → auto-subtitle → face-zoom-highlight → add-sfx (FFmpeg/Python); thẻ prompt dựng bằng Remotion overlay hoặc HyperFrames. Blueprint chỉ là bảng dựng; render bằng engine có sẵn, AI chỉ viết dữ liệu (< 400 dòng).
- **Chuyển động mượt:** Zoom bám mặt 1.0→1.12 ở từ nhấn (ease-in-out 8–12 frame), thẻ prompt trượt vào bằng spring, số thứ tự mẹo dùng scale-pop-swap. Mọi xuất hiện/biến mất dùng spring hoặc easing, không nhảy cóc.
- **SFX/nhạc tự động** (theo `auto-sound-design`): whoosh khi sang mẹo mới, pop khi số thứ tự/thẻ prompt bật, impact ở hook, ding ở kết quả. Nhạc nền duck 0.06–0.08 dưới lời, 0.14–0.16 khi không lời; master -14 LUFS.
- **Clone theo video gốc:** có video mẫu → `npm run library:learn -- --video <goc.mp4> --style <ma-moi>` lấy nhịp/màu/LUFS (`clone.json`), dựng theo nhịp đó, rồi `npm run library:compare` (lệch nhịp ≤ 25%) trước khi gửi Demo. Quy trình đầy đủ: skill `reference-clone`.
- **Có mascot/nhân vật:** dùng mascot của `editorial-mascot-reel` (13 pose, nhép miệng theo từ, đổi pose spring) — không dùng emoji thay nhân vật.
- **Giọng:** 1 giọng cố định cả kênh, cấm `atempo`; mốc từng từ bằng `pipe:align` (faster-whisper → sceneBounds).

Skill này được Hải Đăng biên soạn lại
