# Giọng clone của chủ kênh (cá nhân)

Mỗi giọng đã được NGƯỜI DÙNG nghe và duyệt nằm ở `studio-library/voices/<ten-giong>/`:
`ref.wav` (đoạn mẫu 3–8 s), `ref.txt` (câu chữ của đoạn mẫu), `voice.json` (approved, ngày duyệt, nguồn, chất lượng).
Tạo / dùng / gỡ bằng `python 07-audio-media-render/vieneu-tts-voice/scripts/clone-voice.py` — quy trình ở Mục 0 của `MASTER_PROMPT_VI.md`.

- Đây là dữ liệu cá nhân: `npm run pack:release` KHÔNG đóng gói các thư mục giọng. Sang máy khác → chép riêng thư mục `<ten-giong>/` vào đúng chỗ này.
- Chỉ lưu giọng của chính chủ kênh hoặc người đã đồng ý cho clone.
- Gỡ giọng: `clone-voice.py remove --name <ten>` (chuyển vào `_removed/`, không xoá hẳn).
