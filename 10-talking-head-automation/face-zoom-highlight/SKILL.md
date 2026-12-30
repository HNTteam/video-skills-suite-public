---
name: face-zoom-highlight
description: Zoom/punch-in bám đúng vùng MẶT diễn giả trong video talking-head, và báo SAFE ZONE đo được để skill khác đặt overlay không đè lên mặt. Input là 1 video có người nói (--video) + nơi lưu kết quả (--out); output là video đã có các cú punch-in mượt (ramp vào/giữ/ramp ra), kèm track.json (vị trí mặt theo thời gian) và plan.json (từng đoạn punch, zoom, tâm, khung crop). Vị trí mặt luôn ĐO trên frame thật bằng det_10g.onnx hoặc OpenCV, không bao giờ giả định mặt ở giữa khung. Trigger '/face-zoom-highlight', hoặc các câu như 'zoom vào mặt cho video này', 'thêm punch-in vào mấy chỗ nhấn mạnh', 'video phẳng quá, đẩy máy vào gần mặt', 'cho tôi biết chỗ nào đặt chữ mà không đè lên mặt', 'đo hộp mặt để đặt overlay'.
---

# face-zoom-highlight

Zoom (punch-in) mượt bám đúng mặt người nói ở các chỗ nhấn mạnh, và báo vùng an toàn để đặt chữ không đè lên mặt. Vị trí mặt luôn đo bằng model trên khung thật, không giả định mặt ở giữa.

## Cần có

- ffmpeg, ffprobe, Python 3.8+, `pip install numpy onnxruntime`.
- Nếu thiếu mô hình ONNX, bộ đo dùng OpenCV Haar có sẵn trong Python hoặc môi trường rea-video-env. Chạy preflight để kiểm tra khả năng nhận diện mặt chính diện. Nếu dùng `det_10g.onnx` (InsightFace, gói buffalo_l), đặt vào `<thư-mục>/models/` rồi gọi `--resources "<thư-mục>"`, hoặc đặt biến `FACE_MODEL_ONNX` trỏ tới file.
  - Nguồn: gói `buffalo_l` của InsightFace (tự tải khi chạy `FaceAnalysis(name='buffalo_l')`, hoặc trang model-zoo của InsightFace trên GitHub). File det_10g.onnx ≈ 16,9 MB; cả gói buffalo_l ≈ 326 MB.
  - **Giấy phép:** mã InsightFace là MIT, nhưng model huấn luyện sẵn (kể cả buffalo_l) chỉ cho **nghiên cứu phi thương mại**. Dùng cho video kinh doanh thì phải xin giấy phép thương mại từ InsightFace. Agent KHÔNG tự tải model — người dùng tự quyết.
- Thiếu model: `preflight.py` / `track.py` dừng (exit 1) và in cách lấy file; không có bước nào tự đoán vị trí mặt. `apply.py` từ chối kế hoạch zoom không có `track.json` đo thật (vd plan viết tay) — chỉ chạy khi thêm `--allow-unmeasured` (zoom giữa khung, in CẢNH BÁO); Xưởng Dựng cũng ghi rõ "không đo mặt" trên giao diện.

## Chạy

Luôn chạy preflight trước; báo THIẾU thì dừng, làm theo hướng dẫn nó in ra.

```
python face-zoom-highlight/scripts/preflight.py --video "v.mp4" --resources "<thư-mục>"
python face-zoom-highlight/scripts/track.py  --video "v.mp4" --out track.json --step 0.75
python face-zoom-highlight/scripts/plan.py   --video "v.mp4" --track track.json --out plan.json --every 20
python face-zoom-highlight/scripts/apply.py  --video "v.mp4" --plan plan.json --out ket_qua.mp4
python face-zoom-highlight/scripts/verify.py --video "v.mp4" --out ket_qua.mp4 --plan plan.json
```

Chọn chỗ zoom: `--every 20` (mỗi 20 giây), `--at "12.5,40"` (mốc tự chọn) hoặc `--from-transcript words.json` (theo từ nhấn mạnh, lấy từ `auto-subtitle`). Mỗi cú zoom: `--ramp-in 0.5 --hold 1.5 --ramp-out 0.5 --zoom 1.12`.

Chỉ coi là xong khi verify thoát mã 0.

## Vùng an toàn cho chữ

```
python face-zoom-highlight/scripts/plan.py --video "v.mp4" --track track.json --out zones.json --report-safe-zones --zone-step 5 --pad 24
```

Mặt nhỏ ở góc (webcam góc màn hình): thêm `--no-recenter --allow-offcenter`.

## Hợp với

- Video nói trước máy, chia sẻ quan điểm (zoom vào câu chốt)
- Video phản ứng, bình luận có mặt người ở góc
- Phỏng vấn, podcast có hình

Chi tiết kỹ thuật trong `references/`.

Skill này được Hải Đăng biên soạn lại
