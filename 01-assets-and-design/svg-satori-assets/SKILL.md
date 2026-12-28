---
name: svg-satori-assets
description: >-
  Chuẩn bị và làm sạch nguyên liệu đồ họa trước khi đưa vào timeline dựng video bằng SVGO
  (tối ưu file SVG thô) và Satori + Resvg (chuyển HTML/CSS thành ảnh SVG/PNG sắc nét).
  Dùng ở Công đoạn 2 (02-assets) khi cần dọn metadata SVG hoặc tạo title card, thumbnail,
  thẻ giao diện bằng code.
---

# Bộ phận Thiết kế & Làm sạch Asset: SVGO & Satori

Chuẩn bị nguyên liệu vector và ảnh tĩnh sạch trước khi đưa sang các bộ phận hoạt hình hoặc dựng video (Remotion, Motion Canvas, FFmpeg).

- **SVGO** (`https://github.com/svg/svgo`): Loại bỏ metadata thừa, comment, layer ẩn khỏi file SVG thô.
- **Satori** (`https://github.com/vercel/satori`): Chuyển bố cục HTML/CSS (JSX) thành ảnh SVG/PNG sắc nét mà không cần mở trình duyệt.

## 1. Dọn nhẹ file SVG bằng SVGO
```bash
npm run assets:svg
# Hoặc chạy trực tiếp:
npx svgo --config svgo.config.mjs -f ./raw-svg -o ./clean-svg
```
**Lưu ý bắt buộc khi SVG dùng để làm animation:** Giữ nguyên `viewBox`, `id` và nhóm `<g>` (đã cấu hình sẵn trong `svgo.config.mjs`) để không gãy selector của GSAP / Anime.js / Remotion.

## 2. Tạo Title Card / Thumbnail từ HTML+CSS bằng Satori + Resvg
```bash
npm run assets:card -- --title "Tiêu đề chính" --subtitle "Mô tả ngắn" --width 1080 --height 1920 --out workspace/assets/cards/card.png
```

### Quy tắc kỹ thuật của Satori
- Mọi khối chứa nhiều phần tử con **bắt buộc** khai báo `display: 'flex'`.
- Không dùng CSS Grid hoặc `calc()`; ưu tiên Flexbox và inline style.
- Luôn nạp file font `.ttf`/`.otf` trực tiếp (script `scripts/generate-card.mjs` tự tìm font trên Windows/macOS/Linux hoặc trong `workspace/assets/fonts/`).

## Kiểm tra đầu ra
- Đảm bảo SVG sau khi tối ưu vẫn giữ `viewBox` và hiển thị đầy đủ nét.
- Mở ảnh PNG sinh từ Satori để xác nhận không bị lỗi font tiếng Việt hay tràn khung.
