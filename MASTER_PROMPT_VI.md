# Master Prompt — Dựng video bằng `video-skills-suite` (4.9.1)

> Dây chuyền 8 công đoạn · 11 hướng edit · hỏi người dùng bằng nút click. Prompt này chỉ giữ **thứ tự, ngưỡng và điểm duyệt**;
> lệnh chi tiết nằm trong SKILL.md của skill được nêu tên. Phần ghi **(tùy chọn)** chỉ chạy khi máy đã cài và người dùng đồng ý.

## Luật chung (mọi prompt bên dưới)

1. **Hỏi bằng nút** (`AskUserQuestion` / `ask_question`), phương án đề xuất đặt đầu. Báo cáo Tiếng Việt, ngắn; không đổ log dài hay dữ liệu nhị phân vào chat.
2. **Điểm duyệt — luôn CHỜ người dùng:** (a) xác nhận quyền dùng giọng trước khi clone, (b) duyệt giọng clone, (c) cài thêm thứ gì mới
   (mô hình, `--with-*`, skill cộng đồng), (d) **Duyệt Demo trước mọi bản master**, (e) người dùng tự bấm "Xuất hoàn thiện" — agent không bấm thay, không tự duyệt thay.
3. **Ngưỡng chất lượng không bao giờ tự nới.** Không đạt → sửa đúng đoạn lệch, dựng lại, đo lại (tối đa 5 vòng); còn lệch thì báo đoạn, số đo, lý do.
4. **Hình:** ≤ 6–10 chữ lớn/khung, không slide chữ, **không emoji** (icon vẽ SVG); mọi xuất hiện/biến mất có spring/easing; chuyển cảnh ≥ 6 frame.
5. **Giọng:** không `atempo`, không kéo giãn hay nén méo giọng — muốn ngắn thì sửa lời. Không clone giọng người trong video mẫu. Không vào bản portable/GitHub: `studio-library/voices/`, `BRAND_SYSTEM.md`, `voice-use.json`.
6. **Mặt người thật:** không ghép, không sửa, không tạo miệng/nhép môi tổng hợp.
7. **Bài học:** đọc `studio-library/LESSONS.md` (nếu có) + `references/lessons.md` của skill sẽ dùng; mục [BẮT BUỘC] là luật cứng.
8. Video kiếm tiền → `"thuongMai": true` trong `voice.json`; khi đó chỉ VieNeu được dùng.

## 0. Giọng — làm TRƯỚC khi dựng (skill `vieneu-tts-voice`)

```text
Chuẩn bị giọng đọc bằng `vieneu-tts-voice` (offline, không phí). Nguồn giọng: [giọng có sẵn của VieNeu | clone giọng của tôi | file giọng thu thật]
- File giọng (nếu clone): [đường dẫn 15–20 s, giọng CỦA TÔI hoặc người đã đồng ý] · Tên giọng: [vd. chu-kenh]
- Kịch bản: [đường dẫn .txt; từ bộ Content Creator: 00-intake/script/<ID>-voice-tagged.txt, thiếu thì <ID>-voice-tagged-vi.txt]

A. Clone (bỏ qua nếu dùng giọng có sẵn / giọng thu thật) — `npm run voice -- clone <lệnh>`, file gốc chỉ ĐỌC:
   1. Hỏi nút "Đây là giọng của tôi / người đã đồng ý"; không xác nhận → dừng. `show --name <tên>` đã có giọng duyệt → dùng luôn, sang B.
   2. `check --audio <file>` (nhiễu, SNR, vỡ tiếng; có cảnh báo → xin thu lại) → `ref-pick` chấm các đoạn 3–8 s → `test` đọc thử câu thường + câu khó.
   3. Gửi đoạn mẫu + bản thử, hỏi nút: Giống, dùng giọng này | Thử đoạn mẫu khác | Tôi thu lại | Dùng giọng có sẵn. CHỜ.
   4. Chỉ sau khi duyệt: `approve --name <tên> …`, ghi mã giọng vào `BRAND_SYSTEM.md`.
   Nói thật: giọng clone GẦN giống (âm sắc, vùng miền), không giống hệt cách nhấn nhá; tên riêng, tiếng Anh có thể lệch.
B. Đọc — một lệnh:
   `npm run voice -- check --script <kịch bản> --config voice.json` → gửi tôi KẾ HOẠCH (bộ đọc từng khối, lý do, thời gian ước tính)
   → `npm run voice -- run --script <kịch bản> --config voice.json --out projects/<du-an>/03-audio-voice/voice.wav`
   - `voice.json`: `{"macDinh": "<tên>", "voices": {"<tên>": {"preset": "<giọng có sẵn>"} | {"giong": "<mã giọng đã duyệt>"}}}`; nhiều nhân vật: dòng `ten: lời`.
   - Bộ đọc `"engine": "auto"` (mặc định): ghi tay `"engine"` luôn thắng; thương mại hoặc chưa cài VoiceStudio → VieNeu; còn lại chọn theo ngữ cảnh
     từng nhân vật × cảnh; một nhân vật một bộ đọc trong cảnh. VoiceStudio (OmniVoice) **(tùy chọn)**: chương trình riêng, chỉ video cá nhân (CC-BY-NC).
   - Thẻ Việt hoặc tiếng Anh kiểu ElevenLabs, trộn được ([excited] [whispers, playful] [deadpan] [laughs] [pause] [slowly] [vui] [nghỉ 0.5s]…):
     được diễn, không bao giờ bị đọc ra hay vào phụ đề. Danh sách duy nhất `tags.json`, bảng `TAGS_VI.md` (đúng / gần đúng / chưa hỗ trợ).
     Thẻ SFX → `sfx-cues.json` cho `npm run sfx:find`. Thẻ lạ, accent, hát → dừng trước khi đọc, kèm gợi ý.
   - Cổng giọng: mỗi câu chấm bằng bộ nghe (VietASR **(tùy chọn)** → whisper small → large-v3 làm trọng tài); chỉ câu sai lời, sai tên, vỡ tiếng mới đọc lại.
     Báo câu CẦN NGHE LẠI kèm mốc giây + gợi ý sửa lời (tôi quyết). Ra kèm `words.json` → `pipe:align` không cần nghe lại.
```

