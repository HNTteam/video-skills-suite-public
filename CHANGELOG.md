# Nhật ký thay đổi — các bản cũ (4.2.0 trở về trước)

Bản mới nhất xem đầu [README.md](./README.md) (4.4.0 → 4.9.0: gọn nhẹ, tự kiểm video, một lệnh voice với thẻ cảm xúc, gỡ OmniVoice/ZONOS3/Chatterbox, whisper large-v3 làm trọng tài, VoiceStudio làm bộ đọc thứ hai tùy chọn, tự chọn bộ đọc + thẻ tiếng Anh, bản công khai).

## Có gì mới ở bản 4.2.0 — skill Trading Chart

- Skill mới **`11-viral-blueprints/trading-chart`** + hướng edit **`trading-chart`** (Hướng 10): video giải thích biểu đồ giao dịch bằng Remotion
  (Composition `TradingChartReel`, khung 9:16 / 1:1 / 16:9, nền tối / sáng).
- Bộ vẽ: nến mọc từng cây, volume, volume profile POC/VAH/VAL, hỗ trợ/kháng cự, vùng, trendline, kênh giá, EMA/SMA, ô RSI và MACD,
  swing/BOS/CHoCH/FVG/order block/thanh khoản, hộp lệnh VÀO/SL/TP + R:R, nhãn giá, mũi tên, chú thích, camera lướt/zoom, biểu đồ đường so sánh.
- Dữ liệu: CSV/JSON thật (bắt buộc ghi nguồn) hoặc nến minh họa có seed (luôn in nhãn "Minh họa — không phải giá thực").
- Mọi lớp phủ gọi tên **cụm từ trong lời đọc**; thiếu cụm từ → dừng ngay. Giọng nghe nhầm thuật ngữ → tự căn chữ kịch bản lên thời gian của giọng.
- **Bộ kiểm tra** `npm run trading:check` (tự chạy trước khi render): số cụm chữ + cỡ chữ, đè phụ đề / khung người nói, số trên màn = số trong lời,
  dữ liệu có thật sự cho thấy điều kịch bản nói (`claims`), thứ tự SL/Entry/TP, chặn lời hứa lãi / tỷ lệ thắng.
- Khung người nói ở góc dùng **clip quay thật** (tắt tiếng hoặc dùng tiếng của clip); không ghép/sửa miệng bằng AI trên mặt thật.
- Lệnh mới: `trading:new`, `trading:check`, `trading:build`, `trading:render`, `test:trading`. `pipe:new/align/run` hiểu hướng `trading-chart`.
- Mã chỉ báo và SMC tự viết; nguồn đã tham khảo + giấy phép: `11-viral-blueprints/trading-chart/references/NGUON-THAM-KHAO.md`.

## Có gì mới ở bản 4.1.0 — clone giọng chủ kênh

- `MASTER_PROMPT_VI.md` có **Mục 0 — Clone giọng của tôi**, chạy trước prompt A: kiểm chất lượng file ghi âm → thử 2–3 câu → **người dùng nghe và duyệt** → lưu `studio-library/voices/<tên>/` → đọc kịch bản từng câu (tự đọc lại câu lệch, tối đa 3 lần) → `pipe:align`.
- Script mới `07-audio-media-render/vieneu-tts-voice/scripts/clone-voice.py` (check / test / approve / script / show / remove).
- Prompt A: nguồn giọng chọn 1 trong 3 — giọng thu thật / giọng clone đã duyệt / giọng có sẵn.
- **Giọng clone là dữ liệu cá nhân:** `pack:release` không đóng gói `studio-library/voices/<tên>/`; sang máy khác hãy chép riêng thư mục đó.
- Giọng clone GẦN giống (âm sắc, vùng miền), không giống hệt cách nhấn nhá/cảm xúc.

## Có gì mới ở bản 4.0.1

- Track 02 Motion Canvas build + render lại được: thêm `@motion-canvas/ui` và `@motion-canvas/ffmpeg` (ghim 3.17.2, cùng bản với core/2d), `vite.config.ts` có lựa chọn xuất MP4.
- `skills:hunt` đọc đúng mô tả của 18 skill upstream lưu UTF-8 có BOM (trước đây bị bỏ qua).
- Thêm từ khoá tiếng Việt cho `video-delivery-specs` và `ytb-script`; với skill đồng bộ GitHub, từ khoá nằm ở `descriptionAppend` trong `sources.registry.json` nên đồng bộ lại vẫn giữ.
- Ghi chú: lần render 3D đầu tiên tự tải ~300 MB.
- **Windows: giải nén/cài vào đường dẫn ngắn** (vd. `D:\Editor\video-skills-suite`). Khi đường dẫn dài (~150 ký tự trở lên), Remotion tải trình duyệt render (~300 MB) nhưng giải nén thiếu file → lỗi `chrome-headless-shell.exe ENOENT`; chuyển sang đường dẫn ngắn, xoá `node_modules\.remotion` rồi render lại.
- Cài sạch đầy đủ (có npm install) từ zip: ~3,5 phút, thư mục sau cài ~1,34 GB; lần render đầu tải thêm ~300 MB.

