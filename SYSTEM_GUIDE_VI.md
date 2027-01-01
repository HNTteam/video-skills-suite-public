# Sổ tay Vận hành Hệ thống Dựng Video (Chuẩn Tiếng Việt Thống nhất)

> Tài liệu chuẩn duy nhất bằng **Tiếng Việt** giúp mọi AI Agent (Antigravity, Claude Code, Codex, Cursor) hiểu đồng nhất vai trò từng bộ phận, quy trình dây chuyền 8 công đoạn và cách phối hợp ~100 skill mà không bị lệch ngôn ngữ giữa các bộ skill gốc (tiếng Anh / tiếng Trung / tiếng Việt).

## Nguyên tắc Ngôn ngữ, Giao diện & Vận hành cho AI Agent
1. **Thống nhất ngôn ngữ:** Mọi bản kế hoạch, báo cáo tiến độ, brief, phân tích video mẫu, mô tả công đoạn và phản hồi tới người dùng đều dùng **Tiếng Việt rõ ràng, mạch lạc** (giữ nguyên tên kỹ thuật, lệnh CLI, tên file, tên biến và từ khóa chuyên ngành như `yuv420p`, `loudnorm`, `Remotion`, `FFmpeg`).
2. **Giao diện hỏi dạng Click chuột (Bắt buộc):** Khi cần hỏi ý kiến/lựa chọn của người dùng (chọn Hướng Edit, Phong cách, Tỉ lệ, Cách bù nguyên liệu thiếu, Duyệt Demo v1/v2), **bắt buộc hiển thị dạng bảng lựa chọn click chuột (`ask_question` / `AskUserQuestion`)** kèm phương án `(Recommended)` đặt đầu — tuyệt đối không viết 1 đoạn câu hỏi dài trên chat.
3. **Nạp đúng bộ phận cần thiết:** Không đọc toàn bộ ~100 skill cùng lúc. Dựa vào Brief để chọn **1 trong 11 hướng edit**, sau đó chỉ kích hoạt các bộ phận thuộc hướng đó theo đúng thứ tự công đoạn.
4. **Giữ sạch khả năng đồng bộ GitHub:** 10 bộ skill kéo từ GitHub giữ nguyên mã gốc để chạy được `npm run skills:sync`; toàn bộ tầng điều phối, định nghĩa bộ phận và các skill tự xây dựng (gồm `reference-clone`, `auto-sound-design`) được chuẩn hóa 100% Tiếng Việt.
5. **5 Luật Vàng Editor Pro (Áp dụng xuyên suốt mọi dự án):**
   - Đọc `BRAND_SYSTEM.md` trước mỗi tập (nếu chưa có → chốt qua 5 câu click chuột từ `studio-library/BRAND_SYSTEM.template.md`).
   - Giải phẫu mẫu đủ 4 lớp: nỗi đau 30s đầu, công thức Thumbnail, nhịp đổi cảnh, 5 câu phàn nàn ở bình luận.
   - Khóa cứng 1 giọng đồng nhất (không dùng `atempo` làm méo tiếng) + xuất `sceneBounds` từng mili-giây bằng `faster-whisper`.
   - Tối đa 6–10 chữ lớn/khung, không xếp đoạn văn dài kiểu PowerPoint, không dùng emoji hoạt hình rẻ tiền; ưu tiên giao diện thật có con trỏ chuột & thẻ số liệu vật lý.
   - AI chỉ viết module dữ liệu kịch bản gọn (`< 400 dòng/tập`), tái sử dụng engine sẵn có; toàn bộ render/trộn nhạc `0.05–0.18`/chuẩn hóa `-14` đến `-15 LUFS` chạy bằng script Node.js + FFmpeg, không đổ log dài vào chat.

---

## I. Sơ đồ Dây chuyền Sản xuất 8 Công đoạn Chuẩn Editor (`scripts/pipeline.mjs`)

Mọi dự án mới tạo bằng `npm run pipe:new` đều chạy theo đúng **8 công đoạn nối tiếp** trong `projects/<ten-du-an>/` và lưu trạng thái tại `pipeline.state.json`:

