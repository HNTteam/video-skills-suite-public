# Hệ thống Dây chuyền Dựng Video AI Editor Pro (Chuẩn Tiếng Việt — 8 Công đoạn, 15 Bộ phận, ~100 Skill, 11 Hướng Edit)

[Nguồn GitHub của từng skill và cơ chế cập nhật an toàn](./NGUON-GITHUB.md)


## Dành cho AI Agent

> **Chỉ cần đưa link này cho Agent:** `https://github.com/HNTteam/video-skills-suite-public` — kèm câu "cài (hoặc cập nhật) bộ này cho tôi".
> Agent làm đúng theo [AGENT-SETUP.md](./AGENT-SETUP.md): tìm bản đã cài (có thì cập nhật, không clone bản thứ hai) → chưa có thì `git clone` vào `D:\Editor\video-skills-suite` (hoặc `C:\Editor`, `~/Editor`) → chạy `setup.cmd` / `setup.sh` (cài hoặc cập nhật, tự cài Node/Python/ffmpeg, dòng cuối `KẾT QUẢ: …`) → báo kết quả → đọc `MASTER_PROMPT_VI.md`.
> Thêm `--with-content` để cài cả bộ Content Creator nằm cạnh. Dự án mới luôn ở `projects/<ma-du-an>`; dự án mang từ máy khác: chép vào `projects/` rồi `npm run project -- check <ma> --fix`.


> - **Master Prompt khởi chạy công việc (copy-paste dùng ngay):** [MASTER_PROMPT_VI.md](./MASTER_PROMPT_VI.md)
> - **Sổ tay vận hành chi tiết 15 bộ phận & 8 công đoạn:** [SYSTEM_GUIDE_VI.md](./SYSTEM_GUIDE_VI.md)
> - **Giao diện làm việc:** Mọi yêu cầu cần xác nhận đều hiển thị dạng **lựa chọn click chuột (`ask_question`)** thay vì hỏi đoạn dài trên chat.

Bộ hệ thống nghiên cứu kịch bản & dựng video tự động đa nền tảng (**Windows / macOS / Linux**) cho AI Agent (**Antigravity, Claude Code, OpenAI Codex, Cursor**), gồm **~100 skill độc lập** chia thành **15 bộ phận** + **11 hướng edit (Tracks)** + **dây chuyền 8 công đoạn**, **không phụ thuộc đường dẫn cố định**, hỗ trợ **bản cố định tại local + tự đồng bộ 10 nguồn GitHub**.

```text
Research & Script (12) + Reverse-Engineer (08) -> Assets (01) / Editing & Talking-Head (09-11) -> Animation & Code Styles (02/03/04/14) -> Video Engine (05/13) -> 3D (06) -> Audio & Export (07)
```

---

## Có gì mới — chưa phát hành (31/12/2026)

- **Ba cổng duyệt có kiểm trong mã:** `pipe:approve --gate plan | voice | demo --version N`, luôn kèm `--note`. Đổi giọng hoặc bảng cảnh sau khi duyệt thì phải trình lại; QC demo chưa đạt thì không chốt được.
- **Hoạt hình 2D (`cartoon-edutainment`):** nhân vật toàn thân, động tác theo nhịp (`cungBeats`, `cauBeats`), kho dáng trung gian `mascot:poses`, kiểm dữ liệu và xuất lưới ảnh `cartoon:qa`.
- **Ít tốn token hơn:** `npm run -s pipe:next -- --project <du-an>` in đúng bước đang dở, luật, bài học của hướng và vài file cần đọc, thay cho việc nạp cả bộ tài liệu. `MASTER_PROMPT_VI.md` có bản ngắn để dán; `AGENTS.md` và hai skill điều phối được rút gọn, phần chi tiết nằm trong `references/`.
- **Chung một bảng phong cách với bộ Content:** `npm run -s style:find -- "<mô tả>"` báo phong cách làm được ngay, cần bổ sung hay chưa có. Chưa có thì tìm GitHub, không có nữa mới tự thiết kế; dự án mới phải ghi lại kết quả tìm mới qua Cổng 1.
- **Nhớ tốt hơn:** mỗi ý góp ý là một bài học, ý trùng được gộp; demo sau đòi góp ý của demo trước; phong cách đã giao được ghi lại để ưu tiên lần sau.
- **Dọn dữ liệu thừa:** `npm run clean` liệt kê file có thể bỏ của phim đã giao; đồng ý thì `--apply` chuyển vào thùng chờ, lấy lại được.
- **Làm sạch tiếng:** `npm run voice:clean -- --in <file>` lọc ồn mà không đổi thời lượng; `--tach-nhac` tách giọng khỏi nhạc nền bằng Demucs trong VoiceStudio (tùy chọn).
- **Âm thanh và hiệu ứng:** `bgm:gen` tìm nhạc theo kịch bản; `sfx:find -- "<mô tả>" --pick` và `vfx:find -- "<mô tả>" --pick` dùng kho trước, thiếu mới tìm Freesound, Openverse, Pixabay, tự chọn một kết quả kèm giấy phép. Khóa API đặt trong `.env.local` và không bao giờ in ra màn hình.
- **Chuyển động 2D:** đổi tranh có nhún nhẹ che chỗ giật, tay nhân vật ra từ cổ tay áo đúng thứ tự lớp, phụ đề khung dọc cách đáy 456 px, `vfxOverlays` nhận Lottie `.json` (chạy lại `npm install` trong `tracks/01-remotion-social` một lần).
- **Kể chuyện 3D cel-shaded:** skill `cel-story-viet`, chạy dưới hướng `3d-cinematic`.
- **Sửa khi rà soát:** nhạc theo cảnh chạy liền qua điểm cắt; `bgm:gen` chỉ gắn bài có thật và không làm mất Cổng 2 đã duyệt; `cartoon:qa` luôn kiểm bản mới nhất; lưới ảnh tự đủ ô theo độ dài video; SFX hoạt hình dùng tiếng thật và đều độ lớn; WebM nền trong ghép đúng; rung máy không hở mép đen; nhân vật không nhảy vào lại khi cắt cùng bối cảnh.

