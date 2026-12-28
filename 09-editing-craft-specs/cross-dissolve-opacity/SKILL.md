---
name: cross-dissolve-opacity
description: "Chuyển cảnh hòa tan (cross dissolve) bằng keyframe độ mờ (opacity) 0 lên 100. Dùng khi hai cảnh cùng bố cục hoặc cùng người, muốn chuyển êm, cảm giác thời gian trôi."
---

# cross-dissolve-opacity

## Thông số
Chồng 0,4-1,0 s. Hai cảnh cùng góc máy, cùng cỡ người thì đẹp nhất (người đứng yên, nền đổi = "đổi chỗ trong chớp mắt").

## ffmpeg
```bash
ffmpeg -i a.mp4 -i b.mp4 -filter_complex "[0][1]xfade=transition=fade:duration=0.6:offset=<giây>" -c:v libx264 -crf 18 out.mp4
# Âm thanh đi kèm: [0:a][1:a]acrossfade=d=0.6
```

## CapCut
Đặt clip 2 lên track phủ, đầu clip 2 chồng lên cuối clip 1. Keyframe độ mờ 0 ở đầu clip 2, keyframe 100 ở điểm cuối clip 1.

## Hợp với
- Video đổi trang phục, before/after làm đẹp, trang trí nhà
- Vlog, du lịch: chuyển giờ trong ngày, ngày sang đêm
- Video cảm xúc, hoài niệm, kể chuyện chậm


## Chuẩn dây chuyền (video-skills-suite 2.5.0)

- **Hướng edit:** `fast-media / mọi hướng` · **Engine:** FFmpeg xfade=fade hoặc Remotion interpolate opacity. Blueprint chỉ là bảng dựng; render bằng engine có sẵn, AI chỉ viết dữ liệu (< 400 dòng).
- **Chuyển động mượt:** Hòa tan 0,3–0,8s, easing in-out (không tuyến tính) khi cảnh chậm. Mọi xuất hiện/biến mất dùng spring hoặc easing, không nhảy cóc.
- **SFX/nhạc tự động** (theo `auto-sound-design`): whoosh-soft (0.2–0.3) hoặc không SFX nếu cảnh cảm xúc. Nhạc nền duck 0.06–0.08 dưới lời, 0.14–0.16 khi không lời; master -14 LUFS.
- **Clone theo video gốc:** có video mẫu → `npm run library:learn -- --video <goc.mp4> --style <ma-moi>` lấy nhịp/màu/LUFS (`clone.json`), dựng theo nhịp đó, rồi `npm run library:compare` (lệch nhịp ≤ 25%) trước khi gửi Demo. Quy trình đầy đủ: skill `reference-clone`.
- **Có mascot/nhân vật:** dùng mascot của `editorial-mascot-reel` (13 pose, nhép miệng theo từ, đổi pose spring) — không dùng emoji thay nhân vật.
- **Giọng:** 1 giọng cố định cả kênh, cấm `atempo`; mốc từng từ bằng `pipe:align` (faster-whisper → sceneBounds).

Skill này được tạo bởi Hải Đăng
