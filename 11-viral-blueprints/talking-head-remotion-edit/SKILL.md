---
name: talking-head-remotion-edit
description: "Dựng video talking-head tiếng Việt từ file quay thô chưa cắt bằng Remotion: tự cắt khoảng lặng và tiếng ậm ừ theo transcript từng từ (duyệt kế hoạch cắt trước), chèn SFX dồn vào hook, hiện logo khi người nói nhắc tên thương hiệu, phụ đề karaoke. Dùng khi có file raw talking-head và một project Remotion."
---

# talking-head-remotion-edit

File raw → video sạch: cắt ậm ừ + phụ đề + logo + SFX. Mọi mốc giờ tính từ transcript của chính file đó.

## Cần có

- File raw (mp4/mov) một người nói; kịch bản gốc nếu có (giúp sửa tên riêng ASR nghe sai).
- Node + một project Remotion (`npx create-video@latest`), ffmpeg, Python + `faster-whisper`.
- Font tiếng Việt có dấu (Be Vietnam Pro), thư mục logo SVG và SFX của bạn. Bộ không kèm logo, SFX.

## Quy trình

1. Đo + bóc lời từng từ bằng faster-whisper (không đoán).
2. Lập kế hoạch cắt (khoảng lặng, từ đệm đứng một mình, câu nói lại) và DỪNG cho người dùng duyệt.
3. Cắt thật bằng ffmpeg, dời mốc từ theo đoạn đã cắt.
4. Dựng composition Remotion: video, phụ đề karaoke, logo khi nhắc tên, SFX.
5. Xem trong `npx remotion studio`, đạt rồi mới `npx remotion render`.

## Luật cắt chính

- Chỉ cắt "à, ừm, ờ" khi đứng một mình, không cắt từ có nghĩa.
- Nói lặp thì giữ lần nói sau cùng, trọn câu.
- Mối cắt không để giật tiếng.

## Hợp với

- Video hướng dẫn, chia sẻ kiến thức quay một mình
- Review công cụ AI, phần mềm (có logo hiện đúng lúc)
- Podcast cắt ngắn dọc 9:16

Luật cắt, phụ đề, logo chi tiết trong `references/chi-tiet.md`. Đồ hoạ 3 pha, chữ hook bóng mềm, SFX trọn đuôi: `references/quy-tac-motion-talking-head.md`.

## Để Xưởng Dựng tách lớp được (v3.2)

Chạy theo dây chuyền (`talking-head-vi`) thì sau mỗi bước script chép **file kế hoạch JSON** vào
`projects/<du-an>/04-build-render/talking-head/` và để video cuối của chuỗi ở `04-build-render/rendered.mp4`:
`cut.plan.json` (cut-silence — bắt buộc) · `zoom.plan.json` (face-zoom-highlight) · `<out>.plan.json` (auto-subtitle) ·
`sfx_cues.json` + `<out>.sfxreport.json` (add-sfx) · tuỳ chọn `talking-head.json` khai B-roll / lớp phủ đã ghép vào hình
(mẫu trong skill `editor-studio`). Khi đó `pipe:demo` dựng timeline trên **footage gốc**: mỗi đoạn giữ = 1 clip thật (kéo mép
lấy lại khoảng lặng đã cắt), zoom = keyframe, phụ đề + SFX gắn với đoạn. Thiếu `cut.plan.json` → Xưởng Dựng chỉ có 1 clip ĐÃ GỘP.


## Chuẩn dây chuyền (video-skills-suite 2.5.0)

- **Hướng edit:** `talking-head-vi` · **Engine:** cut-silence → auto-subtitle → Remotion (logo, sub, b-roll). Blueprint chỉ là bảng dựng; render bằng engine có sẵn, AI chỉ viết dữ liệu (< 400 dòng).
- **Chuyển động mượt:** Jump-cut sạch (không để lại khung đen), sub karaoke đổi màu từ đang nói, logo trượt vào 0,3s. Mọi xuất hiện/biến mất dùng spring hoặc easing, không nhảy cóc.
- **SFX/nhạc tự động** (theo `auto-sound-design`): add-sfx (hook weighting) + whoosh-soft ở điểm cắt (--auto-sfx-cuts). Nhạc nền duck 0.06–0.08 dưới lời, 0.14–0.16 khi không lời; master -14 LUFS.
- **Clone theo video gốc:** có video mẫu → `npm run library:learn -- --video <goc.mp4> --style <ma-moi>` lấy nhịp/màu/LUFS (`clone.json`), dựng theo nhịp đó, rồi `npm run library:compare` (lệch nhịp ≤ 25%) trước khi gửi Demo. Quy trình đầy đủ: skill `reference-clone`.
- **Có mascot/nhân vật:** dùng mascot của `editorial-mascot-reel` (13 pose, nhép miệng theo từ, đổi pose spring) — không dùng emoji thay nhân vật.
- **Giọng:** 1 giọng cố định cả kênh, cấm `atempo`; mốc từng từ bằng `pipe:align` (faster-whisper → sceneBounds).

Skill này được Hải Đăng biên soạn lại
