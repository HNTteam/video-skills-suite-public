---
name: motion-canvas-engine
description: >-
  Dựng video giải thích kỹ thuật, sơ đồ kiến trúc, thuật toán và code walkthrough bằng
  Motion Canvas (TypeScript generator timeline). Dùng cho Hướng 2 (motion-canvas-tech)
  khi cần điều khiển từng nhịp chuyển động vector chính xác bằng code.
---

# Bộ phận Dựng Video Kỹ thuật: Motion Canvas

Repo gốc: https://github.com/motion-canvas/motion-canvas

Dùng **Motion Canvas** cho các video giải thích kỹ thuật, biểu đồ luồng, cấu trúc dữ liệu, hướng dẫn code (tương tự Manim nhưng viết bằng TypeScript/JSX). *(Nếu làm video Social/UI React/Phụ đề động → dùng các skill `remotion-*`.)*

## 1. Khởi chạy Studio của Track 2
```bash
npm run studio:motion-canvas
# Hoặc tạo dự án mới trên dây chuyền:
npm run pipe:new -- --name ten-du-an --track motion-canvas-tech
```

## 2. Tư duy cốt lõi: Cảnh viết bằng Generator (`makeScene2D`)
Mỗi cảnh là một hàm generator dùng `yield*` để nối tuần tự từng nhịp chuyển động:
```tsx
import { makeScene2D, Rect, Txt } from '@motion-canvas/2d';
import { all, createRef, waitFor } from '@motion-canvas/core';

export default makeScene2D(function* (view) {
  const box = createRef<Rect>();
  view.fill('#0b1120');
  view.add(
    <Rect ref={box} width={420} height={150} radius={20} fill="#1e293b">
      <Txt text="Bước xử lý" fill="#ffffff" fontSize={36} />
    </Rect>
  );

  yield* box().scale(1.12, 0.5);
  yield* all(box().fill('#2563eb', 0.6), box().position.x(220, 0.6));
  yield* waitFor(1);
});
```

## 3. Kỹ thuật quan trọng
- **Chạy song song:** `yield* all(a, b, c)`
- **Chạy nối tiếp có độ trễ:** `yield* sequence(0.15, ...items)`
- **Khớp giọng đọc:** Gắn file âm thanh trong `project.ts` rồi dùng `yield* waitUntil('ten-moc')` để kéo mốc khớp chính xác từng câu trên giao diện editor.
- **Xuất file & Hậu kỳ:** Render ra chuỗi ảnh/video vào `04-build-render/rendered.mp4`, sau đó chạy công đoạn 5 (`npm run pipe:run -- --project <ten> --stage master,deliver`) để master âm thanh và xuất chuẩn `yuv420p`.
