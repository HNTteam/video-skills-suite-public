---
name: reference-clone
description: >-
  Clone (dựng lại giống) một video gốc/video mẫu theo đúng nhịp cắt, bảng màu, bố cục, kiểu chữ,
  chuyển động, nhân vật/mascot và âm thanh (SFX + nhạc) rồi so sánh bản dựng với bản gốc (nhịp cắt
  + chuyển động khung-theo-khung, sai số ms) trước khi gửi duyệt. Dùng khi người dùng gửi video mẫu và nói "làm giống video này", "clone", "remake",
  "đúng phong cách kênh X", hoặc thả file vào 00-intake/reference/.
---

# Clone theo Video gốc (`reference-clone`)

Mục tiêu: bản dựng **nhìn và nghe giống video gốc** (nhịp, màu, bố cục, kiểu chuyển cảnh, nhân vật, SFX/nhạc) nhưng **nội dung là của mình**. Không sao chép nguyên văn hình/âm có bản quyền của video gốc; chỉ học "DNA dựng".

## Quy trình 7 bước (bắt buộc đủ, theo đúng thứ tự)

1. **Đo DNA kỹ thuật (máy làm, không đổ log vào chat):**
   ```bash
   npm run library:learn -- --video <goc.mp4> --style <ma-phong-cach-moi> --track <huong-edit> --name "Tên phong cách"
   ```
   Sinh ra `style-library/<ma>.style.json`, `style-library/<ma>.clone.json` (nhịp mục tiêu, bảng màu nền/nhấn, LUFS, mật độ SFX gợi ý), `studio-library/learned/keyframes/<ma>/<video>/contact-sheet.jpg` + `hook-sheet.jpg`.
   - **Luật chống ghi đè:** luôn dùng mã phong cách MỚI cho video khác kiểu. Video khác tỉ lệ (16:9 vs 9:16) sẽ bị script chặn khỏi `measuredSpecs`.
   - Khi thả video vào `00-intake/reference/`, `pipe:intake` tự học vào `<du-an>-ref` (không đụng phong cách gốc).

2. **Giải phẫu ngữ nghĩa bằng `rea-video` → `VIDEO.md`:** từng shot là gì (quay thật / 2D / code / screen), chữ trên màn hình, kiểu chuyển cảnh, nhân vật làm gì, SFX rơi vào sự kiện hình nào. Xem `contact-sheet.jpg` + `hook-sheet.jpg` bằng mắt để chốt: font (serif/sans, đậm, nghiêng), số chữ lớn mỗi khung, vị trí phụ đề, có mascot hay không và mascot làm gì.

2b. **Phong cách đã có hay chưa? (skill `skill-hunter`, bắt buộc):**
   ```bash
   npm run skills:hunt -- --project <du-an> --style "<mô tả phong cách vừa giải phẫu>" --keywords "<từ khóa tiếng Anh>" --from style-library/<ma>.clone.json
   ```
   - `verdict: HAVE` → dùng luôn skill/hướng được báo, sang bước 3.
   - `verdict: MISSING` → hiện `projects/<du-an>/skill-candidates.md` bằng nút click (tối đa 3 ứng viên + "Không nhận, dùng skill gần nhất"), **chờ người dùng xác nhận từng skill** → `npm run skills:adopt -- ... --confirmed` → đọc SKILL.md mới để lấy DNA phong cách, vẫn dựng bằng engine có sẵn ở bước 3.

3. **Map sang engine có sẵn (KHÔNG viết engine mới):** chọn hướng edit theo bảng dưới, rồi map từng shot gốc → component có sẵn.

   | Video gốc trông như | Hướng (`--track`) | Map shot sang |
   |---|---|---|
   | Nền giấy/phẳng + chữ serif + thẻ + nhân vật chibi | `editorial-mascot` | `stage.type` (hero-card/compare/terminal/card-stack/checklist) + `mascotPose`/`mascotBeats` |
   | Người nói + sub karaoke + zoom | `talking-head-vi` | `cut-silence` → `auto-subtitle` → `face-zoom-highlight` → `add-sfx` |
   | Đọc bình luận trên nền gameplay/nấu ăn | `remotion-social` + blueprint `*-comments-*` | thẻ bình luận + TTS + nền chạy liên tục |
   | Hoạt hình thuần code (Kurzgesagt, Vox, Sims, stick-figure...) | `code-reel-animations` | skill `anim-*` gần nhất |
   | Video YouTube dài từ voiceover theo design system | `youtube-hyperframes` | `ytb-kit-*` |
   | Footage có sẵn cắt ghép nhanh | `fast-media` | FFmpeg + `beat-sync-editing` + `match-cut`/`cut-on-action` |