## Có gì mới ở bản 4.9.1 — cập nhật sạch

- `package-lock.json` khớp `package.json`; cài mới dùng `npm ci`, cập nhật giữ nguyên file khoá của kho → sau khi cài hay cập nhật, `git status` sạch, `git pull` / `cap-nhat` không bị chặn. Bản xuất công khai dừng lại nếu file khoá lệch.
- `setup.cmd --with-content` khi cập nhật chỉ chạy bộ cài bộ Edit một lần.
- Mẫu Promo dùng địa chỉ ví dụ trung tính.

## Có gì mới ở bản 4.9.0 — đưa link cho Agent là tự cài, tự cập nhật

- **Một lệnh đầu vào chạy nhiều lần được:** `setup.cmd` / `setup.sh` — chưa cài thì cài, đã cài thì cập nhật (giữ dữ liệu riêng, gộp phần tự học), dòng cuối `KẾT QUẢ: …`. Hướng dẫn cho Agent ở [AGENT-SETUP.md](./AGENT-SETUP.md); `AGENTS.md` / `CLAUDE.md` của kho trỏ vào đó.
- **Hai bộ nằm cạnh nhau:** `--with-content` tải và cài bộ Content Creator vào `<thư mục cha>/Content Creator` (đã có thì cập nhật). File chỉ đường `~/.editor-suites.json` để Agent tìm đúng bản đã cài. `npm run update` chỉ cập nhật bộ Edit; `cap-nhat.cmd` cập nhật cả hai, mỗi bộ đúng một lần.
- **Phần đã học có trong kho công khai, tên trung tính:** 5 phong cách (`editorial-mascot-paper`, `ke-chuyen-kien-thuc-16x9`, `kien-thuc-nen-toi-16x9`, `hoat-hinh-2d-vui-1x1`, `reel-phan-tich-ky-thuat-9x16`) kèm mẫu clone, nhịp dựng, hồ sơ âm thanh và sổ bài học. Không có tên dự án, tên kênh, tên/ID video mẫu, khung hình hay lời thoại. Xem nhanh: `npm run style:demo -- --list`, demo: `npm run style:demo -- --style <id>`.
- **Hai skill mới viết riêng:** `reel-uu-dai-15s` (reel ưu đãi 15 giây từ JSON) và `ve-lo-dat-flycam` (vẽ ranh, chia lô, nhãn diện tích/giá, mốc khoảng cách lên ảnh hoặc video flycam).
- **Dự án chép từ máy khác:** `npm run project -- check <ma> [--fix]` tìm đường dẫn tuyệt đối cũ, file thiếu, giọng clone thiếu; `--fix` sửa đường dẫn, sao lưu từng file trước khi ghi.
- **Skill có link GitHub:** mỗi nguồn ghi link, giấy phép, commit ghim, chỗ cài (`sources.registry.json`, `pinned-skills.json`). Bộ cài dùng đúng ghim và báo khi repo gốc có bản mới (`npm run pins`); `--sync` mới lấy bản mới nhất chưa rà; chủ bộ dời ghim bằng `npm run pins:bump`.
- **Sửa lỗi:** đường dẫn có dấu cách / tiếng Việt (npm, npx, pip, winget không còn đi qua shell không ngoặc kép); gói `hypit` giải nén lỗi trên Windows (repo gốc có symlink) — giờ giải nén bằng Node, chỉ lấy file thật, kiểm đủ file rồi mới chuyển vào chỗ; bộ cài báo LỖI nếu cuối cùng vẫn thiếu skill ghim.

## Có gì mới ở bản 4.8.1 — sẵn sàng cài từ kho công khai

Mặc định kiểm tra nguồn khi cài và khi chạy công việc, tối đa một lần mỗi giờ. Chỉ tài liệu đạt kiểm tra được tự thay. Tắt bằng --no-auto-sync khi cài hoặc dùng --offline cho một lần chạy.
- **Skill không có giấy phép chia sẻ lại rõ ràng** (`remotion-*`, `motion*`, `hypit`) không nằm trong kho công khai: bộ cài tải đúng commit ghim từ repo gốc
  (`pinned-skills.json`); `--offline` bỏ qua; `doctor` báo thiếu là INFO kèm lệnh tải.
