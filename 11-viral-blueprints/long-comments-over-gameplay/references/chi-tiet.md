
# Edit Style — "@tên-kênh" đọc confession trên nền endless-runner

> Nguồn: đo đạc trực tiếp trên 1 video mẫu (`2026-09-03 23.37.mp4`, 101.98s, 1080×1920 @30fps,
> audio AAC 44.1kHz stereo, ~8.6 Mbps). Phân tích bằng `ffprobe`/`ffmpeg` (scene-detect,
> silencedetect, ebur128, lấy mẫu pixel, ước lượng f0 giọng đọc, ước lượng BPM nhạc nền qua
> kênh side) + `faster-whisper small` (transcript thô) + đọc trực tiếp khung hình. Coi đây là
> **nguồn sự thật duy nhất** về phong cách này.
>
> Quy ước làm việc chung (gated workflow, trả lời tiếng Việt, nội dung PHẢI do user cung cấp /
> có nguồn — không tự bịa, kho `<kho-tai-nguyen>/`, review đối kháng trước render...):
> xem bài học chung khi dựng phần B.
>
> **Quan hệ với `/short-comments-over-gameplay`:** cùng "công thức" (card mạng xã hội + nền gameplay
> loop + giọng TTS đọc + watermark), nhưng đây là 1 BIẾN THỂ nhịp chậm/dài. Kỹ thuật HyperFrames
> nền tảng (dựng `<video>` nền, `<audio>` VO/BGM, card = `<img>` screenshot, `data-layout-allow-*`,
> `edge-tts` tiếng Việt, lấy nhạc Pixabay...) DÙNG CHUNG — đọc mục 6 của `short-comments-over-gameplay`
> trước, phần dưới chỉ ghi CHỖ KHÁC.

---

## 1. Style DNA (đo từ video mẫu 102s)

### Cấu trúc — ít card, mỗi card DÀI

| Phần | Thời gian (mẫu) | Đặc điểm |
|---|---|---|
| **Card 1 — Hook (thẻ tự đánh chữ)** | 0.0–7.5s | 1 **thẻ đen bo góc** (KHÔNG phải screenshot — kênh tự gõ), chữ trắng **bold, canh TRÁI**, cỡ ~50–56px, 3 dòng. Nội dung = câu hỏi/chủ đề gốc mà mọi bài sau trả lời ("Góc khuất SGBB đi ạaa có gì khác với đi làm 4 thế ae"). Watermark "@tên-kênh" chữ trắng ~50% ở GÓC TRÊN-PHẢI bên trong thẻ. VO bắt đầu đọc câu này ngay từ ~2s. |
| **Card 2…N — Nội dung (ảnh chụp thật)** | 7.5s → hết (mẫu: 3 card, mỗi card 26–41s) | Mỗi card = **1 ảnh chụp NGUYÊN** 1 bài đăng / bình luận DÀI (Facebook / Instagram / Threads). **Sáng hay tối tuỳ user screenshot** (mẫu: card 2 Facebook light `#F5F5F5`, card 3+4 cũng nền sáng). Giọng TTS đọc **HẾT** chữ trên card (25–41s liền). Card gần như tĩnh, chỉ pop vào ~0.2s rồi đứng yên tới khi đổi. |
| **Kết** | — | **KHÔNG có outro riêng.** Card cuối giữ tới giây chót, VO đọc xong thì còn ~2s nhạc rồi hết. KHÔNG nút LIKE/SUBSCRIBE/FOLLOW, KHÔNG sticker chào. |

- **Chỉ 3 hard-cut** trong 102s (scene-detect 0.3): 7.5s / 48.7s / 74.0s = đúng 3 ranh giới đổi card
  (hook→card2, card2→card3, card3→card4). Nền game KHÔNG cắt.
- **Số card = số bài user đưa + 1** (hook). Mẫu N=4. Đừng ép chia nhỏ 1 bài dài thành nhiều card —
  1 bài = 1 card, đọc liền.

### Vị trí & màu card (đo 1080×1920)

