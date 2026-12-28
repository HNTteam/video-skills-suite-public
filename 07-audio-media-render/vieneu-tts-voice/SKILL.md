---
name: vieneu-tts-voice
description: >-
  Tạo giọng đọc Voiceover Tiếng Việt tự nhiên 48kHz (trộn Việt-Anh mượt) và clone giọng nói
  tức thì từ mẫu 3–8 giây hoàn toàn offline trên CPU/GPU bằng VieNeu-TTS v3 Turbo
  (pnnbao97/VieNeu-TTS). Dùng ở Công đoạn 3 (03-audio-voice) khi đầu vào Chế độ B chỉ có
  Script mà thiếu Voiceover, hoặc khi cần nhân bản giọng chủ kênh từ studio-library/voices/.
---

# Bộ phận Tạo Giọng Đọc & Clone Giọng Tiếng Việt: VieNeu-TTS

Repo gốc: https://github.com/pnnbao97/VieNeu-TTS *(hỗ trợ cả bản offline mã nguồn mở **v3 Turbo 48kHz** và bản API/MCP **v4** tại https://docs.vieneu.io)*.

## 1. Khi nào kích hoạt skill này
- Dự án ở **Chế độ B (`creative-from-partial`)**: khách chỉ đưa **Script** (hoặc Script + Video mẫu) mà **thiếu file Voiceover** trong `00-intake/voiceover/`.
- Cần tạo nhanh bản nháp giọng đọc tiếng Việt 48kHz cho **Demo v1** trước khi thu thật, hoặc tạo giọng đọc hoàn chỉnh cho kênh faceless / Editorial Mascot.
- Cần **clone giọng chủ kênh** từ 1 đoạn mẫu sạch 3–8 giây lưu sẵn trong `studio-library/voices/`.

## 2. Cài đặt nhanh (chỉ làm 1 lần trên máy)
- **Chạy CPU thuần (nhẹ, không cần PyTorch, ~2× real-time qua ONNX Runtime):**
  ```bash
  pip install vieneu
  ```
- **Chạy GPU NVIDIA CUDA (nhanh gấp ~25×, hỗ trợ batch & streaming):**
  ```bash
  pip install torch==2.8.0 torchaudio==2.8.0 --index-url https://download.pytorch.org/whl/cu128
  pip install "transformers==4.57.6"
  pip install vieneu
  ```

