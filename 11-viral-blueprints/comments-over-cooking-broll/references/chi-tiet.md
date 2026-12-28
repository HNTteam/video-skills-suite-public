
# Edit Style — "bình luận trên nền nấu ăn" (bình luận Facebook trên nền nấu ăn, mở đầu chat Zalo thật)

> Nguồn: đo đạc trực tiếp trên 1 video mẫu (`Tư duy ngang ngược thật đáng sợ🐧 #viral #fyp #threads.mp4`,
> 61.06s, 360×640 @30fps — bản tải về độ phân giải thấp, gốc chắc chắn cao hơn). Phân tích bằng
> `ffprobe`/`ffmpeg` (scene-detect ngưỡng 0.15, silencedetect, volumedetect, ebur128) +
> `faster-whisper small` (transcript) + đọc trực tiếp ~35 khung hình tại mọi mốc đổi cảnh. Coi đây
> là **nguồn sự thật duy nhất** về phong cách này — chưa build lần nào bằng skill này, mục 6 "chỗ
> khác" ở dưới là suy luận từ `short-comments-over-gameplay`/`long-comments-over-gameplay` + đo đạc,
> cập nhật sau lần build/blueprint thật đầu tiên.
>
> **Quan hệ với các skill họ hàng:** cùng công thức nền tảng "card mạng xã hội + nền filler chạy
> liên tục + giọng đọc từng câu khớp đúng chữ trên card" như `short-comments-over-gameplay` (bình luận
> đa nền tảng trên gameplay) và `long-comments-over-gameplay` (đọc confession dài trên
> Subway Surfers). Đọc mục 6 của `short-comments-over-gameplay` trước cho kỹ thuật HyperFrames nền tảng
> — phần dưới chỉ ghi CHỖ KHÁC của phong cách "bình luận trên nền nấu ăn".

---

## 1. Style DNA (đo từ video mẫu 61s)

### Cấu trúc tổng thể

| Phần | Thời gian (mẫu) | Tỉ trọng | Đặc điểm |
|---|---|---|---|
| **Hook — chat Zalo thật lộ dần** | 0.0–~20.8s | ~34% | 1 CHUỖI ẢNH CHỤP ZALO THẬT (không dựng lại UI) — mỗi nhịp thay bằng 1 ảnh chụp DÀI HƠN của cùng 1 cuộc trò chuyện (chụp lại màn hình sau khi có thêm tin nhắn), neo mép trên cố định, các bubble cũ vẫn giữ nguyên vị trí, bubble mới lộ thêm ở dưới. Giọng đọc từng bubble đúng lúc nó "mới" xuất hiện. |
| **Meme facecam chèn giữa** | ~13–14s | ~2% | 1 clip MEME video người thật nói/react, đã tách nền (viền trắng phát sáng quanh người, kiểu rotoscope/matte cắt gọn — KHÔNG phải green-screen key phẳng), đặt góc dưới-trái, đè lên cả nền lẫn card chat phía trên. Đây là 1 asset meme có sẵn (loại "reaction facecam"), không phải footage tự quay của editor. |
| **Sticker chữ chế** | ~14–17s | ~3% | 1 sticker tự dựng: hình chó đội mũ xà lách + chữ bo tròn "oách xà lách" (chơi chữ ăn theo câu bình luận đầu) — không phải video green-screen, giống nhóm sticker chữ/graphic tự chế. |
| **Thân bài — chuỗi bình luận Facebook thật** | ~20.8–60s | ~63% | Mỗi bình luận = 1 ẢNH CHỤP THẬT card bình luận Facebook (avatar tròn, tên bold, "· N ngày" xám cùng dòng, text đen, hàng dưới "Trả lời" + emoji-reaction + số + nút 👍/👎). Reply lồng bên dưới = card thứ 2 chồng lệch, đè nhẹ góc lên card trước, tên người được reply tô xanh dương đầu dòng. 1 nhịp dùng emoji rời (🤣🤣🤣) làm "sticker chữ" thay hẳn cho card, không bọc khung. |
| **Kết** | ~60–61s | ~2% | Không có outro CTA rõ ràng trong đoạn mẫu (mẫu bị cắt ở 61s) — giọng đọc buông câu cảm thán ngắn ("Ôi chời ơi") rồi hết. |