| Phong cách mới vừa nhận từ GitHub (`15-community-styles/<ten>`) | hướng ghi trong `styleMatrix.<ma>.track` | DNA trong SKILL.md cộng đồng → component của hướng đó |

4. **Viết module dữ liệu tập theo nhịp `clone.json`** (`01-research-style/episode.json`, < 400 dòng):
   - Độ dài cảnh ≈ `pacing.targetAvgShotSec`; 3 giây đầu phải có ≥ `pacing.hookCutsFirst3s` lần đổi thị giác (cắt / pop thẻ / đổi pose mascot / đóng dấu).
   - Cảnh dài hơn 2× nhịp gốc → chèn `mascotBeats` hoặc tách cảnh.
   - Màu: lấy `palette.background` / `palette.accent` làm theme nếu khác mẫu mặc định (ghi vào `BRAND_SYSTEM.md`).
   - Âm thanh: giữ `audio.bgmVolume` 0.05–0.18, mật độ SFX theo `audio.sfxDensityHint`.

5. **Khớp giọng & dựng:** `pipe:align` (faster-whisper → sceneBounds) → `pipe:run --stage all` → Demo.

6. **So sánh với gốc trước khi gửi duyệt (bắt buộc):**
   ```bash
   npm run library:compare -- --ref <goc.mp4> --video projects/<du-an>/04-build-render/rendered.mp4
   ```
   `pipe:demo` tự chạy bước này khi dự án có video gốc → `05-client-demo/compare-vs-ref-vN.jpg/.json`.
   - Lệch nhịp > 25% → sửa episode.json (thêm/bớt beat) rồi dựng lại, KHÔNG gửi khách.
   - Xem ảnh so sánh: màu nền, vị trí chữ, kích thước nhân vật phải cùng "họ" với gốc.

6a. **Đọc easing của gốc TRƯỚC khi dựng (v2.8):**
   ```bash
   npm run library:motion -- --ref <goc.mp4> --easing-only --out projects/<du-an>/01-anatomy/motion-easing
   ```
   Mỗi chuyển động đọc được (độ tin cậy ≥ 0,35) có sẵn dòng gợi ý Remotion — dùng làm **điểm xuất phát**: `interpolate(frame, [START, START + N], [from, to], { easing: Easing.bezier(...) })` hoặc `spring({ config: { mass: 1, stiffness, damping } })` (lò xo ζ < 1 = có nảy). Thay START/from/to theo cảnh của mình; số khung N lấy từ thời lượng ước lượng rồi chỉnh theo bước 6b. Dòng "không xác định" → chọn easing theo style (references/) và kiểm bằng mắt.