| Công đoạn | Thư mục bàn giao | Nhiệm vụ cụ thể | Đầu ra bắt buộc |
|---|---|---|---|
| **0. Tiếp nhận & Kiểm kê 8 đầu vào** | `00-intake/` | Quét đủ 8 thư mục (`footage`, `sound`, `voice`, `script`, `voiceover`, `fonts`, `vfx-sfx-notes`, `reference`) → tự nhận diện **Chế độ A (`full-assets`)** hay **Chế độ B (`creative-from-partial`)**. | `brief.md`, `inventory.json` |
| **1. Nghiên cứu & Học Phong cách** | `01-research-style/` | Có Video mẫu → tự học vào hồ sơ riêng `<du-an>-ref` (nhịp, bảng màu, LUFS, contact/hook-sheet, `clone.json`) — không ghi đè phong cách gốc; viết kịch bản + module dữ liệu tập `episode.json` (< 400 dòng). | `script.md`, `episode.json`, `style-library/*.style.json` + `*.clone.json` |
| **2. Thiết kế & Asset** | `02-assets/` | Dọn sạch SVG (`SVGO`), tạo title card PNG (`Satori + Resvg`), tự lấy font/SFX/BGM bù từ `studio-library/` nếu khách không gửi. | `clean-svg/`, `cards/title-card.png` |
| **3. Âm thanh & Giọng đọc** | `03-audio-voice/` | 1 giọng cố định (thu thật / giọng clone đã duyệt ở `studio-library/voices/` / giọng có sẵn `vieneu-tts-voice`, cấm `atempo`) → `pipe:align`: faster-whisper lấy mốc từng từ → `sceneBounds.json` + `props.json` (độ dài cảnh, phụ đề 2–4 từ có `wordTimes`). Thiếu SFX/BGM → `sfx:synth`. | `voice.wav`, `words.json`, `sceneBounds.json`, `props.json` |
| **4. Dựng & Render Video** | `04-build-render/` | Gọi đúng engine của hướng edit (Remotion / Editorial Mascot / 3D R3F / Motion Canvas / HyperFrames / FFmpeg). Editorial Mascot tự trộn voice + nhạc duck + SFX theo frame ngay trong render. | `rendered.mp4` |
| **5. Cổng Duyệt Demo Khách hàng** | `05-client-demo/` | **Bắt buộc trước khi chốt:** Xuất bản Demo nhẹ 540p gắn watermark `DEMO vN` + timecode + lưới ảnh `storyboard-vN.jpg` + `feedback-vN.md` + (nếu có video gốc) `compare-vs-ref-vN.jpg/.json`. Theo Mục A, ghi nhận duyệt kế hoạch (`--gate plan`) và giọng, bảng cảnh (`--gate voice`) trước khi dựng. Chốt đúng demo đã kiểm tra bằng `pipe:approve -- --project <du-an> --gate demo --version N --note "<lời duyệt>"` (kèm lưu bài học vào `style-library/`). | `demo-vN.mp4`, `storyboard-vN.jpg`, trạng thái `APPROVED` |
| **6. Hậu kỳ Master & Kiểm duyệt QC** | `06-master-qa/` | *(Chỉ mở khi đã `APPROVED`)* Giữ bản âm thanh đã trộn từ bước demo, chuẩn hóa -14 LUFS (đo → gain → limiter → đo lại), ép `H.264 + yuv420p + faststart`, QC `ffprobe` + `ebur128` (đạt: -16..-13 LUFS, TP ≤ -0.5 dBFS). | `master.mp4`, `qc-report.json` (`passed: true`, `integratedLufs`, `truePeakDbfs`) |
| **7. Nghiệm thu & Bàn giao** | `07-delivery/` → `Nghiệm thu/` | Copy file MP4 đã vượt cổng QC sang thư mục xuất bản cuối cùng. | `<ten-du-an>.mp4` |

---

## II. Nhiệm vụ chi tiết của 15 Bộ phận (~100 Skill + kho skill cộng đồng)