- **~40 lần đổi thẻ/cảnh trong 61s** (scene-detect 0.15) — mật độ cao, mỗi thẻ giữ trung bình ~1.5s,
  nhưng KHÔNG đều: card bình luận dài (nhiều dòng) giữ lâu hơn card ngắn, đúng nguyên tắc
  `hold(card) = dur_VO(câu) + đệm`.
- Nền b-roll nấu ăn **chạy liên tục, không cắt theo nhịp card** — độc lập hoàn toàn với nội dung
  đang đọc, chỉ đóng vai trò filler giữ mắt (giống vai trò gameplay ở short-comments-over-gameplay).

### Nền filler — b-roll nấu ăn (khác biệt lớn nhất so với 2 skill họ hàng)

- Cảnh quay cận, kiểu ASMR: chiên cá/gà xù bột, rót sinh tố xoài, thái cà rốt/khoai tây, ninh nước
  sốt, tay người thao tác liên tục trong khung. Có watermark mờ của kênh nấu ăn gốc ("Lá Rau Muống")
  lẫn trong footage mượn — **không phải watermark của editor**, không cố ý, để nguyên khi mượn clip
  dạng này (không che, không phải lo xoá).
- Tông màu ấm, ánh sáng tự nhiên/đèn vàng, khăn trải bàn caro xanh-trắng lặp lại nhiều cảnh — có vẻ
  cùng 1 nguồn video dài được cắt thành nhiều đoạn ngắn nối tiếp (không phải nhiều video khác nhau).
- **Không liên quan nội dung bình luận** — đây là điểm khác short-comments-over-gameplay/long-comments-over-gameplay (nơi
  nền cũng chỉ là filler nhưng ít nhất cùng "vibe" brainrot/gameplay); ở đây nền THẬM CHÍ khác hẳn
  chủ đề (nấu ăn vs. drama công sở/chấm công) — xác nhận: **nền filler không cần khớp ngữ cảnh nội
  dung, chỉ cần đủ hấp dẫn thị giác (ASMR, chuyển động tay, màu sắc bắt mắt) để giữ chân người xem**.

### Hook — chat Zalo thật, kỹ thuật "lộ dần bằng ảnh dài hơn"

- **KHÔNG dựng lại UI Messenger/Zalo bằng HTML/CSS** — đây là ẢNH CHỤP MÀN HÌNH ZALO THẬT. Nhận
  diện: avatar tròn viền màu, tên người gửi màu cam/nâu phía trên bubble nhận (trái), bubble gửi
  (phải) nền xanh nhạt, bubble nhận nền trắng, giờ nhắn xám nhỏ dưới mỗi bubble, link chức năng
  thật của app ("Đặt nhắc hẹn", "Ghim tin nhắn") — những chi tiết này chỉ có trong screenshot thật,
  không đáng để dựng lại thủ công.
- **Cơ chế lộ dần**: mỗi nhịp thay bằng 1 ảnh chụp MỚI, DÀI HƠN ảnh trước (người dùng chụp lại màn
  hình sau khi cuộc trò chuyện có thêm tin nhắn) — không phải 1 ảnh cố định + mask cuộn/wipe như kỹ
  thuật `revealTo()`/`.cov` đã dùng ở condau-hot/nhattien-hot. Khung nhìn neo ở MÉP TRÊN (tin nhắn
  cũ giữ đúng vị trí trên màn hình), card cao dần xuống dưới khi ảnh mới dài hơn được thế vào.
  → Kỹ thuật dựng: `<div class="win" style="overflow:hidden">` với `height` tăng dần theo từng ảnh
  (hoặc đơn giản hơn: đổi `src` của `<img>` sang ảnh dài hơn tại mỗi mốc VO, để card tự cao theo,
  KHÔNG cần GSAP mask/wipe vì đây là đổi ảnh thật, không phải lộ 1 ảnh có sẵn).
