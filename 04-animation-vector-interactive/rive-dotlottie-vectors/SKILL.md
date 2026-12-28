---
name: rive-dotlottie-vectors
description: >-
  Nhúng hoạt hình vector tương tác theo máy trạng thái với Rive (.riv) và hoạt hình vector
  siêu nhẹ với dotLottie (.lottie / .json). Dùng khi chèn icon động, nhân vật vector,
  hiệu ứng sticker hoặc đồ họa thiết kế sẵn vào dự án web và video.
---

# Bộ phận Hoạt hình Vector & Tương tác: Rive & dotLottie

- **Rive** (`https://github.com/rive-app/rive-runtime`, Web: `https://github.com/rive-app/rive-wasm`): Hoạt hình vector thời gian thực điều khiển bằng State Machine (trigger, biến trạng thái).
- **dotLottie** (`https://github.com/LottieFiles/dotlottie-web`, React: `https://github.com/LottieFiles/dotlottie-react`): Phát file `.lottie` nén nhẹ (giảm 50–80% dung lượng so với JSON thô) bằng lõi Rust/WASM ThorVG.

## Khi nào chọn công cụ nào
- Chọn **Rive** khi cần **tương tác động** (đổi biểu cảm, đổi trạng thái theo sự kiện/dữ liệu).
- Chọn **dotLottie** khi đã có file xuất từ After Effects / LottieFiles cần chèn nhẹ, sắc nét và mượt.

## 1. Tích hợp Rive trong React
```bash
npm install @rive-app/react-canvas
```
```tsx
import { useRive, useStateMachineInput } from '@rive-app/react-canvas';

export function InteractiveBadge() {
  const { rive, RiveComponent } = useRive({
    src: '/assets/badge.riv',
    stateMachines: 'MainStateMachine',
    autoplay: true,
  });
  const triggerPop = useStateMachineInput(rive, 'MainStateMachine', 'pop');
  return (
    <div style={{ width: 400, height: 400 }} onClick={() => triggerPop?.fire()}>
      <RiveComponent />
    </div>
  );
}
```

## 2. Tích hợp dotLottie trong React & Render Video
```bash
npm install @lottiefiles/dotlottie-react
```
- Khi dùng trong Remotion để xuất video, đặt `autoplay={false}`, lấy instance qua `dotLottieRefCallback`, gọi `dotLottie.setFrame(targetFrame)` theo `useCurrentFrame()`, và dùng `delayRender()` đợi sự kiện `load` để tránh khung hình trắng.
- Luôn lưu file `.riv` / `.lottie` trong thư mục local (`public/` hoặc `02-assets/`) để tránh lỗi mạng lúc render.