## Có gì mới ở bản 4.0.0 — thêm 4 skill, tinh gọn gói

- **Skill mới** (từ các gói chủ dự án đưa vào; nguồn, giấy phép gốc, mã SHA-256 ghi trong `PROVENANCE.md` / `LICENSE-NOTICE.md` của từng skill):
  `motion-styles-20` (20 thẻ chữ/motion graphic, xuất mp4 / nền trong suốt / ảnh, chữ có dấu đúng phông),
  `remotion-motion-recipes` (10 công thức Remotion MIT của iart.ai: giảm giá VNĐ, lower-third, biểu đồ, đếm ngược, audiogram…),
- **Gộp vào skill có sẵn:** quy tắc motion talking-head (đồ hoạ 3 pha, chữ hook bóng mềm, SFX trọn đuôi) → `talking-head-remotion-edit/references/`;
  speed ramp kiểu hypercut → `beat-sync-editing/references/`. Phần chỉ chạy trong Premiere/After Effects không mang sang.
- **Tinh gọn:** lưu trữ 6 skill trùng/không dùng cho video (`anim-zach-3d-films`, `ytb-kit-about-me`, `remotion-saas`, `motion-add-component`,
  `motion-performance-audit`, `motion-upgrade`) và 19 bản dist cũ vào thư mục lưu trữ cạnh bộ skill (`_luu-tru/`) (có `CHI-MUC.md` cách khôi phục);
  `sources.registry.json` có `exclude` để đồng bộ GitHub không kéo về lại; `install.mjs` tự gỡ liên kết skill đã lưu trữ.
  Rút mô tả skill dài, MASTER_PROMPT_VI.md còn ~11 KB (từ 20 KB) không bỏ bước nào. Còn **102 skill**.

## Có gì mới ở bản 3.2.1 — sửa bước master, video điện thoại, face-zoom

- **Master talking-head không còn 2 lần whoosh:** khi dự án đã có báo cáo của add-sfx (`*.sfxreport.json` trong 04-build-render) thì bước master không tự thêm whoosh ở điểm cắt nữa (trước đây cả 10/10 whoosh tự thêm đều trùng whoosh add-sfx). Xưởng Dựng nhập theo đúng quy tắc này.
- **Master MainVideo/hướng không có tiếng gốc:** tiếng dài đúng bằng hình (trước bị cắt theo file giọng), nhạc nền chạy tiếp và tắt dần tới cuối video. Hướng giữ tiếng gốc (talking-head, editorial-mascot) không đổi — đã đo: mascot giống từng mẫu.
- **Video điện thoại:** cut-silence không còn treo máy với file VFR (r_frame_rate 90000) — gợi ý/đổi sang CFR với fps hợp lý; video có cờ xoay chạy thẳng. Xưởng Dựng giữ cờ xoay/VFR cho video kéo thả vào (proxy CFR đúng chiều). Đã thử với file tổng hợp: số khung khớp, lệch tiếng 0 ms ở đầu/giữa/cuối, mỗi khung VFR đúng khung đang hiện ở thời điểm đó.
- **face-zoom thiếu model:** không bao giờ giả vị trí mặt — apply.py từ chối kế hoạch không đo mặt (trừ `--allow-unmeasured`). Model det_10g.onnx (InsightFace buffalo_l) chỉ cho phi thương mại — xem skill face-zoom-highlight.

## Có gì mới ở bản 3.2.0 — Xưởng Dựng tách lớp cho remotion-social và talking-head

