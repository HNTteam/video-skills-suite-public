# Dáng trung gian và kho hình theo nhu cầu

Áp dụng cho hoạt hình dọc và ngang trong mẫu hiện có. Khi lập storyboard và sau khi xem thử, Agent tự rà từng lần đổi dáng, thực hiện các bước dưới đây rồi tiếp tục dựng. Dùng công cụ tạo ảnh tích hợp của Agent khi thật sự thiếu tranh. Không cần yêu cầu người dùng chuẩn bị từng dáng.

## Chọn cách nối

1. Đọc lời, góc máy, chân trụ, hướng nhìn, tay giữ vật và điểm chạm. Phân biệt cắt cảnh có chủ đích với giật trong cùng góc máy. Xem khung trước, tại điểm chuyển và sau đó ở tốc độ thật rồi ở 0,5×.
2. Chạy `npm run mascot:poses -- --catalog` tại thư mục suite. Tìm trong `drawings` và `learned`. Ưu tiên hình đúng trang phục, góc và hướng chuyển động. Dùng lại nguyên mô tả trong kho nếu phù hợp. Kiểm tra ảnh thực, không suy từ tên tệp.
3. Dùng `cungBeats` và `cauBeats` theo giây tính từ đầu cảnh. Động tác `ask`, `point`, `offer`, `bend` dành cho Mít. Động tác `reach`, `receive`, `react` dành cho Na. `gestureSec` co giãn thời gian động tác, giữ nguyên đồng hồ thoại. `still` giữ tranh gốc. Tranh gốc đúng đường dẫn question, point_dramatic của Mít và explain_one_hand của Na tự nhận động tác tương ứng. Động tác đo trên đúng mẫu, không ép lên trang phục hoặc hình khác.
4. Đưa và nhận vật dùng cùng `atSec`, `gestureSec` và `propSprite` (PNG trong public). Căn hai lòng bàn tay tại mốc 55/69 thời lượng. Khi hai nhân vật cách xa, dùng cận cảnh điểm chạm hoặc chỉnh bố cục trước khi chuyển vật. Đừng để đạo cụ bay hay hiện hai lần. Nếu cảnh sau vẫn cầm vật, truyền lại `propSprite` cho `react`.
5. Nếu còn nhảy hình, đặt `via` trên mốc **đích**, theo thứ tự từ dáng trước tới dáng sau. Chọn 1–3 hình cho lần đổi tư thế nhanh, tăng thêm nếu cần. `leadSec` là thời gian dẫn vào mốc. Đảm bảo mỗi hình có ít nhất một khung. Với chạy bộ, đặt tranh xen giữa đúng pha trong `actionFrames`, giữ độ dài bước và cao độ sàn. Với `actionVideo`, clip đã cung cấp quyết định chuyển động.
6. Khi thiếu hình sau khi tra kho, dùng `pose:<id>` cho vị trí thiếu trong `via`, `actionFrames`, sprite của nhân vật hoặc mốc diễn. Khai báo mỗi id một lần trong `poseNeeds` cùng cấp với `scenes`. Chọn id chữ thường ASCII bắt đầu bằng chữ cái, có thể kèm số và dấu gạch ngang. Các góc hợp lệ là `front`, `three_quarter`, `profile`, `back`.

Ví dụ mô tả một dáng còn thiếu của Mít trong lúc Na nói. Chỉ tạo nếu kiểm tra thực tế cho thấy cần dáng này.

```json
{
  "title": "Nhịp chuyển tay",
  "fps": 24,
  "poseNeeds": {
    "doi-tay": {
      "actor": "cau", "angle": "three_quarter",
      "description": "Mít mặc áo khoác gốc, kính trên đầu, từ hai bàn tay ngửa sang co tay phải trước ngực, ngón trỏ mới nhấc, tay trái hạ về hông, mắt nhìn theo ngón tay. Hướng phải trước khi lật trong cảnh."
    }
  },
  "scenes": [{
    "id": "chi-tay", "kind": "dialogue_two_shot", "durationSec": 3,
    "speaker": "cung", "framing": "full_body",
    "cungBeats": [{"atSec": 0, "gesture": "reach"}],
    "cauBeats": [
      {"atSec": 0, "gesture": "ask", "gestureSec": 1.1},
      {"atSec": 1.3, "gesture": "point", "via": ["pose:doi-tay"], "leadSec": 0.1}
    ]
  }]
}
```

