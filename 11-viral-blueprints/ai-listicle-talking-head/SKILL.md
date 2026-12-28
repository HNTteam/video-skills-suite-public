---
name: ai-listicle-talking-head
description: "Lên blueprint dựng video talking-head dạng liệt kê 'N mã/câu lệnh bí mật cho AI': người nói thu thành khung tròn góc màn hình, mỗi mục kèm quay màn hình ví dụ thật; xuất timeline, điểm cắt, danh sách ví dụ cần quay, chữ trên hình, nhạc, checklist. Dùng khi có voice-over + transcript của video liệt kê mẹo/lệnh AI."
---

# ai-listicle-talking-head

Từ giọng đọc + transcript của video "N mã bí mật cho ChatGPT", ra bảng dựng để tự dựng CapCut.

## Cần có

- File giọng đọc và transcript (bắt buộc).
- Mỗi mục cần 1 ví dụ quay màn hình THẬT minh họa đúng tác dụng của mục đó, mỗi mục một chủ đề khác nhau. Chưa có thì hỏi: tự quay, hay để blueprint chỉ gợi ý chủ đề. Không bịa câu trả lời AI rồi trình bày như thật.

## Nhịp phong cách

| Phần | Tỉ trọng | Cách làm |
|---|---|---|
| Hook | ~12% | Người nói đầy khung, tiêu đề 2 dòng nêu số mục + lợi ích, kết bằng chớp trắng 0,3-0,5 s |
| Thân (mỗi mục 7-15 s) | ~70% | Nói tên mục → chuyển ngay sang quay màn hình ví dụ, người nói thu thành khung tròn ở góc suốt đoạn |
| Mồi thêm | ~8% | "Còn hàng trăm mã nữa", thấp thoáng bảng tổng hợp, chớp trắng lần 2 |
| Kết | ~10% | Người nói đầy khung, kêu gọi theo dõi + bình luận một từ khóa để nhận danh sách |

## Đầu ra

6 phần như `ai-tips-talking-head`: timeline, điểm cắt, danh sách ví dụ cần quay, chữ trên hình, nhạc/SFX/màu, checklist.

## Hợp với

- Video "N câu lệnh AI ít người biết"
- Video liệt kê phím tắt, mẹo phần mềm có quay màn hình
- Video top N công cụ, có người nói dẫn

Số đo đầy đủ trong `references/chi-tiet.md`.


## Chuẩn dây chuyền (video-skills-suite 2.5.0)

- **Hướng edit:** `talking-head-vi` · **Engine:** Remotion (người nói trong khung tròn góc) + auto-subtitle. Blueprint chỉ là bảng dựng; render bằng engine có sẵn, AI chỉ viết dữ liệu (< 400 dòng).
- **Chuyển động mượt:** Mỗi mục: scale-pop-swap (thu 0,2s → bật 110% → 100%), khung tròn người nói giữ cố định, thanh tiến độ theo số mục. Mọi xuất hiện/biến mất dùng spring hoặc easing, không nhảy cóc.
- **SFX/nhạc tự động** (theo `auto-sound-design`): pop mỗi mục, tick khi gạch xong 1 mục, ding mục cuối, riser trước CTA. Nhạc nền duck 0.06–0.08 dưới lời, 0.14–0.16 khi không lời; master -14 LUFS.
- **Clone theo video gốc:** có video mẫu → `npm run library:learn -- --video <goc.mp4> --style <ma-moi>` lấy nhịp/màu/LUFS (`clone.json`), dựng theo nhịp đó, rồi `npm run library:compare` (lệch nhịp ≤ 25%) trước khi gửi Demo. Quy trình đầy đủ: skill `reference-clone`.
- **Có mascot/nhân vật:** dùng mascot của `editorial-mascot-reel` (13 pose, nhép miệng theo từ, đổi pose spring) — không dùng emoji thay nhân vật.
- **Giọng:** 1 giọng cố định cả kênh, cấm `atempo`; mốc từng từ bằng `pipe:align` (faster-whisper → sceneBounds).

Skill này được Hải Đăng biên soạn lại