## 3. MỘT LỆNH CHO MỌI VIỆC GIỌNG — `scripts/voice.py` (`npm run voice -- …`)
Từ bản 4.6.0 mọi việc đọc giọng đi qua **một lệnh, một file cấu hình**; từ 4.8.0 lệnh tự chọn bộ đọc (VieNeu / VoiceStudio) theo ngữ cảnh. Các lệnh cũ ở mục 3a, 3b, 3d vẫn chạy (lối tắt `voice.py duo …`, `voice.py clone …`) để dự án cũ và giọng đã duyệt không đổi.
```bash
npm run voice -- check --script kich-ban.txt --config voice.json            # kiểm thẻ + vùng giọng + in kế hoạch bộ đọc, không đọc
npm run voice -- run   --script kich-ban.txt --config voice.json --out projects/<du-an>/03-audio-voice/voice.wav
npm run voice -- tags [--md]                                                  # bảng thẻ (--md: ghi TAGS_VI.md)
npm run voice -- mix --config voice.json                                      # đo trộn VieNeu/VoiceStudio trên từng giọng
npm run voice -- from-cast --cast cast.json --dir <thư mục>                   # chuyển cast.json cũ của duo-voice
```
- **Ví dụ hai nhân vật Cung và Cầu**: Cầu = **Hải Đăng**, Cung = **Xuân Vĩnh**, giọng Bắc — mẫu sẵn `examples/cung-cau.voice.json` + `examples/cung-cau.script.txt` (15 câu có thẻ). Cặp giọng mới (Cầu trộn Adam bựa + Minh Đức, Cung Thiền Tâm Đức) chỉ lưu trong mục `thamKhao` để tham khảo, không dùng mặc định.
- **Kịch bản** mỗi dòng một câu; `cau: …` chọn giọng (một giọng thì bỏ qua); `#` là ghi chú.
- **voice.json**: `{"vung": "bac", "macDinh": "<giọng>", "voices": {"<tên>": {"preset": "Thiền Tâm Đức"} | {"blend": [...]} | {"giong": "<mã giọng>"} (giọng đã duyệt) | {"ref", "refText"}, + tính cách `tamNhan`, `nhipNghi`, `mauCamXuc`, `mauGiongToiThieu`}, "tenRieng": ["Cung","Cầu"], "nghiCau": 0.35, "kiem": {"dungLoi": 0.9, "docLai": 2}}`.
- **Thẻ** — tiếng Việt hoặc tiếng Anh kiểu ElevenLabs, trộn được trong cùng kịch bản. Danh sách DUY NHẤT: `tags.json` (bộ Content Creator viết đúng các thẻ này); bảng một trang: **`TAGS_VI.md`** (sinh lại: `npm run voice -- tags --md`). Thẻ **không bao giờ** bị đọc ra, không vào `words.json`/phụ đề, không bao giờ gửi thô sang VoiceStudio; thẻ lạ → gợi ý thẻ gần nhất và **dừng trước khi đọc**.
  - *Cảm xúc / cách nói* (`[excited]` `[sarcastic]` `[whispers]` `[softly]` `[vui]` `[thì thầm]`…): đặt trước lời, giữ tới thẻ cảm xúc / cách nói kế tiếp hoặc hết dòng; dòng mới (đổi người nói) là trung tính. Thẻ phản ứng / nghỉ / SFX ở giữa **không** cắt cảm xúc. Viết chung: `[whispers, playful]` (thì thầm giữ chất giọng, cảm xúc kia cho dấu câu + dải cao độ).
  - Mỗi thẻ là một cài đặt đo được: mẫu cảm xúc riêng của giọng + độ to (dB) + mục tiêu dải cao độ + khoảng nghỉ + dấu câu khi đọc. 11 cảm xúc gốc là **đúng**; ~40 thẻ Anh khác (excited, proud, smug, anxious, tired, peaceful, shouts, softly…) là **gần đúng** — dùng chung mẫu gần nhất có chỉnh dB / cao độ / nghỉ. Ghi rõ trong bảng.
  - *Nhịp*: `[slowly]` (= `[chậm]`, chèn 70 ms giữa chữ), `[rushed]` (rút khoảng nghỉ; VoiceStudio thêm tốc độ của chính mô hình) — giữ tới thẻ nhịp khác / `[normal]` / hết dòng; `[pause]` 0,5 s, `[slightly pause]` 0,3 s, `[long pause]` 1 s, `[pause 0.7s]`. Không atempo, không kéo giãn.
  - *Phản ứng*: `[laughs]` `[sighs]` `[clears throat]` thật trên VieNeu; `[gasps]` chỉ VoiceStudio có (`[surprise-ah]`); `[gulps]` = lặng 0,3 s; `[crying]` = giọng buồn (không có tiếng khóc). Bộ đọc không có thẻ đó → bỏ, ghi `theBoQua` trong `voice-report.json`.
  - *SFX*: `[thunder]` `[footsteps]` `[door creaking]` `[clapping]`… hoặc `[sfx: mô tả]` → không đọc, ghi `sfx-cues.json` (giây, mô tả, lệnh `npm run sfx:find`).
  - *Chưa hỗ trợ*: thẻ accent / giọng vùng, hát → dừng, báo rõ. Cảnh mới trong kịch bản: dòng `---` hoặc `# cảnh …`.
- **Chọn bộ đọc tự động** (`"engine": "auto"`, mặc định khi không ghi) — xem mục 3f.
- **Cách chạy**: VieNeu + whisper small nạp **một lần** trong tiến trình; VietASR là một tiến trình thường trực. Mỗi đoạn đọc **1 bản**; chỉ đọc lại (tối đa `docLai`) khi chấm hỏng: sai lời dưới `dungLoi`, sai tên riêng (cả hai bộ nhận dạng cùng nghe sai), vỡ tiếng. Bộ nhớ đệm theo nội dung (`.voice/cache`): câu không đổi không đọc lại → chạy lại gần như tức thì; sửa một câu chỉ đọc lại câu đó.
- **Trọng tài whisper large-v3** (`"kiem": {"trongTai": true}`, mặc định bật): chỉ khi VietASR và whisper small chấm trái nhau (một bộ cho đạt, bộ kia đánh trượt), large-v3 nghe lại đúng bản đó và quyết. Đo trên 15 câu thoại: mỗi lần ~23 s; bắt lệch rộng hơn (lệch > 0,15, khác tên riêng) tốn 9 lần / 208 s mà chỉ cứu thêm 1 câu, nên không dùng. Câu hai bộ cùng chấp nhận không bao giờ chạm tới nó. Nạp khi cần (~13 s, CPU int8 — GTX 1050 không có cuBLAS 12), nhả ngay cuối lượt. Lỗi thanh / tên chỉ tính khi trọng tài cũng nghe thấy. `clone-voice.py check|ref-pick` (ghi âm thật, lời của đoạn mẫu) cũng dùng large-v3; `auto-subtitle` dùng large-v3 mặc định. Chưa có large-v3 trên máy → tự lùi medium rồi small, không tự tải.
- **Đầu ra** cạnh `--out`: `voice.wav` (48 kHz), `words.json` (lời KỊCH BẢN với mốc từng chữ — `pipe:align` thấy file này thì không chạy whisper lại), `speakers.json`, `voice-report.json` (từng câu: đúng lời, tên sai, thanh sai, hợp cảm xúc, số bản đã đọc, kiểm mối nối, thời gian máy).
- **Bộ đọc phụ**: chỗ `"engine": "omnicpp"` dành cho OmniVoice bản omnivoice.cpp khi có bản Windows phát hành chính thức (chưa có — báo rõ, không bắt buộc). ZONOS3, Chatterbox, OmniVoice PyTorch đã gỡ ở 4.6.1.