- **Đủ giấy phép gốc trong từng thư mục** (MIT / Apache-2.0 / OFL) cho skill và font lấy từ nơi khác. Mục "Giấy phép và nguồn bên thứ ba" bên dưới ghi cả giấy phép công ty của Remotion.
- `MASTER_PROMPT_VI.md` viết lại cho 4.8: một thứ tự, luật chung + điểm duyệt ở đầu, bỏ lệnh giọng cũ và đường dẫn riêng của máy, phần tùy chọn ghi rõ.
- `cap-nhat.cmd`: kho trên GitHub có lịch sử khác hẳn (đổi sang kho mới) → dừng, không gộp, in cách chuyển; không bao giờ động vào `private/`, `ice-workspace/` của bộ Content.
- Chốt `pre-push`: thư mục có lịch sử riêng không đẩy được lên kho tên `-public`.
- Tên trung tính trong tài liệu, mẫu và test (không còn tên dự án khách, tên người thật, đường dẫn máy riêng). Phong cách mặc định của `editorial-mascot` đổi tên thành `editorial-mascot-paper`.

## Có gì mới ở bản 4.8.0 — tự chọn bộ đọc + thẻ cảm xúc tiếng Anh kiểu ElevenLabs

- **`"engine": "auto"` (mặc định):** lệnh `voice` tự chọn VieNeu hay VoiceStudio cho từng nhân vật × cảnh. Thương mại / chưa cài VoiceStudio → chỉ VieNeu; ghi tay luôn thắng. Chọn theo: giọng thật hay giọng có sẵn, thẻ bộ đọc nào làm được thật (`[gasps]` chỉ VoiceStudio, `[clears throat]` chỉ VieNeu), độ dài, ngân sách thời gian (`thoiGianToiDa`), kết quả đã đo trên chính giọng đó. `voice check` in kế hoạch + ước tính thời gian trước khi đọc. Chạy theo nhóm bộ đọc (mỗi mô hình nạp một lần); hỏng thì cả khối sang bộ kia.
- **Không trộn hai bộ đọc trong một cảnh:** `voice mix` đo trên Hải Đăng, Xuân Vĩnh và một giọng ghi âm thật — cả ba nghe ra (tiếng phòng lệch 11–13 dB; giọng ghi âm giống giữa hai bộ đọc chỉ 0,61) → mỗi nhân vật một bộ đọc trong cảnh.
- **Thẻ tiếng Anh kiểu ElevenLabs**, trộn với thẻ Việt: ~70 thẻ cảm xúc, cách nói, nhịp, phản ứng, SFX, `[whispers, playful]`. Danh sách duy nhất `vieneu-tts-voice/tags.json` (bộ Content Creator dùng chung), bảng một trang `vieneu-tts-voice/TAGS_VI.md` ghi rõ đúng / gần đúng / chưa hỗ trợ. Thẻ SFX → `sfx-cues.json` cho `sfx:find`. Thẻ lạ, accent → dừng trước khi đọc. Không thẻ nào bị đọc ra, lên phụ đề, hay gửi thô sang VoiceStudio.
- **Mẫu cảm xúc:** ngưỡng giống giọng hiệu chỉnh theo từng giọng (ngưỡng cũ 0,75 loại hết mẫu cảm xúc của Mít); thêm câu mẫu mạnh cho `[vui]` / `[ngạc nhiên]`. `[vui]` của Mít (Hải Đăng) vẫn yếu trên cả hai bộ đọc — ghi rõ trong SKILL.md mục 3f.
- Kịch bản `<ID>-voice-tagged.txt` / `-vi.txt` của bộ Content Creator có test đọc được cả hai.
- Bản portable không còn mang theo `studio-library/voice-use.json` (cài đặt cá nhân / thương mại của máy này): máy mới mặc định THƯƠNG MẠI → chỉ VieNeu, tới khi chủ máy tự ghi.

## Có gì mới ở bản 4.7.0 — VoiceStudio làm bộ đọc thứ hai (tùy chọn, không thương mại)

- `npm run voice` đọc được bằng **VoiceStudio** (chương trình riêng, gọi qua API 127.0.0.1; suite không chứa mã AGPL của nó): mỗi giọng ghi `"engine": "voicestudio"`, clone từ ghi âm của chủ kênh hoặc **thiết kế giọng từ mô tả** (`"thietKe": "male, young adult, moderate pitch"`). Cùng bộ nhớ đệm, bộ chấm, phụ đề, đầu ra.
- Giọng ghi âm thật 10 câu: OmniVoice giống ghi âm hơn (0,85 so với 0,71), 0 lỗi thanh, nhưng chậm gấp ~3 lần VieNeu. VieNeu vẫn là bộ đọc chính.
- OmniVoice = CC-BY-NC: đầu ra ghi `.license.json` `"commercial": false`; `voice` dừng nếu dự án tính là thương mại. Không có VoiceStudio thì mọi thứ chạy như cũ.