Sau demo, `pipe:demo` tự chuẩn bị timeline **nhiều lớp** cho 3 hướng (trước chỉ editorial-mascot); hướng khác vẫn 1 clip "ĐÃ GỘP" và giao diện ghi rõ lý do.
- **remotion-social** (mẫu `MainVideo`): nền sạch + **tiêu đề/phụ đề thành chữ sửa được** (cùng bố cục, phông, màu, hiệu ứng nảy) + giọng · nhạc nền · whoosh/`sfx-cues.json` đúng như bước master sẽ trộn, mỗi thứ 1 track. `MainVideo` thêm công tắc `hideText` (mặc định tắt — đã kiểm bản render cũ và mới giống nhau từng khung); dự án cũ được tự vá có sao lưu. `MainVideo.tsx` đã viết riêng cho dự án → ĐÃ GỘP + lý do.
- **talking-head-vi**: dựng trên **footage gốc** từ file kế hoạch của chuỗi script (`04-build-render/talking-head/`): mỗi đoạn giữ của cut-silence = 1 clip thật có điểm vào/ra trên nguồn — kéo mép để kéo dài/thu ngắn, **lấy lại khoảng lặng đã cắt**, các đoạn sau tự dồn; tiếng máy quay nằm trong chính đoạn; zoom/punch-in → keyframe; phụ đề karaoke + SFX **gắn với đoạn** (dời / xoá + dồn / cắt gọn đoạn thì đi theo, không lệch tiếng–chữ); B-roll, lớp phủ trong suốt, nhạc nền ở track riêng. Footage gốc không bị sửa; xem trước bằng proxy (VFR → CFR, video điện thoại xoay đúng chiều).
- Bộ nhập viết lại thành **bộ chuyển đổi dùng chung** (`apps/editor/server/adapters/`): editorial-mascot chạy y như 3.1.
- Sửa lỗi dây chuyền: bước master làm bản Remotion trượt QC (dải màu full → nay đổi về yuv420p dải tv) và làm **mất tiếng người nói** của talking-head khi có nhạc nền; 3 script talking-head hỏng với ffmpeg 9 / PyAV mới (`-filter_complex_script`, `-vsync`, `metadata_errors`).

## Bản 3.1.0 — Xưởng Dựng là bước CHỈNH TAY sau demo

Luồng: **dựng trên chat** (`pipe:run … --stage render,demo`) → demo → *(tuỳ chọn)* mở Xưởng Dựng chỉnh vài điểm → **Xuất hoàn thiện**. Trình edit không dựng từ đầu.
- `pipe:demo` **tự chuẩn bị timeline** ngay sau khi xuất demo (hình sạch + giọng + phụ đề + SFX + nhạc tách track). Dữ liệu cảnh không đổi → dùng lại hình sạch (~2 s); đổi → render lại trong cùng lượt (~4 phút cho video 92 s trên GTX 1050). Lỗi chỉ cảnh báo (ghi `editor/prepare.log`), không chặn demo. Lệnh in sẵn cách mở: `npm run pipe:edit -- --project <du-an>` hoặc bấm đúp `editor.cmd`.
- **Màn hình đầu** chỉ liệt kê dự án đã dựng qua dây chuyền, mới nhất trước, có ảnh bìa, demo vN, trạng thái *chờ chỉnh / đang chỉnh / đã xuất*. Bỏ đường "tạo dự án trống"; vẫn kéo thêm ảnh/clip/SFX vào dự án được.
- **"Xuất hoàn thiện"** (hỏi xác nhận 1 lần = người dùng duyệt bản đã chỉnh): xuất full → master -14 LUFS + QC → `06-master-qa`, `07-delivery`, thư mục Nghiệm thu, ghi `editorTimeline.useEdited` trong `pipeline.state.json` để bàn giao dùng bản đã chỉnh. Không chỉnh gì → `pipe:approve` → master như cũ. Nút **"Xem nhanh"** xuất nửa độ phân giải để xem lại.
- **Chat dựng lại sau khi đã chỉnh tay**: không ghi đè im lặng — bản đã chỉnh nằm trong lịch sử, chỉnh tay ở cảnh/phụ đề/SFX chat không đổi được mang sang, phần không mang sang được được liệt kê (CLI + banner).
- Dự án engine khác (chỉ có video gộp sẵn) mở ra báo rõ "ĐÃ GỘP" và các kiểu chỉnh vẫn làm được.
- Thêm *hình hiện dần / mờ dần*; sửa lỗi bản 3.0 kéo thêm ảnh/clip vào dự án bị lỗi kết nối.

## Bản 3.0.0 — Xưởng Dựng (trình dựng timeline)

