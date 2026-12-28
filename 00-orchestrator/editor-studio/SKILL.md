---
name: editor-studio
description: >-
  Bước CHỈNH TAY tuỳ chọn sau khi đã dựng xong trên chat: mở bản demo của dự án trong trình edit cục bộ
  "Xưởng Dựng" (npm run pipe:edit / editor.cmd) để người dùng sửa lại vài điểm (cắt, dời, phụ đề, SFX, chuyển cảnh,
  thêm ảnh/clip), rồi người dùng bấm "Xuất hoàn thiện" (master + QC + bàn giao bằng bản đã chỉnh). Không dùng để dựng
  từ đầu. Dùng khi người dùng muốn "tự chỉnh lại", "mở trình edit", "sửa tay vài chỗ sau demo", khi agent cần sửa giùm
  trên timeline đang mở (editor:cli), hoặc khi chat dựng lại bản mới sau khi người dùng đã chỉnh tay.
---

# Xưởng Dựng — chỉnh tay sau demo (`editor-studio`)

**Vị trí trong dây chuyền:** dựng trên chat (`pipe:run … --stage render,demo`) → demo → *(tuỳ chọn)* chỉnh tay trong
Xưởng Dựng → **Xuất hoàn thiện**. Trình edit **không dựng từ đầu** (không có nút "dự án trống"); màn hình đầu chỉ liệt kê
dự án đã dựng qua dây chuyền, mới nhất trước, kèm ảnh bìa, demo vN, trạng thái `chờ chỉnh` / `đang chỉnh` / `đã xuất`.

## Sau mỗi demo (agent làm)
1. `pipe:demo` tự chuẩn bị timeline **nhiều lớp** theo hướng edit của dự án (xem bảng "Hướng nào tách lớp được" bên dưới), không
   nhân đôi phụ đề/giọng/SFX. Hướng có engine Remotion: render 1 lượt **hình sạch** (tắt chữ/phụ đề, tắt tiếng); dữ liệu không đổi →
   dùng lại (~2 s); đổi → render lại. Lỗi chuẩn bị chỉ in cảnh báo + `editor/prepare.log`, **không chặn demo**
   (thử lại: `npm run editor:import -- --project <du-an>`). Engine chưa có công tắc render hình sạch → tự vá
   (sao lưu `editor/engine-backup/`; công tắc mặc định TẮT → render y như cũ).
2. Hỏi người dùng bằng nút: **Duyệt luôn** (`pipe:approve` → master như cũ) | **Mở trình edit để chỉnh**
   (`npm run pipe:edit -- --project <du-an>`, hoặc bấm đúp `editor.cmd` — dự án vừa dựng nằm đầu danh sách).

## Người dùng làm trong trình edit
Cắt (S) · kéo mép cắt gọn · dời có hút dính · xoá (Delete) · xoá + dồn (Shift+Delete) · nhân bản (Ctrl+D) · hoàn tác (Ctrl+Z / Ctrl+Y) ·
tốc độ · keyframe vị trí/tỉ lệ/xoay/độ mờ + easing · crop · hình hiện dần/mờ dần · âm lượng + fade · chuyển cảnh · sửa phụ đề từng từ ·
thêm SFX/nhạc từ `studio-library` · **kéo thêm ảnh/clip/âm thanh** (chép vào dự án, file gốc giữ nguyên) · ảnh tĩnh → chuyển động
máy quay (phóng, lia, Ken Burns, parallax 2 lớp — keyframe, **không phải video AI**) · đổi tỉ lệ 9:16 / 16:9 / 1:1.
- **Xem nhanh**: xuất nửa độ phân giải từ proxy (~2 phút cho 92 s) để xem lại — không bàn giao, không chuẩn hoá độ to.
- **Xuất hoàn thiện**: hỏi xác nhận 1 lần → xuất full → `pipeline.mjs` master -14 LUFS + QC → `06-master-qa/master.mp4`,
  `07-delivery`, thư mục Nghiệm thu; `pipeline.state.json › editorTimeline.useEdited = true`, `approvedBy: "editor"` để bàn giao
  dùng bản đã chỉnh, không dùng `rendered.mp4` của demo. **Người dùng bấm nút = duyệt bản đó. Agent KHÔNG bấm, KHÔNG gọi
  `/api/finalize` hay `pipeline.mjs finalize-edited` thay người dùng.** Không chỉnh gì → đường cũ `pipe:approve` → master giữ nguyên.

## Chat dựng lại sau khi đã chỉnh tay
`pipe:demo` / `pipe:edit` / nút "Cập nhật từ bản dựng mới nhất" **không ghi đè im lặng**: bản đang chỉnh nằm nguyên trong lịch sử
(`editor/history/`), bản mới dựng bên cạnh; chỉnh tay ở cảnh / phụ đề / SFX mà chat KHÔNG đổi được mang sang (khoá `scene:<id>`, `cut:<n>`, `text:main`,
`cap:<id>:<n>`, `sfx:…`, `voice`, `bgm`), clip người dùng tự thêm được giữ; phần chat đã đổi → dùng bản mới và **liệt kê** "không
mang sang được" (CLI in ra, giao diện hiện banner). Báo danh sách đó cho người dùng.