## 3a. Lệnh cũ: đọc một giọng — `generate-voice.py`
Dùng script có sẵn `scripts/generate-voice.py` đi kèm skill này:
```bash
# Đọc từ file kịch bản bằng 1 trong 25 giọng có sẵn (VD: "Phạm Tuyên", "Hải Đăng", "Mai Anh")
python 07-audio-media-render/vieneu-tts-voice/scripts/generate-voice.py \
  --text-file projects/<ten-du-an>/01-research-style/script.md \
  --voice "Phạm Tuyên" \
  --out projects/<ten-du-an>/03-audio-voice/voice.wav

# Hoặc clone giọng từ mẫu 3–8 giây trong studio-library/voices/
python 07-audio-media-render/vieneu-tts-voice/scripts/generate-voice.py \
  --text-file projects/<ten-du-an>/01-research-style/script.md \
  --ref-audio studio-library/voices/chu-kenh.wav \
  --ref-text "Nội dung đúng câu nói trong đoạn mẫu 3-8 giây" \
  --out projects/<ten-du-an>/03-audio-voice/voice.wav
```

### Đọc đúng lời của module dữ liệu tập (khuyên dùng)
`pipe:align` tự gộp `voiceText` của mọi cảnh trong `episode.json` thành `01-research-style/voice-script.txt`:
```bash
npm run pipe:align -- --project <ten-du-an>            # lần 1: sinh voice-script.txt (chưa có giọng → ước lượng nhịp)
python 07-audio-media-render/vieneu-tts-voice/scripts/generate-voice.py --text-file projects/<ten-du-an>/01-research-style/voice-script.txt \
  --voice "<mã giọng cố định trong BRAND_SYSTEM.md>" --out projects/<ten-du-an>/03-audio-voice/voice.wav
npm run pipe:align -- --project <ten-du-an> --force    # lần 2: faster-whisper lấy mốc từng từ → sceneBounds khớp 100%
```
**Khóa 1 giọng cho cả kênh** (ghi trong `BRAND_SYSTEM.md`), mọi chương/tập dùng đúng mã giọng đó. Không `atempo`/không nén để "cho vừa thời lượng" — muốn ngắn hơn thì sửa lời.