- **Trình dựng timeline chạy trên máy** — `npm run editor` hoặc bấm đúp `editor.cmd`: thư viện tư liệu bên trái, xem trước ở giữa, thuộc tính bên phải, timeline nhiều track bên dưới; giao diện tiếng Việt, tên và biểu tượng riêng. Xem trước (Remotion Player, proxy 540p, ảnh filmstrip + dạng sóng lưu sẵn) và xuất (Remotion renderer) dùng CHUNG một composition nên bản xuất khớp bản xem trước. Máy chủ chỉ nghe `127.0.0.1`, token phiên ngẫu nhiên, kiểm Host/Origin, chỉ đọc file trong workspace, **không sửa file gốc** (file kéo vào được chép vào `projects/<du-an>/editor/media/`).
- **Làm được** (trên bản đã dựng): kéo thả thêm video/ảnh/âm thanh; track video, ảnh, âm thanh, chữ, phụ đề; dời, kéo mép cắt gọn, cắt (S), xoá + dồn, nhân bản, hút dính, phóng timeline; hoàn tác/làm lại, tự lưu; vị trí/tỉ lệ/xoay/crop/độ mờ có keyframe + easing; tốc độ; âm lượng, fade, nhạc nền tự hạ khi có lời; 7 kiểu chuyển cảnh; chữ có kiểu, phụ đề karaoke theo từng từ sửa tay được; SFX/nhạc từ `studio-library`; tỉ lệ 9:16 / 16:9 / 1:1; phím tắt; xuất có tiến độ + nút huỷ, tự chuẩn hoá -14 LUFS / TP -1 dBTP.
- **Nhập dự án dây chuyền không nhân đôi** — `npm run editor:import -- --project <du-an>`: render lại một lượt **hình sạch** (tắt phụ đề và toàn bộ tiếng) từ engine Remotion của dự án, rồi tách giọng · phụ đề karaoke · SFX (đúng các cue engine tự sinh) · nhạc nền thành track riêng. Dự án chỉ có video đã gộp sẵn → 1 clip nhãn "ĐÃ GỘP", không thêm track trùng.
- **Agent sửa CÙNG timeline với người dùng** — `projects/<du-an>/editor/timeline.json` (tách riêng, không đụng `episode.json`/`pipeline.mjs`), `npm run editor:cli -- show | validate | apply --ops ops.json | history | restore`: kiểm tra hợp lệ trước khi ghi, mỗi lần ghi tăng revision + lưu lịch sử. Giao diện đang mở tự tải bản mới mà không mất phần đang sửa dở (cất thành bản nháp, có nút khôi phục). Skill mới `00-orchestrator/editor-studio`.
- **Thêm cảnh từ ảnh tĩnh** — chuyển động máy quay bằng keyframe: phóng vào/ra, lia 4 hướng, Ken Burns, parallax 2 lớp. Đây là chuyển động máy quay, không phải video AI.
- Template `editorial-mascot` thêm tuỳ chọn `hideCaptions` (mặc định tắt, pipeline render như cũ).

## Bản 2.8.0

- **So chuyển động theo VÙNG** (`library:motion`): tự tìm các vùng có chuyển động ở độ phân giải cao hơn (cạnh ngắn 360px, ô 4px) và đo lệch thời gian từng vùng — bắt được phần tử nhỏ ~3% bề ngang khung (icon, badge, chữ nhỏ) mà không cần `--crop`. Báo cáo ghi rõ vùng (x, y, rộng x cao px) + thời điểm, ảnh `worst-N.jpg` cắt quanh vùng đó. Thử trên khung 1080x1920: ô 32–48px lệch 100–200 ms đều bị bắt; clip giống hệt / nén lại không báo nhầm. Thời gian chạy: ~3 s cho clip 4 s, ~14 s cho clip 1080p 20 s, ~29 s cho clip 1080x1920 30 s.
- **Easing từng chuyển động từ mp4 (ước lượng)**: mỗi vùng → bắt đầu, thời lượng, họ easing (linear / ease-in / ease-out / ease-in-out / overshoot / lò xo ζ), độ vượt đích, độ tin cậy (< 0,35 → "không xác định"), so gốc ↔ bản dựng (khác họ → cảnh báo) và **gợi ý Remotion** `interpolate`/`spring` làm điểm xuất phát. `npm run library:motion -- --ref <goc.mp4> --easing-only` đọc easing của gốc TRƯỚC khi dựng (bước 6a của `reference-clone`). Danh sách cubic-bezier lấy từ `reanimate` (MIT).
- **Quay trang web trên Windows** (`npm run web:setup | web:capture | web:compare | web:easing`): wrapper `scripts/web-capture.mjs` cho skill `reanimate` (sửa lỗi Windows thiếu `bunx` mà không sửa file upstream). Cài 1 lần: `node install.mjs --with-web-capture` (cần Bun, ~250 MB).
- **kit/ cho 15 skill `anim-*`** đã đồng bộ đúng (ghim commit `e225238`, giữ LICENSE MIT ở `kit/LICENSE.upstream.txt`); cài thư viện: `node install.mjs --with-anim-kit`. Trên Windows gọi `python` thay cho `python3` trong hướng dẫn của các skill này.
- **pipe:align chạy thật trên Windows**: sửa lỗi PyAV 19 (giải mã bằng ffmpeg) và lỗi in tiếng Việt ra console; mặc định model `small` (CPU int8, ~33 s cho 40 s giọng, khớp 99% từ), `--model medium` (hoặc `whisperModel` trong `workspace.local.json`) cho bản clone/bản cuối.
- `skills:adopt`: ghi đúng tên file giấy phép, `remove` chuyển cả mã bị cách ly vào `_removed/`.

