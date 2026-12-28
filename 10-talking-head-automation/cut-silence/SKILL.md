---
name: cut-silence
description: Cắt khoảng lặng trong video talking-head một cách frame-exact và an toàn (ngưỡng im lặng suy ra từ chính phân bố năng lượng của file, không ghim cứng -30/-38 dB nên không cắt mất phụ âm nhẹ / hơi thở). Input là 1 video có tiếng (--video); output là video đã cắt (--out) + file WAV gốc kèm theo + plan.json + timemap.json để các bước sau (caption, SFX, overlay) re-time theo timeline mới. Trigger '/cut-silence', hoặc các câu như 'cắt khoảng lặng video này', 'bỏ mấy đoạn im im giữa các câu', 'video tôi nói bị ngắt quãng nhiều, cắt gọn lại giúp', 'cắt silence nhưng đừng cắt mất tiếng'.
---

# cut-silence

Cắt khoảng lặng giữa các câu nói, chừa khe thở nhỏ, không cắt vào tiếng. Ngưỡng im lặng tự suy từ chính file (không ghim -30/-38 dB nên không mất phụ âm nhẹ, hơi thở).

## Cần có

- ffmpeg, ffprobe, Python 3.8+, `pip install numpy`.
- Video có tiếng, fps cố định. Video điện thoại bị VFR thì chuyển trước: `ffmpeg -i raw.mp4 -c:v libx264 -crf 16 -fps_mode cfr -r 30 -c:a copy cfr.mp4` (plan.py in sẵn lệnh với fps hợp lý; file điện thoại hay báo r_frame_rate vô nghĩa như 90000 — khi đó `--allow-vfr` bị từ chối vì bản cắt sẽ ra 90000 fps). Video có cờ xoay (quay dọc) chạy được thẳng: bản cắt ra đúng chiều.

## Chạy

Luôn chạy preflight trước; báo THIẾU thì dừng, làm theo hướng dẫn nó in ra.

```
python cut-silence/scripts/preflight.py --video "raw.mp4"
python cut-silence/scripts/cut_silence.py --video "raw.mp4" --out "cut.mp4"
```

Thêm `--dry-run` để xem kế hoạch, chưa tạo file. Chỉ coi là xong khi bước verify thoát mã 0.

Ra: `cut.mp4`, `cut.wav` (tiếng gốc PCM cho bước sau), `cut.plan.json`, `cut.plan.timemap.json` (bản đồ thời gian cũ sang mới).

## Tham số hay dùng

| Cờ | Mặc định | Ý nghĩa |
|---|---|---|
| `--keep` | 0.10 | Khe còn lại mỗi chỗ cắt (giây). Nói nhanh 0.06-0.08, muốn thong thả 0.14-0.20 |
| `--min-sil` | 0.35 | Lặng ngắn hơn thì bỏ qua |
| `--protect "a-b,c-d"` | | Vùng không được cắt (giây trên bản gốc): đoạn chèn clip có lời đè, nhạc đang ngân |
| `--protect-cuts` | tắt | Tự bảo vệ ±0,25 s quanh các chỗ chuyển cảnh |
| `--trim-edges` | tắt | Cắt lặng ở đầu, cuối video |

## Bước sau

Mốc thời gian cũ đã lệch. Đổi sang mốc mới:

```
python cut-silence/scripts/remap.py --timemap cut.plan.timemap.json --srt sub.srt --srt-out sub_moi.srt
```

Làm phụ đề thì tốt nhất chạy `auto-subtitle` trên file đã cắt.

## Hợp với

- Video nói trước máy (talking-head), chia sẻ kinh nghiệm, review
- Video hướng dẫn, quay màn hình có lời giảng
- Podcast, livestream cắt ngắn thành clip

Chi tiết kỹ thuật trong `references/`.

Skill này được Hải Đăng biên soạn lại
