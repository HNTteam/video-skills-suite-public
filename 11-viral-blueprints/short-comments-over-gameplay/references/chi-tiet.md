
# Edit Style — "short-comments-over-gameplay" bình luận dạo trên nền gameplay

> Nguồn: đo đạc trực tiếp trên 1 video mẫu (`2026-09-03 21.28.mp4`, 28.33s, 1080×1920 @30fps,
> audio AAC 44.1kHz stereo). Phân tích bằng `ffprobe`/`ffmpeg` (scene-detect ngưỡng 0.1–0.3,
> silencedetect, volumedetect, ebur128, lấy mẫu pixel màu) + transcript word-level bằng
> `faster-whisper small` + đọc trực tiếp 25+ khung hình — không phải suy đoán từ trí nhớ chung.
> Coi đây là **nguồn sự thật duy nhất** về phong cách; đọc toàn bộ trước khi tạo blueprint.
>
> Đây là skill **tạo blueprint để dựng tay trong CapCut**, khác với các skill HyperFrames vốn
> build ra composition/video thật. Không build file video ở đây — output cuối là 1 **văn bản
> blueprint** theo cấu trúc cố định ở dưới.
>
> Quy ước làm việc chung (gated workflow, trả lời tiếng Việt, xử lý transcript/ASR không chắc,
> thích ứng khi nội dung khác cấu trúc mẫu, review đối kháng trước khi render, kho dùng chung
> `<kho-tai-nguyen>/`...) — xem bài học chung khi dựng
> phần B, không lặp lại chi tiết ở đây.
>
> **Khác biệt LỚN NHẤT so với `ai-tips-talking-head` và `ai-listicle-talking-head`:** cả 2 skill kia
> là talking-head (có diễn giả quay mặt). Style này **KHÔNG có diễn giả, KHÔNG có PiP, KHÔNG có
> tip/mã đánh số**. Toàn bộ khung hình là: [gameplay nền chạy loop] + [card ảnh bình luận mạng xã
> hội] + [sticker meme] + [giọng TTS đọc bình luận]. Nếu user thật ra muốn 1 trong 2 style kia,
> hỏi lại trước khi dùng skill này.

---

## 1. Style DNA (rút ra từ video mẫu)

### Cấu trúc tổng thể & timing đo được (video mẫu 28.33s — rất ngắn)

| Phần | Thời gian | Tỉ trọng | Đặc điểm |
|---|---|---|---|
| **Hook** | 0.0–~0.23s | ~1% | 1 **placard trắng** (tấm biển bo góc ~24px, 4 đinh ghim góc, chữ đen bo tròn siêu đậm 3 dòng) hiện **HARD-CUT, hold đúng ~0.23s** (đo dày mỗi 0.05s: có mặt tới frame 0.20s, biến ở 0.25s — trùng khớp scene-cut đo được ở 0.233s; **KHÔNG fade-in cũng KHÔNG fade-out**, chữ đã full ngay frame 0) với câu QUOTE chủ đề + 1 sticker meme (chó cười + 2 bàn tay 👉👉). Hard-cut sang card bình luận #1. VO/TTS đọc luôn câu chủ đề (thường trùng nội dung card đầu). |
| **Thân bài (N card bình luận, video mẫu N≈9)** | ~1.5–24s | ~80% | Lặp 1 khung "comment-cycle" (xem mục 2). Mỗi card = 1 ảnh chụp bình luận/bài đăng THẬT từ 1 nền tảng (Facebook thread → Instagram → Threads), giọng TTS đọc đúng chữ trên card, đồng bộ. Card giữ đúng bằng thời lượng VO đọc + đệm ~0.3s. Các câu CHỐT/đắt được chèn thêm **sticker meme** (mèo nổ bom, mèo nhíu mày, chó trợn mắt...) đè lên. Nền gameplay chạy **liên tục không cắt** suốt đoạn này. |
| **Outro** | ~24–28.3s | ~15% | Card bình luận cuối vẫn giữ + xuất hiện **cụm nút đỏ dọc bên phải: 👍 LIKE / 🔔 SUBSCRIBE / 👥 FOLLOW** (nút bo góc đỏ, chữ trắng, có con trỏ 👆 vàng) + 1 sticker meme chó cười + emoji tay 👌. Không có VO ở ~1.5s cuối, chỉ nhạc. |

### Vị trí & kích thước card (đo bằng mắt trên khung 1080×1920, % khung)

| Loại card | x (trái–phải) | y (trên–dưới) | Ghi chú |
|---|---|---|---|
| **Instagram** (1 dòng) | ~13%–87% (rộng ~74%) | ~26%–35% (cao ~9%) | Card thấp nhất. Bo góc ~18px. Avatar tròn ~44px viền vàng/gradient bên trái |
| **Facebook** (reply-chain) | ~13%–87% (rộng ~74%) | ~22%–36% (1 tầng) → giãn tới ~49% (2–3 tầng) | **Bán trong suốt** (~opacity 0.7 — nền game lọt qua, thấy ám đỏ/xanh). Reply lồng: avatar nhỏ + đường kẻ dọc + thụt lề |
| **Threads** (post lẻ) | ~10%–90% (rộng ~80%) | ~26%–36% (cao ~10%) | Card rộng nhất, gần đục hẳn `#0D0D0D`. Góc phải: ❤️ nhỏ + avatar người thả tim + logo Threads @ |
| **Watermark tên kênh** | canh giữa | ~y 38% | opacity ~0.35, ngay dưới/chồng mép dưới card |
| **Placard hook** | canh giữa khung | canh giữa | ~0.23s, hard-cut |

Card **không neo 1 mốc y cố định cho mọi loại** — IG/Threads tâm ~y31%, FB neo mép trên ~y22% rồi
giãn xuống theo số tầng reply. Khi build: đặt theo **mép trên** (`top`) + để nội dung tự cao, đừng
căn giữa theo chiều dọc.

### Comment-cycle — khung lặp lại của mỗi card bình luận (đây là "nhịp tim" của phong cách)

```
[Card ảnh bình luận platform X trượt/hiện vào (mép trên ~y22–26%)]
        ↓ (đồng thời)
[Giọng TTS đọc NGUYÊN VĂN chữ trên card — 1 câu, ~1.5–3s]
        ↓ (nếu là câu chốt / đắt / khịa mạnh)
[Sticker meme POP vào, đè 1 phần lên card hoặc ngay dưới card, giữ ~1–2.5s]
        ↓
[Card kế tiếp thay vào — cross/hard swap, KHÔNG có stinger số, KHÔNG có transition cầu kỳ]
```

