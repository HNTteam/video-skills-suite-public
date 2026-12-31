---
name: editorial-mascot-reel
description: "Dựng video dọc 9:16 kiểu 'Editorial Paper + Chibi Mascot' bằng Remotion: nền giấy kem, nhấn cam đất, tiêu đề Serif, 5 loại thẻ (đóng dấu, đúng-sai, terminal, card-stack, checklist), sub karaoke, mascot 13 pose chớp mắt + nhép miệng, SFX/nhạc tự động. Dùng cho Hướng 9 (editorial-mascot) và mọi yêu cầu có mascot."
---

# Mẫu Editorial Paper + Chibi Mascot (`9:16`, `30fps`)

Engine: `tracks/01-remotion-social/src/templates/editorial-mascot/` — Composition `EditorialMascotReel` (1080×1920, 30fps, độ dài tự tính từ dữ liệu qua `calculateMetadata`).

**Luật vàng:** AI chỉ viết **module dữ liệu tập** `01-research-style/episode.json` (< 400 dòng). Không sửa engine cho từng tập.

## 1. Quy trình 1 tập (đúng Master Prompt 5 bước)
```bash
npm run pipe:new -- --name ten-tap --track editorial-mascot --title "Tiêu đề"   # tạo sẵn episode.json mẫu 4 cảnh
# (1) Đọc BRAND_SYSTEM.md → (2) viết episode.json: mỗi cảnh có voiceText + headline + stage + mascotPose/mascotBeats
# (3) Đặt giọng vào 00-intake/voiceover/ (hoặc tạo bằng vieneu-tts-voice, 1 giọng cố định, KHÔNG atempo)
npm run pipe:align -- --project ten-tap        # faster-whisper → sceneBounds → 04-build-render/props.json
npm run pipe:run -- --project ten-tap --stage all   # render (có voice + BGM duck + SFX) → demo-v1.mp4 + storyboard
# (5) Hỏi duyệt bằng nút click → pipe:approve --gate demo --version N --note "<lời duyệt>" → pipe:run --stage master,deliver
# Cổng 1 (--gate plan) phải xong trước khi làm giọng, Cổng 2 (--gate voice) trước khi dựng: xem Mục A của MASTER_PROMPT_VI.md
```
Không có giọng → `pipe:align` ước lượng 4,5 âm tiết/giây (vẫn dựng được demo câm để duyệt hình).

## 2. Hệ thống thị giác (`theme.ts`)
- Nền `#F5F0E6`, chữ `#1A1917`, nhấn `#C95A2E`; Đúng `#E8F5E9/#2E7D32`, Sai `#FDECEC/#C62828`, highlight `#FBE8A6`.
- 4 tầng: Header + thanh tiến độ (0–10%) · Headline Serif/Italic (10–24%) · Stage thẻ (24–58%) · Karaoke + Mascot (58–96%).
- Tối đa 6–10 chữ lớn/khung. **Không emoji** — mọi icon/đạo cụ là SVG.

## 3. Dữ liệu 1 cảnh (`episode.json → scenes[]`)
```json
{
  "id": "hook",
  "voiceText": "Đừng chỉ dùng AI để hỏi đáp nữa.",
  "headlineLine1": "Đừng chỉ dùng AI",
  "headlineLine2Italic": "để hỏi đáp?",
  "mascotPose": "shocked",
  "mascotBeats": [{ "atSec": 1.6, "pose": "confused" }],
  "mascotSignText": "SAI!",
  "stage": { "type": "hero-card", "title": "...", "lines": ["..."], "highlightText": "...", "stamp": { "text": "CHỈ ĐỂ CHAT?", "tone": "danger", "delaySec": 1.0 } },
  "sfx": [{ "atSec": 2.2, "name": "ding", "volume": 0.3 }]
}
```
`durationSec` và `captions` **không cần viết tay** — `pipe:align` tự điền từ giọng thật (chữ hiển thị lấy từ `voiceText` để đúng chính tả).

5 loại `stage.type`: `hero-card` · `compare` · `terminal` · `card-stack` · `checklist` (trường chi tiết trong `theme.ts`).

## 4. Mascot (chi tiết: `references/mascot-animation.md`)
- Đặt `mascotBeats[].atSec` theo giây trong cảnh. Mẫu tự lấy đà, cho đầu và khuỷu tay theo sau vai, rồi dừng. Khi hai động tác sát nhau, động tác sau bắt đầu từ tư thế hiện tại. Giữ `mascotImageSrc` theo cảnh và kiểm tra tay cầm đạo cụ ở các khung trước và sau khi đổi dáng.
- 13 pose: `idle`, `wave`, `surprised`, `pointing`, `thumbs-up`, `laptop`, `thinking`, `idea`, `magnifying`, `sign`, `shocked`, `confused`, `celebrate` (outro tự dùng `celebrate`).
- Mascot nằm ngoài các cảnh → xuyên suốt video, **đổi pose bằng spring** (không pop lại mỗi cảnh), squash & stretch khi đổi, thở + đung đưa, chớp mắt tự nhiên, **nhép miệng theo từng từ** (tiếng Việt 1 chữ = 1 lần mở-đóng), gật nhẹ khi nói.
- Nhịp chuẩn: 1 pose chính/cảnh + 1–2 `mascotBeats` khớp từ khóa trong câu (VD "nhưng" → `confused`, "đây này" → `pointing`, "xong" → `thumbs-up`).
- Mascot riêng của kênh: `mascotImageSrc` (PNG/SVG tách nền) — vẫn nhún/thở/nghiêng theo pose; muốn khớp xương đầy đủ thì vẽ lại mascot theo khung `Mascot.tsx` (đổi `mascotColors` cho nhanh).

## 5. Chuyển động & âm thanh tự động
- Headline blur-fade 0–15f · thẻ spring 0–20f · nhấn mạnh 12–30f · cảnh cũ trượt lên + blur 8f cuối.
- SFX tự gắn theo sự kiện (bảng trong skill `auto-sound-design`), nhạc nền tự lặp + duck dưới lời. Master chỉ chuẩn hóa -14 LUFS (không trộn trùng).
- Xem thử: `npm run studio:remotion` (tự chép SFX/BGM vào `public/`).