## A. Một dự án mới (dán là chạy)

```text
Đóng vai Lead Editor vận hành `video-skills-suite` cho dự án:
- Tên dự án: [vd. tap-01] · Nguyên liệu: [footage / voice / script / nhạc / video gốc | "chỉ có ý tưởng"]
- Video gốc cần làm giống (nếu có): [file] · Khung & thời lượng: [9:16 ~45 s | 16:9 ~8 phút] · Mascot: [của kênh | chibi mặc định | không]

1. KÍCH HOẠT: đọc `video-pipeline-router` → `SYSTEM_GUIDE_VI.md` → `editor-workflow-intake-review` + bài học (luật 7).
   `BRAND_SYSTEM.md` chưa có → hỏi 5 nút (B1), lưu theo `studio-library/BRAND_SYSTEM.template.md`.
   Hỏi nút: Hướng edit (bảng router; biểu đồ nến → `trading-chart`; hoạt hình Na & Mít → `cartoon-edutainment`; mọi hướng + `auto-sound-design`) | Tỉ lệ | Mức giống gốc (nếu clone).
2. KIỂM KÊ: `npm run pipe:new -- --name <du-an> --track <huong> --title "<tiêu đề>" [--ref <goc.mp4>]` → thả nguyên liệu vào `00-intake/`
   → `npm run pipe:intake -- --project <du-an>`. Có video gốc → B2. Phong cách chưa có → B8. Map từng shot sang component CÓ SẴN.
3. KỊCH BẢN & GIỌNG: `01-research-style/episode.json` (< 400 dòng; mỗi cảnh `voiceText`, headline ≤ 10 chữ lớn, `stage`, mascot pose + beat);
   độ dài cảnh theo `clone.json → pacing.targetAvgShotSec`. Giọng theo Mục 0 (cả tập 1 giọng mỗi nhân vật) → `npm run pipe:align -- --project <du-an>`.
4. DỰNG KHUNG HÌNH theo luật 4: tái dùng engine có sẵn (`remotion-motion-recipes`, `motion-styles-20`, HyperFrames `window.renderAt(t)`);
   mascot luôn trên màn hình, đổi pose nội suy, chớp mắt, nhép theo từ. Âm thanh theo `auto-sound-design` (whoosh sớm 3–4 frame, pop thẻ,
   nhạc duck 0.06–0.08 dưới lời, 0.14–0.16 khi không lời; thiếu thì `npm run sfx:synth` / `sfx:find`).
5. DEMO: `npm run pipe:run -- --project <du-an> --stage all` → dừng ở `05-client-demo/` (demo-vN có watermark + timecode, storyboard).
   Clone: `compare-vs-ref` lệch nhịp ≤ 25 %, `motion-vs-ref` ≤ 80 ms và có ≥ 60 % chuyển động của gốc — chưa đạt thì luật 3 TRƯỚC khi hỏi.
   Hỏi nút: CHỐT DUYỆT | SỬA LẠI | ĐỔI PHONG CÁCH | CHỈNH TAY TRONG XƯỞNG DỰNG → C1 / C2.
   Master sau khi duyệt: -14 LUFS (QC -16..-13), True Peak ≤ -0.5 dBFS, `yuv420p`, `+faststart` → thư mục bàn giao.
```

## B. Lệnh lẻ theo chặng

