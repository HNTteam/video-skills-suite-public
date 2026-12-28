---
name: r3f-physics-postprocessing
description: >-
  Thêm mô phỏng vật lý va chạm 3D (React Three Rapier) và lớp hiệu ứng hậu kỳ điện ảnh
  như Bloom, Depth of Field, Vignette, ToneMapping (React Postprocessing). Dùng nối tiếp
  sau three-r3f-scene trong Hướng 3 (3d-cinematic) để tạo chiều sâu và độ chân thực cho cảnh 3D.
---

# Bộ phận Vật lý 3D & Hậu kỳ: Rapier & React Postprocessing

- **React Three Rapier** (`https://github.com/pmndrs/react-three-rapier`): Động cơ vật lý WASM cho R3F (trọng lực, va chạm cứng, lực đẩy, khớp nối).
- **React Postprocessing** (`https://github.com/pmndrs/react-postprocessing`): Lớp hậu kỳ gộp pass (`Bloom`, `DepthOfField`, `Noise`, `Vignette`, `ToneMapping`).

## 1. Mô phỏng vật lý & va chạm (`@react-three/rapier`)
```tsx
import { Physics, RigidBody } from '@react-three/rapier';

export function FallingObjects() {
  return (
    <Physics gravity={[0, -9.81, 0]}>
      <RigidBody colliders="ball" restitution={0.7} position={[0, 4, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.6, 32, 32]} />
          <meshStandardMaterial color="#f97316" />
        </mesh>
      </RigidBody>
      <RigidBody type="fixed" position={[0, -1.5, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[12, 0.4, 12]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
      </RigidBody>
    </Physics>
  );
}
```
*Lưu ý khi render video:* Dùng bước thời gian cố định (`timeStep={1 / fps}`) hoặc bake trước keyframe vật lý ra JSON nếu render song song nhiều luồng.

## 2. Lớp hậu kỳ hoàn thiện (`@react-three/postprocessing`)
```tsx
import { EffectComposer, Bloom, DepthOfField, Vignette, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';

export function FinalPolish() {
  return (
    <EffectComposer multisampling={4}>
      <Bloom mipmapBlur luminanceThreshold={1.0} intensity={0.6} />
      <DepthOfField focusDistance={0.02} focalLength={0.05} bokehScale={2.5} />
      <Vignette eskil={false} offset={0.2} darkness={0.55} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
```
*Mẹo Bloom sạch:* Đặt `toneMapped={false}` và `emissiveIntensity > 1` cho các vật thể cần phát sáng để chỉ đúng vùng nhấn mới tỏa hào quang.