## 3b. Clone giọng CHỦ KÊNH (có duyệt) — `scripts/clone-voice.py`
Quy trình đầy đủ = Mục 0 của `MASTER_PROMPT_VI.md`. Tóm tắt lệnh:
```bash
python 07-audio-media-render/vieneu-tts-voice/scripts/clone-voice.py show     --name <ten>          # đã có giọng duyệt → dùng lại
python 07-audio-media-render/vieneu-tts-voice/scripts/clone-voice.py check    --audio <ghi-am> [--audio <file2>]
python 07-audio-media-render/vieneu-tts-voice/scripts/clone-voice.py ref-pick --audio <ghi-am> --outdir <tam> --sentence "<câu thử>" [--name <ten>]   # chấm đoạn 3–8 s, chỉ đề xuất
python 07-audio-media-render/vieneu-tts-voice/scripts/clone-voice.py test     --ref <tam>/ung-vien-1.wav --ref-text "<câu mẫu>" --sentence "<câu>" --outdir <tam>
python 07-audio-media-render/vieneu-tts-voice/scripts/clone-voice.py approve  --name <ten> --ref <doan-da-chon> --ref-text "<câu mẫu>" --source "<ghi chú>"   # CHỈ sau khi người dùng duyệt
python 07-audio-media-render/vieneu-tts-voice/scripts/clone-voice.py script   --name <ten> | --preset "<giọng có sẵn>" --text-file <kich-ban> --out projects/<du-an>/03-audio-voice/voice.wav [--takes 3]
python 07-audio-media-render/vieneu-tts-voice/scripts/clone-voice.py lexicon  [--test]             # xem / thử từ điển đọc
python 07-audio-media-render/vieneu-tts-voice/scripts/clone-voice.py remove   --name <ten>          # gỡ (chuyển vào _removed/)
```
- **Tự chọn bản đọc (`script`)**: mỗi câu đọc tới `--takes` bản (mỗi bản 1 seed cố định, đọc lại ra y hệt; có bộ nhớ đệm `takes.json`).
  Mỗi bản được chấm: khớp lời theo **2 bộ nghe** (faster-whisper + VietASR nếu có), độ giống giọng mẫu (bộ mã hoá của VieNeu),
  nhịp (3,6–6,8 âm tiết/s), ngắt lạ > 0,75 s, vỡ tiếng, thừa chữ cuối câu. Điểm = 0,7 × khớp lời + 0,15 × giống giọng + 0,15 × (1 − lỗi).
  Đủ tốt sớm thì dừng sớm. `voice.wav.report.json` ghi mọi bản + lý do; câu còn nghi → **cần nghe lại** kèm mốc giây.
- **Từ điển đọc** `lexicon/doc-thuat-ngu.json` (tự bật, `--lexicon off` để tắt): mục `chung` sửa phiên âm các từ có "ưu" (bộ phiên âm
  đọc "ưu" thành "iu" → "ưu đãi" nghe như "yêu đại"); mục `trading` tự bật khi câu có thuật ngữ: TP → "tê pê" (không thì đọc "thành phố"),
  EMA, MACD, POC, BOS, FVG… Phụ đề và căn mốc từ vẫn dùng đúng chữ trong kịch bản. `goi_y_doi_loi` chỉ là **gợi ý** đổi lời, người dùng quyết.
- **Từ viết tắt** (RSI, MACD, SL…): bộ nghe không chấm được tên chữ cái → bỏ qua khi chấm và **luôn đánh dấu cần tai người**.
- **`ref-pick`**: chấm các đoạn 3–8 s trong bản ghi (SNR, vỡ tiếng, tỉ lệ có tiếng, độ đều, gần giọng chung), đọc thử 2 câu bằng từng đoạn,
  ghi `ung-vien-N.wav` + `de-xuat-mau.json`. Không bao giờ tự thay mẫu đã duyệt.
- **VietASR** (Apache-2.0, ~170 MB, offline, tùy chọn): venv riêng `<thư mục làm việc>/.tools/viet-asr-0.1.0` (thư mục cạnh bộ skill) hoặc biến `VSS_VIETASR_PYTHON`.
  Không có → chỉ dùng faster-whisper, báo cáo ghi rõ. `--tts-python <python>` chạy VieNeu bản khác trong venv riêng (để so phiên bản).
- **So A/B**: `python scripts/voice-ab.py --sentences <6-cau.txt> --a <thư mục A> --b <thư mục B> --ref <mẫu> --out <ra>` → bảng số đo
  + thư mục **nghe mù** (`nghe-mu/`, đáp án ở `KHOA.json`).
- **Muốn giống hơn**: `lora-kit/` (150 câu thu âm, hướng dẫn, `lora-kit.py cut|check` → `metadata.csv` đúng định dạng fine-tune của VieNeu).
  Train cần ~6 GB VRAM + bf16 — máy GPU 3 GB không chạy được; xem `lora-kit/HUONG-DAN-THU-AM.md`.
- VieNeu v3 Turbo clone từ âm thanh mẫu (không cần ref-text); ref-text vẫn lưu để kiểm. Có watermark âm thanh của VieNeu (mặc định).
- Giọng ở `studio-library/voices/<ten>/` là dữ liệu cá nhân: không vào bản portable, sang máy khác chép riêng. Chỉ clone giọng của chủ kênh / người đã đồng ý. Kết quả GẦN giống, không giống hệt.

## 3e. Bộ đọc thứ hai (tùy chọn): VoiceStudio — OmniVoice GGUF, KHÔNG dùng thương mại

