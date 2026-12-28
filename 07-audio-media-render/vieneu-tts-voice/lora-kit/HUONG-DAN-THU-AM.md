# Thu âm để giọng clone giống hơn (fine-tune LoRA cho VieNeu v3 Turbo)

Clone từ 1 đoạn 3–8 giây cho giọng **gần giống**. Muốn **giống hơn** và đọc đúng thuật ngữ của kênh, cần dạy model bằng 10–30 phút giọng thật (LoRA). Bộ này lo phần **chuẩn bị dữ liệu**; việc huấn luyện là bước riêng (xem cuối trang).

> Chỉ thu giọng của **chính bạn**, hoặc người đã đồng ý bằng văn bản cho việc tạo giọng nhân bản. Dữ liệu này là dữ liệu cá nhân: để trong máy, không gửi lên dịch vụ nào, không vào bản portable.

## 1. Chuẩn bị
- Phòng yên, ít vang (phòng có rèm, tủ quần áo, nệm). Tắt quạt, điều hoà, tủ lạnh gần đó.
- Micro cách miệng 15–20 cm, lệch nhẹ sang bên để tránh tiếng phì. Giữ cố định khoảng cách cả buổi.
- Ghi **WAV 48 kHz** (24-bit nếu được). Mức đỉnh khoảng **-12 đến -6 dBFS**, không chạm đỏ.
- Uống nước, nghỉ 5 phút mỗi 15 phút thu. Thu trong 1–2 buổi cùng giờ để giọng đều.

## 2. Đọc
- Mở `KICH-BAN-THU-AM.txt` (150 câu: kể chuyện, thuật ngữ giao dịch, số – giá – ngày, câu hỏi – cảm xúc, câu dài).
- Đọc **tự nhiên như khi quay video**, đúng chữ và dấu câu. Đọc thuật ngữ đúng cách bạn vẫn nói (VD "RSI", "EMA").
- **Mỗi câu xong nghỉ 1 giây** rồi đọc câu sau. Đọc sai thì nghỉ 2 giây và đọc lại cả câu — bộ cắt tự lấy bản sau.
- Có thể thu thành vài file dài (VD mỗi nhóm A–E một file).

## 3. Cắt và kiểm (chạy trên máy, không lên mạng)
```bash
python 07-audio-media-render/vieneu-tts-voice/lora-kit/lora-kit.py cut --audio nhom-a.wav --audio nhom-b.wav --out D:/giong-cua-toi/dataset
python 07-audio-media-render/vieneu-tts-voice/lora-kit/lora-kit.py check --dataset D:/giong-cua-toi/dataset
```
- `cut`: tách theo khoảng lặng, nhận dạng từng đoạn, ghép đúng câu kịch bản → `raw_audio/0001.wav…`; câu ngắn dưới 3 s tự ghép với câu kế tiếp (VieNeu cần clip 3–15 s). Báo các câu còn thiếu để thu bù.
- `check`: mỗi clip 3–15 s, SNR ≥ 25 dB, không vỡ tiếng, lời khớp kịch bản (faster-whisper + VietASR), cùng một người nói. Ghi `metadata.csv` (`file_name|text`) chỉ với clip đạt, đúng định dạng thư mục `finetune/dataset/` của VieNeu.
- Mục tiêu: **≥ 100 clip đạt, ≥ 10 phút**. 150 câu đọc tự nhiên thường ra khoảng 12–16 phút.

## 4. Huấn luyện — có chạy được trên máy này không? (nói thật)
- Tài liệu VieNeu (`finetune/README.md`, commit e6bb167): mặc định cần **khoảng 6 GB VRAM**, dùng **bf16**, cài thêm torch + transformers + peft + accelerate (vài GB).
- Máy này: **GTX 1050 3 GB**, kiến trúc Pascal **không có bf16**, fp16 chậm. Có thể thử `--grad-checkpoint`, batch 1, độ dài tối đa ngắn hơn, chạy fp32 — nhưng khả năng cao **hết VRAM hoặc rất chậm** (nhiều giờ cho 3 epoch), và chưa ai kiểm cấu hình đó. Tôi **không tự chạy** huấn luyện.
- Sau khi train, model đã merge **chỉ chạy bằng GPU PyTorch**; đường CPU/ONNX mà suite đang dùng **chưa nhận** model fine-tune (theo README của VieNeu).
- Hướng thực tế: train trên máy có GPU ≥ 8 GB của chính bạn (hoặc máy thuê mà bạn tự quản lý, xoá dữ liệu sau khi xong). Đó là quyết định của bạn vì giọng sẽ rời khỏi máy này.