## Có gì mới ở bản 4.6.3 — whisper large-v3 dùng đúng chỗ

- whisper large-v3 giữ lại, chỉ nạp khi cần rồi nhả: làm trọng tài cho bản đọc mà VietASR và whisper small chấm trái nhau; nghe ghi âm thật và lời đoạn mẫu khi clone (`clone-voice.py check|ref-pick`); phụ đề tự động (`auto-subtitle`) như cũ.
- Trên máy GTX 1050: chạy CPU int8 (card thiếu cuBLAS 12), nạp ~13 s, nghe ~5 lần thời lượng. Chưa có mô hình thì tự lùi medium/small, không tự tải.

## Có gì mới ở bản 4.6.2 — giữ cặp giọng mẫu hai nhân vật

- Na và Mít giữ giọng cũ: Mít = Hải Đăng, Na = Xuân Vĩnh. Mẫu dùng ngay: `vieneu-tts-voice/examples/hai-nhan-vat.voice.json` + `hai-nhan-vat.script.txt` (15 câu có thẻ). Cặp giọng mới chỉ lưu trong mục `thamKhao`.

## Có gì mới ở bản 4.6.1 — dọn bộ đọc cũ

- Gỡ hẳn OmniVoice (bản PyTorch), ZONOS3-Mini và Chatterbox: khỏi máy (giải phóng ~25 GB) và khỏi mã (`omni_worker.py`, `zonos_worker.py`, `chatterbox_vc_worker.py`, tài liệu kèm theo).
- `clone-voice.py script --engine hybrid|omnivoice` và `duo-voice.py omni|zonos` giờ chỉ báo lệnh thay thế `npm run voice`. `duo-voice.py mix` vẫn ghép lại dự án cũ từ bản đọc có sẵn.
- `voice.py`: thì thầm không còn kéo độ to câu sau xuống; nối đoạn không để dấu cách trước dấu câu; mốc chữ không âm.

## Có gì mới ở bản 4.6.0 — một hệ thống giọng duy nhất, đọc được thẻ cảm xúc

- **Một lệnh `npm run voice`** cho mọi việc giọng: đọc kịch bản, hiểu thẻ, đọc bằng VieNeu, tự chấm, đọc lại câu hỏng, ghép, xuất `words.json` mốc từng chữ.
  Một file cấu hình `voice.json` (giọng có sẵn, giọng trộn, giọng clone đã duyệt; vùng miền; tính cách; tên riêng). Xem `vieneu-tts-voice/SKILL.md` mục 3.
- **Thẻ trong kịch bản** (Việt hoặc Anh, đầu hoặc giữa câu): `[vui] [mỉa] [hoảng] [thì thầm] [bực] [ngạc nhiên] [buồn] [tỉnh bơ] [ngập ngừng] [hỏi] [giải thích]`,
  `[cười] [thở dài] [hắng giọng]`, `[nghỉ 0.5s]`, `[nhấn]…[/nhấn]`, `[chậm]…[/chậm]`. Thẻ không bao giờ bị đọc ra hay vào phụ đề; thẻ lạ báo lỗi kèm gợi ý; mỗi thẻ có test đo tác dụng.
- **Nhanh hơn**: mô hình nạp một lần; mỗi câu đọc 1 bản, chỉ câu hỏng mới đọc lại; VietASR chấm trước, whisper chỉ nghe thêm khi lệch; câu không đổi lấy từ bộ nhớ đệm.
- **Âm thanh**: `npm run sfx:find` — bộ sẵn có → earshot (MIT, tạo bằng code, offline, ghim commit) → Openverse (`--online`, chỉ cc0/by, ghi giấy phép từng file).
- **Skill cộng đồng**: `npm run skills:outdated` so commit ghim với bản mới nhất và báo nếu đã sửa tại chỗ (không tự cập nhật).
- Lệnh cũ (`clone-voice.py`, `duo-voice.py`, `generate-voice.py`) vẫn chạy; dự án cũ trộn lại y hệt. ZONOS3, Chatterbox, OmniVoice PyTorch không còn được lệnh mới dùng (gỡ hẳn ở 4.6.1).

## Có gì mới ở bản 4.5.0 — tự kiểm tra video, ghép hai bộ giọng

- `npm run video:qc`: đo phụ đề/logo có bị giao diện TikTok, Reels che không, phụ đề đè hình, khung đen, hình đứng, khoảng lặng, và nghe lại so với kịch bản.
  `pipe:demo` tự chạy bước này (bỏ qua: `--no-qc`). Ý tưởng từ blotato/contentskills (MIT), mã viết lại.
- `duo-voice.py`: VieNeu và OmniVoice cùng đọc từng câu cho kịch bản nhiều nhân vật, giữ bản tốt hơn. (OmniVoice đã gỡ ở 4.6.1.)
- Trọng số OmniVoice cấm dùng thương mại (CC-BY-NC): dây chuyền chặn xuất bản chính thức, trừ khi chủ kênh khai dùng cá nhân ở `studio-library/voice-use.json` (file riêng từng máy).