| # | Việc | Làm gì |
|---|---|---|
| B1 | Thương hiệu | Hỏi 5 nút: nền + màu nhấn · font Việt tiêu đề/phụ đề/code · giới hạn chữ/khung · kiểu màn hình thật + mascot · tông giọng + mã giọng. Lưu `BRAND_SYSTEM.md`, đọc lại trước mọi tập. |
| B2 | Clone video gốc (`reference-clone`) | `library:learn -- --video <goc> --style <ma-moi> --track <huong>` (không học vào phong cách khác tỉ lệ) → `rea-video` + contact sheet, giải phẫu 4 lớp → B8 → `episode.json` theo `clone.json`, easing `library:motion -- --ref <goc> --easing-only` (tin cậy ≥ 0,35) → `pipe:run` → `library:compare` + `library:motion` theo ngưỡng A5. "Y hệt" → `--level exact` (lệch điểm ảnh ≤ 2 %). Quay easing web/Lottie **(tùy chọn, hỏi trước khi cài `--with-web-capture`)**. |
| B3 | Kho phong cách | Có sẵn 5 phong cách đã học (tên trung tính): `npm run style:demo -- --list` (mỗi phong cách ghi "hợp với gì"); xem demo ~10 giây: `style:demo -- --style <id>`, rồi `pipe:new … --style <id>`. Học thêm: mỗi video mẫu `library:learn -- --video <file> --style <ma>` (cùng tỉ lệ → cùng mã để gộp). Phần tự học mới ở lại trên máy; `cap-nhat` giữ và gộp nó khi cập nhật. Khung hình mẫu, tên/ID video mẫu không bao giờ đưa lên kho. |
| B4 | Khớp giọng | `pipe:align` (có `words.json` của `voice` thì dùng luôn). Giọng thu ngoài: `pipe:align --force`; khớp < 90 % → sửa `voiceText` theo lời đã đọc. |
| B5 | Mascot | `editorial-mascot-reel` + `references/mascot-animation.md`: mỗi cảnh 1 pose chính + 1–2 beat đúng giây từ khoá; kiểm 3 still quanh mỗi lần đổi pose. |
| B7 | Âm thanh & demo | Nhạc nền 0.05–0.18 có duck, SFX theo sự kiện/điểm cắt, đo → gain → limiter về -14 LUFS, QC `ebur128`; `pipe:demo` → nút duyệt. |
| B8 | Phong cách chưa có (`skill-hunter`) **(tùy chọn)** | `skills:hunt -- --project <du-an> --style "<mô tả>" --keywords "<3-6 từ>"`. ĐÃ CÓ → dùng. CHƯA CÓ → ≤ 3 ứng viên bằng nút (repo, sao, giấy phép, vì sao hợp) + "Dùng skill gần nhất". Mỗi skill người dùng chọn: `skills:adopt … --confirmed` (một lần xác nhận cho mỗi skill). Không chạy file trong `_quarantine/`. |
| B9 | Tự học sau feedback | TRƯỚC khi sửa: `pipe:revise -- --project <du-an> --note "[00:12] …"` → báo bài học mới, luật [BẮT BUỘC], thông số tự chỉnh (từ → đến) → sửa → `pipe:run --stage render,demo` ra v[N+1]. Ghi nhầm → `node scripts/feedback-learn.mjs remove --id <ma>`. |
| B10 | Trading Chart (`trading-chart`) | Xem mục D. |
| B11 | Reel ưu đãi 15 giây (`reel-uu-dai-15s`) | Hỏi đủ: sản phẩm, 3 lợi ích, giá cũ/mới, hạn, nút kêu gọi, ảnh (nếu có) → JSON theo SKILL.md → `npm run render:offer -- --props=<file> --output=<du-an>/04-build-render/rendered.mp4` → âm thanh → Duyệt Demo. Giá và hạn đúng như khách đưa. |
| B12 | Vẽ lô đất flycam (`ve-lo-dat-flycam`) | Ảnh/đoạn flycam ổn định + bảng lô (mã, diện tích, giá, tình trạng) của khách → lấy toạ độ góc lô từ 1 khung hình (tỉ lệ 0–1) → JSON → `npm run render:plot -- --props=<file> --output=…` → so với khung gốc → Duyệt Demo. Không tự ước lượng số. |

## C. Duyệt, chỉnh tay, cài máy mới

**C1. Duyệt Demo** — `Tôi đã xem demo-v[N]: [CHỐT DUYỆT / SỬA LẠI]; ghi chú [00:12] …`
Sửa → B9. Chốt → `npm run pipe:approve -- --project <du-an> --learn-rule "<bài học>"` → `npm run pipe:run -- --project <du-an> --stage master,deliver`.

