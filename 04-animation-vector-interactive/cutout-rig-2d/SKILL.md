---
name: cutout-rig-2d
description: Hướng dẫn tích hợp Rigby2D (Auto-Rigging PSD + IK + MCP Server) và SyncToon (Script + Audio -> Hoạt hình 2D Cut-out toàn thân tách lớp PNG) để tạo chuyển động tay/đầu/thân mềm mại như thật mà vẫn giữ 100% hình tượng Mascot gốc.
---

# Cut-out & Skeletal 2D Rigging (Rigby2D + SyncToon)

Skill này giải quyết bài toán **giữ 100% nét vẽ Mascot gốc** (không vẽ lại bằng SVG đơn giản) nhưng vẫn đạt **chuyển động toàn thân mềm mại 30fps** (đầu xoay, mắt chớp, miệng nói, cánh tay vung có khớp xương IK, đuôi vẫy).

## 1. Hướng A — Rigby2D (Xương 2D + IK + MCP Server cho AI Agent)
- **Repo GitHub:** `https://github.com/jaisurya-dev-art/rigby2d`
- **Ưu điểm:** Tự gắn xương (Auto-Rigging) trực tiếp từ file **PSD tách lớp** của Mascot gốc, hỗ trợ biến dạng lưới (mesh), **Inverse Kinematics (IK)**, vật lý, **audio lip-sync**, và có sẵn **MCP Server** để Claude Code / Codex ra lệnh tạo animation trực tiếp.
- **Cấu trúc lớp PSD chuẩn khi tách từ `00_Master_Reference`:**
  1. `tail` (đuôi cá mập Mít — gắn xương phụ tạo chuyển động vẫy)
  2. `leg_l`, `leg_r` (chân & giày)
  3. `arm_back` (tay sau)
  4. `torso` (thân áo gile/bomber)
  5. `head_base` (đầu không có mắt/miệng)
  6. `eyes_open`, `eyes_blink`, `eyes_smug`, `eyes_shock`, `eyes_starry`
  7. `mouth_rest`, `mouth_mbp`, `mouth_small`, `mouth_a`, `mouth_ei`, `mouth_ou`
  8. `arm_front` (tay trước + đồng hồ vàng của Na)
- **Xuất sang Remotion:** Xuất clip nền trong suốt (`WebM VP9 alpha` hoặc `ProRes 4444`) hoặc chuỗi PNG -> gắn thẳng vào `auto_action_scene` (`actionVideo`) trong `CartoonEdutainment9x16`.

## 2. Hướng B — SyncToon (Kịch bản + Audio -> Cut-out 2D tự động bằng Python + LLM)
- **Repo GitHub:** `https://github.com/Automate-Animation/synctoon`
- **Ưu điểm:** Nhận trực tiếp **bộ PNG trong suốt tách lớp (`head`, `mouth`, `eyes`, `body`, `arms`)**. Cần chuẩn bị các lớp riêng cho SyncToon. Packer chỉ cắt ảnh theo tư thế và căn neo bảng miệng.
- **Cách kết hợp với kho hiện có:**
  1. Chạy `npm --prefix "video-skills-suite" run mascot:pack` để lấy toàn bộ sprite alpha trong `workspace/assets/mascots/hai-nhan-vat/sprites/`.
  2. Chạy `npm --prefix "video-skills-suite" run mascot:lipsync -- --audio <voice.wav> --out lipsync.json` (dùng Rhubarb phonetic).
  3. Đưa clip cut-out hoặc chuỗi pose đồng bộ vào Remotion `CartoonEdutainment9x16` để ghép bối cảnh DoF, sub karaoke `Be Vietnam Pro`, comic panel và master âm thanh `-14 LUFS`.
