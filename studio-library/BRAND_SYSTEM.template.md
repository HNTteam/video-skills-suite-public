# BRAND_SYSTEM.md — Bộ Quy Chuẩn Thương Hiệu Kênh

> **Luật bắt buộc:** AI Agent PHẢI đọc file này trước khi lên kịch bản, thiết kế thẻ hình ảnh hoặc render bất kỳ tập video nào cho kênh.

## 1. Hệ thống Màu sắc (Color Palette)
- **Tông nền chủ đạo:** `[Sáng - Warm Paper #F5F0E6 / Tối - Dark Slate #0F172A]`
- **Màu chữ chính:** `[VD: #1A1917 hoặc #F8FAFC]`
- **Màu nhấn thương hiệu (Accent):** `[VD: #C95A2E cam đất hoặc #38BDF8 xanh cyan]`
- **Màu trạng thái:** Đúng (`#2E7D32`), Sai/Cảnh báo (`#C62828`), Highlight (`#FBE8A6`)

## 2. Typography (Font Tiếng Việt chuẩn dấu)
- **Font tiêu đề:** `[VD: Newsreader / Merriweather / Be Vietnam Pro Bold]`
- **Font nội dung / phụ đề:** `[VD: Be Vietnam Pro / Inter — đã kiểm tra đầy đủ dấu tiếng Việt]`
- **Font code / terminal:** `[VD: JetBrains Mono]`

## 3. Luật Chống Slide PowerPoint & Cấm Rác Thị Giác
- **Giới hạn chữ lớn mỗi khung hình:** Tối đa **6–10 từ lớn** mỗi cảnh (tuyệt đối không xếp đoạn văn dài như slide).
- **Biểu tượng / Đồ họa:** Cấm dùng emoji hoạt hình rẻ tiền; ưu tiên icon vector sạch, thẻ số liệu bật nảy vật lý, và ảnh/video giao diện thật.
- **Nhịp đổi thị giác:** Trung bình **2–4 giây** có 1 chuyển động hoặc đổi trạng thái khung hình.

## 4. Phong cách Trình diễn Màn hình & Con trỏ chuột
- **Quay / Mô phỏng giao diện:** `[VD: Cửa sổ GitHub / Terminal / Web thật, cuộn mượt, có con trỏ chuột di chuyển & khoanh vùng điểm nhấn]`
- **Nhân vật / Mascot (nếu có):** `[VD: Chibi mặc định 13 pose (khớp xương, nhép miệng) / Ảnh mascot riêng (mascotImageSrc) / Đổi màu mascotColors / Không dùng nhân vật]`
- **Tỉ lệ & FPS mặc định:** `[9:16 30fps hoặc 16:9 24fps/30fps]`

## 5. Giọng đọc & Âm thanh (Khóa cứng đồng nhất)
- **Tông giọng kể chuyện:** `[VD: Đời thường, thẳng thắn, vào thẳng vấn đề từ giây 00:00]`
- **Mã giọng khóa cố định (VieNeu-TTS / Giọng chủ kênh):** `[VD: Phạm Tuyên / studio-library/voices/chu-kenh.wav]`
- **Luật âm thanh:** KHÔNG dùng `atempo` tăng tốc hay nén gắt làm méo giọng tự nhiên; nhạc nền đặt êm (`0.05`–`0.18`), chuẩn hóa đầu ra **`-14` đến `-15 LUFS`**.