| | Giá trị |
|---|---|
| Thẻ hook | nền đen (~`#0A0A0A`, gần đục), bo góc ~20px, x ~10–90%, y ~23–55%, chữ trắng bold canh trái, `padding` rộng |
| Card ảnh chụp | ảnh nguyên, x ~8–92% (rộng ~84%), mép trên y ~20–24%, cao tuỳ ảnh (bài dài → card cao, có thể tới y ~58%). Bán đục nhẹ (nền game hơi lộ ở mép) hoặc đục hẳn tuỳ ảnh gốc |
| Watermark "@tên-kênh" | chữ **xám/trắng ~28–35% opacity**, cỡ ~26px, **đè GIỮA vùng chữ của card** (chống lấy cắp), hơi chếch — KHÔNG phải 1 lớp watermark toàn khung riêng như short-comments-over-gameplay. Ở thẻ hook thì nằm góc trên-phải trong thẻ. |
| Nền game | Subway Surfers thật (mẫu) — endless-runner, camera chạy sau lưng nhân vật liên tục, tông sáng/hoạt hình. KHÔNG grade, KHÔNG scrim mạnh (nền game sáng nhưng card đủ đục nên chữ vẫn đọc được). |

### Chữ

- **Thẻ hook**: sans bold (SF/Roboto Bold hệ thống là đủ — KHÔNG cần font bo tròn kiểu TikTok như
  short-comments-over-gameplay), trắng, canh trái, line-height ~1.25.
- **Card nội dung**: giữ NGUYÊN ảnh chụp — font của app.
- **KHÔNG có** placard bo tròn siêu đậm, KHÔNG phụ đề karaoke, KHÔNG băng chữ đáy.

### Âm thanh (đo)

- **Loudness**: −17.4 LUFS integrated, **LRA 3.1** — nhỏ hơn short-comments-over-gameplay (−14) ~3 dB, vẫn nén chặt.
  Master hơi nhỏ; nếu đăng nền tảng tự chuẩn hoá thì OK, muốn chắc thì kéo lên −14.
- **Giọng đọc**: **TTS NAM tiếng Việt**, f0 ước lượng **~110 Hz** (giọng nam), đọc NHANH
  (~5–5.5 âm tiết/giây — cả video ~47s speech / ~102s nhưng speech dày đặc trong lúc card hiện).
  Khớp nhất: `edge-tts --voice vi-VN-NamMinhNeural --rate="+15%"` (hoặc "+20%"). Giọng centered/mono
  (kênh side ~−30 dB, giọng ~−20 dB).
- **Nhạc nền**: 1 track **phonk / brainrot beat, ~144 BPM**, spectral centroid ~870 Hz (tối/mid),
  có sub-bass rõ (~17% năng lượng < 120 Hz). Chạy **liên tục 0→hết**, mix thấp dưới giọng
  (nhạc-only lúc chưa/đã đọc xong ~−23 dB, lúc có giọng tổng ~−18 dB). Vào ~1.5–2s đầu (trước khi
  VO vào), tail có ~2s nhạc-only rồi hết (không nghe rõ fade — cứ cho `afade out` 1–1.5s khi build).
  → **Nguồn khớp**: `<kho-tai-nguyen>/music/phonk-background-synclabmusic.mp3` (Pixabay, đã dùng cho
  các build short-comments-over-gameplay) — cùng gu. Keyword tìm track khác: "phonk", "brainrot", "gigachad phonk",
  "drift phonk 140-150 bpm", "no copyright".
- **SFX**: KHÔNG có (không đo được impact nào).

### Chuyển động / camera

- Card & watermark **TĨNH**. Card chỉ pop vào (~0.2s, `y`+opacity) rồi đứng yên 25–40s.
- Nền = camera game tự chạy. KHÔNG thêm zoom/pan/Ken Burns.
- Đổi card = **hard cut** (không crossfade, không hiệu ứng).

### Signature moves (nhận diện phong cách)

1. **Card 1 là thẻ đen tự gõ** (không phải screenshot) mang câu hỏi/chủ đề. Các skill họ hàng
   (short-comments-over-gameplay) dùng placard trắng chớp 0.23s — ở đây là thẻ đen giữ 5–7s, đọc hết câu hỏi.
2. **Rất ít card, mỗi card đọc TRỌN 1 bài dài** (25–41s). Đây là điểm khác lớn nhất — short-comments-over-gameplay
   là ~12 card × 2s, đây là ~4 card × 25s.
