---
name: ai-tips-remotion
description: "Dựng video dạng 'N mẹo dùng AI' (người nói + thẻ prompt + ảnh demo) bằng Remotion từ blueprint của ai-tips-talking-head: video thu thành khung nhỏ khi hiện thẻ, hook có vignette và zoom mặt, punch-in ở câu chốt, Ken Burns, SFX. Dùng khi đã có video gốc, transcript, blueprint và muốn render bằng Remotion."
---

# ai-tips-remotion

Bản dựng bằng code (Remotion, React/TypeScript) cho phong cách `ai-tips-talking-head`. Không tạo phong cách mới, chỉ dựng đúng blueprint.

## Cần có

- Video gốc người nói, transcript từng từ, blueprint từ `ai-tips-talking-head`.
- Node + project Remotion, font Be Vietnam Pro, SFX của bạn.

## Trình tự

1. Đọc blueprint, đổi mốc giây sang frame (30 fps, 1080×1920).
2. Viết `theme.ts` (màu kem, nâu, cam, đỏ; font) trước.
3. Viết hàm chế độ video theo thời điểm (đầy khung / khung nhỏ / ẩn) và thứ tự lớp: khung người nói luôn nổi trên thẻ.
4. Dựng từng cảnh Hook → mẹo ×N → Kết, xem trong `npx remotion studio` sau mỗi cảnh.
5. Render `npx remotion render`, đặt tên phiên bản tăng dần.

## Cơ chế bắt buộc

- Animation là hàm thuần của frame, không `Math.random()`, `Date.now()`.
- Nội dung thẻ chừa chỗ cho khung người nói, không canh giữa cả khung.
- Từ tiếng Việt không bị ngắt dòng giữa từ; nhãn tự giãn theo chữ.
- Không tự lấy ảnh người thật trên mạng làm hình minh họa.

## Hợp với

- Video mẹo AI, mẹo phần mềm muốn dựng lặp lại nhiều tập bằng code
- Kênh muốn một khuôn dựng cố định, chỉ thay lời và thẻ

Chi tiết từng cơ chế (vignette hook, punch-in, Ken Burns, SFX) trong `references/chi-tiet.md`.


## Chuẩn dây chuyền (video-skills-suite 2.5.0)

- **Hướng edit:** `talking-head-vi` · **Engine:** Remotion (tracks/01-remotion-social) — viết dữ liệu cảnh, không viết engine mới. Blueprint chỉ là bảng dựng; render bằng engine có sẵn, AI chỉ viết dữ liệu (< 400 dòng).
- **Chuyển động mượt:** Thẻ mẹo vào bằng spring (damping 14–16), highlight quẹt 10–26 frame, đổi cảnh trượt + blur 6–8 frame. Mọi xuất hiện/biến mất dùng spring hoặc easing, không nhảy cóc.
- **SFX/nhạc tự động** (theo `auto-sound-design`): pop thẻ, swipe highlight, whoosh đổi cảnh — lấy cue tự động như autoSound.tsx của editorial-mascot. Nhạc nền duck 0.06–0.08 dưới lời, 0.14–0.16 khi không lời; master -14 LUFS.
- **Clone theo video gốc:** có video mẫu → `npm run library:learn -- --video <goc.mp4> --style <ma-moi>` lấy nhịp/màu/LUFS (`clone.json`), dựng theo nhịp đó, rồi `npm run library:compare` (lệch nhịp ≤ 25%) trước khi gửi Demo. Quy trình đầy đủ: skill `reference-clone`.
- **Có mascot/nhân vật:** dùng mascot của `editorial-mascot-reel` (13 pose, nhép miệng theo từ, đổi pose spring) — không dùng emoji thay nhân vật.
- **Giọng:** 1 giọng cố định cả kênh, cấm `atempo`; mốc từng từ bằng `pipe:align` (faster-whisper → sceneBounds).

Skill này được Hải Đăng biên soạn lại
