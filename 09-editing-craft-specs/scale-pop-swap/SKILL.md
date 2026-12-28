---
name: scale-pop-swap
description: "Đổi vật bằng thu nhỏ rồi bật ra (scale pop swap): vật đang đứng thu nhỏ về một điểm, vật mới bật to ra đúng chỗ đó, nhún nhẹ khi dừng. Dùng cho hook 'thay đổi' nhanh, liệt kê nhiều món."
---

# scale-pop-swap

## Thông số
Máy đứng yên, nền giữ nguyên. Thu nhỏ 0,15-0,25 s; bật ra 0,2-0,3 s, vượt 110% rồi về 100% (overshoot); có âm "pop".

## ffmpeg
```bash
# Cần vật đã tách nền (vat2.png) và cảnh nền không có vật (nen.mp4)
ffmpeg -i nen.mp4 -loop 1 -i vat2.png -filter_complex "[1]scale=w='iw*min(1.1,max(0.01,(t-<T0>)/0.25*1.1))':h=-2:eval=frame[o];[0][o]overlay=x=<cx>-w/2:y=<cy>-h/2:shortest=1" out.mp4
```

## CapCut
Quay nền trống, tách nền từng vật (Cắt ảnh tùy chỉnh). Keyframe cỡ vật cũ về 0, keyframe vật mới từ 0 lên 110% rồi 100%, thêm âm pop.

## Hợp với
- Review, unbox sản phẩm, liệt kê nhiều món
- Video top 5, so sánh đồ vật
- Hook "thay đổi" nhanh ở 3 giây đầu


## Chuẩn dây chuyền (video-skills-suite 2.5.0)

- **Hướng edit:** `editorial-mascot / talking-head-vi / remotion-social` · **Engine:** Remotion spring hoặc FFmpeg scale overlay. Blueprint chỉ là bảng dựng; render bằng engine có sẵn, AI chỉ viết dữ liệu (< 400 dòng).
- **Chuyển động mượt:** Thu 0,15–0,25s → bật overshoot 110% → về 100% (spring damping 11–13). Mọi xuất hiện/biến mất dùng spring hoặc easing, không nhảy cóc.
- **SFX/nhạc tự động** (theo `auto-sound-design`): pop đúng frame bật ra (bắt buộc). Nhạc nền duck 0.06–0.08 dưới lời, 0.14–0.16 khi không lời; master -14 LUFS.
- **Clone theo video gốc:** có video mẫu → `npm run library:learn -- --video <goc.mp4> --style <ma-moi>` lấy nhịp/màu/LUFS (`clone.json`), dựng theo nhịp đó, rồi `npm run library:compare` (lệch nhịp ≤ 25%) trước khi gửi Demo. Quy trình đầy đủ: skill `reference-clone`.
- **Có mascot/nhân vật:** dùng mascot của `editorial-mascot-reel` (13 pose, nhép miệng theo từ, đổi pose spring) — không dùng emoji thay nhân vật.
- **Giọng:** 1 giọng cố định cả kênh, cấm `atempo`; mốc từng từ bằng `pipe:align` (faster-whisper → sceneBounds).

Skill này được tạo bởi Hải Đăng