### Nhóm Điều phối & Tiền kỳ (Trước khi dựng)
- **Bộ phận `00-orchestrator` (8 skill — `video-pipeline-router`, `editor-workflow-intake-review`, `skill-hunter`, `feedback-learning`, `editor-studio`, `grill-me`, `handoff`, `writing-beats`):** Bộ não điều phối trung tâm: chọn hướng edit, kiểm kê 8 đầu vào & Cổng Duyệt Demo, **săn skill phong cách trên GitHub khi video mẫu có phong cách chưa có** (`skill-hunter`), **tự học sau mỗi feedback** (`feedback-learning`), **chỉnh tay timeline trong Xưởng Dựng + agent sửa cùng timeline** (`editor-studio`), phỏng vấn siết Brief (`grill-me`), chia kịch bản theo từng beat (`writing-beats`) và bàn giao phiên chat dài (`handoff`).
- **Kho `15-community-styles` (skill cộng đồng, trống khi mới cài):** skill phong cách nhận từ GitHub công khai qua `skills:adopt` sau khi người dùng xác nhận — ghim commit, ghi giấy phép, mã thực thi bị cách ly ở `_quarantine/`, chỉ dùng làm tài liệu phong cách cho engine có sẵn.
- **Bộ phận `08-video-analysis-reverse` (4 skill — `reference-clone`, `rea-video`, `hypit`, `reanimate`):** `reference-clone` (tự xây) là quy trình clone theo video gốc 7 bước: đo DNA (`library:learn` → `clone.json`) → `rea-video` ra `VIDEO.md` → map shot sang engine có sẵn → viết `episode.json` theo nhịp gốc → dựng → `library:compare` (nhịp) + `library:motion` (chuyển động, ≤ 80 ms) so với gốc trước khi gửi duyệt, lệch thì sửa đoạn lệch nhất tối đa 5 vòng. `reanimate` (GitHub `niazmorshed2007/reanimate`, MIT, ghim commit) clone easing từng phần tử từ trang web/Lottie/GIF — cần Bun + ~250 MB, chỉ chạy khi người dùng đồng ý, chưa thử trên Windows; ý tưởng đo của nó được viết lại bằng Node trong `scripts/motion-compare.mjs`. `rea-video` (GitHub `JuneYaooo/rea-video`) bóc tách từng shot; `hypit` nhân bản biến thể neo theo từng từ.
- **Bộ phận `12-youtube-research-script` (11 skill `ytb-*`, đồng bộ GitHub `Mohcen56/ytb-research-skills`):** Phòng Nghiên cứu & Kịch bản. Xây hồ sơ kênh (`ytb-about-me`, `ytb-bullseye`), săn video vượt trội đối thủ (`ytb-outlier-pulse`, `ytb-breakout-detector`, `ytb-channel-analysis`), xem và bóc tách cấu trúc giữ chân (`ytb-video-breakdown`, `ytb-study`), rút quy tắc viết mở đầu (`ytb-hook-machine`) và viết kịch bản tự nhiên (`ytb-script`, `ytb-research`, `ytb-analyse`).

### Nhóm Chuẩn bị Asset & Kỹ thuật Dựng
- **Bộ phận `01-assets-and-design` (1 skill — `svg-satori-assets`):** Bộ phận làm sạch và tạo nguyên liệu đồ họa. Dùng **SVGO** dọn nhẹ SVG (giữ nguyên `viewBox`/`id` để animate) và dùng **Satori + Resvg** biến HTML/CSS thành ảnh PNG/SVG sắc nét.
- **Bộ phận `09-editing-craft-specs` (7 skill):** Bộ phận kỹ thuật cắt dựng & tiêu chuẩn xuất bản:
  - 4 kỹ thuật chuyển cảnh thực chiến: `match-cut`, `cut-on-action`, `cross-dissolve-opacity`, `scale-pop-swap`.
  - 3 chuẩn dựng chuyên nghiệp (MIT): `beat-sync-editing` (cắt khớp BPM, J/L-cut, speed ramp), `caption-animation` (phụ đề động kiểu TikTok/karaoke), `video-delivery-specs` (thông số tỉ lệ, bitrate, vùng an toàn từng nền tảng).
