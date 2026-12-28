---
name: motion-styles-20
description: 20 mẫu motion graphic dựng sẵn (neon, particles, kinetic type, split-flap, retro VHS, glassmorphism, comic, pixel art, art deco, blueprint…) xuất MP4 hoặc LỚP TRONG SUỐT để phủ lên video. Dùng khi cần thẻ mở đầu, hook chữ, thẻ thông báo/khai trương/LIVE, nền chuyển động hay overlay ngắn 3–8 s theo một phong cách có tên.
---

# 20 mẫu motion graphic (thẻ chữ · overlay · nền)

Mỗi kiểu là 1 file `templates/<kiểu>/template.html` vẽ bằng canvas, tất định theo thời gian → render từng khung chính xác, không cần mạng. Chỉ đổi tham số; không viết lại từ đầu.

| Kiểu | Hợp cho | Kiểu | Hợp cho |
|---|---|---|---|
| `kinetic-type` | hook chữ đập theo nhịp, quảng cáo | `split-flap` | bảng sân bay: thông báo, khai trương, đếm ngược |
| `neon-glow` | biển neon: LIVE, OPEN, sự kiện tối | `particles` | chữ/logo tụ từ hạt rồi nổ |
| `retro-vhs` | synthwave 80s, hoài niệm | `glassmorphism` | UI kính mờ: giới thiệu app |
| `comic-book` | trang truyện tranh, meme, reveal vui | `pixel-art` | 8-bit, game, trẻ em, CTA vui |
| `art-deco` | sang trọng, cưới, sự kiện | `blueprint` | kỹ thuật, quy trình "làm thế nào" |
| `gradient-mesh` | nền mềm, thẻ trích dẫn | `liquid-morph` | khối chrome lỏng, nền thương hiệu |
| `holographic` | foil cầu vồng, thời trang, Y2K | `wireframe-3d` | vật thể 3D lưới tự vẽ rồi xoay |
| `isometric` | thành phố khối, tăng trưởng, dữ liệu | `clay-3d` | đồ chơi đất sét nảy, trẻ em |
| `halftone` | in chấm, pop-art, editorial | `bauhaus` | lưới hình học màu cơ bản |
| `neo-brutalism` | UI viền đen dày: SaaS, startup | `ascii-art` | chữ ASCII, terminal, hacker |

Màu, chữ mặc định và giới hạn độ dài chữ từng kiểu: [references/style-notes.md](references/style-notes.md). Hợp đồng phong cách đầy đủ của 1 mẫu (mẫu cho mọi kiểu): [references/upstream-neon-glow-SKILL.md](references/upstream-neon-glow-SKILL.md).

## Chạy

```
node 15-community-styles/motion-styles-20/scripts/render.mjs <kiểu> out.mp4 --text "KHAI TRƯƠNG" --sub "Thứ 7 · 9h" --w 1080 --h 1920 --dur 5
node .../render.mjs neon-glow overlay.mov --text "LIVE" --alpha        # lớp trong suốt ProRes 4444 (.webm = VP9 alpha)
node .../render.mjs split-flap check.png --text "SALE 50%" --still 2.5 # 1 khung để kiểm
```

Tham số chung: `--w --h` (mọi tỉ lệ; bố cục tính theo cạnh ngắn) · `--dur` · `--fps` · `--text` / `--sub` (`--sub ""` để ẩn) · `--set c1=ff2a1a --set bg=000000` (khoá màu: `bg c1 c2 c3`) · `--alpha` · `--audio nhac.mp3` · `--still <giây>`.
Chữ có dấu tiếng Việt → tự dùng Be Vietnam Pro (trong `studio-library/fonts` + before-after-compare); `--font goc` để giữ phông gốc của mẫu.
Cần: ffmpeg + Playwright có sẵn trong `kit/` (cài bằng `npm run setup`) + Chrome/Edge của máy. Không cần pip.

## Quy trình

1. Chốt 3 thứ (chỉ hỏi khi thiếu): chữ (`text`/`sub`), khung (9:16 · 1:1 · 4:5 · 16:9), độ dài. Màu thương hiệu → `bg/c1/c2/c3`.
2. Render `--still` ở ~10 %, 40 %, 80 % thời lượng, xem: chữ nằm trong khung với lề 5 %, đọc được, đủ tương phản. Tràn chữ → rút ngắn chữ.
3. Render MP4, hoặc `--alpha` để phủ lên footage: `ffmpeg -i footage.mp4 -i overlay.mov -filter_complex "[0][1]overlay=0:0" -c:a copy out.mp4`. Trong Xưởng Dựng: kéo file `.mov`/`.webm` vào track Lớp phủ.
4. Sửa template chỉ khi brief cần đổi cấu trúc: `draw(t)` phải là hàm thuần của `t` (dùng `rnd()` sau `reseed(n)`, không `Math.random()`/`Date.now()`), kích thước theo `U` (cạnh ngắn), không tải gì từ mạng.

Tránh: câu dài (mỗi mẫu chịu 1–3 từ chính), phông mảnh, nền sáng cho neon.

Nguồn và giấy phép: [LICENSE-NOTICE.md](LICENSE-NOTICE.md).
