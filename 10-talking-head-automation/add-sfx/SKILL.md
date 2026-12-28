---
name: add-sfx
description: "Chèn SFX vào video talking-head có tiếng rồi master -14 LUFS / -1.5 dBTP (hình copy nguyên). Dồn SFX vào hook ~20 s đầu, sau đó chỉ ở chỗ hình đổi; tự đo onset, cắt riser đúng đỉnh. Dùng khi: '/add-sfx', 'thêm SFX/whoosh/pop', 'video nghe khô quá', 'chuẩn hoá âm lượng -14 LUFS', 'video nhỏ tiếng quá'."
---

# add-sfx

Chèn hiệu ứng âm thanh (whoosh, pop, riser) vào video rồi chuẩn hóa độ to về -14 LUFS, true peak -1,5 dBTP. Mặc định dồn SFX vào hook (~20 giây đầu), sau đó chỉ đặt ở chỗ hình đổi cảnh. Hình copy nguyên, không mã hóa lại.

## Cần có

- ffmpeg, ffprobe, Python 3.8+, `pip install numpy`.
- Video có tiếng.
- Thư viện SFX của bạn (bộ này không kèm âm thanh): tải miễn phí ở pixabay.com/sound-effects hoặc freesound.org, để file `.mp3`/`.wav` vào `<thư-mục>/sound-effects/`, gọi thêm `--resources "<thư-mục>"`.

## Chạy

Luôn chạy preflight trước; báo THIẾU thì dừng, làm theo hướng dẫn nó in ra.

```
python add-sfx/scripts/preflight.py --video "IN.mp4" --resources "<thư-mục>"
python add-sfx/scripts/probe.py  --video "IN.mp4" --resources "<thư-mục>" --out sfx_onsets.json
python add-sfx/scripts/plan.py   --video "IN.mp4" --out sfx_cues.json --onsets sfx_onsets.json --resources "<thư-mục>"
python add-sfx/scripts/apply.py  --video "IN.mp4" --out OUT.mp4 --cues sfx_cues.json --resources "<thư-mục>"
python add-sfx/scripts/verify.py --video "IN.mp4" --out OUT.mp4 --cues sfx_cues.json
```

Chỉ coi là xong khi verify thoát mã 0.

## Tham số hay dùng

| Cờ | Bước | Ý nghĩa |
|---|---|---|
| `--hook-len 20` | plan | Độ dài hook (giây) |
| `--density 0.8` | plan | Số SFX mỗi giây trong hook |
| `--max-t 20` | plan, apply | Chỉ giữ SFX trong N giây đầu |
| `--risers 2` | plan | Số riser trong hook |
| `--scene 0.35` | plan | Ngưỡng bắt đổi cảnh, hạ 0.25 nếu sót |
| `--cues my.json` | plan | Tự cho danh sách mốc (mảng JSON, mỗi phần tử có `t`) |
| `--target -14` | apply | Độ to đích (LUFS) |

## Hợp với

- Video ngắn TikTok, Reels cần hook dồn dập
- Video review, mở hộp sản phẩm (pop khi hiện món)
- Video hướng dẫn có nhiều chỗ chuyển bước

Chi tiết kỹ thuật trong `references/`.

Skill này được Hải Đăng biên soạn lại
