---
name: mediabunny-js-media
description: >-
  Đọc thông số, tách/ghép luồng (demux/mux), trích khung hình và chuyển đổi video/audio trực
  tiếp bằng JavaScript/TypeScript qua WebCodecs với Mediabunny. Dùng khi cần xử lý media ngay
  trong JS/trình duyệt mà không cần gọi tiến trình FFmpeg bên ngoài.
---

# Bộ phận Xử lý Media thuần JavaScript: Mediabunny

Repo gốc: https://github.com/Vanilagy/mediabunny · Tài liệu: https://mediabunny.dev

**Mediabunny** là bộ công cụ TypeScript không phụ thuộc ngoài, khai thác WebCodecs để đọc metadata, trích frame, cắt, resize và chuyển đổi định dạng (`MP4`, `WebM`, `MP3`, `WAV`, `Ogg`, `HLS`) trực tiếp trong JS/TS.

## 1. Đọc thời lượng & trích khung hình video
```ts
import { Input, ALL_FORMATS, UrlSource, VideoSampleSink } from 'mediabunny';

const input = new Input({ source: new UrlSource('/clips/source.mp4'), formats: ALL_FORMATS });
const duration = await input.computeDuration();
const videoTrack = await input.getPrimaryVideoTrack();

if (videoTrack) {
  const sink = new VideoSampleSink(videoTrack);
  for await (const sample of sink.samples(0, 2)) {
    // Xử lý frame...
    sample.close(); // Bắt buộc đóng sample để tránh tràn bộ nhớ GPU
  }
}
```

## 2. Cắt và chuyển đổi định dạng trực tiếp trong JS
```ts
import { Input, Output, Conversion, ALL_FORMATS, Mp4OutputFormat, BufferTarget, BlobSource } from 'mediabunny';

const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() });

const conversion = await Conversion.init({
  input,
  output,
  trim: { start: 0, end: 10 },
  video: { width: 1080, height: 1920, fit: 'cover' },
});
await conversion.execute();
```

## Lưu ý
- Luôn gọi `.close()` ngay sau khi dùng xong mỗi frame để giải phóng decoder WebCodecs.
- Với các tác vụ hậu kỳ nặng (filter phức tạp, chuẩn hóa `loudnorm`, nén hàng loạt), bàn giao sang Công đoạn 5 (`ffmpeg-render-export`).