- 1 bubble có đính kèm ảnh/video thật trong khung chat (badge "HD" góc trên, icon ❤️ dưới) — giữ
  nguyên như 1 phần của screenshot, không tách riêng thành sticker.

### Meme facecam (người thật nói/react)

- 1 clip có sẵn (không phải quay riêng): người thật, áo trắng, đeo kính, đang nói + ra dấu tay,
  **tách nền bằng viền trắng phát sáng bao quanh** (khác hẳn phong cách khung viền trắng cứng
  `.framed` hay dùng — đây là 1 dạng "glow cutout", nhìn như rotoscope/matte mềm) — meme dạng
  facecam-reaction, dùng để "diễn hộ" phản ứng của người xem trước tình huống trong chat.
- Đặt góc dưới-trái, kích thước vừa (không che hết khung), đè lên cả nền lẫn card chat đang hiện
  phía trên — đây là **layer riêng, KHÔNG thay thế card**, 2 lớp cùng hiện song song.
- Khi build: tìm/tự tạo 1 kho nhỏ clip "facecam reaction" dạng này (tách nền glow-cutout, không
  cần đúng người, chỉ cần đúng "vibe" đang nói/react) — khác hẳn kho `keyed-webm` hiện có (vốn toàn
  meme hoạt hình/con vật), cần nguồn mới nếu muốn build đúng phong cách này.

### Card bình luận Facebook thật

| | Giá trị |
|---|---|
| Nguồn | ẢNH CHỤP THẬT bình luận Facebook — giữ nguyên avatar/tên/emoji-reaction/số like thật, không tự chế |
| Bo góc | Lớn (~24–28px), không xoay/nghiêng (`rotate: 0`) — khác hẳn thói quen `rotate(-1..-3deg)` hay dùng ở kênh của bạn |
| Nền card | Trắng đục, không viền cứng, có shadow nhẹ |
| Hàng dưới card | "Trả lời" (gray) + emoji-reaction + số + 👍 + 👎 — 2 nút thumbs up/down cùng lúc là đặc trưng giao diện bình luận Facebook của trang/nhóm này |
| Reply lồng | Card thứ 2 chồng lệch xuống dưới, đè nhẹ góc trên vào card cha, tên người được reply tô **xanh dương** đầu dòng bình luận |
| Vị trí | KHÔNG cố định 1 tọa độ — trôi lên/xuống tùy đoạn nền bên dưới đẹp nhất tại thời điểm đó |
| Sticker chữ rời | Có 1 nhịp dùng thẳng 3 emoji 🤣🤣🤣 cỡ lớn thay cho card, không bọc khung/bo góc |

### Chữ

- Card chat Zalo + card bình luận Facebook: **giữ nguyên font hệ thống của app gốc** (ảnh chụp thật,
  không gõ lại).
- Sticker "oách xà lách": chữ bo tròn đậm, có viền, kiểu placard/sticker chế — khác font trong ảnh
  chụp.
- Không có phụ đề karaoke, không có băng chữ đáy riêng.

### Âm thanh

- **Loudness rất cao và nén chặt**: −10.3 LUFS integrated, **LRA chỉ 3.8 LU** — to và "phẳng" hơn
  nhiều so với mốc ~−14 LUFS đang dùng ở kênh của bạn. Đây là kiểu mix "loud & flat" đặc
  trưng TikTok để tối đa cảm giác to trên loa điện thoại — **không nên copy nguyên mốc này** nếu
  định đăng đa nền tảng (YouTube/Facebook thường phạt loudness quá cao), giữ ~−14 LUFS vẫn an toàn
  hơn.