## Có gì mới ở bản 4.4.0 — gọn nhẹ hơn, đủ tính năng

- `npm run deps:dedupe`: thư viện giống hệt nhau giữa các engine (Remotion, 3D, Xưởng Dựng, Motion Canvas, kit, reanimate) chỉ lưu 1 bản trên đĩa
  bằng hard link — không đổi đường dẫn, không đổi cách chạy. `install.mjs` tự chạy sau khi cài (~500 MB).
- Bản portable không đóng sẵn SFX/nhạc nền tự sinh (~10 MB): cài xong tự chạy `sfx:synth`. Zip ~6–7 MB thay vì 16,5 MB.
- `pack:release` xoá thư mục tạm sau khi nén (thêm `--keep-folder` nếu cần giữ); không đóng `__pycache__`.
- Nhật ký các bản cũ chuyển sang `CHANGELOG.md`.

## Có gì mới ở bản 4.3.1

- Trading Chart 9:16: khi ô số liệu hiện ra, cột khối lượng mờ dần ở ô dưới và hiện dần trong biểu đồ (0,45 s) thay vì nhảy chỗ.

## Có gì mới ở bản 4.3.0 — clone giọng chính xác hơn + Trading Chart hoàn thiện

**Clone giọng (`vieneu-tts-voice`)**
- `clone-voice.py script --takes 3`: mỗi câu đọc nhiều bản (seed cố định, có bộ nhớ đệm), tự chọn bản tốt nhất theo 2 bộ nghe
  (faster-whisper + **VietASR** tùy chọn, Apache-2.0, offline), độ giống giọng, nhịp, ngắt lạ, vỡ tiếng, thừa chữ cuối câu.
  Câu còn nghi → danh sách cần nghe lại + gợi ý đổi lời (chỉ gợi ý).
- Từ điển đọc `lexicon/doc-thuat-ngu.json`: sửa lỗi phiên âm "ưu" ("ưu đãi" không còn thành "yêu đại"), "TP" đọc "tê pê"
  (trước đây đọc "thành phố"), EMA/MACD/POC/BOS/FVG… Phụ đề vẫn theo đúng chữ kịch bản.
- `ref-pick`: chấm các đoạn 3–8 s trong bản ghi và đề xuất đoạn mẫu tốt nhất (không tự thay mẫu đã duyệt).
- `scripts/voice-ab.py` (`npm run voice:ab`): so 2 bộ giọng cùng câu, bảng số đo + thư mục nghe mù.
- `lora-kit/`: 150 câu thu âm + hướng dẫn + `lora-kit.py cut|check` → `metadata.csv` cho fine-tune LoRA của VieNeu (không train trên máy GPU 3 GB).
- VieNeu ghim 3.9.1 trong `requirements.txt` (cùng seed ra file y hệt 3.9.0). ZONOS3-Mini đã thử: cần thêm bộ mã ZAC-1 ≥ 5,3 GB → không tích hợp.

**Trading Chart (`trading-chart`)**
- Đo chữ bằng bảng độ rộng font **Be Vietnam Pro** thật (kèm font OFL trong engine); chữ không vừa khung → chặn render.
- Bộ đọc số tiếng Việt: gấp đôi, gấp rưỡi, một nửa, một phần ba, rưỡi, phần trăm, phẩy, nghìn/triệu/tỷ, "hai mốt", "linh".
  Số tự sinh trên hình (giá VÀO/SL/TP, R:R, RSI) phải được đọc hoặc ẩn (`showPrices`, `showRR`, `paneValues`).
- 9:16: ô dưới biểu đồ tự lấp bằng số liệu / RSI–MACD / khối lượng; khung người nói nằm cạnh phụ đề.
- Âm thanh tự có: SFX theo sự kiện biểu đồ (gói **uisfx "glass" CC0**, kèm giấy phép) + nhạc nền tự sinh `bed-chart-pulse-100bpm.wav`, tự hạ dưới lời.
- `MASTER_PROMPT_VI.md` thêm **Mục D**: có sẵn clip mẫu + video mặt thật + giọng + kịch bản → dựng Trading Chart.
- Test: `npm run test:trading` (30), `npm run test:voice` (13). Bản sao trước nâng cấp: `dist/_backup-truoc-4.3.0/`.

Các bản 4.2.0 trở về trước: [CHANGELOG.md](./CHANGELOG.md).

---

## Cài đặt 1 lệnh trên bất kỳ máy / thư mục / nền tảng nào

> Cài qua GitHub, đẩy bản mới lên và cập nhật cho máy khác: [CAI-DAT-TU-GITHUB.md](./CAI-DAT-TU-GITHUB.md).

Tải bằng git (khuyên dùng, để `cap-nhat.cmd` cập nhật được) vào một **đường dẫn ngắn** (Windows giới hạn ~260 ký tự):

```powershell
git clone -c core.longpaths=true https://github.com/HNTteam/video-skills-suite-public.git "D:\Editor\video-skills-suite"
& "D:\Editor\video-skills-suite\setup.cmd" --with-content
```