- **Bộ phận `10-talking-head-automation` (5 skill):** Bộ phận tự động hóa video người nói tiếng Việt (Python + FFmpeg):
  - `cut-silence` (cắt khoảng lặng an toàn theo phân bố năng lượng), `auto-subtitle` (sub karaoke từng chữ tiếng Việt với font Be Vietnam Pro), `face-zoom-highlight` (zoom bám mặt + đo vùng an toàn SAFE ZONE), `add-sfx` (chèn SFX vào hook + chuẩn hóa `-14 LUFS`), `before-after-compare` (dựng video chia đôi so sánh bản thô và bản AI đã cắt).
- **Bộ phận `11-viral-blueprints` (8 skill):** Kho mẫu dựng & blueprint viral sẵn sàng triển khai:
  - `editorial-mascot-reel` (mẫu sẵn Editorial Paper `#F5F0E6` + cam đất `#C95A2E` + 4 tầng + 5 loại thẻ + mascot khớp xương 13 pose: chớp mắt, nhép miệng theo từng từ, đổi pose spring, squash & stretch, đạo cụ SVG; SFX/nhạc tự động).
  - `trading-chart` (Hướng 10: video biểu đồ giao dịch Remotion `TradingChartReel` — nến mọc dần, volume profile, chỉ báo, SMC, hộp lệnh; lớp phủ gọi tên cụm từ trong lời; `trading:check` chặn chữ đè, số không khớp lời, dữ liệu không cho thấy điều kịch bản nói, lời hứa lãi, chữ không vừa khung (đo bằng font thật), số tự sinh chưa được đọc; 9:16 tự lấp ô dưới bằng số liệu / RSI / khối lượng; SFX theo sự kiện (uisfx CC0) + nhạc nền tự sinh hạ dưới lời; người nói ở góc chỉ từ clip quay thật).
  - `talking-head-remotion-edit`, `ai-tips-talking-head`, `ai-tips-remotion`, `ai-listicle-talking-head`.
  - `short-comments-over-gameplay`, `long-comments-over-gameplay`, `comments-over-cooking-broll`.

### Nhóm Chuyển động (Animation)
- **Bộ phận `02-animation-gsap` (8 skill `gsap-*`, đồng bộ GitHub `greensock/gsap-skills`):** Chuyên chuyển động timeline phức tạp, cuộn trang (`ScrollTrigger`), morph/motion path (`gsap-plugins`), tích hợp React/Vue/Svelte và tối ưu 60fps.
- **Bộ phận `03-animation-motion` (8 skill `motion*`, đồng bộ GitHub `motiondivision/ai-kit`):** Chuyên chuyển động giao diện React, vật lý lò xo (`spring`), layout transition, thư viện component Motion UI và chấm điểm hiệu năng MotionScore.
- **Bộ phận `04-animation-vector-interactive` (2 skill):**
  - `animejs-effects`: Hiệu ứng DOM/SVG gọn nhẹ, stagger, vẽ nét SVG, seek chính xác theo khung hình.
  - `rive-dotlottie-vectors`: Nhúng animation tương tác State Machine (**Rive `.riv`**) và vector nén siêu nhẹ (**dotLottie `.lottie`**).
- **Bộ phận `14-code-animation-styles` (15 skill `anim-*`, đồng bộ GitHub `artemnovitckii/claude-animation-skills`):** Xưởng tạo Reels/Shorts dọc `9:16` hoạt hình thuần code không cần footage với 15 phong cách viral (`anim-ps2`, `anim-sims`, `anim-roblox`, `anim-vox`, `anim-kurzgesagt`, `anim-zach-d-films`, `anim-stick-figure`, `anim-low-poly`, `anim-minecraft`, `anim-dan-koe`, `anim-anthropic`, `anim-graph`, `anim-map-route`, `anim-breakdown`, `anim-minimalistic-graphics`).