- **Gần như không có khoảng lặng thật** (silencedetect ngưỡng −30dB/0.2s: chỉ bắt đúng 1 khoảng
  0.37s ở cuối video) — kể cả trong khoảng nghỉ giữa 2 câu VO, `volumedetect` vẫn đo mean −14dB/
  max −1.7dB (gần bằng mức trung bình cả video) → **có 1 lớp nhạc nền/âm ASMR bếp chạy liên tục
  dưới giọng đọc, không tắt hẳn bao giờ**, khác hẳn kiểu "chỉ nhạc khi không có VO" ở vài kênh khác.
- **Giọng đọc**: 1 giọng nữ xuyên suốt toàn video (không đổi vai theo người nói trong chat/bình
  luận) — khác nguyên tắc "nam/nữ đúng vai" đang áp dụng ở kênh của bạn. Tốc độ đọc nhanh, khớp
  đúng 1-1 với chữ trên từng card (xác nhận qua transcript, không thêm/bớt chữ).
- **SFX**: không phát hiện SFX rời rõ rệt ngoài nhạc nền/âm bếp — không có tiếng "swoosh"/"pop" khi
  đổi card như các skill họ hàng.

### Chuyển động / camera

- Card: **hard-cut khi đổi, không fade/slide** — xuất hiện/biến mất tức thì.
- Card KHÔNG có hiệu ứng pop-in rõ rệt (không thấy scale/opacity tween như các skill khác — cần
  quan sát thêm ở video mẫu khác để xác nhận, độ phân giải thấp làm khó thấy chuyển động 1–2 frame
  đầu).
- Nền: camera cầm tay quay cận cảnh nấu ăn, chuyển động tự nhiên của người nấu — không zoom/pan
  nhân tạo thêm.
- Facecam meme: chuyển động tự nhiên của người trong clip gốc (nói, ra dấu tay), không chỉnh sửa.

### Signature moves (nhận diện phong cách)

1. **Mở đầu bằng chat Zalo thật lộ dần theo kiểu "ảnh dài hơn mỗi nhịp"** — không phải screenshot
   tĩnh, không phải dựng lại UI, không phải mask/wipe — đây là chuỗi ảnh chụp thật NHIỀU LẦN của
   cùng 1 hội thoại.
2. **Chèn 1 meme facecam người thật nói/react**, tách nền glow-cutout, đặt góc dưới-trái, đè lên
   layer chat/bình luận đang hiện — vai trò như 1 "MC ảo" bình luận hộ khán giả.
3. **Nền filler HOÀN TOÀN khác chủ đề** (nấu ăn ASMR) so với nội dung bình luận (drama công sở) —
   filler chỉ cần đẹp mắt, không cần khớp ngữ cảnh.
4. **Thân bài = chuỗi ảnh chụp bình luận Facebook thật**, có cả nút 👍/👎, reply lồng chồng lệch.
5. **Mix âm thanh rất to/nén chặt** (−10 LUFS, LRA thấp), nhạc/âm nền không bao giờ tắt hẳn dưới VO.
6. **Không có watermark thương hiệu riêng** của editor trong video mẫu (chỉ lẫn watermark mượn của
   nguồn b-roll) — nếu build cho kênh riêng thì NÊN thêm watermark, đây không phải điểm đặc trưng
   cố tình bỏ qua mà có thể do video mẫu chưa tối ưu.

---

## 2. Input cần có

1. **1 (hoặc vài) ảnh chụp Zalo/Messenger thật** ghi lại 1 hội thoại có kịch tính/drama, LÝ TƯỞNG
   là NHIỀU BẢN chụp ở các mốc khác nhau (càng về sau càng dài, càng nhiều tin nhắn) để tái hiện
   đúng kỹ thuật "lộ dần" — nếu user chỉ có 1 ảnh chụp đầy đủ, skill sẽ tự crop thành nhiều "lát"
   ngắn dần từ trên xuống để giả lập hiệu ứng tương tự (không lý tưởng bằng ảnh thật nhiều lần chụp
   nhưng chấp nhận được).
