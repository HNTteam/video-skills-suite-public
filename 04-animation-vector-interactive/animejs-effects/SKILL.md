---
name: animejs-effects
description: >-
  Tạo các hiệu ứng chuyển động DOM, CSS và SVG gọn nhẹ bằng Anime.js (stagger, vẽ nét đường
  SVG, số nhảy, chuỗi keyframe ngắn). Dùng khi cần hiệu ứng nhẹ, độc lập mà không cần nạp
  bộ animation cồng kềnh.
---

# Bộ phận Hiệu ứng Gọn nhẹ: Anime.js

Repo gốc: https://github.com/juliangarnier/anime

Dùng **Anime.js** cho các hiệu ứng nhanh gọn trên DOM/SVG/số liệu. *(Nếu cần timeline lồng nhau phức tạp hoặc ScrollTrigger → dùng nhóm `02-animation-gsap`; nếu làm giao diện React → dùng nhóm `03-animation-motion`.)*

## Cài đặt
```bash
npm install animejs
```

## Mẫu dùng nhanh (Anime.js v4)

### 1. Hiệu ứng xuất hiện nối tiếp (Stagger)
```ts
import { animate, stagger } from 'animejs';

animate('.card', {
  y: [40, 0],
  opacity: [0, 1],
  duration: 600,
  delay: stagger(80, { from: 'first' }),
  ease: 'outExpo',
});
```

### 2. Vẽ nét đường SVG (Line Drawing)
```ts
import { animate, svg } from 'animejs';

animate(svg.createDrawable('.logo-path'), {
  draw: ['0 0', '0 1'],
  duration: 1200,
  ease: 'inOutQuad',
});
```

### 3. Đồng bộ chính xác theo từng khung hình (cho Remotion / Video)
Tắt `autoplay` và điều khiển trực tiếp theo mốc mili-giây của frame hiện tại để render video không bị lệch nhịp:
```ts
import { createTimeline } from 'animejs';

const tl = createTimeline({ autoplay: false });
// ...thêm các chuyển động...
tl.seek((frame / fps) * 1000);
```

## Quy tắc hiệu năng
- Chỉ animate các thuộc tính chạy trên GPU (`x`, `y`, `scale`, `rotate`, `opacity`), tránh `top`/`left`/`width`/`height`.
- Trong React, bọc trong `createScope()` và gọi `scope.revert()` khi unmount.