VoiceStudio (AGPL) là **chương trình riêng** cài ở `<thư mục làm việc>/.tools/voicestudio` (hoặc biến `VSS_VOICESTUDIO`); suite không chứa mã của nó, chỉ gọi API nội bộ `127.0.0.1:3900`.
`voice` tự mở backend khi cần (dữ liệu, mô hình, bộ chạy đều trên D:, chỉ nghe 127.0.0.1) và chỉ tắt tiến trình chính nó mở. Không cài → `voice` báo rõ, VieNeu vẫn chạy.

- **Chọn theo từng giọng** — một câu luôn do MỘT bộ đọc:
  `{"voices": {"giong-a": {"giong": "giong-a", "engine": "voicestudio"}, "moi": {"engine": "voicestudio", "thietKe": "male, young adult, moderate pitch", "seed": 42}}}`
  `thietKe` = giọng thiết kế từ mô tả (gender: male/female · age: child, teenager, young adult, middle-aged, elderly · pitch: very low … very high pitch · whisper). Đọc một mẫu cố định (seed) rồi dùng làm giọng gốc → ổn định qua các lần chạy. Tùy chọn thêm cho API: `"vsEngine"` (mặc định `omnivoice-gguf`), `"vsTuyChon": {"num_step": 32}`.
- **Cùng bộ nhớ đệm, cùng bộ chấm (VietASR → whisper small → large-v3), cùng phụ đề, cùng đầu ra.** Từ điển phát âm của VoiceStudio bị TẮT (`pronounce=false`) vì làm méo tiếng Việt; hậu kỳ `raw`; độ to do suite chỉnh.
- **Thẻ:** `[cười]`/`[laughs]` → `[laughter]`, `[thở dài]`/`[sighs]` → `[sigh]`, `[hít hơi]`/`[gasps]` → `[surprise-ah]`, `[hắng giọng]` bỏ (OmniVoice không có; ghi `theBoQua`). Mọi thẻ khác bị lọc trước khi gửi — VoiceStudio đọc thành tiếng những thẻ nó không biết. OmniVoice không có điều khiển cảm xúc → thẻ cảm xúc chạy bằng mẫu cảm xúc riêng của giọng (clone từ mẫu) như VieNeu. `[nghỉ]`, `[nhấn]`, `[chậm]` vẫn do suite làm (không dùng `[slow]` của VoiceStudio vì nó đổi tốc độ).
- **Giấy phép:** OmniVoice GGUF = CC-BY-NC-4.0 + Higgs Audio 2 + Meta Llama 3 (người dùng tự chấp nhận khi cài VoiceStudio; chỉ dùng cá nhân). Mọi bản đọc ghi `<file>.wav.license.json` với `"commercial": false` → pipeline chặn xuất nếu `studio-library/voice-use.json` là `commercial`. `voice` **dừng trước khi đọc** nếu dự án tính là thương mại (`"thuongMai": true` trong voice.json, hoặc voice-use.json = commercial / không có). VoiceStudio mặc định BẬT thủy vân ẩn AudioSeal — giữ nguyên.
- **Đo trên máy thử (laptop CPU 6 nhân, GPU 3 GB qua Vulkan, Q4_K_M 630 MB, 2026-12-27)** — giọng ghi âm thật A (người đã đồng ý) 10 câu cùng lời:

  | | VieNeu | VoiceStudio OmniVoice |
  |---|---|---|
  | Thời gian máy (49–52 s tiếng) | 158 s | 444 s (~7 s máy / 1 s tiếng) |
  | Đúng lời TB / thấp nhất | 0,966 / 0,91 | 0,971 / 0,91 |
  | Lỗi thanh điệu | 2 | 0 |
  | Giống ghi âm giọng A (bộ mã hoá VieNeu, cos) | 0,71 | 0,85 |
  | RAM | ~2,3 GB (cả bộ chấm) | ~0,9 GB backend + tiến trình voice |

  → **Vai trò:** VieNeu là bộ đọc chính (nhanh, dùng thương mại được). VoiceStudio dùng khi cần **giống giọng ghi âm hơn** hoặc **thiết kế giọng mới từ mô tả**, chỉ cho video cá nhân. Giọng thiết kế 6 câu có thẻ: đúng lời TB 0,98, nhưng tạo mẫu cảm xúc lần đầu mất ~16 phút.