### Nhóm Engine Dựng Video, 3D & Xuất bản
- **Bộ phận `05-video-engines` (15 skill):** Hai trục dựng video bằng code:
  - 14 skill `remotion-*` (đồng bộ GitHub `remotion-dev/skills`): Dựng, xem trước và render video bằng React.
  - `motion-canvas-engine`: Dựng video giải thích kỹ thuật, sơ đồ, thuật toán bằng generator TypeScript (**Motion Canvas**).
- **Bộ phận `13-hyperframes-ytb-edit` (4 skill `ytb-kit-*`, đồng bộ GitHub `Mohcen56/ytb-edit-kit`):** Dựng video YouTube/Reels từ file voiceover theo bộ nhận diện thương hiệu (`ytb-kit-design-system`), chia beat kịch bản (`ytb-kit-script-and-audio`), duyệt storyboard trước rồi render bằng **HyperFrames** (`ytb-kit-edit`).
- **Bộ phận `06-3d-graphics` (2 skill):**
  - `three-r3f-scene`: Dựng cảnh 3D, camera, ánh sáng, vật liệu bằng **Three.js + React Three Fiber + Drei**.
  - `r3f-physics-postprocessing`: Mô phỏng vật lý va chạm (**React Three Rapier**) và hậu kỳ điện ảnh Bloom, Depth of Field, Vignette (**React Postprocessing**).
- **Bộ phận `07-audio-media-render` (5 skill):**
  - `auto-sound-design`: Bản đồ SFX theo sự kiện hình (đổi cảnh, thẻ bật, đóng dấu, gõ phím, tích xanh, outro), nhạc nền duck 0.07/0.16, bộ SFX/BGM tự sinh `sfx:synth`, master -14 LUFS.
  - `vieneu-tts-voice`: Tạo giọng đọc Voiceover Tiếng Việt 48kHz (trộn Việt–Anh mượt, 25 giọng có sẵn) & clone giọng tức thì từ mẫu 3–8 giây trong `studio-library/voices/` chạy offline CPU/GPU (**VieNeu-TTS v3 Turbo**). `clone-voice.py script --takes 3` đọc nhiều bản mỗi câu và tự chọn bản tốt nhất (2 bộ nghe faster-whisper + VietASR, độ giống giọng, nhịp, ngắt lạ, thừa chữ), từ điển đọc thuật ngữ (`lexicon/`), `ref-pick` đề xuất đoạn mẫu, `voice-ab.py` so A/B có nghe mù, `lora-kit/` chuẩn bị dữ liệu fine-tune.
  - `howler-audio`: Phát âm thanh, fade, audio sprite trên web (**Howler.js**).
  - `mediabunny-js-media`: Đọc, tách/ghép, trích frame và chuyển đổi media thuần JS/WebCodecs (**Mediabunny**).
  - `ffmpeg-render-export`: Chặng cuối ghép hình + âm thanh, trộn voice/BGM, chuẩn hóa loudness `-14 LUFS` và xuất MP4 chuẩn `yuv420p` (**FFmpeg**).

---

## III. Bảng Chọn 11 Hướng Edit (Tracks)

