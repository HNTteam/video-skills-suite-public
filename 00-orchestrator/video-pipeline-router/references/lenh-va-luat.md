# Lệnh dây chuyền và luật vận hành

Tra khi cần một lệnh cụ thể. Việc hằng ngày đi theo `npm run -s pipe:next -- --project <du-an>`.

```text
[0] 00-intake        Kiểm kê 8 đầu vào → Chế độ A (đủ) / B (thiếu, tự sáng tạo bù)
[1] 01-research-style Học video gốc (library:learn → clone.json) + rea-video + kịch bản/episode.json
[2] 02-assets        SVGO + Satori, font/SFX/BGM bù từ studio-library
[3] 03-audio-voice   1 giọng cố định → faster-whisper → sceneBounds (pipe:align)
[4] 04-build-render  Engine có sẵn của hướng edit (chỉ thay dữ liệu, < 400 dòng)
[5] 05-client-demo   demo-vN.mp4 (watermark+timecode) + storyboard + so sánh với gốc (nhịp + chuyển động ms) → nút duyệt
[6] 06-master-qa     (chỉ khi APPROVED) -14 LUFS, TP ≤ -0.5, yuv420p, faststart
[7] 07-delivery      → Nghiệm thu/
```

## Lệnh dây chuyền
```bash
npm run pipe:new     -- --name <du-an> --track <huong> --title "<tieu-de>" [--ref <video-goc.mp4>]
npm run pipe:intake  -- --project <du-an>          # quét 8 đầu vào; có video gốc → tự library:learn vào <du-an>-ref
# Chỉ ghi duyệt sau khi khách xác nhận từng bước trong Mục A. Lưu phieu-cong-1.md và bang-canh.md ở 01-research-style/.
npm run pipe:approve -- --project <du-an> --gate plan --note "<lời duyệt kế hoạch>"
npm run pipe:align   -- --project <du-an>          # faster-whisper → sceneBounds → 04-build-render/props.json
# RIÊNG cartoon-edutainment, trước Cổng 2: bgm:gen --project <du-an> --apply --free → mascot:poses → cartoon:qa check
# Hướng khác: bgm:gen --vibe "<mô tả>" --free --out projects/<du-an>/03-audio-voice/bgm.mp3 (trước khi dựng)
npm run pipe:approve -- --project <du-an> --gate voice --note "<lời duyệt giọng và bảng cảnh>"
npm run pipe:run     -- --project <du-an> --stage all   # assets → audio → render → demo (dừng chờ duyệt)
npm run pipe:revise  -- --project <du-an> --note "[00:12] ...; [01:05] ..."   # khách SỬA → tự học (feedback-learning) → dựng v(N+1)
npm run pipe:approve -- --project <du-an> --gate demo --version N --note "<lời duyệt>" --learn-rule "<bài học>"
npm run pipe:run     -- --project <du-an> --stage master,deliver
npm run library:learn   -- --video <goc.mp4> --style <ma-moi>      # học DNA (không ghi đè phong cách khác)
npm run library:compare -- --ref <goc.mp4> --video <demo.mp4>      # so nhịp + contact-sheet
npm run library:motion  -- --ref <goc.mp4> --video <demo.mp4>      # so chuyển động khung-theo-khung + từng VÙNG nhỏ + easing (≤ 80 ms; pipe:demo tự chạy)
npm run library:motion  -- --ref <goc.mp4> --easing-only            # đọc easing từng chuyển động của gốc → gợi ý Remotion interpolate/spring
npm run web:capture     -- ...  /  web:compare / web:easing          # quay trang web (reanimate) — số easing chính xác từ CSS
npm run sfx:synth                                                   # bộ SFX/BGM dự phòng không bản quyền
npm run skills:hunt  -- --project <du-an> --style "<phong cách>"     # đã có → dùng; chưa có → ứng viên GitHub
npm run skills:adopt -- --repo <o/r> --path <dir> --style-id <ma> --track <huong> --confirmed   # CHỈ sau khi người dùng chọn
npm run feedback     -- --project <du-an> --note "[00:12] ..."        # ghi bài học lẻ
npm run pipe:edit  -- --project <du-an>                             # SAU demo: mở Xưởng Dựng chỉnh tay (pipe:demo đã tự chuẩn bị timeline)
npm run editor:cli -- show|validate|apply --project <du-an> [--ops ops.json]   # agent sửa CÙNG timeline đang mở
```

## Luật vận hành
- Tiếng Việt thống nhất trong kế hoạch/báo cáo (giữ nguyên tên lệnh, file, thuật ngữ).
- 5 Luật Vàng (chi tiết `editor-workflow-intake-review`): đọc `BRAND_SYSTEM.md` · giải phẫu mẫu 4 lớp · 1 giọng cố định + sceneBounds (cấm `atempo`) · ≤ 6–10 chữ lớn/khung, cấm emoji rẻ tiền · AI chỉ viết dữ liệu < 400 dòng, việc nặng chạy Node.js/FFmpeg, không đổ log dài vào chat.
- Chuyển động phải mượt: mọi xuất hiện/biến mất dùng spring hoặc easing (không nhảy cóc), đổi cảnh có chuyển tiếp ≥ 6 frame, mascot luôn có idle (thở/chớp mắt) và đổi pose bằng nội suy.
- Không bàn giao khi chưa `APPROVED` và chưa qua QC (`yuv420p`, `+faststart`, -16..-13 LUFS, TP ≤ -0.5 dBFS).
- Skill cộng đồng (`15-community-styles/`) chỉ là tài liệu phong cách: thực thi bằng engine có sẵn, không chạy file bị cách ly.
- Sau MỌI feedback: ghi bằng `pipe:revise`/`feedback` TRƯỚC khi sửa, rồi mới dựng lại.
- Có video gốc: đọc `05-client-demo/motion-vs-ref-vN/report.md` trước khi gửi khách; lệch > 80 ms → sửa đoạn lệch nhất, dựng lại, so lại (tối đa 5 vòng), không tự nới ngưỡng. Không cài `--with-web-capture` / `--with-anim-kit` khi người dùng chưa đồng ý. `pipe:align` mặc định whisper `small`; bản clone/bản cuối dùng `--model medium`. Skill `anim-*` trên Windows: gọi `python` thay cho `python3`.
- Sau mỗi demo đưa 2 nút: **Duyệt luôn** | **Mở trình edit để chỉnh** (skill `editor-studio`, `pipe:edit`). Xưởng Dựng chỉ để chỉnh bản đã dựng, không dựng từ đầu. Người dùng bấm "Xuất hoàn thiện" = duyệt bản đã chỉnh (agent không bấm thay). Khi đang mở Xưởng Dựng: agent chỉ sửa bằng `editor:cli apply` (validate trước). Chat dựng lại sau chỉnh tay → báo danh sách chỉnh tay không mang sang được. **Tách lớp được (v3.2):** `editorial-mascot` · `remotion-social` (mẫu MainVideo: nền + chữ sửa được + lớp âm thanh master) · `talking-head-vi` (đoạn cắt thật trên footage gốc, zoom = keyframe, sub/SFX gắn đoạn — cần file kế hoạch JSON trong `04-build-render/talking-head/`, xem `editor-studio`); hướng khác / MainVideo đã viết riêng → 1 clip ĐÃ GỘP (giao diện ghi lý do).
- Tự cập nhật skill từ GitHub: `pipe:new`/`pipe:run` tự gọi `skills:auto` (cooldown 60 phút, `--offline` để tắt).