## 3f. Tự chọn bộ đọc — `"engine": "auto"` (mặc định từ 4.8.0)
Không phải đổi tay giữa VieNeu và VoiceStudio. `npm run voice -- check` in kế hoạch TRƯỚC khi đọc: khối (nhân vật · cảnh), câu, bộ đọc, lý do ngắn, ước tính thời gian máy.
1. **Luật cứng trước:** `"engine"` ghi tay (cả file hoặc từng giọng) luôn thắng. Dự án tính là thương mại (`"thuongMai": true`, hoặc chưa ghi mà `studio-library/voice-use.json` không phải `personal`) → chỉ VieNeu. Máy chưa cài VoiceStudio → VieNeu. Chưa ghi `thuongMai` mà VoiceStudio được dùng → in một dòng nhắc.
2. **Theo ngữ cảnh, cho từng khối nhân vật × cảnh** (cảnh mới: dòng `---` / `# cảnh …`): giọng ghi âm thật (`giong`, `ref`) +1 (VoiceStudio giống hơn: 0,85 so với 0,71 trên giọng ghi âm A); giọng có sẵn của VieNeu (`preset`, `blend`) −1,5 (VoiceStudio phải nhái lại một mẫu VieNeu); mỗi `[gasps]` +0,6 (chỉ VoiceStudio có âm); mỗi `[clears throat]` −0,6 (chỉ VieNeu có); kết quả đã đo trên chính giọng đó theo cảm xúc (`.tools/voice-stats.json`, tự học sau mỗi lượt); đọc dài (>150 chữ) ít thẻ −2. Giọng thiết kế (`thietKe`) → VoiceStudio. Điểm > 0 → VoiceStudio.
3. **Giữ giọng nhân vật đồng nhất:** một nhân vật một bộ đọc trong một cảnh. Chỉ đổi riêng một câu khi `npm run voice -- mix` đã đo giọng đó và đạt: giống giọng giữa hai bộ đọc ≥ (giống giữa hai bản cùng bộ đọc − 0,05), tiếng phòng lệch ≤ 6 dB, độ sáng lệch ≤ 15 % (độ to không cần đo: mỗi đoạn đã được chuẩn độ to khi ghép). **Đo 2026-12-27 — không giọng nào đạt, nên trộn bị cấm:**

| Giọng | Giống giữa hai bộ đọc | Cùng VieNeu / cùng VoiceStudio | Tiếng phòng lệch | Độ sáng VS/VN | Kết luận |
|---|---|---|---|---|---|
| Hải Đăng (Cầu) | 0,794 | 0,831 / 0,893 | 11,2 dB | 1,06 | nghe ra (tiếng phòng) |
| Xuân Vĩnh (Cung) | 0,860 | 0,897 / 0,950 | 13,3 dB | 1,00 | nghe ra (tiếng phòng) |
| Giọng ghi âm A | 0,606 | 0,849 / 0,877 | 4,8 dB | 1,16 | nghe ra (khác giọng, độ sáng) |

4. **Chạy theo nhóm bộ đọc:** mọi câu của VieNeu đọc trước, rồi mọi câu của VoiceStudio — mỗi mô hình nạp một lần, không đổi qua đổi lại; VoiceStudio đo giống giọng bằng bộ mã hoá VieNeu đã nạp. Bộ đọc hỏng (chưa cài, không khởi động, lỗi giấy phép, không trả lời) → **cả khối** đọc lại bằng bộ kia, ghi `duPhong` trong báo cáo — trừ khi ghi tay, hoặc bộ kia bị luật giấy phép cấm. Hỏng giữa chừng vẫn tắt backend VoiceStudio đã mở.
5. **Ngân sách thời gian:** `"thoiGianToiDa": 600` (giây) → khối VoiceStudio điểm thấp nhất chuyển sang VieNeu tới khi vừa. Tốc độ máy ước tính theo số đo thật (tự cập nhật).
6. **Báo cáo:** `voice-report.json` có `keHoach`, từng câu `engine` + `lyDo`, từng đoạn `the`, `chinh` (dB, dải cao độ, nghỉ, tốc độ), `theBoQua` (thẻ bộ đọc đó không có), `sfx` (mốc SFX, cũng ghi `sfx-cues.json`).

**Mẫu cảm xúc** (cả hai bộ đọc): ngưỡng giống giọng hiệu chỉnh theo chính giọng — đọc hai bản trung tính, mẫu cảm xúc được kém hơn tối đa 0,15 (không dưới 0,6; `mauGiongToiThieu` trong giọng để tự đặt). Trước đây ngưỡng cố định 0,75 loại MỌI mẫu cảm xúc của Cầu (Hải Đăng: 0,56–0,73). Mẫu `[vui]` / `[ngạc nhiên]` chưa đủ mạnh (dải cao độ < 0,5 so với mục tiêu) → thử thêm câu mẫu mạnh hơn (`[cười] Ha ha!…`, `[hít hơi] Ơ!…`). Nới tới − 0,25 có thêm mẫu ngạc nhiên nhưng câu đó lệch giọng (giống tâm giọng 0,69) → không dùng.