| Mã hướng (`--track`) | Khi nào chọn | Bộ phận chính tham gia |
|---|---|---|
| `editorial-mascot` | Video mẹo AI/SEO/kiến thức 30–60s nền giấy kem + 4 tầng + mascot hoạt hình (mọi yêu cầu có mascot, trừ Na & Mít) | `11`, `08`, `12`, `01`, `05`, `09`, `10`, `07` |
| `remotion-social` | Video Shorts/Reels/Promo/UI Demo/phụ đề động bằng React | `01`, `02`, `03`, `04`, `05`, `09`, `07` |
| `motion-canvas-tech` | Video giải thích kỹ thuật, kiến trúc, thuật toán, sơ đồ | `01`, `05`, `07` |
| `3d-cinematic` | Video 3D Product Reveal, camera 3D, va chạm vật lý, Bloom/DOF (lần render đầu tự tải ~300 MB trình duyệt render) | `01`, `05`, `06`, `07` |
| `fast-media` | Cắt ghép nhanh footage có sẵn, tạo title card Satori, trộn voice/BGM, crop 9:16 | `01`, `07`, `09` |
| `talking-head-vi` | Xử lý video người nói thô tiếng Việt (cắt silence, sub karaoke, zoom mặt, SFX) | `09`, `10`, `11`, `05`, `07` |
| `reference-remake` | Có video gốc cần clone giống nhịp/màu/bố cục/nhân vật/âm thanh (`reference-clone`) | `08`, `11`, `12`, `09`, `05`, `07` |
| `youtube-hyperframes` | Nghiên cứu kênh/hook/kịch bản + dựng video YouTube dài từ voiceover bằng HyperFrames | `12`, `13`, `09`, `07` |
| `code-reel-animations` | Tạo Reels/Shorts 9:16 hoạt hình thuần code không cần footage (15 phong cách) | `12`, `14`, `09`, `07` |
| `trading-chart` | Biểu đồ nến, chứng khoán, crypto, phân tích kỹ thuật, chữ bám lời đọc | `11`, `05`, `10`, `07` |
| `cartoon-edutainment` | Hoạt hình kể chuyện mascot Na & Mít có nhép miệng, 9:16 (mặc định) hoặc 16:9 | `11`, `04`, `08`, `12`, `05`, `09`, `10`, `07` |

---

## IV. Ma trận Phong cách Dựng (chọn đúng engine + chuyển động + âm thanh)

| Phong cách | Hướng | Engine | Chuyển động chuẩn | SFX chuẩn | Nhạc nền |
|---|---|---|---|---|---|
| Editorial Paper + Mascot | `editorial-mascot` | Remotion `EditorialMascotReel` | headline blur-fade, thẻ spring, cảnh trượt lên + blur 8f, mascot đổi pose spring | impact hook · whoosh đổi cảnh · pop thẻ · thud dấu · type terminal · tick/ding checklist · riser outro | lo-fi duck 0.07 / 0.16 |
| Hoạt hình kể chuyện Na & Mít | `cartoon-edutainment` | Remotion `CartoonEdutainment9x16` / `16x9` | nhép miệng 6 khẩu hình, dáng trung gian (`mascot:poses`), closeup punch, comic panel, cắt thẳng hoặc flash | theo sự kiện hình (`autoSfx`, `sfxCues`) | một mức 0.07, đổi bài theo `bgmVibe` (`bgm:gen` trước Cổng 2) |
| Kể chuyện 3D cel-shaded | `3d-cinematic` + `--style cel-story-3d-viet` | CLI riêng của `cel-story-viet` (Three.js), nhận lại bằng `--input-render` | camera chuyển động trong từng cảnh, số bật theo lời | theo skill | theo skill |
| N mẹo AI có người nói | `talking-head-vi` | Python + FFmpeg (+ Remotion overlay) | zoom bám mặt theo từ nhấn, sub karaoke | whoosh mỗi mẹo, pop số thứ tự (`add-sfx`) | 0.06–0.1 |
| Listicle khung tròn góc | `talking-head-vi` | Remotion | `scale-pop-swap` từng mục | pop mỗi mục, ding mục cuối | 0.08 |
| File quay thô → video sạch | `talking-head-vi` | `cut-silence` → `auto-subtitle` → Remotion | jump-cut sạch, logo, sub | `add-sfx` hook weighting | 0.06–0.1 |
| Bình luận trên gameplay / nấu ăn | `remotion-social` | Remotion / HyperFrames | thẻ bình luận bật theo TTS, nền chạy liên tục | pop mỗi thẻ, impact câu chốt | 0.1–0.12 |
| Hoạt hình code (16 kiểu `anim-*`) | `code-reel-animations` | template.html + build.py của skill | theo skill | xuất `sfx-cues.json` theo `auto-sound-design` | 0.12–0.16 |
| YouTube dài từ voiceover | `youtube-hyperframes` | HyperFrames `window.renderAt(t)` | thẻ số liệu vật lý, cửa sổ GitHub/Terminal/Web + con trỏ | click con trỏ, pop thẻ, whoosh chương | 0.06–0.1 |
| Footage cắt ghép | `fast-media` | FFmpeg | `beat-sync-editing`, `match-cut`, `cut-on-action`, `cross-dissolve-opacity` | `--auto-sfx-cuts` (whoosh-soft trước cắt) | duck sidechain |