`setup.cmd` (macOS/Linux: `bash setup.sh`) chạy lại bao nhiêu lần cũng được: chưa cài thì cài, đã cài thì cập nhật rồi kiểm tra; dòng cuối là `KẾT QUẢ: …`.
Đường dẫn có dấu cách hoặc tiếng Việt dùng được (vd. `D:\Dự án mới\video-skills-suite`), nhưng nên ngắn.

Hoặc chép **chỉ thư mục `video-skills-suite`** vào workspace (không cần chép `.claude/` của máy cũ). Thư mục cha của suite là workspace
(nơi sinh `AGENTS.md`, `.claude/skills`, và chứa `.tools/` cho phần tùy chọn). Rồi gọi bộ cài từ bất kỳ đâu:

- **Windows:** nháy đúp `install.cmd`, hoặc:
  ```powershell
  D:\Workspace\video-skills-suite\install.cmd --yes
  ```
- **macOS / Linux:**
  ```bash
  bash ~/Workspace/video-skills-suite/install.sh --yes
  ```
- **Đã có Node ≥ 18 (mọi hệ điều hành):**
  ```bash
  node /duong-dan/video-skills-suite/install.mjs --yes
  ```

### Bộ cài `install.mjs` sẽ tự động làm gì?
0. **Tự cài phụ thuộc hệ thống** (bỏ qua bằng `--skip-system`): Node LTS nếu thiếu (qua `install.cmd`/`install.sh`), ffmpeg/ffprobe (winget `Gyan.FFmpeg` / brew / apt, dự phòng `ffmpeg-static` + `ffprobe-static`), Python ≥ 3.10 (winget `Python.Python.3.12` / brew / apt), `pip install -r requirements.txt` (faster-whisper, vieneu); `--with-rea-video` cài thêm rea-video. Gói tùy chọn lỗi chỉ cảnh báo, không chặn cài đặt. Chạy lại bao nhiêu lần cũng được.
1. **Tự nhận diện vị trí cài đặt thực tế** (không hardcode đường dẫn) và lưu cấu hình cục bộ vào `workspace.local.json`.
2. **Tự động sinh file `AGENTS.md`** tại thư mục gốc workspace với đúng đường dẫn thực tế của máy đó.
3. **Tự động đăng ký ~100 skill (+ skill cộng đồng đã nhận) cho đa nền tảng AI:**
   - **Antigravity / Codex:** `.agents/skills.json`
   - **Claude Code:** `.claude/skills/` + `CLAUDE.md`
   - **Cursor:** `.cursor/rules/video-pipeline.mdc`
4. **Cài đầy đủ gói npm** cho bộ công cụ gốc và các hướng edit đã chọn.
5. **Chạy `doctor`** để kiểm tra toàn bộ môi trường (Node, FFmpeg, FFprobe, Python, faster-whisper, vieneu, skill, các track).

### Tùy chọn nâng cao khi cài đặt
```bash
# Cài bằng bản ổn định có sẵn tại local (mặc định, chạy được cả khi offline)
node install.mjs

# Tự động kéo bản skill mới nhất từ GitHub trước khi cấu hình workspace
node install.mjs --sync

# Cài độc lập ngay bên trong thư mục video-skills-suite (không cần thư mục cha)
node install.mjs --standalone

# Chỉ cài cho 1 nền tảng AI cụ thể (antigravity | claude | codex | cursor | all)
node install.mjs --platform antigravity

# Chỉ cài gói npm cho các hướng edit cần dùng (tiết kiệm dung lượng/thời gian)
node install.mjs --tracks remotion-social,fast-media

# Chỉ cấu hình lại đường dẫn & skill, bỏ qua bước npm install
node install.mjs --skip-npm

# Không tự cài ffmpeg/Python/pip (máy đã có sẵn hoặc không có quyền cài)
node install.mjs --skip-system

# Cài không giám sát (tự đồng ý điều khoản winget/apt) + cài thêm rea-video
node install.mjs --yes --with-rea-video

# Chỉ định workspace khác thư mục cha của suite
node install.mjs --workspace "D:/Du-an-video"

# Chỉ định đường dẫn thư mục Brief / Content / Delivery tùy ý
node install.mjs --briefs "./Brief" --delivery "./Exports"
```

---

## Giấy phép và nguồn bên thứ ba

- **Kho này chưa có giấy phép chung ở thư mục gốc** (chưa có file `LICENSE`). Mỗi phần lấy từ nơi khác giữ giấy phép gốc trong chính thư mục của nó
  (`LICENSE`, `OFL.txt`, `PROVENANCE.md`, `LICENSE-NOTICE.md`); danh sách nguồn và giấy phép: `sources.registry.json`.
- **Không nằm sẵn trong kho, bộ cài tự tải đúng commit ghim từ repo gốc** (`pinned-skills.json`, `scripts/fetch-pinned-skills.mjs`):
  skill `remotion-*` (remotion-dev/skills) và `motion*` (motiondivision/ai-kit) — repo gốc không có giấy phép;
  `hypit` — Apache-2.0 có sửa đổi (cấm dịch vụ nhiều khách hàng, cấm bán lại). Cài `--offline` thì bỏ qua các skill này.