**Đo 15 câu thoại trộn thẻ Việt + Anh, Cầu = Hải Đăng, Cung = Xuân Vĩnh** (`projects/_he-thong-voice-moi/the-tron/`; thời gian máy là lần đầu, chưa có mẫu cảm xúc):

| | Chỉ VieNeu | Chỉ VoiceStudio | auto |
|---|---|---|---|
| Kế hoạch | — | — | cả hai nhân vật → VieNeu (giọng có sẵn VieNeu; đã đo VoiceStudio kém hơn trên hai giọng này −0,10 / −0,18; trộn bị cấm nên câu `[gasps]` cũng VieNeu) |
| Thời gian máy | 466 s (7 ph 48) | 1 497 s (25 ph) | 482 s (8 ph) |
| Dài tiếng | 36,2 s | 34,7 s | 36,2 s |
| Đúng lời TB / thấp nhất | 0,964 / 0,80 | 0,965 / 0,74 | 0,964 / 0,80 |
| Sai thanh / tên sai / mối nối | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| Đồng nhất Cầu (giống tâm giọng thấp nhất / TB) | 0,752 / 0,791 | 0,739 / 0,822 | 0,752 / 0,791 |
| Đồng nhất Cung | 0,793 / 0,843 | 0,830 / 0,872 | 0,793 / 0,843 |
| Thẻ bị bỏ | `[gasps]` câu 7 | `[clears throat]` câu 14 | `[gasps]` câu 7 |
| Cần nghe lại | 1, 6, 9 | 9, 13 | 1, 6, 9 |

Hợp cảm xúc (dải cao độ đo bằng pYIN so với mục tiêu): VieNeu tốt hơn ở `[whispers, playful]` 0,98, `[thoughtful]` 1,0, `[sarcastic]` 0,82; VoiceStudio tốt hơn ở `[ngạc nhiên]` 0,86 (9,5 nửa cung, VieNeu 0,24), `[deadpan]` 1,0. **Còn yếu ở cả hai:** `[vui]` / `[excited]` của Cầu = 0 (Hải Đăng chỉ đạt 1–6 nửa cung, mục tiêu 10–17 vì `tamNhan` 1,15) — giọng có sẵn này không vui lên được bằng mẫu cảm xúc; muốn hơn phải đổi giọng Cầu hoặc hạ `tamNhan`, chủ kênh quyết.
Giọng thiết kế (6 câu, đọc lại với bản này: 967 s máy): `[ngạc nhiên]` vẫn 0,22 (có mẫu hợp 0,95 nhưng giống giọng 0,66 < ngưỡng 0,71 nên không dùng), `[buồn]` 0 (lần trước 1,0) — chưa mạnh hơn.

## 3c. Bộ đọc đã gỡ (4.6.1)
OmniVoice, ZONOS3-Mini và Chatterbox đã gỡ khỏi máy và khỏi mã. `clone-voice.py script --engine hybrid|omnivoice` và `duo-voice.py omni|zonos` chỉ báo lệnh thay thế (`npm run voice`).
Dự án cũ có sẵn bản đọc OmniVoice/ZONOS3 vẫn `duo-voice.py mix` lại được từ file đã có; file `voice.wav.license.json` của các dự án đó vẫn đánh dấu không thương mại (CC-BY-NC).

## 3d. Lệnh cũ cho thoại nhiều nhân vật — `scripts/duo-voice.py` (việc mới dùng `npm run voice`, chuyển cast bằng `voice.py from-cast`)
- Mỗi câu trong `cast.json` thêm `"camXuc"`. Các giá trị: `vui`, `mỉa`, `tỉnh bơ`, `hoảng`, `bực`, `ngạc nhiên`, `thì thầm`, `buồn`, `hỏi`, `ngập ngừng`, `giải thích`.
  Mỗi cảm xúc quy định thẻ đọc, dấu câu khi đọc (lời phụ đề giữ nguyên), độ to, khoảng nghỉ khi đổi người nói và gối đầu lời khi giành lời.
- `duo-voice.py refs` cho **chính giọng của nhân vật** đọc một câu mẫu cho từng cảm xúc (4 bản). Bản được giữ phải đọc đúng lời và có dải cao độ gần mục tiêu của cảm xúc.
  Bản lẻ đọc theo mẫu cảm xúc, bản chẵn theo mẫu chung.