Bản máy đọc: `styleMatrix` trong `pipeline.config.json`.

## V. Năng lực cốt lõi (bản 3.0.0)

1. **Clone theo video gốc** — skill `reference-clone`: `library:learn` (scdet chống bắt nhầm chuyển động hoạt hình, bảng màu, LUFS, hook-sheet 30s, `clone.json`) → `rea-video` → map sang engine → `episode.json` theo nhịp gốc → `library:compare` (lệch nhịp ≤ 25%) + `library:motion` (sai số chuyển động ≤ 80 ms, so theo từng cảnh khi khác số cảnh) mới gửi duyệt. Video khác tỉ lệ không bao giờ ghi đè số đo phong cách.
2. **Mascot hoạt hình đúng workflow** — `editorial-mascot-reel`: mascot luôn trên màn hình, 13 pose khớp xương nội suy spring, `mascotBeats` đổi pose giữa câu, chớp mắt, thở, nhép miệng theo mốc từng từ của faster-whisper, đạo cụ SVG (không emoji).
3. **Mượt + SFX/Music tự động** — `auto-sound-design`: engine tự sinh cue SFX từ dữ liệu cảnh, nhạc tự lặp + duck theo lời; FFmpeg master tự duck sidechain + SFX theo điểm cắt; bộ SFX/BGM tự sinh khi thiếu (`sfx:synth`); master -14 LUFS có limiter.
4. **Tự cài 1 lệnh** — chép thư mục `video-skills-suite` sang máy mới rồi chạy `install.cmd` (Windows) / `install.sh` (macOS/Linux) / `node <đường-dẫn>/install.mjs`: tự cài Node LTS (nếu thiếu), ffmpeg/ffprobe (winget/brew/apt, dự phòng `ffmpeg-static`), Python ≥ 3.10, `pip install -r requirements.txt` (faster-whisper, vieneu; VietASR là tùy chọn trong venv riêng — thiếu thì chỉ dùng faster-whisper), nối skill cho mọi nền tảng AI, npm install các track, chạy `doctor`. Không cần chép `.claude/`. Đường dẫn công cụ ghi vào `workspace.local.json › binPaths/pythonBin`, mọi script tự nạp qua `scripts/lib/env.mjs`.
5. **Tìm trước, nghĩ sau** — `style:find` tìm trong danh mục chung (`styleMatrix` + `style-library`), báo máy này làm được ngay, cần bổ sung hay chưa có. Bộ Content dùng cùng danh mục qua `edit:styles`, gói bàn giao mang theo `edit_style`. Chưa có mới tới `skill-hunter`: `skills:hunt` so phong cách video mẫu với kho có sẵn (đã có → dùng luôn); chưa có → tìm GitHub công khai, ghi `skill-candidates.md`; người dùng xác nhận từng skill → `skills:adopt` (ghim commit, kiểm duyệt prompt-injection, cách ly mã thực thi, ghi nguồn gốc, đăng ký `styleMatrix`).
6. **Tự học sau feedback** — `feedback-learning`: `pipe:revise` / `npm run feedback` ghi bài học vào `studio-library/LESSONS.md` + `<skill>/references/lessons.md`, tự chỉnh thông số đo được (nhịp, phụ đề, SFX, nhạc nền, LUFS, chuyển cảnh, màu, số chữ) trong style kèm lịch sử; một ý một bài, lặp ≥ 2 lần → "Bài học bắt buộc" trong SKILL.md. Giao phim xong thì nhớ phong cách đã giao (`style-history.json`). `pipe:new/intake/run` tự in bài học liên quan.
7. **So chuyển động với video gốc** — `library:motion` (`scripts/motion-compare.mjs`, ý tưởng từ `reanimate`, MIT): đường hoạt động khung-theo-khung → căn lệch đầu → độ trễ cục bộ từng đoạn 1s (sai số ms) + số chuyển động của gốc có trong bản dựng + lệch điểm ảnh; báo cáo `05-client-demo/motion-vs-ref-vN/` kèm ảnh đoạn lệch nhất. `pipe:demo` tự chạy khi có video gốc; không đạt chỉ cảnh báo. Từ 2.8: tự tìm **vùng** chuyển động (phần tử nhỏ ~3% bề ngang khung, không cần `--crop`), đo lệch thời gian từng vùng, và **ước lượng easing** từng chuyển động (họ easing, thời lượng, vượt đích, độ tin cậy, gợi ý Remotion `interpolate`/`spring`); `--easing-only` đọc easing của gốc trước khi dựng. Easing từ mp4 là ước lượng (thời lượng sai ±15–20%); quay thật/lia máy, vật trượt vào từ ngoài khung → "không xác định".
10. **Dọn dữ liệu thừa** — `clean` chỉ liệt kê demo cũ, bản dựng trung gian, bản chép trùng, bộ nhớ đệm của dự án đã giao. `--apply` chuyển vào `_thung-cho/<ngày>/`, `--khoi-phuc <ngày>` trả lại, `--xoa-han` chỉ nhận lô quá 30 ngày. Không đụng nguồn vào, kịch bản, giọng, bản duyệt, master, phim đã giao, engine riêng.
9. **Xưởng Dựng — bước chỉnh tay sau demo (v3.2)** — không dựng từ đầu: `pipe:demo` tự chuẩn bị timeline của bản vừa dựng; người dùng mở `npm run pipe:edit -- --project <du-an>` / `editor.cmd` để chỉnh tay kiểu kéo thả (cắt, dời, keyframe + easing, chuyển cảnh, phụ đề karaoke từng từ, SFX/nhạc, 9:16 · 16:9 · 1:1), xem trước = xuất (chung composition Remotion), xuất -14 LUFS. `editor:import` đưa dự án dây chuyền vào timeline nhiều track từ **hình sạch** (không nhân đôi phụ đề/tiếng). Agent sửa cùng `editor/timeline.json` bằng `editor:cli apply` (validate trước, có revision + lịch sử). Thêm cảnh từ ảnh tĩnh = chuyển động máy quay bằng keyframe (không phải video AI). Nút **Xuất hoàn thiện** (người dùng bấm = duyệt) → master + QC + bàn giao bằng bản đã chỉnh; chat dựng lại sau khi chỉnh tay thì giữ bản chỉnh ở lịch sử, mang chỉnh tay còn khớp sang và liệt kê phần không mang sang được. **Tách lớp được (v3.2):** `editorial-mascot` (hình sạch theo cảnh + phụ đề + giọng + nhạc + SFX của engine) · `remotion-social` mẫu MainVideo (nền sạch + tiêu đề/phụ đề thành chữ sửa được + đúng các lớp âm thanh bước master sẽ trộn) · `talking-head-vi` (mỗi đoạn giữ của cut-silence = 1 clip thật trên **footage gốc**, kéo mép lấy lại khoảng lặng, đoạn sau tự dồn; tiếng máy quay đi cùng đoạn; zoom = keyframe; phụ đề + SFX gắn với đoạn; B-roll, lớp phủ trong suốt, nhạc nền track riêng — cần file kế hoạch JSON trong `04-build-render/talking-head/`). Hướng khác hoặc MainVideo đã viết riêng → 1 clip ĐÃ GỘP, giao diện ghi lý do. Skill `editor-studio`.
8. **Công cụ tuỳ chọn trên Windows (v2.8)** — `npm run web:*` (quay trang web/WebGL bằng `reanimate`, số easing chính xác từ CSS; cài `node install.mjs --with-web-capture`) và `kit/` cho 15 skill `anim-*` (cài `node install.mjs --with-anim-kit`). `pipe:align` mặc định whisper `small`, `medium` cho bản cuối.
