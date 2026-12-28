---
name: three-r3f-scene
description: >-
  Dựng cảnh 3D, camera, ánh sáng, vật liệu và helper có sẵn trong React hoặc Remotion bằng
  Three.js, React Three Fiber (R3F) và Drei. Dùng cho Hướng 3 (3d-cinematic) khi làm video
  giới thiệu sản phẩm 3D, đồ họa 3D hoặc camera bay qua không gian.
---

# Bộ phận Đồ họa 3D: Three.js, React Three Fiber & Drei

- **Three.js** (`https://github.com/mrdoob/three.js`): Nền móng dựng hình 3D WebGL/WebGPU.
- **React Three Fiber** (`https://github.com/pmndrs/react-three-fiber`): Đưa cảnh 3D vào cấu trúc component React.
- **Drei** (`https://github.com/pmndrs/drei`): Cung cấp sẵn camera, ánh sáng môi trường, chữ 3D, bóng đổ và các helper dựng nhanh.

## Khởi chạy Track 3
```bash
npm run studio:3d
npm run render:3d
```
*(Bên trong Remotion, **bắt buộc** dùng `<ThreeCanvas>` từ `@remotion/three` thay vì `<Canvas>` để từng khung hình render chính xác, không bị lệch nhịp.)*

## Quy tắc bắt buộc khi render video 3D
1. **Không dùng đồng hồ thực (`delta` trong `useFrame`) để quay vật thể khi render Remotion** — luôn tính góc quay, vị trí vật thể và camera trực tiếp từ `useCurrentFrame()` và `fps`.
2. **Tải trước toàn bộ model/texture ở local** (`useGLTF.preload('/model.glb')`, dùng file HDRI nội bộ thay vì CDN mạng) để không bị khung hình trống khi render.
3. **Tái sử dụng Geometry và Material**, tránh khởi tạo mới trong mỗi lần re-render.
4. Khi cần mô phỏng va chạm vật lý hoặc hậu kỳ Bloom/Depth of Field, kích hoạt tiếp skill `r3f-physics-postprocessing`.
