# Nguồn gốc

Trích từ bộ "iart-motion-skills" (gói `iart-motion-skills.zip` người dùng cung cấp, 23/12/2026); upstream: github.com/iart-ai/*.
Giấy phép: MIT, "Copyright (c) 2026 iart.ai" — nguyên văn ở [LICENSE](LICENSE) (mọi gói con dùng cùng một văn bản MIT).
Quyền sử dụng: theo xác nhận của chủ dự án, 2026-12-23.

| Công thức | Gói gốc |
|---|---|
| promo-video | ecommerce-video-skills |
| chart-animation | data-animation-skills |
| countdown-video, lower-thirds | tiktok-video-skills / lower-thirds-skills |
| audiogram, youtube-intro-outro | youtube-video-skills |
| text-message-animation | text-message-video-skills |
| testimonial-video | ad-video-skills |
| kinetic-typography | kinetic-typography-skills |
| logo-animation | motion-design-skills |

Đã sửa khi gộp: SKILL.md gốc → `recipes/<tên>/RECIPE.md` (bỏ phần đầu YAML); bỏ các đoạn quảng cáo iart.ai có link utm;
thêm `recipes/promo-video/example/Promo.tsx` (đã render thử Remotion 4: 330 khung 1080×1920).

Không gộp (lý do): talking-head-b-roll, talking-head, generative-illustration, soundtrack/ai-music — cần API trả phí (ElevenLabs, fal.ai);
beat-sync-editing, caption-animation, video-delivery-specs — bộ skill đã có (09-editing-craft-specs);
freelance (báo giá, brief, sửa đổi) — không phải dựng video; webgl/manim/map/web-animation… — trùng engine đã có (three-r3f, motion-canvas, remotion-maps, gsap).
