---
name: before-after-compare
description: "Dựng video so sánh chia đôi 'trước/sau' cho talking-head: trái bản THÔ, phải bản AI đã cắt, chạy LẦN LƯỢT từng bên (bên kia đứng hình, tối), nhãn + pill thời lượng đo thật, 1080x1920, thuần ffmpeg + Pillow. Chỉ cần --video (tự cắt lặng) hoặc thêm --right. Dùng khi: '/before-after-compare', 'so sánh video thô với video AI đã cắt', 'video chia đôi trước sau', 'khoe AI cắt được bao nhiêu giây'."
---

# before-after-compare

Dựng video so sánh chia đôi màn hình 9:16: bên trái bản thô, bên phải bản đã cắt, có nhãn BẢN GỐC / AI ĐÃ CẮT, badge VS và thời lượng đo thật. Hai bên chạy lần lượt (trái chạy thì phải đứng hình, rồi đổi), nên người xem nghe rõ tiếng từng bản.

## Cần có

- ffmpeg, ffprobe, Python 3.8+, `pip install Pillow numpy`.
- Font Be Vietnam Pro đã kèm trong `assets/font/` (giấy phép OFL).
- Video thô có tiếng, fps cố định.
- Không đưa bản đã cắt thì skill tự gọi `cut-silence` (đặt hai skill cạnh nhau trong thư mục skills).

## Chạy

Luôn chạy preflight trước; báo THIẾU thì dừng, làm theo hướng dẫn nó in ra.

```
python before-after-compare/scripts/preflight.py --video "raw.mp4"
python before-after-compare/scripts/run.py --video "raw.mp4" --out "SO_SANH.mp4"
python before-after-compare/scripts/run.py --video "raw.mp4" --right "da_cat.mp4" --out "SO_SANH.mp4"
```

Thêm `--dry-run` để xem kế hoạch. Chỉ coi là xong khi bước verify báo đạt.

## Tham số hay dùng

| Cờ | Mặc định | Ý nghĩa |
|---|---|---|
| `--right` | | Bản đã cắt có sẵn; bỏ trống thì tự cắt |
| `--label-left` | BẢN GỐC | Chữ khung trái |
| `--label-right` | AI ĐÃ CẮT | Chữ khung phải |
| `--crf` | 18 | Chất lượng hình |
| `--keep-work` | tắt | Giữ thư mục làm việc để soi |

## Hợp với

- Video khoe kết quả công cụ AI, trước và sau
- Video hướng dẫn dựng, chỉnh sửa (bản thô và bản hoàn thiện)
- Quảng cáo dịch vụ edit video

Chi tiết kỹ thuật trong `references/`.

Skill này được Hải Đăng biên soạn lại