## Tạo và kiểm tra

- Trước bước tài nguyên, chạy `npm run mascot:poses -- --project <tập>`. Hai bước tài nguyên và dựng tự rà lại. Khi thấy yêu cầu còn thiếu, Agent đọc `02-assets/mascot-poses/requests.json` và **tiếp tục xử lý ngay**. Nếu danh sách trống thì bỏ qua tạo hình.
- Với từng yêu cầu, mở ảnh gốc `reference`, bảng nhân vật tương ứng và hai dáng kề trong `uses`. Nếu là động tác, lấy khung sát điểm chuyển làm tham chiếu. Kèm ảnh thực vào công cụ tạo ảnh, dùng `prompt` cùng bối cảnh, trang phục, hướng nhìn và chân trụ. Tạo đúng một dáng toàn thân, khép miệng, không chữ, nền trong. Ghi PNG vào `candidate`. Giữ chiều cao vẽ chiếm ít nhất 65% khung, chừa viền trong suốt, cạnh 96–4096 px. Không ghi vào kho gốc. Nếu thiếu công cụ, dùng dáng đã duyệt tương đương hoặc đổi cách cắt, báo rõ phần chưa tạo được.
- Chạy lại lệnh kiểm kê để nhận `reviewTemplate` chứa mã ảnh mới. Mở ảnh so với mẫu và hai dáng kề. Soi mặt, miệng, bàn tay, gối, giày, đuôi, kính, hướng và tỉ lệ. Tạo lại riêng hình sai. Agent chỉ đánh dấu các mục đã tự kiểm tra là `true`, ghi bản sao mẫu vào đường dẫn `review`. Thay ảnh thì kiểm lại từ đầu. Không tự động đánh dấu hàng loạt.
- Chạy `npm run mascot:poses -- --project <tập> --accept <id> --checked <sha256-vừa-xem>`. Lặp đến khi `missing` bằng 0. Chạy tiếp bằng `pipe:run` để nhận đúng thư mục ảnh của tập. Lệnh Remotion trực tiếp không phân giải `pose:`. Ảnh đã đạt được lưu riêng trong `studio-library/private/mascot-poses` theo mẫu gốc, nhân vật, góc và mô tả. Đổi thiết kế hay sửa tệp thì phải kiểm tra lại. Không đăng kho này lên GitHub.

## Khóa khẩu hình

- Dùng hình có neo đúng góc trong suốt câu. Mặt và miệng chung hệ tọa độ, cùng tỉ lệ hai trục. Giữ nhịp thoại gốc khi đổi thời lượng động tác. Không trộn mờ hai khuôn mặt.
- Na có một đường giáp xanh–trắng duy nhất. Giữ khóe miệng liền hàm, khoang tối, lưỡi nằm trong khoang. Loại nét móc, dải trắng, răng nhọn và nếp họng đè lưỡi. Đối chiếu `CUNG_V3.0_Kiem_dinh_mieng_Animation.md` trong thư mục Mascot. Mít dùng sáu khẩu hình đúng vị trí theo góc, không đè miệng thứ hai lên miệng cũ.
- Tranh bổ sung `pose:` và `bend` chỉ dùng cho người nghe, hành động im lặng hoặc khung `rest`. Trong câu nói cần hình mới, ưu tiên động tác có neo sẵn hoặc chuyển góc tại khoảng nghỉ. Dáng thoại mới phải được hiệu chỉnh neo riêng và kiểm cả sáu trạng thái trước khi dùng.
- Xem lại sau khi ghép, gồm chuỗi khép, hé, mở, tròn, khép, các khung đổi dáng và đoạn chuyển vật. Nếu sai, sửa, tạo lại và xem lại đoạn đó trước khi giao.