- **Remotion** (engine của nhiều hướng edit) miễn phí cho cá nhân và công ty tối đa 3 người; công ty lớn hơn phải mua giấy phép công ty của Remotion
  (xem skill `remotion-license` hoặc trang giấy phép của Remotion).
- **VoiceStudio / OmniVoice** (tùy chọn, chương trình riêng, AGPL-3.0; mô hình CC-BY-NC-4.0): suite không chứa mã của nó; bản đọc bằng OmniVoice không dùng thương mại.
- Font: OFL (file `OFL*.txt` cạnh font). SFX uisfx: CC0. earshot: MIT. VieNeu-TTS, viet-asr: Apache-2.0.

## Cơ chế 2 lớp: Bản ổn định tại Local + Đồng bộ cập nhật từ GitHub

Các nguồn được khai báo trong sources.registry.json. Phiên bản đã nhận có trong upstream.lock.json.

- **Bản cố định tại local (Local Stable Snapshot):** Luôn sẵn sàng trong thư mục suite, chạy được ngay kể cả khi không có mạng hoặc khi bản mới trên GitHub có thay đổi đột ngột.
- **Đồng bộ an toàn** chỉ thay tài liệu đủ điều kiện. Bản ghim, tệp có mã mới, liên kết cần rà hoặc chỉnh sửa riêng trên máy được giữ lại.

```bash
npm run skills:sources    # Xem danh sách nguồn GitHub
npm run skills:check      # Kiểm tra xem GitHub có bản skill mới hơn bản local không (chỉ đọc)
npm run skills:sync       # Rà lại nguồn và chỉ nhận thay đổi đủ điều kiện
npm run deps:check        # Kiểm tra các gói npm của Root & 4 Tracks có bản mới hơn không
npm run deps:upgrade      # Cập nhật gói npm lên phiên bản tương thích mới nhất
```

---

## Đóng gói để chuyển sang máy / nền tảng khác

Chạy lệnh sau để xuất ra 1 gói sạch (tự loại bỏ `node_modules`, `projects`, `workspace.local.json`):

```bash
npm run pack:release
```

Kết quả nằm trong `dist/video-skills-suite-v<phiên-bản>-portable.zip` (hoặc `.tar.gz` trên macOS/Linux). Sang máy khác chỉ cần giải nén rồi chạy `install.cmd` / `install.sh` là dùng được ngay.

---

## 11 Hướng Edit (Tracks)

| Mã Track (`--track`) | Hướng Edit | Bộ công cụ & Skill chính |
|---|---|---|
| `remotion-social` | Video Social / Shorts / Promo / UI / Captions | Remotion 4 + Motion + GSAP + Anime.js + Rive + dotLottie |
| `motion-canvas-tech` | Video Giải thích Kỹ thuật / Sơ đồ / Code | Motion Canvas + Vite + TypeScript |
| `3d-cinematic` | Video 3D Product Reveal / Vật lý / Hậu kỳ (**lần render đầu tiên Remotion tự tải Chrome Headless Shell ~300 MB**, cần mạng; các lần sau không tải lại) | Remotion + Three.js + React Three Fiber + Drei + Rapier + Postprocessing |
| `fast-media` | Edit nhanh / Cắt ghép / Trộn Voice + BGM / Title Card | FFmpeg + Mediabunny + Howler.js + SVGO + Satori |
| `talking-head-vi` | Video Người nói Tiếng Việt / Talking-Head / Viral Blueprint | Python + FFmpeg (`cut-silence`, `auto-subtitle`, `face-zoom-highlight`, `add-sfx`) + 7 Blueprint + Remotion |
| `reference-remake` | Phân tích ngược Video mẫu & Remake | `rea-video` (`VIDEO.md` + báo cáo từng shot) + `ytb-video-breakdown` + chuyển sang hướng dựng tương ứng |
| `youtube-hyperframes` | Nghiên cứu Kịch bản YouTube & Dựng từ Voiceover | `ytb-research-skills` (outlier, hook, script) + `ytb-edit-kit` (Design System, storyboard, HyperFrames) |
| `code-reel-animations` | Reels/Shorts Hoạt hình thuần Code 9:16 | `claude-animation-skills` (15 phong cách: PS2, Sims, Roblox, Vox, Kurzgesagt, Zack D, Dan Koe...) |
| `editorial-mascot` | Editorial Paper + Chibi Mascot 9:16 | `editorial-mascot-reel` (Remotion) |
| `trading-chart` | Biểu đồ giao dịch: nến, chứng khoán, crypto, phân tích kỹ thuật | `trading-chart` (Remotion `TradingChartReel` + bộ kiểm tra `trading:check`) |
| `cartoon-edutainment` | Hoạt hình kể chuyện Na & Mít 9:16 (mặc định) & 16:9 | `cartoon-edutainment` (Remotion) + `rhubarb-lipsync-2d` + `cutout-rig-2d` |

