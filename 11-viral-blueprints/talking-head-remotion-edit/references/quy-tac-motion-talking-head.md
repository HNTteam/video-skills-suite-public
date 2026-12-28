# Quy tắc motion cho talking-head (bổ sung bản 4.0.0)

Rút ý từ hai gói dựng Premiere/After Effects người dùng cung cấp (taking-head, typo-bds),
viết lại thành quy tắc cho engine của bộ này (Remotion / HyperFrames / ffmpeg). Không cần Adobe.

**Đồ hoạ**
- Mỗi đồ hoạ chính có 3 pha: vào → tương tác/biến đổi (nối, chọn, mở khoá, đổi trạng thái, dẫn sang ý sau) → ra/chuyển. Không phóng/mờ rồi để đứng yên.
- Chọn minh hoạ theo nghĩa từng câu; không thêm số liệu, kết quả hay khẳng định ngoài lời thoại.
- Xen kẽ: minh hoạ, tương tác, chiều sâu, và khoảng nghỉ chỉ có người nói. Tránh chuỗi lặp "sub → thẻ UI → thẻ UI".
- B-roll chỉ khi đúng lời, mỗi asset dùng tối đa 1 lần trong bản dựng; hook ngắn không cần ép B-roll.

**Chữ (hook)**
- Chữ đậm phối chữ viết tay; bỏ viền (stroke), dùng bóng đổ mềm + glow rất nhẹ trên chữ đậm, không glow chữ viết tay.
- Kiểm chữ trên nền sáng ở cỡ điện thoại, chừa khoảng trên đầu người nói, chữ tiếng Việt đủ dấu.

**Zoom / khung**
- Punch-in ở từ nhấn và lúc chuyển ý; "khoá mặt" = khung bám tâm mặt (face-zoom-highlight), không vẽ ô tracking lên mặt. Không để lộ mép footage khi zoom.

**SFX**
- Phát trọn attack–thân–đuôi; muốn khớp nhịp thì chọn âm ngắn hơn, không cắt cụt. Không lặp một âm cho mọi chuyển động; chống trùng bằng checksum, không chỉ tên file.
- Lấn giọng/clip → đổi SFX, dời cue hoặc bỏ bớt lớp, đừng âm thầm hạ âm lượng.

**Kiểm trước khi giao**
- Xem khung ở lúc vào, lúc đủ, lúc ra (chồng chữ, mép lớp, mặt/cử chỉ, đuôi SFX). Decode toàn bộ file xuất + probe; số liệu đo không thay cho xem/nghe — nói rõ khi chưa nghe.
