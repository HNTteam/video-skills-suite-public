# Kho VFX & Audio Mở Rộng (`studio-library/vfx/`)

Đặt thêm các file VFX thật (MP4 nền đen / WebM Alpha / Lottie JSON) vào đây, `sync-public.mjs` sẽ tự động đồng bộ sang Remotion `public/vfx/`:

- `overlays/`: Clip VFX lặp hoặc one-shot (`.mp4` ghép `screen`/`multiply` hoặc `.webm` VP9 có kênh alpha).
  - Có sẵn: `paper-grain.mp4` (vân giấy phim hoạt hình), `comic-light-leak.mp4` (ánh sáng ấm cho cảnh reveal/outro).
  - Có thể thả thêm từ Pixabay/Mixkit/Envato hoặc tìm bằng `npm run -s vfx:find -- "<mô tả tiếng Anh> black background" --pick` (tự đo nền, chỉ giữ clip nền tối): `anime-speedlines.webm`, `dust-puff.webm`, `smoke-poof.webm`, `confetti.webm`.
- `lottie/`: File hoạt ảnh vector `.json` tải từ LottieFiles, dùng trực tiếp trong `vfxOverlays` (chỉ một file, không kèm ảnh ngoài; `.lottie` nén thì xuất lại thành `.json`) (nổ comic, tia sét, tiền bay, sao lấp lánh).