2. **Chuỗi ảnh chụp bình luận Facebook thật** (bắt buộc — không tự bịa nội dung), giữ nguyên avatar/
   tên/số like/emoji-reaction. Đánh dấu rõ bình luận nào có reply lồng bên dưới.
3. **1 clip b-roll filler** (nấu ăn/pha đồ uống ASMR hoặc bất kỳ thể loại cận cảnh bắt mắt nào khác
   user muốn) — không cần khớp chủ đề nội dung, chỉ cần quay đẹp/hấp dẫn thị giác. Nếu user không
   có sẵn, hỏi rõ thể loại filler muốn dùng (ẩm thực, thiên nhiên, DIY, satisfying...).
4. (Tùy chọn) **1 clip meme facecam** người nói/react đã tách nền glow-cutout — nếu chưa có, báo
   user đây là loại asset kênh của bạn chưa có sẵn trong kho, cần tìm/tự dựng riêng.
5. **Giọng đọc** — mặc định 1 giọng nữ xuyên suốt (`vi-VN-HoaiMyNeural`), KHÁC nguyên tắc đổi vai
   nam/nữ theo người nói đang dùng ở kênh của bạn — hỏi user có muốn giữ đúng 1 giọng theo mẫu,
   hay áp nguyên tắc đổi vai quen thuộc của kênh (linh hoạt theo yêu cầu, không mặc định cứng).

Nếu thiếu (1) hoặc (2) → hỏi lại. Nội dung PHẢI do user cung cấp/có nguồn thật — không tự bịa
hội thoại hay bình luận.

**Cảnh báo nội dung**: bình luận Facebook thật có thể chứa tên/avatar thật của người dùng mạng —
nếu nội dung nhắm quấy rối 1 cá nhân cụ thể ngoài phạm vi "viral công khai" → dừng, hỏi lại user.

---

## 3. Thuật toán build/blueprint (map input → timeline)

1. **Hook Zalo**: xếp các ảnh chụp theo thứ tự dài dần, mỗi ảnh giữ đúng bằng thời lượng VO đọc
   (các) bubble MỚI xuất hiện trong ảnh đó + đệm ~0.3s. Neo mép trên cố định (`top` không đổi giữa
   các nhịp), chiều cao card tăng theo ảnh.
2. **Meme facecam** (nếu có asset): chèn 1 lần ở khoảng 20–30% thời lượng hook, đặt góc dưới-trái,
   size vừa phải (không che quá 40% chiều ngang khung), giữ tới hết đoạn hook hoặc tới khi bắt đầu
   thân bài bình luận.
3. **Thân bài — mỗi bình luận = 1 card**: `hold(card) = dur_VO(câu) + đệm`, đổi card = hard-cut.
   Reply lồng → card thứ 2 chồng lệch xuống dưới card cha (~60–70% chiều cao card cha), giữ cả 2
   card hiện cùng lúc.
   Bình luận nào là "câu chốt" → thay bằng emoji rời cỡ lớn thay cho card (không bắt buộc, tuỳ độ
   hài của câu).
4. **Nền filler**: chạy liên tục suốt video, không cắt/khớp theo nhịp card — nối nhiều đoạn cùng
   1 clip nguồn (hoặc nhiều clip cùng thể loại) bằng `concat`, không cần đồng bộ nội dung.
5. **Nhạc/âm nền**: 1 track chạy liên tục dưới VO, không tắt hẳn — mức mix gợi ý ~−14 LUFS tổng
   (thấp hơn mẫu gốc −10.3 LUFS để an toàn đa nền tảng, vẫn giữ cảm giác "đầy" nhờ track không tắt).
6. **Watermark**: THÊM watermark thương hiệu riêng (video mẫu không có) — dùng đúng block Lissajous
   `@d.v.threads` đã có sẵn nếu build cho kênh của bạn.
7. **KHÔNG chèn**: phụ đề karaoke, băng chữ đáy, hiệu ứng chuyển cảnh cầu kỳ (video mẫu toàn hard-
   cut), Ken Burns/zoom nhân tạo lên b-roll.

