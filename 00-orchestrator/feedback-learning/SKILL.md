---
name: feedback-learning
description: "Tự học sau mỗi lần góp ý để không lặp lỗi: đọc sổ bài học (studio-library/LESSONS.md + lessons.md của skill) khi Intake; ghi bài học theo timecode, khử trùng, chỉnh thông số đo được trong style-library, bài học lặp ≥ 2 lần thành 'Bài học bắt buộc'. Dùng khi khách yêu cầu sửa, khi chốt duyệt và trước mọi lần dựng lại."
---

# Tự học từ Feedback (`feedback-learning`)

Mục tiêu: **khách không phải nói lại cùng một lỗi lần thứ hai.** Mỗi góp ý biến thành bài học lưu trên máy, thông số được chỉnh tự động, và bài học lặp lại trở thành luật cứng ngay trong skill.

## 1. Đọc bài học TRƯỚC khi làm (bắt buộc ở Intake và trước mỗi lần dựng lại)
- `studio-library/LESSONS.md` — sổ bài học chung (mục `**[BẮT BUỘC]**` là luật cứng).
- `<skill>/references/lessons.md` của từng skill trong `tracks.<huong>.skills` đang dùng.
- Khối `## Bài học bắt buộc` cuối `SKILL.md` của skill (giữa marker `<!-- lessons:start -->` … `<!-- lessons:end -->`).
- `pipe:new`, `pipe:intake`, `pipe:run` tự in mục **"Bài học cần nhớ"** + `paramOverrides` của dự án — đọc và áp dụng, không bỏ qua.

## 2. Ghi feedback ngay khi khách góp ý (trước khi sửa bất cứ thứ gì)
```bash
# Khách yêu cầu SỬA demo → ghi feedback-vN.md + tự học + mở vòng Demo kế tiếp
npm run pipe:revise -- --project <du-an> --note "[00:12] nhạc nền to quá; [00:40] chuyển cảnh giật, nên hòa tan"

# Ghi bài học lẻ (không qua pipeline), chỉ định skill phụ trách
npm run feedback -- --project <du-an> --skill auto-sound-design --note "[00:12] SFX whoosh lấn giọng"

# Khách CHỐT kèm bài học cho lần sau
npm run pipe:approve -- --project <du-an> --gate demo --version N --note "<lời duyệt>" --learn-rule "Hook 3s đầu phải có số liệu to" --skill video-pipeline-router
```
- Không `--note` → đọc mục "Ghi chú chỉnh sửa" trong `05-client-demo/feedback-vN.md` mới nhất.
- Không `--skill` → tự phân loại ghi chú và giao cho skill phụ trách thuộc hướng edit của dự án:

| Ghi chú nói về | Skill nhận bài học | Thông số tự chỉnh (style-library/<ma>.style.json) |
|---|---|---|
| nhịp chậm / lê thê / nhanh quá | `beat-sync-editing`, `reference-clone` | `targetSpecs.sceneLengthSec`, `visualChangeEverySec` (±15%) |
| phụ đề to / nhỏ | `caption-animation`, `auto-subtitle` | `motionRules.captionScale` (×0.9 / ×1.12) |
| nhiều chữ, giống slide | `video-pipeline-router` | `targetSpecs.maxBigWordsPerFrame` (−2, tối thiểu 6) |
| SFX to / nhỏ / ồn | `auto-sound-design`, `add-sfx` | `targetSpecs.sfxGainDb` (±3 dB) |
| nhạc nền to / nhỏ | `auto-sound-design` | `targetSpecs.bgmVolume` (giữ trong 0.05–0.18) |
| âm lượng tổng / LUFS | `ffmpeg-render-export` | `targetSpecs.masterLufs` (±1, giữ −16..−13) |
| chuyển cảnh (hòa tan / match cut / pop / cắt cứng) | đúng skill chuyển cảnh được nhắc | `motionRules.preferredTransition` / `avoidHardCut` |
| màu kèm mã HEX | `video-pipeline-router` | `visualSystem.accent` / `background` / `primaryInk` |
| mascot, nhép miệng, pose | `editorial-mascot-reel` | — |
| giọng đọc nhanh / méo / robot | `vieneu-tts-voice` | — |
| emoji rẻ tiền | `video-pipeline-router` | `motionRules.noCheapEmoji = true` |

Mọi thay đổi thông số đều ghi `paramHistory` (từ → đến, lý do, dự án) và `pipeline.state.json › paramOverrides`.

## 3. Bài học lặp lại → luật bắt buộc
- Một ý là một bài học, `skill` là danh sách. Ý gần như trùng thì gộp và cộng `×N`; nhắc lại trong cùng một bản demo không cộng thêm.
- Giống vừa phải thì lệnh báo `Nghi trùng`. Hỏi người dùng, đúng một ý mới chạy `node scripts/feedback-learn.mjs gop --id <mã> --vao <mã>`.
- `×2` trở lên → tự chép vào khối **"Bài học bắt buộc"** trong `SKILL.md` của skill phụ trách (chỉ sửa giữa 2 marker, phần còn lại giữ nguyên) và đánh dấu `**[BẮT BUỘC]**` trong `LESSONS.md`.
- CSDL gốc: `studio-library/learned/lessons.json` (không bị `skills:sync` xóa). Sau khi đồng bộ GitHub, `sync-upstream` tự chạy `npm run feedback:reapply` để chép lại bài học vào các skill vừa được cập nhật.

- Bản demo sau không xuất được khi bản trước chưa ghi góp ý nào. Tự soi, chưa gửi ai xem thì thêm `--khong-gop-y "<lý do>"`. Bản chưa đạt kiểm tra tự động được cho qua.
- Giao phim xong, `learned/style-history.json` ghi phong cách, số bản demo, loại góp ý. `style:find` dùng để ưu tiên phong cách đã giao được.

## 4. Sau khi ghi feedback → dựng lại
1. Đọc lại bài học + `paramOverrides` vừa in ra.
2. Chỉ sửa **module dữ liệu tập** (< 400 dòng) theo đúng ghi chú timecode; thông số âm thanh/nhịp lấy từ style đã chỉnh.
3. `npm run pipe:run -- --project <du-an> --stage render,demo` → `demo-v(N+1).mp4` → hỏi duyệt bằng nút click.

## Lệnh quản lý
```bash
npm run feedback:list -- [--skill <ten>]               # xem bài học
node scripts/feedback-learn.mjs remove --id <ma>       # gỡ 1 bài học ghi nhầm + hoàn tác thông số nó đã đổi
npm run feedback:reapply                               # ghi lại lessons.md + khối SKILL.md từ CSDL
```
