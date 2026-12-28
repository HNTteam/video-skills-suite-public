---
name: cut-on-action
description: "Cut on action (cắt theo hành động): cắt đúng giữa một động tác (bước, ngồi xuống, đưa tay, nhảy) và tiếp động tác đó ở cảnh sau, góc khác hoặc nơi khác. Mắt bám theo động tác nên không thấy vết cắt."
---

# cut-on-action

## Thông số
Cắt ở khoảng 1/3 đến 1/2 động tác; cảnh sau bắt đầu sớm hơn điểm cắt 2-3 khung (lặp nhẹ) để động tác liền; hướng chuyển động giữ cùng chiều.

## ffmpeg
```bash
# Tìm khung có chuyển động lớn nhất (giữa động tác) để chọn điểm cắt
ffmpeg -i a.mp4 -vf "select='gt(scene,0)',metadata=print:key=lavfi.scene_score" -f null - 2>&1 | grep scene_score
ffmpeg -ss <đầu> -to <điểm_cắt> -i a.mp4 -c:v libx264 -crf 18 a1.mp4 ; ffmpeg -ss <điểm_khớp-0.08> -i b.mp4 -c:v libx264 -crf 18 b1.mp4
```

## CapCut
Quay cùng động tác ở hai góc hoặc hai nơi. Cắt clip 1 ở giữa động tác, cắt clip 2 lùi lại 2-3 khung trước chỗ động tác đó rồi đặt liền nhau.

## Hợp với
- Video nhảy, tập thể dục, thể thao
- Vlog, video nấu ăn nhiều góc máy
- Video thời trang có xoay người, bước đi


## Chuẩn dây chuyền (video-skills-suite 2.5.0)

- **Hướng edit:** `fast-media / talking-head-vi` · **Engine:** FFmpeg / Remotion. Blueprint chỉ là bảng dựng; render bằng engine có sẵn, AI chỉ viết dữ liệu (< 400 dòng).
- **Chuyển động mượt:** Cắt đúng giữa động tác (frame có motion blur), không để 2 frame trùng. Mọi xuất hiện/biến mất dùng spring hoặc easing, không nhảy cóc.
- **SFX/nhạc tự động** (theo `auto-sound-design`): swipe hoặc whoosh-soft trùng frame cắt. Nhạc nền duck 0.06–0.08 dưới lời, 0.14–0.16 khi không lời; master -14 LUFS.
- **Clone theo video gốc:** có video mẫu → `npm run library:learn -- --video <goc.mp4> --style <ma-moi>` lấy nhịp/màu/LUFS (`clone.json`), dựng theo nhịp đó, rồi `npm run library:compare` (lệch nhịp ≤ 25%) trước khi gửi Demo. Quy trình đầy đủ: skill `reference-clone`.
- **Có mascot/nhân vật:** dùng mascot của `editorial-mascot-reel` (13 pose, nhép miệng theo từ, đổi pose spring) — không dùng emoji thay nhân vật.
- **Giọng:** 1 giọng cố định cả kênh, cấm `atempo`; mốc từng từ bằng `pipe:align` (faster-whisper → sceneBounds).

Skill này được tạo bởi Hải Đăng
