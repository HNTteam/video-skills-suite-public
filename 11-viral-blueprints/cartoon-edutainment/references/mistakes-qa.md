# Checklist Soi Lỗi Hình Ảnh & Âm Thanh (`cartoon-edutainment`)

> Tổng hợp từ kinh nghiệm thực chiến Na & Mít + tinh hoa QA từ `cel-story-viet` và `vector-cartoon-video`.
> Chạy trước và sau mỗi lần render demo:
> ```bash
> npm run cartoon:qa -- check --project <ten-tap>
> npm run cartoon:qa -- sheet --video <path/to/rendered.mp4>
> ```

## 1. Soi nhanh trên Contact Sheet (`*_qa_sheet.png`)
- **Chân & đế giày không tụt sau phụ đề**: Mascot toàn thân luôn đứng rõ trên vùng phụ đề karaoke 9:16 (an toàn trên `y <= 1560`).
- **Không trùng tay / thừa chi**: Khi dùng `GestureArt` hoặc `propSprite`, kiểm tra không hiện đồng thời 2 bàn tay hoặc đạo cụ bị che sau bàn tay cầm nó.
- **Miệng đúng góc mặt & không đè 2 miệng**: Phóng to từng dáng đang nói và xem một dải khung liên tục, ô lưới nhỏ không đủ để kết luận; miệng theo âm thật và khép ở chỗ nghỉ; khi ở trạng thái `rest`/`mbp`, môi phải khép kín tự nhiên, không hở răng hay mép trắng.
- **Không có vật thể/chữ đè mặt mascot**: `CalloutBadge`, `ThoughtBubble` và `headline` phải chừa khoảng thở tối thiểu `50–60px` so với đỉnh đầu/kính của Na & Mít.
- **Không bị cắt ngang nửa thân**: Mọi cảnh đứng dùng `framing: "full_body"` (trừ `closeup_punch` neo sát đáy).

## 2. Nhịp dựng & Âm thanh
- **Nhịp cắt**: Tránh giữ khung tĩnh quá `4.5s`; dùng `cungBeats`/`cauBeats`, `insertProp`, `callout` hoặc `impactShakeAtSec` để giữ mắt người xem.
- **Ngắt nhạc trước câu chốt hài (Punchline)**: Đặt `punchlineDipSec` tại giây bắt đầu câu chốt để BGM tự hạ sát `0.018`, giúp câu hài bật lên rõ ràng.
- **Độ lớn BGM/SFX**: Tập có lời đặt `bgmVolume` 0.06–0.08 (engine không tự hạ nhạc dưới lời), không lời 0.14–0.16; master cuối chuẩn `-14 LUFS`.
- **Nhạc chạy liền qua điểm cắt**: Nghe hết bài, nhạc không được bắt đầu lại hay tắt hụt ở mỗi lần đổi cảnh.
- **Phụ đề tiếng Việt**: Font bắt buộc **`Be Vietnam Pro`** (`700/800/900`), mỗi cụm 3–5 từ, tránh rớt 1 từ mồ côi ở dòng cuối.