## Agent sửa giùm khi trình edit đang mở
```bash
npm run editor:cli -- show     --project <du-an> [--json]
npm run editor:cli -- apply    --project <du-an> --ops ops.json --dry-run   # rồi chạy lại không --dry-run
npm run editor:cli -- history  --project <du-an>
npm run editor:cli -- restore  --project <du-an> --rev <số>
```
- Viết `ops.json` ngắn (không viết lại cả timeline); `apply` kiểm tra hợp lệ + revision trước khi ghi. Giao diện tự tải bản mới;
  phần người dùng đang sửa dở được cất thành bản nháp (nút "Khôi phục bản của tôi").
- Thao tác: `add-clip` · `update-clip {id,patch}` · `delete-clip {id,ripple?}` · `move-clip` · `split-clip {id,at}` · `duplicate-clip` ·
  `add-track` · `update-track {id,patch}` · `set-settings {patch}` · `add-asset` · `set-caption-words {id,words}` · `ripple-trim {id,edge,frames}`. Thời gian = **frame** (`settings.fps`).

## Hướng nào tách lớp được (v3.2)
| Hướng | Tách thành lớp riêng | Còn nằm trong hình / ghi chú |
|---|---|---|
| `editorial-mascot` | hình sạch theo cảnh · phụ đề karaoke (sửa từng từ) · giọng · nhạc nền (duck) · đúng các SFX engine tự sinh | — |
| `remotion-social` (mẫu `MainVideo`) | nền sạch · **tiêu đề + phụ đề thành chữ sửa được** (cùng phông/màu/hiệu ứng nảy) · giọng · nhạc nền · whoosh/`sfx-cues.json` của bước master | `MainVideo.tsx` đã viết riêng cho dự án (khác mẫu gốc) → **ĐÃ GỘP** + giao diện ghi lý do |
| `talking-head-vi` | **đoạn cắt thật trên footage gốc** (điểm vào/ra trên nguồn; kéo mép = lấy lại khoảng lặng đã cắt, các đoạn sau tự dồn) · tiếng máy quay nằm trong chính đoạn đó · zoom/punch-in → keyframe · phụ đề + SFX **gắn với đoạn** (dời/xoá/cắt gọn đoạn thì đi theo) · B-roll · lớp phủ (giữ trong suốt) · nhạc nền | cần các file kế hoạch JSON trong `04-build-render/talking-head/` (dưới); thiếu → **ĐÃ GỘP** + lý do. Footage gốc không bao giờ bị sửa (ngoài workspace → chép 1 bản vào `editor/media/source/`); xem trước bằng proxy (VFR → CFR, video điện thoại xoay đúng chiều) |
| hướng khác (`fast-media`, `reference-remake`, `3d-cinematic`, …) | — | 1 clip **ĐÃ GỘP** (giao diện báo rõ) |

**talking-head — để Xưởng Dựng tách được**, sau mỗi bước script hãy chép file kế hoạch vào `04-build-render/talking-head/`
(tên tuỳ ý, nhận theo nội dung): `cut.plan.json` (cut-silence, bắt buộc) · `zoom.plan.json` (face-zoom-highlight) ·
`<out>.plan.json` (auto-subtitle) · `sfx_cues.json` + `<out>.sfxreport.json` (add-sfx) · tuỳ chọn `talking-head.json`
khai B-roll / lớp phủ đã ghép vào hình:
```json
{ "broll":    [{ "file": "../../02-assets/broll.mp4", "atSec": 10, "durSec": 3, "inSec": 0, "x": -516, "y": -264, "scale": 0.4 }],
  "overlays": [{ "file": "../../02-assets/logo.png",  "atSec": 2,  "durSec": 6, "x": 700,  "y": -420, "scale": 0.21 }] }
```
(`x`,`y` = lệch tâm theo px khung timeline; `scale` theo khung; đường dẫn tương đối theo thư mục file này). Video cuối của chuỗi =
`04-build-render/rendered.mp4`. Ops riêng: `ripple-trim {id, edge:"L"|"R", frames}`; `move-clip` mang theo clip gắn (`withLinked:false` để tắt).

(v3.2.1) Có `*.sfxreport.json` của add-sfx thì cả bước master lẫn Xưởng Dựng KHÔNG tự thêm whoosh ở điểm cắt (add-sfx đã đặt — tránh 2 lần). Zoom plan không có `track.json` đo mặt thật → giao diện ghi "không đo mặt".

## Dự án ĐÃ GỘP (không tách lớp)
1 clip **ĐÃ GỘP** (giao diện báo rõ + lý do). Chỉnh được: cắt bớt/cắt đôi, chuyển cảnh, chèn ảnh/clip/chữ phủ lên, thêm SFX/nhạc,
âm lượng/fade. Không sửa được chữ/phụ đề/tiếng nằm sẵn trong hình.