3. **Screenshot để NGUYÊN mode gốc** (sáng/tối lẫn lộn), không ép về 1 tông.
4. **Watermark "@tên-kênh" đè GIỮA chữ card** ở ~30% opacity (chống re-up), không phải
   lớp watermark riêng ở giữa khung.
5. **Nền Subway Surfers** (endless-runner) thay Minecraft parkour.
6. **KHÔNG có**: sticker meme, nút CTA outro, placard chớp, phụ đề karaoke, stinger, Ken Burns,
   nhiều hard-cut. Nếu blueprint/build có mấy thứ này → nhầm sang short-comments-over-gameplay.

---

## 2. Input yêu cầu

1. **Câu hỏi / chủ đề gốc** (bắt buộc) — 1 câu cho thẻ hook. Vd "Góc khuất nghề X đi ạ".
2. **2–4 bài đăng / bình luận DÀI** (bắt buộc) — mỗi bài là 1 khối text dài (confession, kể chuyện,
   góc nhìn trong nghề...). Cần: chữ nguyên văn (giữ sai chính tả / viết tắt / emoji), nền tảng,
   và (nếu có) ảnh chụp thật + tên user + số like. **1 bài = 1 card**, KHÔNG cắt nhỏ.
3. **Giọng TTS** — nam, `edge-tts vi-VN-NamMinhNeural +15%` (hoặc CapCut giọng nam). Nếu user chưa
   có file → skill tự generate bằng `edge-tts` (cần internet — hỏi user nếu nội dung nhạy cảm).
4. **Clip nền endless-runner** dọc 9:16 ≥ tổng thời lượng. Subway Surfers thật có bản quyền →
   ưu tiên clip runner/parkour no-copyright (`<kho-tai-nguyen>/broll/` có sẵn 2 clip stickman tối
   dùng tạm được; hoặc user tự đưa clip Subway Surfers "no copyright" tải sẵn).
5. **KHÔNG cần**: sticker, ảnh meme, nút CTA.

Thiếu (1) hoặc (2) → hỏi lại. Nội dung PHẢI do user cung cấp / có nguồn — không tự bịa confession.

**Cảnh báo nội dung**: thể loại này hay là "confession sốc / rage-bait", có thể chứa nội dung
người lớn, mô tả y tế/tình dục, bôi nhọ 1 nhóm. Skill chỉ dựng KỸ THUẬT; user chịu trách nhiệm nội
dung. Nếu bài user đưa có nội dung thù ghét / quấy rối cá nhân cụ thể / nội dung khiêu dâm rõ ràng
→ báo user, không build.

---

## 3. Thuật toán build (map bài → timeline)

1. **Generate/nhận VO**: mỗi card (kể cả hook) → 1 file `edge-tts` riêng. ĐO `ffprobe` từng file.
   Câu quá dài (bài confession) có thể ra 25–40s — đó là bình thường cho style này.
2. **Timeline**:
   - `hook`: 0 → `dur_VO(hook) + 1.0` (giữ thêm ~1s sau khi đọc xong câu hỏi). VO hook @ ~0.3s.
   - `card_i` (i≥2): bắt đầu ngay khi card trước kết thúc (hard cut). `dur = dur_VO(bài i) + 0.8`.
     VO bài i @ `card_i_start + 0.15`.
   - `card_cuối`: kéo `data-duration` tới hết video (`D`). `D = card_cuối_start + dur_VO(cuối) + 2.0`
     (2s nhạc-only đuôi).
   - Nền `<video>` + nhạc `<audio>` + watermark: `data-start=0 data-duration=D`.
3. **KHÔNG chèn**: sticker, CTA, placard chớp, hiệu ứng chuyển card. Card chỉ `fromTo({y:24,
   opacity:0},{y:0,opacity:1,dur:0.2})`.
4. **Watermark**: nếu card là ảnh chụp thật đã có watermark của kênh rồi thì thôi; nếu skill tự
   dựng card hoặc user đưa ảnh sạch → thêm 1 `<div>` "@tên-kênh" `opacity:.3` đè giữa
   card (không phải giữa khung).
5. Nếu user chỉ đưa 1 bài / bài quá ngắn (<15s đọc) → báo: style này cần 2–4 bài DÀI; hỏi bổ sung
   hoặc chuyển `/short-comments-over-gameplay` (nhịp nhanh, nhiều card ngắn).

