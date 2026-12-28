---
name: ffmpeg-render-export
description: >-
  Chặng cuối (Công đoạn 6: 06-master-qa) ghép hình và âm thanh, trộn voiceover với nhạc nền
  tự giảm âm lượng, chuẩn hóa độ to -14 LUFS, ép chuẩn màu yuv420p + faststart và kiểm duyệt
  chất lượng bằng FFmpeg/FFprobe. Luôn dùng trước khi bàn giao mọi file video cuối.
---

# Bộ phận Hậu kỳ Master, Nén & Xuất bản: FFmpeg

Repo gốc: https://github.com/FFmpeg/FFmpeg

Đây là **chặng chốt bắt buộc** của mọi hướng edit trong dây chuyền: đảm bảo mọi file MP4 bàn giao đều phát mượt trên iOS, Android, macOS, TikTok, Reels, YouTube và trình duyệt web.

## 1. Chạy tự động qua Dây chuyền hoặc Script có sẵn
```bash
# Chạy Công đoạn 6 + 7 của dự án (tự trộn audio + loudnorm + kiểm duyệt QC ffprobe + bàn giao):
npm run pipe:run -- --project <ten-du-an> --stage master,deliver

# Hoặc gọi trực tiếp helper trộn & xuất (log đã tắt, chỉ in 1 dòng kết quả):
# - Video đã có âm thanh trộn sẵn (Remotion editorial-mascot): chỉ chuẩn hóa
node tracks/04-ffmpeg-media-pipeline/scripts/mix-and-export.mjs --video in.mp4 --out out.mp4 --keep-audio
# - Footage + giọng + nhạc: nhạc tự lặp, tự duck dưới giọng (sidechain), tự đặt SFX ở điểm cắt
node tracks/04-ffmpeg-media-pipeline/scripts/mix-and-export.mjs --video in.mp4 --out out.mp4 \
  --voice vo.wav --bgm bgm.mp3 --bgm-vol 0.14 --auto-sfx-cuts studio-library/sfx [--sfx-cues cues.json]
```
Chuẩn hóa: đo Integrated LUFS → bù gain → limiter (trần = TP - 1 dB để chừa AAC overshoot) → đo lại. Đích **-14 LUFS**, QC chấp nhận -16..-13, True Peak ≤ -0.5 dBFS. Không `atempo`, không nén gắt giọng. Bản đồ SFX chuẩn xem skill `auto-sound-design`.

## 2. Các lệnh FFmpeg tiêu chuẩn

### Ghép chuỗi khung hình + âm thanh thành MP4 chuẩn phát hành
```bash
ffmpeg -y -framerate 30 -i frames/frame_%05d.png -i audio/master.wav \
  -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -movflags +faststart -shortest \
  output/final.mp4
```

### Trộn Voiceover + Nhạc nền (tự hạ BGM & chuẩn hóa -14 LUFS)
```bash
ffmpeg -y -i video_silent.mp4 -i voiceover.wav -i bgm.mp3 \
  -filter_complex "[1:a]asplit[vo][key];[2:a]volume=0.14[bgr];[bgr][key]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=350[bg];[vo][bg]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[aout]" \
  -map 0:v -map "[aout]" -c:v copy -c:a aac -b:a 192k -movflags +faststart \
  output/final_with_audio.mp4
```

### Cắt khung dọc chuẩn 9:16 (1080×1920)
```bash
ffmpeg -y -i input.mp4 \
  -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920" \
  -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -movflags +faststart \
  output/vertical_1080x1920.mp4
```

## 3. Cổng kiểm duyệt QC bắt buộc (FFprobe)
```bash
npm run media:probe -- <duong-dan-file.mp4>
```
**Tiêu chí ĐẠT:** `codec_name=h264`, `pix_fmt=yuv420p`, đúng độ phân giải & FPS mục tiêu, `duration > 0`, có đủ luồng tiếng (trừ video không lời).

## 4. Kiểm tra video trước khi gửi khách (`npm run video:qc`)
`pipe:demo` tự chạy sau khi xuất demo (bỏ qua: `--no-qc`), kết quả ở `05-client-demo/qc-<bản>/`. Chạy tay:
```bash
python scripts/video-qc.py --video <rendered.mp4> --clean <editor/media/clean-picture.mp4> --script <01-research-style/voice-script.txt> --out <thư mục>
```
- Đo: phụ đề và logo có bị giao diện TikTok/Reels/Shorts che không (khung 1080x1920 chừa trên 220, dưới 450, trái và phải 64, phải 135 từ y 1160), phụ đề đè hình, khung đen, hình đứng, khoảng lặng, âm lượng, nghe lại bản trộn so với kịch bản.
- Có mục **CHƯA ĐẠT**: sửa rồi dựng lại trước khi gửi khách. Luôn mở `qc-video.jpg` nhìn bằng mắt, vì tiêu đề và chữ trong đạo cụ không đo tự động.
- Máy nghe có thể nhầm: câu lệch là câu cần nghe lại, chưa chắc sai.
- Ý tưởng và mốc vùng an toàn: blotato/contentskills, `skills/quality-check` (MIT); mã viết lại.