6b. **So CHUYỂN ĐỘNG khung-theo-khung (bắt buộc, `library:motion` — ý tưởng từ skill `reanimate`):**
   ```bash
   npm run library:motion -- --ref <goc.mp4> --video projects/<du-an>/04-build-render/rendered.mp4 [--level motion|exact] [--start s --end s] [--crop x,y,w,h]
   ```
   `pipe:demo` tự chạy ngay sau `library:compare` → `05-client-demo/motion-vs-ref-vN/report.md` (+ `report.json`, `worst-1..3.jpg`: trên = gốc, dưới = bản dựng).
   - Đo: đường hoạt động (bao nhiêu điểm ảnh đổi mỗi khung) của 2 video, căn lệch đầu, rồi **độ trễ cục bộ** từng đoạn 1s → **sai số thời gian (ms)**; số "sự kiện chuyển động" của gốc mà bản dựng có; lệch điểm ảnh trung bình.
   - Mức `motion` (mặc định): ĐẠT khi sai số ≤ **80 ms** và bản dựng có ≥ 60% sự kiện chuyển động của gốc; lệch điểm ảnh chỉ để tham khảo (clone đổi nội dung/màu là bình thường). Mức `exact` (khách đòi giống y hệt): thêm lệch điểm ảnh ≤ **2%**.
   - Hai video khác độ dài/khác số cảnh → công cụ tự **so theo từng cảnh** (ghép theo điểm cắt) và ghi rõ lý do; đọc bảng "Theo từng cảnh", không đọc một con số toàn cục.
   - **Vòng sửa (tối đa 5 vòng):** đọc mục "Đoạn lệch nhất" → sửa ĐÚNG đoạn lệch lớn nhất (MUỘN/SỚM → dời mốc bắt đầu trong episode.json/sceneBounds; "đỉnh" lệch → đổi easing: đỉnh dương = bản dựng dồn chuyển động muộn → dùng ease-out mạnh hơn, âm → ease-in/spring nhẹ hơn; THIẾU chuyển động → thêm animation tương ứng) → render lại → `pipe:demo` (hoặc `library:motion`) so lại. Sau 5 vòng vẫn lệch → DỪNG, ghi vào feedback-vN.md đoạn nào còn lệch, số đo cuối, lý do (vd. gốc là quay thật, bản mình là code). **Không tự nới ngưỡng.**
   - Kết quả không đạt chỉ là CẢNH BÁO, không chặn dây chuyền — nhưng KHÔNG gửi khách khi còn đoạn lệch > 80 ms mà chưa giải thích.
   - **Vùng nhỏ (v2.8):** công cụ tự tìm các VÙNG có chuyển động (kể cả phần tử nhỏ ~3% bề ngang khung, vd. icon/badge/chữ nhỏ) và đo lệch thời gian từng vùng — không cần `--crop`. Đoạn lệch nhất ghi rõ "vùng N (x, y, rộng x cao px)" và ảnh `worst-N.jpg` được cắt quanh vùng đó.
   - **Easing từng chuyển động (v2.8, ƯỚC LƯỢNG):** bảng "Vùng chuyển động + easing" cho mỗi lần chuyển động: bắt đầu, thời lượng, họ easing (linear / ease-in / ease-out / ease-in-out / overshoot / spring ζ), độ vượt đích, độ tin cậy; < 0,35 → "không xác định". Gốc và bản dựng **KHÁC HỌ** easing → cảnh báo, sửa easing của đúng phần tử đó. Thời lượng ước lượng sai ±15–20%; phần tử trượt vào từ NGOÀI khung, khối màu lớn đồng nhất, quay thật/lia máy thường ra "không xác định" — khi đó xem `worst-N.jpg` bằng mắt.
   - Cần số CHÍNH XÁC cho hiệu ứng trên trang web/Lottie/GIF UI → `npm run web:capture` / `web:easing` (bọc skill `reanimate` gốc, đã chạy được trên Windows — cài 1 lần bằng `node install.mjs --with-web-capture`, cần Bun).

7. **Khách góp ý → tự học (skill `feedback-learning`):** `npm run pipe:revise -- --project <du-an> --note "[00:12] ..."` — "không giống gốc ở đâu" được ghi vào `reference-clone/references/lessons.md`, thông số nhịp/màu/âm tự chỉnh trong style, rồi mới dựng v(N+1).

## Bảng kiểm "giống gốc" trước khi mở nút duyệt Demo
- [ ] Cùng tỉ lệ khung & FPS
- [ ] Nhịp trung bình lệch ≤ 25%, hook 3s đủ số lần đổi thị giác
- [ ] `library:motion` ĐẠT (sai số thời gian ≤ 80 ms — kể cả từng VÙNG nhỏ, có ≥ 60% sự kiện chuyển động của gốc) — hoặc đã ghi rõ đoạn còn lệch sau 5 vòng
- [ ] Không còn vùng nào easing **KHÁC HỌ** gốc (hoặc đã ghi lý do)
- [ ] Nền + màu nhấn đúng họ màu (ΔE mắt thường không thấy khác)
- [ ] Kiểu chữ (serif/sans, đậm/nghiêng), số chữ lớn/khung ≤ 6–10
- [ ] Nhân vật/mascot: có đổi pose theo câu thoại, nhép miệng khi nói, không đứng đơ
- [ ] SFX rơi đúng sự kiện hình (đổi cảnh, thẻ bật, đóng dấu, tích xanh), nhạc nền duck dưới lời
- [ ] Master -14 LUFS (QC chấp nhận -16..-13), True Peak ≤ -0.5 dBFS, `yuv420p`, `+faststart`

## Hỏi người dùng (nút click `ask_question`)
- "Mức độ giống gốc": `Giống bố cục + nhịp, nội dung mới (Đề xuất)` | `Giống gần hết, chỉ đổi thương hiệu` | `Chỉ lấy cảm hứng`
- "Có mascot không": `Có — mascot của kênh (Đề xuất nếu gốc có nhân vật)` | `Không dùng nhân vật`
