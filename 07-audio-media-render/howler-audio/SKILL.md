---
name: howler-audio
description: >-
  Phát, điều khiển âm lượng, làm mượt fade-in/fade-out và gom nhiều hiệu ứng âm thanh vào
  audio sprite trên trình duyệt bằng Howler.js. Dùng khi xây dựng bản xem trước tương tác
  hoặc ứng dụng web cần phát SFX và nhạc nền nhiều lớp.
---

# Bộ phận Phát & Điều khiển Âm thanh Web: Howler.js

Repo gốc: https://github.com/goldfire/howler.js

Dùng **Howler.js** cho các giao diện xem trước tương tác, điều khiển âm thanh đa lớp, fade mượt và audio sprite trên web. *(Lưu ý: khi render video offline bằng Remotion dùng `<Audio>`, còn chặng trộn âm thanh & chuẩn hóa loudness cuối dùng `ffmpeg-render-export`.)*

## Mẫu dùng chuẩn
```ts
import { Howl, Howler } from 'howler';

// Nhạc nền fade-in mượt
const bgm = new Howl({ src: ['/audio/theme.webm', '/audio/theme.mp3'], loop: true, volume: 0 });
bgm.play();
bgm.fade(0, 0.6, 1500);

// Audio Sprite cho nhiều SFX ngắn không độ trễ
const sfx = new Howl({
  src: ['/audio/sfx-sprite.mp3'],
  sprite: { whoosh: [0, 450], pop: [500, 180], chime: [750, 900] },
});
sfx.play('pop');

// Điều khiển tổng
Howler.volume(0.8);
```

## Quy tắc
- Cung cấp song song `.webm`/`.ogg` và `.mp3` để tương thích mọi trình duyệt.
- Luôn gọi `sound.unload()` khi unmount component React để giải phóng bộ nhớ Web Audio.