---

## 4. Output

Mặc định **xuất BLUEPRINT văn bản** (giống `short-comments-over-gameplay`/`long-comments-over-gameplay`)
để user tự dựng CapCut hoặc quyết định có build bằng HyperFrames hay không — KHÁC skill dựng riêng của kênh (vốn build thẳng ra video vì đã có đầy đủ kho asset/pipeline cho kênh). Lý do: phong
cách này cần 2 loại asset kênh CHƯA có sẵn (b-roll filler phi-gameplay, meme facecam glow-cutout) —
nên hỏi rõ user trước khi build thật, tránh giả định sai nguồn.

Nếu user xác nhận muốn BUILD thật bằng HyperFrames (đã có đủ asset) → áp dụng kỹ thuật nền tảng ở
mục 6 của `short-comments-over-gameplay`, thêm các điểm khác ở mục 6 dưới đây.

Blueprint gồm 6 phần theo đúng khuôn A–F của `short-comments-over-gameplay` mục 4 (timeline chi tiết,
danh sách cut, nguồn cần chuẩn bị, VO script, gợi ý nhạc/màu, checklist QC).

---

## 5. Checklist QC

```
[ ] 1. Hook = ẢNH CHỤP ZALO THẬT lộ dần bằng cách thay ảnh dài hơn, KHÔNG dựng lại UI bằng HTML/CSS.
[ ] 2. Card bình luận thân bài = ẢNH CHỤP FACEBOOK THẬT, giữ nguyên avatar/tên/số like/emoji.
[ ] 3. Reply lồng = card thứ 2 chồng lệch xuống dưới, KHÔNG tách thành card riêng đứng cạnh.
[ ] 4. Nền filler chạy liên tục, KHÔNG cần khớp chủ đề nội dung, chỉ cần đẹp mắt/hấp dẫn thị giác.
[ ] 5. Nếu có meme facecam: đặt góc dưới-trái, KHÔNG che quá 40% khung, hiện song song với card.
[ ] 6. hold(card) ≥ dur_VO(câu) — card không đổi trước khi giọng đọc xong.
[ ] 7. Đổi card = hard-cut, KHÔNG fade/slide/hiệu ứng chuyển cầu kỳ.
[ ] 8. Nhạc/âm nền chạy liên tục dưới VO, không tắt hẳn — mix ~−14 LUFS (không copy nguyên −10.3
       LUFS của mẫu gốc).
[ ] 9. CÓ watermark thương hiệu riêng (mẫu gốc không có — đây là điểm nên bổ sung khi build thật).
[ ] 10. Nội dung chat/bình luận do user cung cấp/có nguồn thật; đã check không quấy rối cá nhân cụ
        thể ngoài phạm vi viral công khai.
```

---

## 6. Kỹ thuật HyperFrames (nếu build thật)

Dùng CHUNG nền tảng với `short-comments-over-gameplay` mục 6 (đọc trước) — `<video>` nền toàn khung,
`<audio>` VO/BGM với `data-volume`/`data-start`, card = `<div class="card clip"><img></div>`,
`edge-tts` tiếng Việt.

**Chỗ KHÁC cho style này:**
- Hook Zalo: KHÔNG dùng kỹ thuật `.cov`/mask wipe (đó là mô phỏng 1 ảnh lộ dần) — ở đây user cung
  cấp NHIỀU ảnh thật khác độ dài, chỉ cần đổi `src` của `<img>` tại mỗi mốc `data-start`, để
  `.win{overflow:hidden}` tự set `height` theo ảnh mới (hoặc bỏ hẳn `overflow:hidden` nếu muốn card
  cao tự do theo từng ảnh, miễn không tràn khung 1920px — kiểm bằng snapshot).
- Card bình luận: `border-radius` lớn (~24-28px), **KHÔNG `rotate()`** (khác thói quen nghiêng nhẹ
  card ở kênh của bạn) — giữ đúng cảm giác "chụp màn hình phẳng" của mẫu gốc.