---

## 4. Output

**Mặc định: BUILD video thật** (HyperFrames composition + render MP4) — khác `short-comments-over-gameplay`
và `ai-tips-talking-head` (vốn xuất blueprint CapCut). Lý do: style này ít phần tử, dựng nhanh, và user
đã nhiều lần yêu cầu ra file video.

Nếu user chỉ muốn blueprint (để tự dựng CapCut) → xuất theo khuôn A–F của
`short-comments-over-gameplay` mục 4, bỏ phần sticker/CTA.

Bản build: 1 project HyperFrames (`assets/bg.mp4` + `assets/bgm.mp3` + `assets/vo/vN.mp3` +
`assets/img/cN.png`), `index.html` theo mục 3, `npx hyperframes check` (0 error — warning
`clip_media_fit` cho audio là vô hại) → `render -q high`.

---

## 5. Checklist QC

```
[ ] 1. Số card = số bài user đưa + 1 (hook). Mỗi bài dài = 1 card, KHÔNG cắt nhỏ.
[ ] 2. Card 1 = thẻ ĐEN tự gõ câu hỏi chủ đề (không phải screenshot), chữ trắng bold canh trái.
[ ] 3. hold(card) ≥ dur_VO(bài) — card không đổi trước khi giọng đọc xong.
[ ] 4. Nền game 1 clip liên tục, KHÔNG cut, KHÔNG zoom nhân tạo.
[ ] 5. KHÔNG có: sticker, nút CTA outro, placard chớp, phụ đề karaoke, hiệu ứng chuyển card.
[ ] 6. Watermark "@tên-kênh" ~30% opacity đè trên vùng card (không phải giữa khung).
[ ] 7. Giọng = TTS NAM (`vi-VN-NamMinhNeural`), đọc nhanh (+15%).
[ ] 8. Nhạc = phonk ~140–150 BPM, chạy liên tục 0→hết, mix thấp dưới giọng, đuôi ~2s nhạc-only.
[ ] 9. Master ~−14 tới −17 LUFS (VO `data-volume` ~1.4, BGM ~0.22).
[ ] 10. Nội dung do user cung cấp / có nguồn; đã check không phải thù ghét / khiêu dâm rõ ràng.
[ ] 11. Screenshot giữ nguyên mode gốc (sáng/tối), chỉ crop rác (thanh app, khoảng thừa).
[ ] 12. `npx hyperframes check` 0 error + snapshot hook + mỗi card + đuôi, xem bằng mắt.
```

---

## 6. Kỹ thuật HyperFrames

Dùng CHUNG với `short-comments-over-gameplay` mục 6 (đọc trước) — kiến trúc `<video>` nền toàn khung,
`<audio>` VO/BGM với `data-volume`/`data-start`, card = `<div class="card clip"><img></div>` định
vị bằng `top`+`width%`, `data-layout-allow-overflow` cho nền, `data-layout-allow-occlusion` cho
watermark, `edge-tts` tiếng Việt, tải nhạc Pixabay qua `document.querySelector('audio').src`.

**Chỗ KHÁC cho style này:**
- **Watermark = PLACEHOLDER / handle của user, KHÔNG BAO GIỜ stamp "@tên-kênh"** (đó là
  kênh mẫu — dán handle thật của họ lên video user = mạo danh). Dùng `@kênh_của_bạn` hoặc handle
  user cho, và nói user tự đổi.
- KHÔNG có `#cta`, `#placard` (chớp), `.stk` — bỏ hẳn khỏi composition.
- Card giữ RẤT LÂU (25–40s) → chắc chắn dính lint `sweep_static`. Fix: cho card 1 nhịp `scale`
  1↔1.006 cực chậm (`sine.inOut`, chu kỳ ~8s, yoyo) HOẶC tin vào nền video (đang chạy liên tục)
  gánh motion — thường nền game đủ để không bị coi là composition tĩnh, nhưng nếu `check` vẫn báo
  thì thêm nhịp scale siêu nhẹ như trên.
- Card cao (bài dài, ảnh chụp có thể 1000–1600px) → `width` 78–86%, `top` 340–420px, kiểm tra
  `object-fit`/không tràn đáy bằng snapshot. Nếu ảnh quá cao không vừa khung → KHÔNG thu nhỏ chữ
  tới mức không đọc được; thay vào đó chấp nhận mép dưới ảnh chạm ~y88% (vẫn trên vùng an toàn 200px
  mép dưới cho Reels/TikTok là ~y1720/1920 ≈ 90%).
