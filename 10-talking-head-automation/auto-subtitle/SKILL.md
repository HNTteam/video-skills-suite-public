---
name: auto-subtitle
description: "Sub karaoke tiếng Việt từng từ, burn thẳng vào video (kèm .ass, .words.json): faster-whisper, tự sửa tên riêng nghe sai, tô vàng từ đang nói, đo pixel xác nhận chữ hiện. Dùng khi: '/auto-subtitle', 'thêm sub/caption karaoke', 'phụ đề chạy theo từng chữ', 'burn sub vào video'."
---

# auto-subtitle

Phụ đề karaoke tiếng Việt chạy theo từng chữ, tô vàng chữ đang nói, burn thẳng vào video. Nhận dạng giọng bằng faster-whisper, tự sửa tên riêng nghe sai, đo lại bằng pixel để chắc chữ có hiện.

## Cần có

- ffmpeg, ffprobe, Python 3.8+, `pip install faster-whisper`.
- Model Whisper `large-v3` tự tải lần đầu (~1,5 GB). Máy yếu dùng `--model small`.
- Font Be Vietnam Pro đã kèm trong `assets/fonts/` (giấy phép OFL). Muốn font khác: `--font "đường/dẫn/font.ttf"`.

## Chạy

Luôn chạy preflight trước; báo THIẾU thì dừng, làm theo hướng dẫn nó in ra.

```
python auto-subtitle/scripts/preflight.py --video "video.mp4"
python auto-subtitle/scripts/autosub.py --video "video.mp4" --out "video_sub.mp4"
```

Ra: video có chữ, `.ass`, `.words.json` (mốc từng từ), `.plan.json`. Xem lại vài khung trước khi đăng.

## Tham số hay dùng

```
--y 1421                 đáy khối chữ (pixel), mặc định 0,74 chiều cao
--safe "0-12:1100,12-30:1421"   đổi chỗ đặt chữ theo đoạn giây (tránh đè mặt, đè chữ khác)
--max-words 4            mỗi cụm tối đa mấy từ
--font-size 80           mặc định cao video / 24
--active-color "#FFD600" màu chữ đang nói
--fixes luat.json        luật sửa tên riêng của bạn
--language vi            đổi ngôn ngữ
--dry-run                chỉ lập kế hoạch
```

## Hợp với

- Video nói trước máy, chia sẻ, kể chuyện (người xem tắt tiếng vẫn hiểu)
- Video hướng dẫn, mẹo nhanh
- Clip cắt từ podcast, phỏng vấn

Chi tiết kỹ thuật trong `references/`.

Skill này được Hải Đăng biên soạn lại
