---
name: rhubarb-lipsync-2d
description: Tự động đồng bộ khẩu hình 2D chính xác từng frame từ file giọng đọc (WAV/MP3/M4A) bằng DanielSWolf/rhubarb-lip-sync, ánh xạ thẳng sang 6 khẩu hình tiếng Việt của Mascot Na & Mít V3.1 (rest, mbp, small, a, ei, ou).
---

# Rhubarb Lip-Sync 2D (Chuẩn khớp miệng tự động từ Audio)

Nguồn công cụ: `https://github.com/DanielSWolf/rhubarb-lip-sync` (cài tự động tại `.tools/rhubarb/`).

## 1. Cài đặt 1 lệnh (chạy 1 lần)
```powershell
npm --prefix "video-skills-suite" run mascot:setup
```

## 2. Chạy Lip-Sync trực tiếp từ file giọng đọc (WAV / MP3 / M4A)
```powershell
npm --prefix "video-skills-suite" run mascot:lipsync -- --audio "<duong-dan-voice.wav>" --out "<du-an>/lipsync.json" --speaker cung --fps 30
```
- Nếu đầu vào là `.mp3` / `.m4a`, script tự chuyển tạm sang `16kHz mono WAV` bằng `ffmpeg`, chạy `rhubarb.exe -r phonetic -f json`, rồi ánh xạ sang đúng 6 khẩu hình V3.1:
  - `X -> rest` (khép nghỉ)
  - `A -> mbp` (mím môi M/B/P)
  - `B, G, H -> small` (hé trung tính)
  - `D -> a` (mở rộng A/Ă/Â)
  - `C -> ei` (mở ngang E/Ê/I)
  - `E, F -> ou` (mở tròn O/Ô/U/Ơ/Ư)
- **Mẹo tiếng Việt:** Luôn dùng nhận diện `-r phonetic` (đã bật mặc định trong `lipsync-vi.mjs`) vì không phụ thuộc từ điển tiếng Anh — cần xem lại bản dựng ở các âm ngắn, khoảng nghỉ và lúc đổi người nói.

## 3. Đưa vào Remotion (`CartoonEdutainment9x16` / `16x9`)
Với Track 11, dùng `npm run pipe:run -- --project <tên> --stage audio,render` để tự tách theo cảnh. Nếu gắn thủ công vào visemeFrames, chỉ lấy các khung của cảnh đó. Mốc toàn tập dùng giây và chấp nhận w, word hoặc text. Giữ durationSec để không mất khoảng nghỉ cuối.