- Reply lồng: đặt card con `top` = card cha `top` + ~60-70% chiều cao card cha (native height ×
  width tỉ lệ), để lộ phần trên card cha làm nền, giống hiệu ứng "thẻ Post-it chồng nhau".
- Meme facecam: nếu asset là video có nền glow-cutout thật (alpha), dùng `<video class="meme clip">`
  bình thường; nếu là video KHÔNG alpha (nền trắng/đen đục), áp dụng bài học đã có ở
  skill dựng riêng của kênh mục 6 lịch sử (huongnoi-hot): bake viền/nền bằng `ffmpeg pad` hoặc
  chuyển hẳn sang ảnh tĩnh `.framed` nếu `<video>` render sai — LUÔN verify bằng render thật
  (`-q draft`) + trích frame ffmpeg, đừng chỉ tin `hyperframes snapshot` preview (đã có tiền lệ
  snapshot preview hiển thị sai y hệt lỗi thật ở thaygiaobay-hot, 2026-09-22).
- Nhạc nền: chọn track KHÔNG tắt hẳn dưới VO (`data-volume` đủ cao để nghe rõ ngay cả lúc có giọng
  đọc, khác hẳn mức duck sâu ở các video khác) — nhưng vẫn áp `loudnorm`/mix tổng về ~−14 LUFS thay
  vì để tự nhiên chạy tới −10 LUFS như mẫu gốc.

---

## 7. Nguồn

- **Chat Zalo**: user tự chụp/cung cấp — không có kho mẫu sẵn.
- **Bình luận Facebook**: user tự chụp/cung cấp — không có kho mẫu sẵn.
- **B-roll filler phi-gameplay** (nấu ăn/ASMR...): CHƯA có trong `<kho-tai-nguyen>/broll/` (hiện chỉ
  có vài clip stickman tối dùng cho `long-comments-over-gameplay`) — cần user cung cấp hoặc tìm
  nguồn no-copyright riêng theo thể loại mong muốn.
- **Meme facecam glow-cutout**: CHƯA có trong kho `keyed-webm/` (kho hiện tại toàn meme hoạt hình/
  con vật) — cần tìm/tự dựng nguồn riêng nếu muốn build đúng phong cách này.
- **Nhạc**: có thể dùng lại `<kho-tai-nguyen>/music/` (ưu tiên track KHÔNG phải Kevin MacLeod — xem
  lệnh cấm tuyệt đối đã ghi trong skill dựng riêng của kênh mục 6).

---

*Nguồn duy nhất: 1 video mẫu (`Tư duy ngang ngược thật đáng sợ🐧 #viral #fyp #threads.mp4`, 61.06s,
360×640 @30fps — bản tải về độ phân giải thấp) — ffprobe/ffmpeg (scene-detect 0.15, silencedetect,
volumedetect, ebur128) + faster-whisper small + đọc trực tiếp ~35 khung hình. 3 điểm đã được user
xác nhận/sửa trực tiếp sau bản phân tích đầu: (1) hook là ẢNH CHỤP ZALO THẬT lộ dần, không phải
dựng lại UI; (2) facecam ~13s là 1 MEME có sẵn, không phải cameo thật của editor; (3) card thân bài
là ẢNH CHỤP BÌNH LUẬN FACEBOOK THẬT, không phải YouTube. Chưa build/lên blueprint lần nào bằng
skill này — mục 3/4/6 là suy luận từ `short-comments-over-gameplay`/`long-comments-over-gameplay` +
đo đạc, cập nhật sau lần dùng thật đầu tiên.*

*Lịch sử: tạo 2026-09-22 qua phân tích trực tiếp 1 video user gửi (không qua skill trích phong cách,
tạo thủ công theo đúng khuôn mẫu của skill đó). Chưa có lần build/blueprint thật nào — phần "chỗ
khác" ở mục 6 sẽ cập nhật sau lần dùng đầu tiên.*

