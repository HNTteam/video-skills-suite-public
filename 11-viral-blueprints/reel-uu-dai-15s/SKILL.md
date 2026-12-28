---
name: reel-uu-dai-15s
description: "Dựng reel ưu đãi 15 giây dọc 9:16 từ một file JSON bằng Remotion (Composition OfferReel15): câu mở 2,5 s → 3 lợi ích có dấu tích vẽ dần → giá cũ bị gạch, giá mới đếm về đúng số (VNĐ) → nút kêu gọi + hạn ưu đãi. Màu, chữ, ảnh sản phẩm lấy từ JSON. Dùng khi người dùng cần video giảm giá, flash sale, khuyến mãi, chạy quảng cáo ngắn cho một sản phẩm/dịch vụ."
---

# Reel ưu đãi 15 giây (`reel-uu-dai-15s`)

Viết riêng cho video-skills-suite. Engine: `tracks/01-remotion-social/src/templates/offer-reel/OfferReel15.tsx`, Composition **`OfferReel15`** (1080×1920, 30 fps, đúng 450 khung).

## Khung thời gian cố định

| Đoạn | Giây | Nội dung |
| --- | --- | --- |
| Câu mở | 0–2,5 | `hook`: tối đa ~7 từ, từ cuối tô màu nhấn |
| Lợi ích | 2,5–8,5 | `benefits`: đúng 3 ý, mỗi ý ≤ 6 từ, vào cách nhau 1,5 s |
| Giá | 8,5–12 | `oldPrice` bị gạch, `newPrice` đếm về đúng số; `priceNote` (vd. "Chỉ 3 ngày") |
| Kêu gọi | 12–15 | `brand`, `cta`, `deadline` |

## JSON (props)

```json
{
  "brand": "Cửa hàng Mẫu",
  "hook": "Bình giữ nhiệt giảm nửa giá",
  "benefits": ["Giữ nóng 12 giờ", "Thép không gỉ, không mùi", "Bảo hành 1 năm"],
  "oldPrice": 390000,
  "newPrice": 195000,
  "currency": "đ",
  "priceNote": "Chỉ 3 ngày cuối tuần",
  "cta": "Đặt ngay",
  "deadline": "Hết hạn Chủ nhật 23:59",
  "image": "offer/san-pham.png",
  "bg": "#0F1115", "accent": "#FFB020", "ink": "#FFFFFF"
}
```

- `image` (tùy chọn): file trong `tracks/01-remotion-social/public/` (hoặc `04-build-render/engine/public/` của dự án) hoặc link https.
- Giá ghi số nguyên (đồng); chữ hiển thị tự thêm dấu chấm nghìn kiểu Việt Nam.

## Render

```bash
npm run render:offer -- --props=<duong-dan>/offer.json --output=<du-an>/04-build-render/rendered.mp4
```

Không có `--props` → render bản mẫu ở `tracks/01-remotion-social/out/OfferReel15.mp4`.

## Luật

- Giá, hạn, điều kiện phải đúng như khách đưa; không tự thêm "rẻ nhất", "duy nhất", phần trăm giảm khi không có số thật.
- Chữ lớn ≤ 6–10 từ mỗi khung; không emoji (icon vẽ bằng SVG); nhạc nền + SFX theo `auto-sound-design`, master −14 LUFS.
- Vẫn qua cổng Duyệt Demo như mọi dự án (`pipe:demo` → khách duyệt → master).