- Chọn bản: đúng lời trước, rồi mới tới hợp cảm xúc và giống giọng. Không atempo, không đổi cao độ sau khi đọc.
- Giọng nhân vật mới: `"preset"` là một trong 25 giọng có sẵn. Có thể dùng `"blend": [{"name": "Quang Sơn", "w": 0.55, "codes": true}, {"name": "Minh Đức", "w": 0.45}]` để trộn đặc trưng của vài giọng có sẵn thành giọng mới.
- **Luật vùng giọng:** ghi `"vung": "bac"` (hoặc `nam`, `trung`) trong `cast.json`.
  Mọi giọng có sẵn, kể cả từng giọng trong `blend`, phải cùng vùng theo bảng giọng của VieNeu; sai vùng thì `refs`/`vieneu` (và `voice run`) dừng.
  Với `bac`, câu mẫu cảm xúc dùng lời chuẩn miền Bắc. Giọng Bắc (nam): Adam bựa, Thiện Minh, Hải Đăng, Thiền Tâm Đức, Minh Đức, Phạm Tuyên, Xuân Vĩnh, Thanh Bình, Quốc Tuấn.
  Quang Sơn là giọng Trung; Đức Trí, Thái Sơn, Minh Triết, Adam là giọng Nam.
- Lời thoại miền Bắc: dùng thế/à/nhé/đấy/ngay/mãi/cả thay cho vậy/hả/nha/nè/liền/hoài/hết.
- Từ hay đọc sai: thêm `"text_overrides"` / `"phoneme_dict"` vào `cast.json` (gửi cho VieNeu).
- **Kiểm mối nối và thanh (mỗi lần `mix`):**
  - `duo-report.json › kiemNoi` báo cụt đầu/cuối câu, tiếng tách, chồng lời không mở bằng thán từ, nhảy độ to cùng nhân vật, nghỉ quá dài.
  - `kiemThanh` báo chữ mà cả hai bộ nhận dạng cùng nghe sai thanh, sai -n/-ng, -t/-c, l/n.
  - Hàm `pitch_tones()` dò thêm bằng cao độ: sắc mà rơi mạnh, huyền/nặng mà vút lên.
  - Cắt ở điểm qua 0, có fade. Chỉ gối lời khi câu sau mở bằng thán từ. Độ to cảm xúc của một nhân vật đổi tối đa 4 dB giữa hai câu (trừ thì thầm).
  - Bỏ bản trôi giọng (giống giọng kém bản VieNeu tốt nhất quá 0,1). Có nền phòng -66 dBFS liên tục.
- **Tính cách từng giọng** (trong `voices`, tuỳ chọn):
  - `mauCamXuc`: câu mẫu cảm xúc riêng, ví dụ nhí nhảnh hoặc điềm đạm.
  - `tamNhan`: nhân dải cao độ mục tiêu (nhí nhảnh 1.15, điềm đạm 0.8).
  - `nhipNghi`: nhân khoảng nghỉ trước câu (nhanh nhảu 0.7, điềm đạm 1.5).
  - `mauGiongToiThieu`: độ giống tối thiểu của mẫu cảm xúc. Giọng trộn diễn mạnh thì dùng 0.7.
  - Nhịp nhanh/chậm lấy từ chất giọng, câu chữ và khoảng nghỉ, không atempo.
- `mix --cao-do`: chọn bản thêm theo cao độ từng chữ. Tên riêng trong `"tenRieng"` mà đọc sai thanh thì bị trừ nặng.
- Câu không có `camXuc` chạy y như trước (dự án cũ không bị đọc lại).
- Chỉ học **cách diễn** (nhịp, ngắt, cảm xúc) từ video mẫu. Không dùng giọng người khác làm mẫu, đích hay dữ liệu huấn luyện, kể cả khi đã sửa đi.

## 4. Mẹo viết kịch bản đọc tự nhiên trên VieNeu-TTS v3 Turbo
- Hỗ trợ đọc **trộn Việt – Anh** mượt (VD: `ChatGPT`, `Remotion`, `FFmpeg`, `API`).
- Có thể chèn thẻ biểu cảm tự nhiên ngay trong câu: `[cười]`, `[thở dài]`, `[hắng giọng]`.
- Sau khi tạo xong `03-audio-voice/voice.wav`, tiếp tục chuyển sang `cut-silence` / `auto-subtitle` (nếu cần canh sub karaoke từng chữ) hoặc chạy thẳng `npm run pipe:run -- --project <ten-du-an> --stage all`.
