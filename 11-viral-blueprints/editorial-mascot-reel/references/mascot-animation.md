# Mascot Animation — cách hoạt động & cách mở rộng

File: `tracks/01-remotion-social/src/templates/editorial-mascot/Mascot.tsx`

## Khung xương
- Vai trái `(138,276)`, vai phải `(222,276)`; cánh tay trên 58px, cẳng tay 54px (viewBox 360×450).
- Góc vai: `0°` = buông thẳng, dương = mở ra ngoài, `180°` = giơ thẳng lên. Góc khuỷu cộng dồn.
- Thông số mặt: `eyeOpen`, `pupilX/Y`, `brow` (-1 cau, 1 nhướn), `smile` (-1..1), `mouthBase` (há nền), `headTilt`, `bodyLean`, `hop` (nhún).

## Các lớp chuyển động (chồng lên nhau mỗi frame)
1. **Pose blend:** `spring(damping 13, stiffness 150)` nội suy toàn bộ thông số từ pose trước → pose mới (có overshoot nhẹ = sống động).
2. **Squash & stretch:** co 5% trong 4 frame đầu, giãn 4% tới frame 9.
3. **Hop:** nhảy lên `hop` px theo nửa chu kỳ sin trong 12 frame (pose surprised/idea/celebrate).
4. **Idle:** thở `sin(f/17)·1.2%`, đung đưa `sin(f/41)·1.3°`.
5. **Chớp mắt:** chu kỳ ~3,3s lệch 0/9/18 frame, 5 frame (đóng-mở).
6. **Nhép miệng:** theo `wordTimes` của phụ đề: mỗi từ một vòng `sin(πp)`; đang nói thì gật đầu `sin(f/3.2)`.
7. **Đạo cụ:** fade/scale vào khi pose đã chuyển ~35%, pose cũ fade ra trong 40% đầu.

## Thêm pose mới
```ts
// trong POSES
'facepalm': { rShoulder: 40, rElbow: 140, rHand: 'open', headTilt: 10, eyeOpen: 0.2, smile: -0.5 },
```
rồi thêm tên vào `MascotPose` trong `theme.ts`. Kiểm tra bằng `npx remotion still ... --frame=<f>` ở 3 frame: trước, giữa, sau lúc đổi pose.

## Gợi ý map từ khóa → pose (khi viết `mascotBeats`)
| Ý câu | Pose |
|---|---|
| Hook gây sốc / sai lầm | `shocked` → `confused` |
| Đặt câu hỏi, "tại sao" | `thinking` |
| Chỉ vào thẻ/màn hình, "đây này" | `pointing` |
| Giải pháp, mẹo | `idea` |
| Soi chi tiết, kiểm tra | `magnifying` |
| Thao tác máy/AI | `laptop` |
| Con số/khẩu hiệu ngắn | `sign` + `mascotSignText` |
| Kết quả tốt, chốt | `thumbs-up` |
| Chào/CTA | `wave` |