### Lệnh Dây chuyền 7 Công đoạn (chạy từ thư mục `video-skills-suite`)

```bash
# 1. Tạo dự án mới theo dây chuyền 7 công đoạn (00-intake -> 06-delivery + pipeline.state.json)
npm run pipe:new -- --name du-an-moi --track editorial-mascot --title "Tiêu đề video"

# 2. Theo dõi tiến độ từng công đoạn của dự án
npm run pipe:status -- --project du-an-moi

# 3. Chạy tự động dây chuyền (Assets SVGO+Satori -> Render -> FFmpeg Master & QC Gate -> Bàn giao)
npm run pipe:run -- --project du-an-moi --stage all
# Hoặc chạy từng chặng lẻ:
npm run pipe:run -- --project du-an-moi --stage assets,master,deliver

# Tiện ích hệ thống
npm run doctor                                                    # Kiểm tra môi trường (Node, FFmpeg, Python, ~100 skill)
npm run -s style:find -- "<mô tả phong cách>"                     # Tìm phong cách trong bộ trước
npm run clean                                                    # Liệt kê dữ liệu thừa (chưa dọn)
npm run skills:hunt -- --project <du-an> --style "<phong cách>"   # Phong cách đã có? Chưa có → ứng viên GitHub
npm run pipe:revise -- --project <du-an> --note "[00:12] ..."     # Khách sửa → tự học → dựng vòng kế tiếp
npm run library:motion -- --ref <goc.mp4> --video <ban-dung.mp4>  # So chuyển động với gốc (sai số ms, đoạn lệch nhất)
npm run feedback:list                                             # Xem bài học tự học
npm run track:list                                                # Xem 11 hướng edit & skill tương ứng
npm run media:probe -- <duong-dan-video.mp4>                      # Kiểm tra chuẩn xuất yuv420p
```

---

## Cấu trúc 15 nhóm Skill (~100 skill) + kho skill cộng đồng

- `00-orchestrator/` (8) — `video-pipeline-router` (điều phối), `editor-workflow-intake-review` (kiểm kê + cổng duyệt), `skill-hunter` (săn skill phong cách GitHub), `feedback-learning` (tự học sau feedback), `editor-studio` (Xưởng Dựng: chỉnh tay timeline + agent sửa cùng), `grill-me`, `handoff`, `writing-beats`
- `01-assets-and-design/` (1) — `svg-satori-assets` (SVGO + Satori)
- `02-animation-gsap/` (8) — 8 skill chính chủ `greensock/gsap-skills`
- `03-animation-motion/` (8) — 8 skill chính chủ `motiondivision/ai-kit`
- `04-animation-vector-interactive/` (2) — `animejs-effects`, `rive-dotlottie-vectors`
- `05-video-engines/` (15) — 14 skill chính chủ `remotion-dev/skills` + `motion-canvas-engine`
- `06-3d-graphics/` (2) — `three-r3f-scene`, `r3f-physics-postprocessing`
- `07-audio-media-render/` (5) — `auto-sound-design`, `vieneu-tts-voice`, `howler-audio`, `mediabunny-js-media`, `ffmpeg-render-export`
- `08-video-analysis-reverse/` (4) — `reference-clone` (clone theo video gốc), `rea-video` (phân tích ngược → `VIDEO.md`), `hypit`, `reanimate` (clone chuyển động khung-theo-khung, MIT)
- `09-editing-craft-specs/` (7) — 4 kỹ thuật cắt dựng (`match-cut`, `cut-on-action`, `cross-dissolve-opacity`, `scale-pop-swap`) + 3 skill MIT (`beat-sync-editing`, `caption-animation`, `video-delivery-specs`)
- `10-talking-head-automation/` (5) — `cut-silence`, `auto-subtitle` (karaoke Việt + font Be Vietnam Pro), `face-zoom-highlight`, `add-sfx`, `before-after-compare`
- `11-viral-blueprints/` (9) — `editorial-mascot-reel`, `trading-chart`, `talking-head-remotion-edit`, `ai-tips-talking-head`, `ai-tips-remotion`, `ai-listicle-talking-head`, `short-comments-over-gameplay`, `long-comments-over-gameplay`, `comments-over-cooking-broll`
- `12-youtube-research-script/` (11) — Bộ `Mohcen56/ytb-research-skills` (prefix `ytb-*`): nghiên cứu kênh, tìm outlier/breakout, viết hook & kịch bản giữ chân người xem
- `13-hyperframes-ytb-edit/` (4) — Bộ `Mohcen56/ytb-edit-kit` (prefix `ytb-kit-*`): xây Design System, chia beat voiceover, duyệt storyboard & render bằng HyperFrames
- `14-code-animation-styles/` (15) — Bộ `artemnovitckii/claude-animation-skills` (prefix `anim-*`): 15 phong cách Reels hoạt hình thuần code không cần footage
- `15-community-styles/` (0 khi mới cài) — skill phong cách cộng đồng nhận từ GitHub qua `skills:hunt` → xác nhận → `skills:adopt`
