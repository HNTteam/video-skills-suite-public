# Hypercut — speed ramp theo nhạc (bổ sung bản 4.0.0)

Rút ý từ gói `hypercut` (dựng trong Premiere/AE) người dùng cung cấp, viết lại cho ffmpeg / Remotion của bộ này.

- Cảm giác tốc độ có trọng lượng: chậm rõ → tăng tốc → khựng → impact → giải phóng. Cấu trúc bài: thu hút → dồn → impact → tương phản → dày dần → cao trào → hero sạch.
- Đổi biến thể ramp: tương phản gắt, ramp kép, nhiều nhịp, burst ngắn, đóng băng impact — không dùng một đường cong cho mọi shot. Không bắt mọi beat phải có cắt/FX.
- Mức tham khảo: chậm 25–45 %, nhanh 3–5×, cực nhanh 6–10×. Chậm không nội suy được tới ≈ fps_timeline / fps_nguồn (50 fps → timeline 25 fps: 50 %); sâu hơn chỉ khi nội suy (minterpolate) xem sạch.
- Burst trước/đúng beat; đóng băng 2–4 khung trước impact; tua ngược 3–5 khung chỉ khi chuyển động tự nhiên. Ghi các chỗ cố ý để QC không coi là lỗi.
- Lượng nguồn tiêu thụ = tích phân đường tốc độ: chừa đủ handle trước/sau, kẹp time-map trong khung hợp lệ.
- BPM tự dò chỉ là gợi ý (nhất là slowed/reverb): đối chiếu transient thật trên waveform.
- Đoạn nhạc "trong 30 giây đầu" nghĩa là in/out nằm trong 0–30 s của nguồn, không phải video phải dài 30 s.
- Âm: whoosh theo hướng chuyển động, reverse/air-suck cho chuẩn bị, hit/sub cho impact; flash chụp ảnh phải có tiếng màn trập đúng khung. Kiểm true peak sau encode.
- Kiểm: khung đen, biên đen, nhảy, lặp ngoài ý muốn, bóng ma trên bánh xe/người, mất chủ thể khi zoom.

Trong Remotion: ramp = `interpolate` có easing trên thời gian nguồn (`<OffthreadVideo startFrom>` theo từng đoạn hoặc `playbackRate` theo đoạn); ffmpeg: `setpts` theo đoạn + `minterpolate` khi cần chậm sâu.