## Bản 2.7.0

- **So chuyển động khung-theo-khung với video gốc** (`npm run library:motion`, ý tưởng từ skill `reanimate` — MIT, ghim commit `3f7a55a`): chuẩn hoá 2 video cùng fps/kích thước, căn lệch đầu, đo **sai số thời gian (ms)** từng đoạn 1s, số chuyển động của gốc mà bản dựng có, lệch điểm ảnh; ghi `report.md/json` + ảnh `worst-N.jpg` (gốc trên, bản dựng dưới). Mức `motion` đạt khi ≤ 80 ms; mức `exact` thêm lệch điểm ảnh ≤ 2%. Khác số cảnh/độ dài → tự so theo từng cảnh. `pipe:demo` tự chạy khi dự án có video gốc; không đạt chỉ cảnh báo, không chặn dây chuyền. Chạy bằng Node + ffmpeg, không cần Bun.
- **Skill `reanimate`** trong `08-video-analysis-reverse/`: dùng khi cần clone easing của TỪNG phần tử từ trang web / Lottie / GIF (quay trình duyệt). Cần **Bun** và tải ~250 MB ở lần chạy đầu; bộ cài KHÔNG tự chạy `setup.sh`; tác giả chưa thử trên Windows.
- Nguồn upstream hỗ trợ `pin` (ghim commit) trong `sources.registry.json`.

## Bản 2.6.0

- **Tự cài 1 lệnh**: chép thư mục `video-skills-suite` rồi chạy `install.cmd` / `install.sh` — tự cài Node LTS, ffmpeg/ffprobe, Python, `pip install -r requirements.txt` (faster-whisper, vieneu), nối skill, npm install, doctor. Không cần chép thư mục `.claude`.
- **Săn skill phong cách từ GitHub** (skill `skill-hunter`): `npm run skills:hunt` — phong cách đã có → dùng luôn; chưa có → tìm skill cộng đồng, người dùng xác nhận → `npm run skills:adopt` (ghim commit, kiểm duyệt an toàn, cách ly mã thực thi) vào `15-community-styles/`.
- **Tự học sau feedback** (skill `feedback-learning`): `npm run pipe:revise` / `npm run feedback` ghi bài học vào `studio-library/LESSONS.md` + skill phụ trách, tự chỉnh thông số style; lặp ≥ 2 lần → "Bài học bắt buộc" trong SKILL.md.

## Bản 2.5.0

- **Clone theo video gốc** (skill `reference-clone`): `library:learn` đo nhịp cắt (scdet), bảng màu, LUFS, hook-sheet 30s và sinh `style-library/<ma>.clone.json`; không bao giờ ghi đè phong cách khác tỉ lệ; `library:compare` so nhịp + `library:motion` so chuyển động với gốc (cả hai tự chạy ở `pipe:demo`).
- **Mascot hoạt hình thật** (Editorial Mascot): 13 pose khớp xương nội suy spring, `mascotBeats` đổi pose giữa câu, chớp mắt, thở, nhép miệng theo từng từ, đạo cụ SVG, bỏ toàn bộ emoji.
- **SFX/Music tự động** (skill `auto-sound-design`): engine tự gắn SFX theo sự kiện hình + nhạc duck dưới lời; `mix-and-export.mjs` duck sidechain, SFX theo điểm cắt, chuẩn hóa -14 LUFS có limiter; `npm run sfx:synth` sinh bộ SFX/BGM không bản quyền.
- **Khớp giọng từng mili-giây**: `npm run pipe:align` (faster-whisper → `sceneBounds.json` → `props.json`), module dữ liệu tập `01-research-style/episode.json`.
- **Chuẩn hóa phong cách**: `styleMatrix` trong `pipeline.config.json`, mục "Chuẩn dây chuyền" trong 11 skill phong cách/kỹ thuật, router chọn hướng theo yêu cầu, Master Prompt viết lại.

---