**Card Facebook reply-chain — cơ chế "dòng active"** (xem lại kỹ hơn qua nhiều frame, chưa xem
video mượt nên còn ~10% không chắc): cả cây reply hiện cùng lúc trong 1 card, **dòng đang được TTS
đọc thì sáng rõ (chữ trắng đủ), các dòng khác mờ hơn** (chữ xám đậm hơn / opacity thấp hơn). Card
có vẻ **cuộn nhẹ** để giữ dòng active trong khung khi cây reply dài. Khi build: 1 card FB duy nhất
cho cả cụm, `tl.set()` đổi class dòng active theo mốc TTS, `y` của card dịch lên ~−40px mỗi khi
sang tầng reply sâu hơn (chỉ tween `y`, không tween `height`).
- Các card trong 1 video **cùng xoáy quanh ĐÚNG 1 câu quote/quan điểm** (video mẫu: "khốn nạn /
  vứt bỏ nhân tính để chiến thắng"). Không phải mỗi card 1 chủ đề rời — đây là 1 "chuỗi khịa"
  (comment war) hoặc 1 chùm reaction quanh cùng 1 status.
- Thứ tự platform trong mẫu: **Instagram (hook) → Facebook (nguyên 1 reply chain 3–4 tầng) →
  Threads (nhiều post lẻ)**. Không bắt buộc đúng thứ tự này, nhưng xu hướng: mở bằng 1 card ngắn
  gọn nêu quote, giữa là chuỗi đối đáp, cuối là các post "punchline" cô đọng.
- **Chỉ 2 mốc chuyển cấu trúc thật** (scene-detect ngưỡng 0.15: cut ở ~0.23s hook→card, ~12.4s
  đổi cụm Facebook→Threads; các "cut" 9.4s/10.8s/24.9s là do **sticker meme pop/đổi**, không phải
  đổi cảnh nền). Nền gameplay là **1 take liên tục**.

### Bảng scene — các loại phần tử cố định

| # | Scene / phần tử | Khi dùng | Hold time |
|---|---|---|---|
| 1 | **Nền gameplay parkour** (Minecraft shader/RTX, tông đỏ neon + xanh lá gắt, camera chạy nhành lang/nhảy khối liên tục) | Toàn bộ video, KHÔNG bao giờ cắt/ẩn | 0→hết |
| 2 | **Placard trắng hook** (biển bo góc + 4 đinh ghim + chữ đen bo tròn siêu đậm) | Chỉ ~0.3s đầu, mang câu quote chủ đề | ~0.3s |
| 3 | **Card bình luận Facebook** | Đoạn "reply chain" — hiện cả cây reply nhiều tầng (avatar + tên + "Xh" + Like/Reply + số 👍) | 1.5–3s/câu |
| 4 | **Card bình luận Instagram** | Card ngắn 1 dòng (avatar tròn viền vàng + "@user · 1 ngày" + 1 câu) | 1.5–2.5s |
| 5 | **Card bài đăng Threads** | Post lẻ (avatar + @user + "Xh giờ" + ❤️ số + 💬 + 🔁 số + ✈️ + ♥/logo Threads góc phải) | 1.5–3s |
| 6 | **Sticker meme** | Câu chốt / khịa mạnh / phản ứng hài. **3 kiểu quan sát được:** (a) **ảnh chữ nhật nguyên khung, không viền** — meme có nền cảnh phức tạp (mèo nổ bom trên nền cháy nổ); (b) **cắt rời + viền trắng ~6–10px + bóng đổ nhẹ** — meme là 1 con vật chụp thật (chihuahua cười, chó trợn mắt); (c) **PNG cắt rời KHÔNG viền** — meme vẽ tay / art (blob hồng facepalm). → Quy tắc: nền phức tạp ⇒ để nguyên khung; ảnh chụp 1 chủ thể ⇒ cắt + viền trắng; tranh vẽ ⇒ cắt, không viền | 1–2.5s |
| 7 | **Cụm nút CTA đỏ** (👍 LIKE / 🔔 SUBSCRIBE / 👥 FOLLOW xếp dọc bên phải + con trỏ 👆 vàng) | Chỉ outro | ~3–4s tới hết |
| 8 | **Watermark tên kênh** | Toàn video — chữ bo tròn, trắng, mờ (~opacity 0.35), giữa khung theo chiều ngang, y ~38% | 0→hết |

### Màu (đo pixel thật từ khung hình, không suy đoán)

| Token | Hex đo được | Dùng cho |
|---|---|---|
| Card Threads/Instagram (nền tối) | `#0D0D0D`–`#0F0F0F` (gần như đục hẳn) | Nền card IG + Threads |
| Card Facebook (nền tối bán trong suốt) | ~`#575B5A` khi đo qua card (nền game xanh lọt qua) → gốc là đen `~#1C1C1D` @ opacity ~0.7 | Nền card Facebook dark-mode |
| Chữ trên card | `#FFFFFF` / `#E4E6EB` (trắng / xám rất nhạt) | Toàn bộ chữ bình luận |
| Tên người được tag / mention trong card | `#5B8DEF`–`#7FA6F0` (xanh dương nhạt) | Chữ "@tên" xanh trong reply Facebook/Threads |
| Placard hook | nền `#FFFFFF`, chữ `#0A0A0A` | Biển quote mở đầu |
| Nút CTA outro | đỏ `#FB2B27`–`#FF251F`, chữ + icon trắng | LIKE / SUBSCRIBE / FOLLOW |
| Con trỏ 👆 | vàng `#F5C518`-ish | Icon tay chỉ vào nút FOLLOW |
| Viền sticker meme | trắng `#FFFFFF`, dày ~6–10px, có bóng đổ nhẹ | Đường cắt quanh meme |
| Nền gameplay | KHÔNG chỉnh màu — giữ nguyên tông shader pack (đỏ neon `#C8281E`-ish + xanh lá `#3FCF2E`-ish gắt, tương phản cao) | — |

**KHÔNG có** LUT/grade áp lên toàn video, **không** film grain/vignette. "Màu thương hiệu" của style
này chính là tông gắt sẵn có của gameplay nền + card đen phẳng + chữ trắng + đỏ CTA. Rất "brainrot".

### Chữ (typography)

| Vai trò | Style |
|---|---|
| Chữ trong card bình luận | **Giữ NGUYÊN xi ảnh chụp gốc** của Facebook/Instagram/Threads — không gõ lại, không đổi font. Đây là ảnh screenshot thật, không phải text layer. Font là font hệ thống của từng app (SF/Roboto). |
| Placard hook (quote chủ đề) | Sans bo tròn siêu đậm (kiểu **Baloo / Fredoka / TikTok "Classic" heavy**), chữ đen, canh giữa, 2–3 dòng, cỡ rất lớn (chiếm ~70% bề ngang biển). Nền biển trắng, bo góc ~24px, 4 chấm đinh ghim góc. |
| Nút CTA outro | In hoa, bold, trắng, có icon trước chữ. Nút bo góc ~12–16px, nền đỏ đặc. |
| Watermark | "short-comments-over-gameplay" — sans bo tròn, trắng, opacity ~0.35, không viền, không bóng. |
| Caption phụ đề riêng | **KHÔNG CÓ.** Chữ trên card + giọng TTS là đủ; style này không có 1 lớp phụ đề karaoke/băng chữ dưới đáy như `ai-tips-talking-head`. |

### Sound design (đo bằng ebur128/volumedetect/silencedetect)

- **Gần như không có khoảng lặng** (`silencedetect` -30dB/0.2s: chỉ 2 khoảng ~0.42s (t≈6.6s) và
  ~0.21s (t≈10.7s) — là khe nghỉ GIỮA 2 câu TTS) → có **1 nền nhạc chạy liên tục toàn video**,
  không tắt nhạc lúc đọc.
- **Loudness tổng**: −14.0 LUFS integrated, **LRA 2.9 LU** → mix nén/limit chặt (giống 2 style kia:
  3.0 / 2.0 LU) — nhạc nền bị duck thấp ổn định dưới giọng TTS.
- **Giọng đọc = TTS tiếng Việt** (giọng máy CapCut/TikTok mặc định, đều đều, tốc độ ~4–5 âm
  tiết/giây — nhanh hơn voice người thật ở `ai-tips-talking-head`). Mỗi câu TTS = đúng 1 card. Word-level
  timestamp đo mẫu: câu 7 chữ ("Vứt hết nhân tính để chiến thắng") gói trong ~1.5s.
- **SFX**: đo `volumedetect` cắt riêng các đoạn có sticker meme pop (9.3–9.9s, 10.7–11.3s) so với
  baseline (3–4s): mean −17.6/−17.7 vs −16.2, max −5.6/−5.4 vs −5.5 → **KHÔNG có SFX impact rõ
  rệt** tại sticker pop (chênh trong biên nhiễu). Style này gần như **không dùng SFX** — nếu muốn
  thêm, tối đa 1 "pop/boing" rất nhẹ lúc sticker meme vào, không bắt buộc.
- Nhạc nền: chọn theo mood — **phonk / hlarem-flip / "brainrot" beat tempo nhanh (~140–160 BPM),
  không lời**, đúng kiểu nhạc gắn với gameplay-parkour-satisfying trên TikTok. Mix thấp dưới TTS.

### Zoom/pan / camera

- **Card & sticker: TĨNH** (không Ken Burns, không punch-in). Chuyển động duy nhất của card là
  lúc **pop/slide vào khung** (nhanh, ~0.15–0.25s) rồi đứng yên.
- **"Camera" của video = chính là camera trong game** — người quay gameplay chạy parkour liên tục
  nên khung hình nền luôn động (lia tường, nhảy khối, rẽ hành lang). KHÔNG thêm zoom/pan nhân tạo
  lên clip nền.
- Không có transition hiệu ứng giữa các card (không glitch/zoom-blur/white-flash) — card này biến,
  card kia hiện, gần như hard cut hoặc fade cực nhanh.

### Signature moves (nhận diện phong cách)

1. **Nền = gameplay parkour chạy loop liên tục, không bao giờ cắt** — đây là "brainrot filler",
   giữ mắt người xem trong khi tai nghe TTS đọc bình luận. Tông màu shader gắt (đỏ neon + xanh lá).
2. **Nội dung = chuỗi ẢNH CHỤP bình luận THẬT** từ nhiều nền tảng (FB/IG/Threads), tất cả xoáy
   quanh ĐÚNG 1 câu quote/quan điểm viral. Không gõ lại chữ — dùng screenshot thật (hoặc dựng lại
   y hệt khung từng app nếu không có bản gốc).
3. **Giọng TTS đọc từng bình luận**, 1 câu = 1 card, đồng bộ chặt. Giọng máy, không phải người.
4. **Sticker meme cắt viền trắng** chèn vào các câu chốt/khịa mạnh (mèo nổ bom, mèo nhíu-mày vẽ
   tay, chó trợn/cười...). Vừa là "reaction" thay khán giả, vừa là visual break.
5. **Placard trắng chớp ~0.3s** ở đúng frame đầu mang câu quote chủ đề (như 1 cái "bìa" lóe qua).
6. **Watermark** chữ mờ suốt video. Video mẫu: "short-comments-over-gameplay" tĩnh giữa khung opacity ~0.35. User
   có kênh riêng → dùng handle của họ (vd `@d.v.threads`), và có thể muốn **đậm hơn (opacity ~0.44)
   + TRÔI CHẬM khắp khung** chống re-up: 2 tween GSAP lệch chu kỳ trên `#wm` — `x` ±170 chu kỳ ~17s,
   `y` ±240 chu kỳ ~23s (`sine.inOut` yoyo) → đường Lissajous chậm. Vẫn `data-layout-allow-occlusion`
   (trôi sau card cao thì bị che, bình thường).
7. **Outro = cụm nút đỏ LIKE/SUBSCRIBE/FOLLOW xếp dọc bên phải + con trỏ 👆 + sticker chó cười** —
   rất thẳng thừng, không tinh tế.
8. **Rất ngắn** (video mẫu 28s). Style này sống bằng mật độ cao: ~9 card trong ~22s thân bài ≈ mỗi
   card 2–2.5s. Không có card nào giữ quá 3s.
9. **KHÔNG có**: talking-head, PiP, tip/mã đánh số, stinger số, phụ đề karaoke, Ken Burns, LUT,
   B-roll stock, recap badge. Nếu blueprint bạn định viết có mấy thứ này → bạn đang nhầm style.

---

## 2. Input yêu cầu

Khi user gọi skill này, cần:

1. **Câu QUOTE / quan điểm chủ đề** (bắt buộc) — 1 câu viral/gây tranh cãi mà mọi bình luận sẽ
   xoáy quanh. Vd: "Vứt bỏ nhân tính để chiến thắng". Đây là "bìa" (placard) + card đầu.
2. **Danh sách BÌNH LUẬN** (bắt buộc) — theo thứ tự sẽ lên hình. Mỗi bình luận cần:
   - Chữ chính xác của bình luận (nguyên văn, kể cả sai chính tả / viết tắt — giữ nguyên "chất
     mạng").
   - Nền tảng (Facebook / Instagram / Threads / TikTok...) — quyết định khung card.
   - (Nếu có) tên user, mốc thời gian ("9h", "1 ngày"), số like/reply/repost — để dựng lại card
     cho giống thật. Nếu user không cho, tự chế số hợp lý (nhỏ vài chục → vài nghìn) và ghi rõ
     trong blueprint là **số tự chế, user tự sửa nếu cần**.
   - Bình luận nào là "câu chốt" (cần chèn sticker meme) — nếu user không đánh dấu, tự đề xuất
     (câu khịa mạnh nhất, câu lật ngược, câu hài nhất) và hỏi lại.
3. **Giọng TTS** — style này dùng TTS máy. Nếu user chưa có file, blueprint ghi rõ script từng câu
   để user tự generate (CapCut > Text-to-speech, giọng "Nữ miền Bắc" / "Nam trầm ấm"... — hoặc
   `hyperframes tts` nếu build). KHÔNG bắt buộc voice người.
4. **Clip gameplay nền** — Minecraft parkour shader (hoặc Subway Surfers / GTA ramp / satisfying
   loop). Ưu tiên lấy từ `<kho-tai-nguyen>/broll/` (xem mục 7). Nếu thiếu → hỏi user
   đưa clip hoặc cho phép tìm.
5. **Sticker meme** cho các câu chốt — ưu tiên `<kho-tai-nguyen>/stickers/`. Thiếu → hỏi user hoặc
   đề xuất tên meme cụ thể để user tự thêm.

Nếu thiếu (1) hoặc (2) → hỏi lại, không tự bịa nội dung bình luận. Style này **bắt buộc phải có
nội dung bình luận thật/do user cung cấp** — không tự nghĩ ra "drama" giả rồi trình bày như thật.

Trước khi lên blueprint: nếu có sẵn file TTS/audio, đo `ffprobe -show_entries format=duration` để
biết tổng thời lượng. Nếu chưa có audio, ước lượng mỗi câu theo số âm tiết ÷ ~4.5 âm tiết/giây
(TTS đọc nhanh) + 0.3s đệm, cộng dồn → tổng thời lượng dự kiến; ghi rõ là **ước lượng**.

---

## 3. Thuật toán tạo blueprint (map danh sách bình luận → timeline)

1. **Hook (0.0–~0.5s)**: placard trắng mang câu quote chủ đề, hiện ~0.3s rồi biến. VO/TTS bắt đầu
   đọc ngay câu chủ đề (hoặc câu của card #1 nếu chúng khác nhau). Sticker "mời gọi" (chó cười +
   tay chỉ) tùy chọn ở hook.
2. **Thân bài — mỗi bình luận = 1 card**:
   - Thứ tự = thứ tự user đưa (hoặc: card nêu quote trước → chuỗi đối đáp → post punchline cô đọng).
   - `hold(card_i) = dur_TTS(câu_i) + 0.3s`. Card kế tiếp bắt đầu ngay khi card trước kết thúc
     (không chồng lấn, không khoảng trống > 0.4s).
   - **Giữ khe nghỉ TTS tự nhiên**: video mẫu đo được 2 khe im ~0.42s (t≈6.6s) và ~0.21s (t≈10.7s)
     GIỮA các câu — đây là nhịp thở bình thường của TTS, KHÔNG nhồi card sát nhau 0 gap để "bịt"
     nó. Card cũ có thể giữ thêm ~0.2–0.4s sau khi TTS đọc xong câu rồi mới đổi.
   - Gom bình luận cùng 1 nền tảng / cùng 1 reply-chain thành 1 cụm liên tiếp; đổi nền tảng =
     1 nhịp chuyển nhẹ (card mới trượt vào từ hướng khác, hoặc fade nhanh).
   - Với card Facebook reply-chain: có thể **giữ nguyên 1 card cho cả cụm**, chỉ **cuộn/nhấn**
     xuống bình luận đang được đọc (giống video mẫu: cả cây reply hiện, dòng đang đọc rõ nét, dòng
     khác mờ hơn). Ghi rõ trong blueprint dòng nào "active" tại giây nào.
3. **Sticker meme**: chèn tại các câu đã đánh dấu "chốt". Sticker POP vào ~0.15s, giữ tới hết câu
   đó + ~0.5s, rồi biến (hoặc bị card kế đè). Gợi ý meme cụ thể theo sắc thái câu:
   | Sắc thái câu | Meme gợi ý |
   |---|---|
   | Khịa cực gắt / "kết liễu" | mèo nổ bom (explosion cat), "mèo mồ côi" |
   | Nghi ngờ / cà khịa nhẹ | mèo nhíu mày (vẽ tay lông mày), mèo lươn lẹo |
   | Sốc / hết hồn | chó trợn mắt (bug-eye dog) |
   | Đồng tình / "chuẩn" | chó cười + 👌, mèo gật |
4. **KHÔNG chèn**: stinger số, transition cầu kỳ, phụ đề karaoke, B-roll, recap. Nếu thấy mình
   đang định thêm → dừng lại, sai style.
5. **Outro (~3–4s cuối)**: giữ card cuối + cụm nút đỏ LIKE/SUBSCRIBE/FOLLOW trượt vào từ phải +
   con trỏ 👆 nhấp nháy trên nút FOLLOW + sticker chó cười. VO có thể im ở ~1.5s chót (chỉ nhạc).
6. **Nếu nội dung user đưa KHÔNG phải dạng "chùm bình luận quanh 1 quote"** (vd chỉ có 2–3 câu, hay
   là 1 câu chuyện kể) → báo user rằng style này thiết kế cho dạng "tổng hợp comment khịa nhau
   quanh 1 chủ đề", và hỏi: (a) bổ sung thêm bình luận cho đủ mật độ, hay (b) đổi sang style khác.

---

## 4. Output — cấu trúc cố định (luôn xuất đủ 6 phần, đúng thứ tự)

### A. Timeline chi tiết theo giây

Bảng, mỗi dòng = 1 beat (1 card hoặc 1 sự kiện sticker/CTA):

`| Bắt đầu–Kết thúc | Phần tử (card platform X / sticker / CTA) | Chữ trên card (nguyên văn) | VO/TTS đọc | Ghi chú (sticker nào, nút nào, nền game đoạn nào) |`

### B. Danh sách "cut"/nhịp chuyển

`| Giây | Loại (placard out / đổi card / đổi nền tảng / sticker pop / CTA in) | Từ → sang |` — liệt
kê đủ. Lưu ý: nền gameplay KHÔNG có cut — chỉ card/sticker đổi.

### C. Nguồn cần chuẩn bị

- **Ảnh chụp bình luận**: với mỗi card — platform, chữ nguyên văn, tên user + mốc giờ + số liệu
  (thật hoặc tự chế, ghi rõ), và: có bản screenshot thật chưa, hay cần dựng lại khung? (mục 7)
- **Clip gameplay nền**: tên clip trong `<kho-tai-nguyen>/broll/` (hoặc mô tả clip cần tìm: "Minecraft
  parkour shader RTX, tông đỏ/xanh gắt, dọc 9:16, ≥30s, không HUD").
- **Sticker meme**: tên từng meme + timestamp dùng, đường dẫn trong `<kho-tai-nguyen>/stickers/` hoặc
  ghi "cần thêm".
- **Nhạc nền**: 1 track phonk/brainrot ~140–160 BPM không lời (mô tả để user tự chọn, hoặc file
  cụ thể).

### D. VO / TTS script

Đánh số từng câu = từng card, ghi:
- Chữ chính xác đưa vào ô Text-to-speech (đúng nguyên văn bình luận, giữ sai chính tả gốc để giọng
  đọc tự nhiên "chất mạng" — nhưng nếu sai chính tả khiến TTS đọc sai nghĩa hẳn, ghi chú bản sửa
  nhẹ cho riêng ô TTS, giữ bản gốc cho chữ hiện trên card).
- Giọng đề xuất (CapCut): tên giọng + tốc độ (thường 1.0–1.1x).
- Thời điểm câu bắt đầu (khớp cột "Bắt đầu" ở bảng A).

### E. Gợi ý nhạc + (SFX) + màu

- Nhạc: 1 track duy nhất, phonk/brainrot ~140–160 BPM không lời, 0s→hết, mix ~−20 LUFS dưới TTS
  (để tổng ra ~−14 LUFS). Gợi ý keyword tìm nhạc.
- SFX: **mặc định KHÔNG dùng**. Nếu user thích, tối đa 1 "pop" rất nhẹ lúc mỗi sticker meme vào —
  lấy từ `<kho-tai-nguyen>/sound-effects/` (đọc cảnh báo bản quyền ở `SOURCES.md`).
- Màu: KHÔNG áp LUT/grade lên video. Card giữ nền đen `#0D0D0D` (IG/Threads) / đen bán trong suốt
  (Facebook), chữ trắng. Nút CTA đỏ `#FB2B27`. Placard trắng/chữ đen. Cảnh báo nếu user muốn đổi
  tông nền game (khi đó phải đổi cả clip nền, không phải grade).

### F. Checklist QC cuối

Chạy checklist mục 5 và in kết quả (đạt/chưa) kèm blueprint.

---

## 5. Checklist QC (chạy trước khi giao blueprint cho user)

```
[ ] 1. Tổng thời lượng timeline (A) khớp tổng thời lượng TTS thật (hoặc ước lượng đã ghi rõ)
[ ] 2. Hook: có placard trắng mang câu quote chủ đề, hiện ~0.3–0.6s rồi biến
[ ] 3. Mỗi bình luận user đưa đều thành đúng 1 card, đúng nền tảng, chữ nguyên văn không thiếu
[ ] 4. hold(card) ≥ dur_TTS(câu) — không có card biến trước khi giọng đọc xong câu đó
[ ] 5. Không có khoảng trống > 0.4s giữa 2 card (trừ 2 khe nghỉ TTS tự nhiên) và không chồng lấn
[ ] 6. Các câu "chốt" đều có sticker meme; sticker khớp sắc thái câu (bảng mục 3)
[ ] 7. Nền gameplay: 1 clip liên tục, KHÔNG cut/ẩn ở bất kỳ giây nào; không thêm zoom/pan nhân tạo
[ ] 8. KHÔNG có: talking-head, PiP, stinger số, tip/mã đánh số, phụ đề karaoke, Ken Burns, LUT,
       B-roll stock, recap badge (nếu có → sai style, bỏ)
[ ] 9. Watermark tên kênh hiện suốt video, mờ, giữa khung
[ ] 10. Outro: cụm nút đỏ LIKE/SUBSCRIBE/FOLLOW dọc bên phải + con trỏ 👆 + sticker; VO có thể im ở
       ~1.5s cuối
[ ] 11. Mọi timestamp trong (A), (B), (D) khớp nhau
[ ] 12. Số like/reply/repost tự chế đã được đánh dấu rõ là "tự chế, user tự sửa"
[ ] 13. Nội dung bình luận là do user cung cấp / có nguồn — KHÔNG tự bịa drama giả trình bày như thật
[ ] 14. Nếu input không đúng dạng "chùm comment quanh 1 quote" → đã hỏi/ghi rõ cách xử lý
```

---

## 6. Ghi chú khi build trực tiếp bằng HyperFrames

Phần dưới là kỹ thuật **NỀN TẢNG dùng chung cho MỌI skill skill phong cách** (chép từ
bài học chung khi dựng phần A) + các ghi chú ĐẶC THÙ đã rút ra qua
**1 lần build demo thật** (vòng 1, xem mục 6.3). Nhiều mục nền tảng nói về camera talking-head /
PiP — **style này KHÔNG có diễn giả nên phần lớn các mục PiP/camera KHÔNG áp dụng**.

### 6.4 Bài học từ vòng 2 — build THẬT ("Tịch thu điện thoại", 15 ảnh Threads user đưa)

Project: `<thu-muc-du-an>\tichthu\` → `renders\tich-thu-dien-thoai.mp4` (56s, 15 card). Đây là bản build
đầu tiên có ĐỦ nguồn thật: 15 screenshot Threads user đưa + nền video thật + nhạc thật + VO thật.

1. **User đưa screenshot thật → dùng thẳng làm `<img>`, KHÔNG dựng lại card bằng HTML.** Mỗi card
   = `<div class="card clip" data-start data-duration><img src="assets/img/cN.png"></div>`. CSS:
   `.card { left:50%; transform:translateX(-50%) } .card img { width:100%; border-radius:20px;
   box-shadow:...; outline:1px solid rgba(255,255,255,.06) }`. Đặt `width%` + `top` RIÊNG từng card
   theo tỉ lệ ảnh (đo `ffprobe stream=width,height`): strip 1 dòng ~88% / top ~480px; ảnh cao (có
   screenshot lồng / ảnh mèo / meme) ~62–80% / top ~250–340px để không tràn khung.
2. **Cắt rác khỏi screenshot trước khi đưa vào.** Ảnh gốc hay dính thanh "CapCut · Try this
   template" / watermark / khoảng đen thừa ở đáy → `ffmpeg -i c1.png -vf "crop=W:H2:0:0" ...` cắt
   bớt đáy. Xem lại frame render (không chỉ tin crop số) — vòng 2 phải crop c1 hai lần mới sạch.
3. **Nền: clip stickman "satisfying" từ Pixabay** (`<kho-tai-nguyen>/broll/stickman-350857.mp4` +
   `-350850.mp4` là 2 clip TỐI, YAVG ~40–67; 350847/852/844 nền SÁNG, bỏ). Mỗi clip chỉ 5s →
   `ffmpeg -f concat` ghép 2 clip + `-stream_loop 6 -t <D>` + `scale=1080:1920:force_original_
   aspect_ratio=increase,crop=1080:1920` + `eq=brightness=-0.12:saturation=1.15` → 1 file `bg.mp4`
   đúng độ dài video. 1 `<video id="bg" data-start=0 data-duration=D>` + 1 `#scrim` CSS
   (`linear-gradient` đen ~0.28–0.6, đậm hơn ở mép trên/dưới) để card đen luôn nổi bật bất kể clip.
4. **`data-layout-allow-overlap`** cho `#cta` + `#cursor` (con trỏ 👆 CỐ TÌNH đè lên nút FOLLOW —
   không có nó Layout check báo `content_overlap` error). **`data-layout-allow-occlusion`** cho
   `#wm` (watermark cố tình bị card cao che). 2 attr này để trên chính element, không phải parent.
5. **Sticker 2 emoji cạnh nhau (`⛓️` + `🐶` outro) → Layout `content_overlap` nếu cửa sổ thời gian
   chồng nhau.** Cho sticker card cuối kết thúc TRƯỚC khi sticker outro bắt đầu (rút `data-duration`).
6. **15 warning `clip_media_fit`** (audio slot dài hơn file mp3 vài phần trăm) — VÔ HẠI, render tự
   co slot về đúng độ dài file, VO vẫn phát đủ. Không cần sửa từng cái.
7. **VO `--rate=+15%`** (vòng 1 dùng +18%) đọc rõ hơn cho câu dài/nhiều dấu. Câu synonym-wall
   (card 14: "kinh tởm, ghê tởm, gớm ghiếc...") — CHỈ đọc ~8 từ đầu, không đọc hết 40 từ (6.5s đã
   dài nhất bài). VO `data-volume 1.4` / BGM `0.22` → −14.6 LUFS / LRA 3.3.
8. **Video dài hơn mẫu (56s vs 28s)** vì user đưa 15 ảnh. OK — giữ mật độ ~3.5s/card. Nếu user đưa
   >12 ảnh, cân nhắc hỏi có muốn cắt bớt ảnh yếu để về ~40s không (style gốc sống bằng nhịp nhanh).

### 6.3 Bài học từ vòng 1 — build demo (nội dung placeholder, nền + sticker + VO đều là tạm)

1. **Font placard "TikTok Classic heavy" / Baloo / Fredoka → lint `font_family_without_font_face`
   (error).** Các font bo tròn siêu đậm KHÔNG nằm trong danh sách auto-resolve của HyperFrames.
   Phải: (a) thêm `@font-face { font-family:'X'; src: url('assets/fonts/X.woff2'); }` với file thật,
   hoặc (b) `src: local('Tên font hệ thống')` nếu là font OS, hoặc (c) chấp nhận font hệ thống
   `font-weight:900` (kém "chất TikTok" hơn nhưng qua lint). Chuẩn bị 1 woff2 heavy rounded TRƯỚC
   khi build nếu muốn đúng look.
2. **CSS cho card KHÔNG cascade nếu element không mang đúng class gốc.** Bug thực tế: `#fb` không có
   `class="card"` nên mọi rule `.card .av / .card .head / .card .name` không áp → avatar mất kích
   thước, layout vỡ. Sửa: hoặc cho MỌI card cùng `class="card"` rồi override phần khác, hoặc lặp
   lại đủ sub-rule cho từng `#id` card. Snapshot khung đầu của MỖI loại card trước khi coi là xong.
3. **Contrast check FAIL ở watermark + sticker emoji — chấp nhận được, KHÔNG chặn render.**
   Watermark trắng opacity ~0.35 trên nền màu động thì WCAG luôn < 3:1 (đúng bản chất video mẫu —
   watermark cố tình mờ). Emoji đa màu cũng bị flag. `hyperframes render` vẫn chạy bình thường dù
   `check` báo fail các mục này. Với bản build thật (PNG sticker + screenshot thật) phần lớn hết,
   riêng watermark thì hoặc chấp nhận fail, hoặc nhích opacity lên ~0.5.
4. **Sticker emoji placeholder: 1 emoji / sticker.** Chuỗi 2 emoji (`💥🐱`) render ra 2 glyph xếp
   chồng lệch, xấu. Bản thật dùng PNG meme cắt sẵn — không phải emoji.
5. **Nền gameplay giả bằng CSS** (perspective corridor + `backgroundPositionY` scroll trên mặt
   `rotateX`) chạy được như placeholder và có hướng chuyển động, nhưng nhìn "phẳng"/lặp. **Luôn ưu
   tiên clip parkour thật** — placeholder chỉ để demo layout/timing.
6. **Card show/hide chỉ cần `data-start` + `data-duration`** (framework tự ẩn ngoài cửa sổ) + 1
   `fromTo({y:26,opacity:0},{y:0,opacity:1,dur:0.22})` pop-in. Card FB reply-chain: 1 card duy
   nhất, `tl.to('#fb-rN',{opacity:1})` / `tl.to('#fb-r(N-1)',{opacity:0.4})` tại mốc TTS để đổi
   dòng active + `tl.fromTo('#fb',{y:0},{y:-30})` khi xuống tầng reply sâu.
7. **VO/TTS tiếng Việt — Kokoro KHÔNG dùng được, `edge-tts` thì được.** `hyperframes tts`
   (Kokoro-82M) chỉ có giọng en/es/fr/hi/it/pt/ja/zh — KHÔNG có tiếng Việt, ép qua thì đọc sai âm
   hoàn toàn. Cách chạy được (vòng 1 đã làm): `pip install edge-tts` →
   `python -m edge_tts --voice vi-VN-NamMinhNeural --rate="+18%" --text "..." --write-media lN.mp3`
   (giọng nữ: `vi-VN-HoaiMyNeural`). Chất lượng tốt, free, **cần internet** (gọi API TTS của
   Microsoft — với nội dung bình luận công khai / demo thì OK, hỏi user nếu nội dung nhạy cảm).
   `--rate="+18%"` để khớp tốc độ TTS nhanh của style (mỗi câu 7 chữ ~3.3s). Bản CapCut: dùng
   thẳng Text-to-speech trong app. Sau khi có 8 file, ĐO `ffprobe` từng file rồi re-time toàn bộ
   `data-start` (đừng tin số ước lượng blueprint — TTS thật thường DÀI hơn ~15–25%).
8. **Nhạc nền: Pixabay** (vòng 1 đã dùng). URL mp3 thật nằm trong `document.querySelector('audio').src`
   trên trang track (mở bằng browser, bấm play, đọc `src` — dạng `cdn.pixabay.com/audio/YYYY/...mp3`).
   Pixabay Content License = royalty-free, không cần ghi công. Pre-process bằng ffmpeg: cắt đúng
   độ dài video + `afade` in 0.6s / out 1.2s. Đặt `<audio id="bgm" data-volume="0.24">`, VO
   `data-volume="1.35"` → mix ra ~−14.9 LUFS / LRA 3.5 (khớp video mẫu).
9. **`<audio>` trong HyperFrames**: mỗi file 1 `<audio id=... src=... data-start=... data-duration=...
   data-volume=...>` đặt thẳng trong root (không cần `class="clip"`). `data-volume` 1=0dB, >1 boost
   tới +12dB. `data-media-start` để trim điểm bắt đầu trong file. Render tự mix tất cả — không cần
   GSAP đụng vào audio.
10. **Nền CSS overflow** (corridor giả tràn canvas) → Layout check báo `container_overflow` /
    `panel_out_of_canvas` (error). Thêm `data-layout-allow-overflow` vào các div nền → hết. Không
    ảnh hưởng render.
11. **Timing demo dùng số ước lượng blueprint** (âm tiết ÷ 4.5 + đệm). Khi có file TTS thật,
    re-time lại toàn bộ `data-start` theo `ffprobe` từng file (không cần transcript word-level cho
    style này — 1 câu = 1 file, chỉ cần độ dài file).

### 6.1 Áp dụng cho style này (đọc trước)

- **Nền toàn khung = 1 `<video>` gameplay** đặt ở track dưới cùng, `object-fit: cover`, phủ hết
  `.root`, `data-start`/`data-duration` phủ toàn timeline, `muted`. KHÔNG animate nó. Nếu clip
  ngắn hơn video → loop bằng cách đặt nhiều instance nối tiếp (hoặc chọn clip đủ dài từ đầu).
- **Kiến trúc camera 2 lớp `#video-wrap` → `#cam` → `#cam-punch` KHÔNG dùng ở đây** (không có mặt
  diễn giả để Ken Burns / punch). Nền game tự động rồi.
- **Card bình luận = ảnh PNG screenshot** đặt trong 1 `<div class="card clip">` định vị `position:
  absolute; left:50%; top:~28%; transform:translateX(-50%); width:~84%`. Vào khung bằng `opacity`
  0→1 + `y` +24→0 (~0.2s, ease `power2.out`). Ra bằng `opacity` 1→0 nhanh. **Chỉ tween
  `opacity, x, y, scale`** — không tween `width/height/top/left` (luật allowlist bên dưới).
- **Sticker meme = PNG (đã có viền trắng sẵn trong file, hoặc thêm `filter: drop-shadow` 2 lớp để
  giả viền)**, `position:absolute`, pop vào bằng `scale` 0.6→1 + `opacity` 0→1 (~0.15s, ease
  `back.out(1.7)`), giữ, rồi `opacity`→0.
- **Cụm nút CTA**: 3 `<div>` nút xếp `flex-direction: column` (khai báo RÕ — xem mục chung), trượt
  vào từ phải bằng `x` +80→0 + `opacity`. Con trỏ 👆 lặp `y` 0↔−8 `sine.inOut` hoặc `scale`
  1↔0.92 để "nhấp".
- **TTS**: mỗi câu 1 `<audio>` riêng, `data-start` = giây câu đó bắt đầu, mỗi audio PHẢI có `id`
  riêng (lint `media_missing_id` — thiếu id → render ra SILENT, không báo lỗi rõ). Hoặc 1 file
  TTS liền mạch nếu user đã ghép sẵn.
- **Watermark**: 1 `<div>` chữ, `opacity:.35`, `position:absolute` giữa khung, z trên nền game,
  dưới card.
- **`hyperframes check` sẽ cảnh báo `sweep_static`** nếu card đứng yên nhiều giây — card ở đây đổi
  liên tục (2–3s/card) nên thường ổn; nếu 1 card giữ lâu, thêm 1 nhịp `scale` 1↔1.01 rất nhẹ hoặc
  cho nền game (vốn đang động) "gánh" phần motion. Nền video chạy liên tục thường đủ để không bị
  lint coi là composition tĩnh.
- **Contrast check**: chữ trắng trên card đen `#0D0D0D` → pass thoải mái. Chú ý chỗ card Facebook
  bán trong suốt: nếu nền game sáng (vùng đỏ neon) lọt qua nhiều, chữ xám nhạt có thể xuống dưới
  3:1 — tăng độ đục nền card (>=0.82) hoặc thêm 1 lớp `backdrop`-đen mờ sau card.

### 6.2 Kỹ thuật HyperFrames nền tảng (copy nguyên từ universal-lessons.md phần A)

**Kiến trúc camera — lồng 2 lớp trong `#video-wrap`** (chỉ dùng khi có talking-head — style này
KHÔNG có, giữ lại đây cho đầy đủ / phòng khi 1 biến thể chèn diễn giả):
```
#video-wrap (opacity toggle ẩn/hiện)
  └ #cam (Ken Burns liên tục, scale chậm, origin 50%/50%)
      └ #cam-punch (punch-in nhanh tại điểm nhấn)
          └ <video>
```
Tách 2 lớp để không bao giờ có 2 tween `scale` chồng nhau trên CÙNG 1 phần tử ở CÙNG 1 lúc.

**Luật allowlist GSAP — KHÔNG BAO GIỜ vi phạm** (lint `gsap_non_transform_motion`): chỉ tween
`opacity, x, y, scale, rotation, color, backgroundColor, borderRadius`. Tuyệt đối không tween
`width/height/top/left` để "thu nhỏ/PiP" — đây là pattern sai/lỗi thời.

**PiP hình tròn — video RIÊNG, 2 lớp độc lập, không morph** (không dùng ở style này, giữ để tham
khảo):
```html
<div id="pip-mask">  <!-- khung TRÒN cố định: width=height=border-radius:50%, KHÔNG BAO GIỜ animate kích thước/vị trí -->
  <div id="pip-cam">  <!-- 1 scale TĨNH duy nhất, không animate -->
    <video id="pip-video" src="..." muted playsinline data-start="0" data-duration="…" data-track-index="2"></video>
  </div>
</div>
```
`#video-wrap` và `#pip-mask` là 2 lớp ĐỘC LẬP, chuyển cảnh = crossfade opacity đơn giản (~0.4–0.5s,
ease `sine.inOut`/`power1`, KHÔNG dùng `back`/`power2` cho crossfade lớp).

**Công thức + quy trình hiệu chỉnh scale/transform-origin cho PiP — ĐO LẠI CHO MỖI VIDEO MỚI, không
hardcode** (không dùng ở style này):
1. Trích 1-2 khung hình đại diện lúc diễn giả nói bình thường (`ffmpeg -ss <t> -frames:v 1`).
2. Đo % chiều cao khung của **đỉnh tóc** và **đáy cằm**.
3. Cộng biên thở: trên đỉnh tóc trừ ~3–5%, dưới cằm cộng ~8–12% → khoảng hiển thị `[top%, bottom%]`.
4. Áp công thức (tổng quát theo tỉ lệ `W/H` thật của video nguồn):
   ```
   band = W / H;  band_start = 0.5 − band/2
   box_low = (top% − band_start) / band;  box_high = (bottom% − band_start) / band
   scale = 1 / (box_high − box_low)
   transform-origin(%) = box_low × scale / (scale − 1)
   ```
   Nếu `box_low` ra ÂM → KẸP về 0, origin thành `transform-origin: 50% 0%`.
5. Crop thử bằng ffmpeg và XEM LẠI BẰNG MẮT trước khi đưa vào code.
6. Số này KHÔNG copy sang video/project khác — lặp lại bước 1–5.

**Canh giữa nội dung trên PiP** (không dùng ở style này):
```css
.xxx-root { justify-content: center; padding: 200px <trái/phải> <bottom>px; }
```
`<bottom>` = khoảng cách từ đáy khung tới mép trên `#pip-mask` + biên thở ~40-60px.

**An toàn vùng trên cho Facebook Reels/TikTok:** không đặt nội dung nào cao hơn **200px** tính từ
mép trên khung (trên khung 1080×1920) — thanh tìm kiếm/icon UI của app che mất phần này. **Áp dụng
cho style này**: card bình luận top ~28% (≈540px) đã an toàn; cụm nút CTA và watermark cũng giữ
trong vùng 200–1720px. Placard hook canh giữa khung nên OK.

**Caption đáy KHÔNG chạy song song với card full-bleed đang hiện** — style này KHÔNG có lớp caption
riêng nên mục này không phát sinh; bản thân card bình luận đã là "chữ" trên màn hình.

**Ken Burns nhiều đoạn = 1 chuỗi LIÊN TỤC, dùng `tl.to()` không `tl.fromTo(scale:1→target)` lặp
lại** — `fromTo` ép scale nhảy về 1.0 đầu mỗi đoạn, giật ngược tại ranh giới. (Style này không Ken
Burns, nhưng nếu cho nền game 1 chút drift thì theo nguyên tắc này.)

**Mọi `.root` xếp nội dung theo chiều DỌC phải khai báo rõ `flex-direction: column`** — base class
`display:flex` mặc định là `row`. Quên khai báo ở `.cta-root` (3 nút LIKE/SUB/FOLLOW) → 3 nút xếp
NGANG dính liền. Lint KHÔNG bắt lỗi này — luôn snapshot khung đầu tiên của MỖI loại phần tử mới.

**Hiệu ứng camera chỉ hiển thị khi `#video-wrap` đang HIỆN** — không liên quan style này (không
video-wrap talking-head).

**Nếu style có stinger số** — style này KHÔNG có.

**Nếu style có karaoke word-highlight** — style này KHÔNG có (giữ nguyên tắc phòng khi thêm): bọc
theo TỪ (`<span class="w">từ</span>` có khoảng trắng THẬT giữa span), không bọc theo ký tự.

**Nhạc nền (BGM):** trước khi coi 1 bản build là "xong", tự hỏi đã có `<audio>` nhạc nền chưa. Với
style này BGM là bắt buộc (nhạc chạy liên tục toàn video). Thêm BGM cần hỏi ý user trước — không tự
ý chọn cách lấy nhạc (HeyGen cần đăng nhập, generate cục bộ cần API key / model nặng) — xem
`media-use/audio/references/bgm.md` mục Preflight.

**Trước khi render, luôn:** `npx hyperframes check` (0 lỗi) + snapshot vài khoảnh khắc chính (hook,
1 card mỗi platform, 1 sticker pop, outro CTA) rồi XEM BẰNG MẮT — lint sạch không đồng nghĩa bố cục
đúng.

---

## 7. Nguồn: ảnh bình luận / clip gameplay nền / sticker meme

Style này cần 3 loại nguồn — luôn kiểm tra kho chung `<kho-tai-nguyen>/` (manifest
`SOURCES.md`) TRƯỚC khi tự tạo hoặc báo thiếu.

### 7.1 Ảnh chụp bình luận

- **Nếu user đưa screenshot thật** → dùng thẳng, chỉ cắt cúp gọn (giữ avatar + tên + chữ + hàng
  Like/Reply/số). Che thông tin nhận dạng nếu user yêu cầu (làm mờ avatar/tên thật của người
  không liên quan).
- **Nếu chỉ có text** → dựng lại card cho giống khung từng app:
  - **Facebook** (dark): nền `#242526` bo góc ~18px, avatar tròn 40px, tên bold trắng, chữ
    `#E4E6EB`, hàng "Xh · Thích · Trả lời" xám `#B0B3B8`, số 👍 xanh `#2078F4` bo tròn. Reply lồng
    có đường kẻ dọc `#3E4042` bên trái + thụt lề.
  - **Instagram** (dark): nền `#000`/`#121212`, avatar tròn viền gradient (hoặc vàng), "@user ·
    1 ngày" xám, chữ trắng, không hiện nút.
  - **Threads** (dark): nền `#101010`, avatar tròn + nút `+` nhỏ, "@user  Xh giờ", chữ trắng, hàng
    icon ❤️(số) 💬(số) 🔁(số) ✈️, góc phải có ❤️ nhỏ + logo Threads (@).
  - Giữ **sai chính tả / viết tắt / emoji** y như user đưa — đó là "chất thật".
- Lưu bản dựng lại vào `<kho-tai-nguyen>/` (thư mục con `comment-cards/`, tạo nếu chưa có) + 1 dòng
  manifest, để video sau tái dùng khung.
- **KHÔNG** dựng bình luận mạo danh 1 người thật cụ thể / tổ chức thật với nội dung họ không nói.
  Bình luận phải do user cung cấp (họ chịu trách nhiệm nguồn) hoặc là nội dung chung chung không
  quy cho ai.

### 7.2 Clip gameplay nền

- Đọc `<kho-tai-nguyen>/SOURCES.md` → thư mục `broll/` xem có clip parkour/satisfying dọc 9:16 nào
  chưa. Nếu có, dùng lại.
- Thiếu → **báo user đang thiếu clip nền loại gì** (vd "Minecraft parkour shader RTX, dọc, ≥30s,
  không HUD/không watermark khác") và hỏi: user tự tải/gửi, hay cho phép đi tìm. Không tự động tải
  clip có bản quyền từ nguồn lạ.
- Khi có, lưu vào `<kho-tai-nguyen>/broll/` + 1 dòng manifest (nguồn, độ dài, ngày).

### 7.3 Sticker meme

- Đọc `<kho-tai-nguyen>/SOURCES.md` → thư mục `stickers/`. User đã bỏ vào đó ~65 **video meme
  green-screen** (.mp4): huh cat, Dwayne Johnson eyebrow, "Ew brother ew", Coffin Dance, GTA
  Mission Failed/Passed, Patrick Bateman sigma, "To Be Continued", Ronaldo SIUUU, Mutahar laughing,
  banana cat crying, hai mèo nói chuyện, "OHHHHH"... + vài PNG.
- Thiếu → đề xuất tên meme cụ thể cho từng câu chốt (bảng mục 3), user tự thêm. Lưu vào
  `stickers/` + manifest khi có.

**Dùng video meme green-screen (vòng build 2026-09-04):**
1. **Sample màu green trước** — mỗi clip 1 màu khác (`#00B949` huh cat → `#65FD00` OHHH →
   `#5BFD25` two-cats...). Lấy pixel 4 góc: `PIL im.getpixel((6,h//2))`... Vài clip KHÔNG phải
   green-screen mà nền đen (Mutahar, Ronaldo Siuu) — bỏ.
2. **Key + export webm alpha — DÙNG `colorkey` KHÔNG dùng `chromakey`** (bài học vòng 2):
   `chromakey` với blend >0.05 để lại **alpha bán trong suốt** trên toàn subject → meme mờ nhòe,
   lọt vào nền game rối, gần như vô hình. `colorkey` cho alpha CỨNG (subject đục hẳn):
   `ffmpeg -ss <t> -t 1.6 -i src.mp4 -vf "colorkey=<0xCOLOR>:0.26:0.04,despill=type=green:mix=0.35,
   scale=880:-2,format=yuva420p,colorchannelmixer=aa=1.0" -c:v libvpx-vp9 -pix_fmt yuva420p
   -b:v 0 -crf 30 -an out.webm` → `TAG:alpha_mode=1` (ffprobe vẫn báo `pix_fmt=yuv420p`).
3. **ffmpeg `overlay` KHÔNG composite được alpha của webm này để preview** — chỉ Chrome/HyperFrames
   render đúng. Đừng tin frame preview bằng ffmpeg; render 1 **test composition nhỏ** (3 meme /
   nền gradient sáng / `-q draft`, ~15s) trước khi render bản đầy đủ để chắc alpha OK.
4. Trong composition: `<video class="meme clip" muted playsinline src="assets/meme/X.webm"
   data-start data-duration data-layout-allow-overflow>` — **video LÀ clip** (không bọc div timed,
   lint cấm `<video data-start>` nằm trong element timed khác). CSS `.meme { max-width:820px;
   max-height:1040px; width:auto; height:auto; left:50%; top:50% }`, GSAP tween
   `xPercent:-50,yPercent:-50,scale,rotation` (không set transform ở CSS).
5. **Tiếng meme**: tách riêng `ffmpeg -i src.mp4 -vn -af "loudnorm=I=-15:TP=-1.5" out.mp3` → thêm
   `<audio data-start=<meme_start+0.02> data-duration=1.4 data-volume=0.8>`. Meme KHÔNG có tiếng
   (Dwayne eyebrow) hoặc quá nhỏ (Michael Rosen) → bỏ audio, chỉ hình.
6. Còn spill xanh mờ ở viền → tăng `colorkey` similarity (0.26→0.32) hoặc `despill mix`; chấp nhận
   halo nhẹ cho meme nhanh 1.5s.
7. **Đừng lặp meme + ĐỪNG tự chế "thẻ chữ SFX".** Feedback vòng 2–3: (a) lặp 1 meme 2–3 lần =
   chán → mỗi beat 1 meme UNIQUE; (b) **KHÔNG dựng thẻ chữ/emoji tự làm cho SFX** — user chỉ muốn
   *nghe* SFX, không thấy card lạ chen vào. Cách đúng: 1 số transition có **meme green-screen**
   (có hình, phát TRỌN), số còn lại **chỉ có SFX** (audio-only, KHÔNG thêm phần tử hình nào —
   ảnh card N cắt thẳng sang card N+1, tiếng SFX ngân qua chỗ cắt).
   - SFX: `<kho-tai-nguyen>/sound-effects/` có giọng meme Việt ("Ảo thật đấy", "10 điểm", "Nà ní",
     "Hảo hán", "Ối giồi ôi", "Wow", "Pức", "Hù hu hù hu"...) + SFX chuẩn (swoosh, boing...).
   - **SFX phải có KHOẢNG RIÊNG — KHÔNG đè giọng đọc** (feedback vòng 4). Beat SFX cộng thời gian:
     card kết thúc → SFX chạy trong gap = `sfx_dur + 0.1s` (KHÔNG có VO trong gap) → card sau +
     VO mới bắt đầu. `data-start(sfx)` ≈ `card_end − 0.15` để đấm vào cú cắt; đuôi ngân trong gap.
     SFX dài lặp lại ("nà ní nà ní", "wow wow") → cắt còn 1 lần (~1.6s, `afade` 0.18s).
   - Meme green-screen cũng vậy: meme beat KHÔNG có VO chạy cùng — VO card sau bắt đầu SAU khi
     meme kết thúc. Tiếng gốc của meme (`meme/aud/*.mp3`) phát trong lúc meme hiện, `data-volume 0.8`.
   - Kết quả: video DÀI hơn (vòng 4: 92s). Clip nền 83s → **loop bằng `xfade`** (`[a]trim 0:82.7;
     [b]trim 0:12; xfade=fade:duration=0.6:offset=82.1` → dài tùy ý). Seam có 1 nháy mờ 0.6s, chấp nhận.
   - ⚠️ SFX + meme lấy từ compilation TikTok/green-screen → bản quyền không rõ, chỉ video cá nhân.
8. **Vài clip green-screen KHÔNG key được** (nền đen không phải xanh): Mutahar laughing, Ronaldo
   Siuu (bản không "-Green-Screen"), GTA Mission Failed/Wasted (overlay đen/xám). Sample góc trước,
   thấy `#000000` thì bỏ, đừng cố key.
9. **Meme green-screen: subject lệch tâm + nhỏ → PHẢI crop từng cái** (feedback vòng 3). Quy trình:
   trích 1 frame lúc subject rõ nhất → detect bbox vùng KHÔNG-xanh (python PIL, `g>90 and
   g>r*1.15 and g>b*1.15` = green) → `crop=W:H:X:Y` (chẵn, +5% biên) TRƯỚC `colorkey` trong
   filter chain → `scale=860:-2`. `.meme max-width 940`. Auto-detect fail (spill/noise) → set crop
   tay. Meme phát **TRỌN đoạn punchy** (2.5–4s tùy meme, "Ew brother ew" full 4s), KHÔNG cắt 1.4s.
10. **Fit độ dài**: chỉ meme beat cộng thời gian (SFX-only cộng 0). Video ≤ độ dài clip nền. Vòng 3:
    7 meme × ~3s + 8 SFX-only + VO(+28%) + card pad 0.3 → 82s (clip nền 83.27s). Nếu tràn: bớt meme
    hoặc rút pad, đừng cắt meme giữa chừng.

Nếu user không muốn dùng screenshot thật / meme (nội dung nhạy cảm, sợ dính người thật) → có thể
làm bản "text card thuần" (chỉ nền đen + chữ trắng, không giả khung app, không avatar) + không
sticker — vẫn giữ được nhịp TTS + nền gameplay, chỉ mất phần "chất mạng".

---

*Nguồn duy nhất của phong cách này: 1 video mẫu (`2026-09-03 21.28.mp4`, 28.33s, 1080×1920 @30fps)
đo đạc trực tiếp bằng ffprobe/ffmpeg (scene score ngưỡng 0.1–0.3, silencedetect, volumedetect,
ebur128, lấy mẫu pixel) + faster-whisper small (transcript word-level) + đọc 25+ khung hình. Khi có
thêm video mẫu cùng kênh/phong cách, cập nhật lại bảng ở mục 1 thay vì tạo skill mới.*

*Lịch sử: tạo 2026-09-03 qua skill trích phong cách. Vòng 1 (cùng ngày): chạy thử blueprint trên
nội dung demo bịa ("đi làm vì đam mê") + build bản demo HyperFrames →
`<thu-muc-du-an>\hyperframes\renders\short-comments-over-gameplay-demo.mp4` 35s, CÓ tiếng: 8 câu VO `edge-tts`
(vi-VN-NamMinhNeural +18%) + nhạc nền Pixabay ("Phonk Background" — SyncLabMusic). Nền vẫn là
corridor CSS giả, sticker vẫn là emoji, screenshot vẫn dựng bằng HTML (chưa có clip parkour thật +
meme PNG thật + ảnh chụp thật). Bài học build ghi ở mục 6.3 (10 điểm).*