- Watermark đè GIỮA card: 1 `<div>` `position:absolute` trong `.card`, `top:~45%`, `left:50%`,
  `transform:translateX(-50%) rotate(-4deg)`, `opacity:.3`, màu tuỳ card sáng/tối (card sáng →
  chữ `#333`; card tối → `#ccc`). Chỉ thêm nếu ảnh gốc CHƯA có watermark.
- Nền Subway Surfers thật có bản quyền SYBO/Kiloo — nếu build để đăng thương mại, thay bằng clip
  endless-runner no-copyright. Ghi rõ trong bàn giao là đã dùng clip gì.

---

## 7. Nguồn

- **Ảnh chụp bài**: user đưa → dùng thẳng, crop rác. Không có → dựng lại khung app (spec màu ở
  `short-comments-over-gameplay` mục 7.1) NHƯNG giữ mode gốc user muốn (sáng/tối). Lưu vào
  `<kho-tai-nguyen>/comment-cards/<slug>/` + manifest.
- **Nền**: `<kho-tai-nguyen>/broll/` (2 clip stickman tối). Subway Surfers no-copyright: user tải
  sẵn hoặc tìm trên các nguồn "no copyright gameplay" (Pixabay KHÔNG có — bị trademark).
- **Nhạc**: `<kho-tai-nguyen>/music/phonk-background-synclabmusic.mp3` (Pixabay, đã khớp gu).
- **Giọng**: `edge-tts vi-VN-NamMinhNeural` (không phải file lưu sẵn — generate mỗi lần).

---

*Nguồn duy nhất: 1 video mẫu `2026-09-03 23.37.mp4` (101.98s, 1080×1920 @30fps) — ffprobe/ffmpeg
(scene, silencedetect, ebur128, pixel, f0 autocorrelation ~110Hz, BPM side-channel ~144) +
faster-whisper small + đọc khung hình. Kênh "@tên-kênh". Cùng họ với
`short-comments-over-gameplay` nhưng nhịp dài/ít card. Khi có thêm video cùng kênh, cập nhật mục 1.*

*Lịch sử: tạo 2026-09-03 qua skill trích phong cách (video thứ 2 user đưa cùng ngày).*

*Vòng 1 build (2026-09-04): dựng lại nội dung "Tịch thu điện thoại" (15 comment NGẮN — vốn là
material của short-comments-over-gameplay) theo treatment kiểu đọc dài → `<thu-muc-du-an>\tichthu-hot\`. Bài học: (a) nội dung
15-comment-ngắn KHÔNG hợp thiết kế "2–4 bài dài" của kiểu đọc dài. (b) Tái dùng được toàn bộ asset từ
project short-comments-over-gameplay. (c) `hyperframes check` sạch hẳn khi không có emoji sticker.*

*Vòng 2–5 (2026-09-04, cùng project tichthu-hot — user lặp yêu cầu): giọng nữ `vi-VN-HoaiMyNeural`
→ tốc độ tăng dần tới `+28%` để rút ngắn video; nhạc đổi sang "Funny" – Gold-Tiger (track thật của
sample short-comments-over-gameplay, tải về `<kho-tai-nguyen>/music/`); thêm meme green-screen video sau MỖI card
(kỹ thuật keying: xem `short-comments-over-gameplay` mục 7.3 "Dùng video meme green-screen"). **QUAN
TRỌNG — khớp độ dài clip nền**: user tự thay `assets/bg.mp4` bằng 1 clip Subway Surfers THẬT
(1920×1080 landscape, 83.27s, có tiếng game). Phải: (1) `#bg` dùng `object-fit:cover;
object-position:center` (clip landscape → crop về portrait, OK vì action game ở giữa); (2) `muted`
để tắt tiếng game; (3) **kéo D của composition ≤ độ dài clip** (83s) — quá thì bg đứng hình frame
cuối. Rút bằng: meme beat 1.7s→1.4s + card pad 0.6s→0.35s + hook pad 0.8s→0.5s. Kết quả 83s,
−13.7 LUFS.*

