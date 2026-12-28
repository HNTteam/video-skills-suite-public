---
name: ve-lo-dat-flycam
description: "Vẽ ranh đất và chia lô lên ảnh hoặc video flycam bất động sản bằng Remotion (Composition PlotOverlay): ranh tổng vẽ dần có quầng sáng, từng lô vẽ + tô màu theo tình trạng (còn trống / giữ chỗ / đã bán), nhãn mã lô, diện tích, giá ở giữa lô, đường nét đứt tới các mốc (trường, chợ…) kèm khoảng cách, chú thích màu. Toạ độ theo tỉ lệ khung hình. Dùng khi người dùng cần video phân lô, giới thiệu dự án đất nền, vẽ ranh lên flycam."
---

# Vẽ lô đất lên flycam (`ve-lo-dat-flycam`)

Viết riêng cho video-skills-suite. Engine: `tracks/01-remotion-social/src/templates/plot-overlay/PlotOverlay.tsx`, Composition **`PlotOverlay`** (khung và độ dài lấy từ props, 30 fps).

## Quy trình

1. **Khung nền:** ảnh chụp flycam (`background.type: "image"`) hoặc đoạn video **đứng yên hoặc bay rất chậm** (`"video"`, `startSec`). Máy bay lướt nhanh thì toạ độ lô không còn khớp — chọn đoạn ổn định hoặc xuất một khung hình làm ảnh nền.
2. **Lấy toạ độ:** xuất 1 khung hình (`ffmpeg -ss 3 -i flycam.mp4 -frames:v 1 khung.png`), mở bằng trình xem ảnh, đọc vị trí từng góc lô theo pixel rồi chia cho chiều rộng/cao → số 0–1. Đi theo một chiều (kim đồng hồ) cho mỗi lô.
3. **Viết JSON** (mẫu bên dưới), render, so khung hình với ảnh gốc; lệch thì chỉnh số rồi render lại.

```json
{
  "width": 1920, "height": 1080, "durationSec": 9,
  "background": { "type": "image", "src": "flycam/khung.png" },
  "title": "Khu đất mẫu — 3 lô mặt tiền",
  "subtitle": "Đường 12 m, sổ riêng từng lô",
  "boundary": [[0.30, 0.20], [0.78, 0.24], [0.74, 0.58], [0.27, 0.55]],
  "lots": [
    { "id": "A1", "points": [[0.30, 0.20], [0.46, 0.213], [0.445, 0.56], [0.27, 0.55]], "area": "120 m²", "price": "1,2 tỷ", "status": "da-ban" },
    { "id": "A2", "points": [[0.46, 0.213], [0.62, 0.227], [0.60, 0.57], [0.445, 0.56]], "area": "118 m²", "status": "giu-cho" },
    { "id": "A3", "points": [[0.62, 0.227], [0.78, 0.24], [0.74, 0.58], [0.60, 0.57]], "area": "125 m²", "status": "con" }
  ],
  "landmarks": [{ "label": "Trường học", "at": [0.12, 0.30], "distance": "300 m" }],
  "color": "#FFFFFF"
}
```

- `status`: `con` (xanh), `giu-cho` (vàng), `da-ban` (đỏ). Không có `background` → nền đất minh hoạ (chỉ để thử).
- File ảnh/video đặt trong `public/` của engine đang render, hoặc dùng link https.

## Render

```bash
npm run render:plot -- --props=<duong-dan>/lo-dat.json --output=<du-an>/04-build-render/rendered.mp4
```

## Luật

- Diện tích, giá, khoảng cách, tình trạng lô phải lấy từ tài liệu khách đưa (sổ, bảng giá); không tự ước lượng. Thiếu số → để trống trường đó.
- Ghi rõ "Hình minh hoạ, ranh mang tính tham khảo" khi chưa có bản vẽ đo đạc khớp với khung hình.
- Video gốc của khách giữ nguyên tiếng/hình; chỉ phủ lớp vẽ. Master −14 LUFS, qua cổng Duyệt Demo.