**C2. Chỉnh tay trong Xưởng Dựng (`editor-studio`)** — chỉ chỉnh bản đã dựng, không dựng từ đầu.
`npm run pipe:edit -- --project <du-an>` → sửa giùm bằng `editor:cli show` → `apply --dry-run` → `apply` (không ghi đè timeline.json)
→ **người dùng tự bấm "Xuất hoàn thiện"** → agent báo QC, LUFS, đường dẫn. Dựng lại qua chat → báo phần chỉnh tay không mang sang được.
Tách lớp được: `editorial-mascot`, `remotion-social` (MainVideo), `talking-head-vi` (cần file kế hoạch JSON); hướng khác → 1 clip đã gộp.

**C3. Cài máy mới / cập nhật** — đưa link kho cho agent: agent làm theo `AGENT-SETUP.md` (tìm bản đã cài, không clone bản thứ hai).
Lệnh đầu vào chạy nhiều lần được: Windows `setup.cmd [--with-content]` · macOS/Linux `bash setup.sh [--with-content]` → dòng cuối `KẾT QUẢ: …`.
Chỉ cập nhật bộ Edit: `npm run update`; cả hai bộ: `cap-nhat.cmd`. Cài thẳng (cũ, vẫn dùng được): `install.cmd --yes` / `bash install.sh --yes`.
Bộ cài tự lo Node, ffmpeg, Python ≥ 3.10 + gói pip, tải skill bên thứ ba còn thiếu đúng commit ghim, nối skill vào `.claude/skills`,
sinh `AGENTS.md`/`CLAUDE.md`, npm install, `npm run doctor`. `--offline` = không tải skill; `--sync` = kiểm tra ngay, cùng điều kiện an toàn như khi tự đồng bộ.
Phần nặng **(tùy chọn, hỏi trước)**: `--with-anim-kit`, `--with-web-capture`, `--with-rea-video`, VietASR, VoiceStudio. Báo kết quả doctor.
Skill bên thứ ba: `npm run pins` (link, giấy phép, commit ghim, có bản mới không). Máy người dùng giữ ghim; chủ bộ dời ghim bằng `npm run pins:bump`.

**C4. Mang dự án sang máy mới** — chép `projects/<ma-du-an>/` (và `studio-library/voices/<ten>` nếu dùng giọng clone, `BRAND_SYSTEM.md` nếu có)
từ máy cũ vào đúng chỗ đó ở máy mới → `npm run project -- check <ma-du-an>` (báo đường dẫn cũ, file thiếu, giọng thiếu) → `--fix` để sửa
đường dẫn (bản gốc từng file được chép vào `<dự án>/_cap-nhat-sao-luu/`). Dự án đã làm không bao giờ nằm trên GitHub.

## D. Trading Chart — clip mẫu + video mặt thật + giọng + kịch bản (dán là chạy)

```text
Dựng video Trading Chart bằng skill `trading-chart`, dự án: [tên]
- Clip mẫu: [đường dẫn] · Video mặt thật người nói: [đường dẫn | không có] · Kịch bản: [.txt đúng lời]
- Giọng: [voice.wav có sẵn | giọng clone đã duyệt <tên> | tiếng trong video mặt thật] · Dữ liệu: [CSV/JSON thật + nguồn | nến minh họa] · Khung: [9:16 | 1:1 | 16:9]

1. `npm run pipe:new -- --name <tên> --track trading-chart`, chép nguyên liệu vào `00-intake/` (file gốc chỉ đọc).
   Học clip mẫu (`library:learn` + `rea-video`): nhịp, màu, vị trí khung người nói, kiểu chữ. Không chép logo/nhân vật của clip mẫu.
2. Lời viết như sẽ đọc ("năm mươi", "gấp đôi", "một phần ba"). Giọng theo Mục 0, hoặc tách tiếng video mặt thật → `03-audio-voice/voice.wav`; rồi `pipe:align`.
3. Video mặt thật vào khung góc (`corner.video`, `offsetSec` khớp giọng) — luật 6.
4. `trading-episode.json`: mỗi cảnh 1 ý, lớp phủ gọi đúng cụm từ trong lời, khai `claims`; số trên màn phải được đọc
   (không đọc → `showPrices:false`, `showRR:false`, `paneValues:false`).
5. `npm run trading:check` phải đạt (chữ vừa khung đo bằng font thật, số trên màn có trong lời, dữ liệu đúng điều lời nói)
   → `trading:render` → xem khung đầu/giữa/cuối từng cảnh + đo -14 LUFS → `pipe:run --stage demo`.
6. Cổng Duyệt Demo: demo + 4 khung + bảng âm thanh, hỏi nút CHỐT DUYỆT | SỬA LẠI | CHỈNH TAY.
Nến minh họa luôn có dòng "Minh họa, không phải lời khuyên đầu tư"; không hứa lãi, không tỷ lệ thắng.
```
