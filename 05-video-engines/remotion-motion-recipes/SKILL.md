---
name: remotion-motion-recipes
description: Công thức Remotion dựng sẵn cho các dạng video ngắn hay gặp — video giảm giá/flash sale (giá cũ gạch → giá mới VNĐ, mã, đếm ngược), lower-third tên người nói, biểu đồ/bar chart race, đếm ngược, audiogram sóng âm, chat tin nhắn, intro/outro YouTube, testimonial/trích dẫn, kinetic typography, logo reveal. Dùng khi brief khớp một trong các dạng này trên Hướng 1 (Remotion).
---

# Công thức Remotion (từ bộ iart.ai motion skills, MIT)

Mỗi công thức = cấu trúc nhịp (beat), quy tắc và code mẫu. Đọc đúng 1 file `recipes/<tên>/RECIPE.md` (+ `references/` của nó) rồi dựng trong engine Remotion của dự án (`04-build-render/engine/src/`).

| Brief | Công thức |
|---|---|
| giảm giá %, giá cũ → giá mới, mã giảm, flash sale, Black Friday | `promo-video` — **ví dụ đã chạy thử, tiền VNĐ:** `recipes/promo-video/example/Promo.tsx` |
| tên + chức danh người nói, thẻ chú thích góc dưới | `lower-thirds` (có `templates/lower-third.html` + `scripts/render.mjs` xuất lớp trong suốt) |
| biểu đồ động, bar chart race, CSV → video | `chart-animation` |
| đếm ngược sự kiện / ra mắt, lật số | `countdown-video` |
| podcast/giọng đọc thành video sóng âm + phụ đề | `audiogram` |
| chuyện kể bằng tin nhắn chat | `text-message-animation` |
| intro/outro kênh, end-screen | `youtube-intro-outro` |
| đánh giá khách hàng, thẻ trích dẫn | `testimonial-video` |
| chữ chuyển động, reveal từng từ | `kinetic-typography` (thẻ chữ dựng sẵn không cần code → `motion-styles-20`) |
| logo hiện ra, sting thương hiệu | `logo-animation` |

Quy tắc chung khi dùng code mẫu:
- Mọi giá trị là hàm của `useCurrentFrame()` — không `Date.now()`/`Math.random()` (bản gốc đếm ngược dùng `Date.now()`; ví dụ promo đã sửa).
- `AbsoluteFill` (một số code gốc gõ nhầm `AbstractFill`).
- Tiền: `Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })`; chữ có dấu dùng Be Vietnam Pro (`studio-library/fonts`).
- Phụ đề karaoke → `caption-animation` / `remotion-captions`; nhịp cắt theo beat → `beat-sync-editing`; thông số xuất → `video-delivery-specs`.

Nguồn, giấy phép, phần đã bỏ: [PROVENANCE.md](PROVENANCE.md).
