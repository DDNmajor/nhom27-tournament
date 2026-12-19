# API giải đấu

Owner: Lợi (việc #9). Chi tiết từng khóa xem ở Swagger (http://localhost:4000/api/docs, mục `tournaments`).
Dạng dữ liệu trả về là `Tournament` (`server/src/modules/tournaments/tournament.entity.ts`,
`client/src/api/types.ts`). Ngày giờ là ISO 8601 theo UTC.

| API                                 | Ai gọi được                    | Ghi chú                                                                                               |
| ----------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `GET /api/tournaments`              | Ai cũng được                   | Danh sách công khai, luôn ẩn giải nháp. Tìm và lọc: `q`, `game`, `status`, `format`, `page`, `limit`. |
| `GET /api/tournaments/:id`          | Ai cũng được                   | Giải nháp: chỉ ban tổ chức của giải hoặc quản trị xem được, người khác nhận 404.                      |
| `POST /api/tournaments`             | Đã đăng nhập                   | Tạo giải ở trạng thái bản nháp; người tạo là ban tổ chức của giải.                                    |
| `PATCH /api/tournaments/:id`        | Ban tổ chức của giải, quản trị | Sửa thông tin: gửi khóa nào đổi khóa đó.                                                              |
| `PATCH /api/tournaments/:id/status` | Ban tổ chức của giải, quản trị | Chuyển trạng thái, thân `{ "status": "registration" }`.                                               |
| `DELETE /api/tournaments/:id`       | Ban tổ chức của giải, quản trị | Chỉ khi giải còn là bản nháp. Trả 204, không có nội dung.                                             |

## Vòng đời một giải

`draft` → `registration` → `check_in` → `ongoing` → `finished`

| Bước                        | Ai bấm                          | API                                                                                 |
| --------------------------- | ------------------------------- | ----------------------------------------------------------------------------------- |
| `draft` → `registration`    | Ban tổ chức bấm "Mở đăng ký"    | `PATCH /api/tournaments/:id/status`                                                 |
| `registration` → `check_in` | Ban tổ chức bấm "Mở check-in"   | `PATCH /api/tournaments/:id/status`                                                 |
| `check_in` → `ongoing`      | Ban tổ chức bấm "Bắt đầu giải"  | `POST /api/tournaments/:id/bracket` (Dũng, việc #15): sinh nhánh rồi đổi trạng thái |
| `ongoing` → `finished`      | Ban tổ chức bấm "Kết thúc giải" | `PATCH /api/tournaments/:id/status`                                                 |

- Chỉ đi tới, không lùi, không nhảy bước. Sai bước → 409 kèm lý do và bước tiếp theo, ví dụ
  `Không chuyển được giải từ "Bản nháp" sang "Đang check-in". Bước tiếp theo: "Đang đăng ký".`
- Mỗi lần sửa hoặc đổi trạng thái thành công, server phát `tournament.updated` với
  `{ tournamentId, status }` ([docs/realtime.md](realtime.md)). API sinh nhánh đổi `check_in` →
  `ongoing` thì cũng nên phát sự kiện này để trang giải đổi trạng thái ngay.

## Sửa giải: `PATCH /api/tournaments/:id`

- Thân giống `POST /api/tournaments` nhưng mọi khóa đều không bắt buộc.
- `null` chỉ dùng để xóa trống giới thiệu, luật, ảnh bìa, các mốc thời gian, số ván riêng. Gửi `null` cho
  tên, game, thể thức, số ván, số người tối đa, cần duyệt → 400 (lúc tạo giải cũng vậy).
- Đổi thể thức mà không gửi `bestOfOverrides`: số ván riêng cũ bị bỏ (thành `null`), vì mỗi thể thức có
  vòng đặc biệt khác nhau. Có gửi thì phải hợp với thể thức mới, không thì 400.
- Các mốc thời gian phải theo thứ tự: hết hạn đăng ký ≤ mở check-in ≤ bắt đầu (mốc trống thì bỏ qua).
  Mốc gửi lên được ghép với mốc đã lưu rồi mới kiểm tra. Sai → 400. Lúc tạo giải cũng kiểm tra như vậy.
- Giải đã bắt đầu (`ongoing`, `finished`): không đổi được thể thức, số ván mỗi trận, số ván riêng, số người
  tối đa → 409. Gửi lại đúng giá trị cũ thì vẫn được, vì form sửa giải gửi đủ mọi ô.
- Không hạ số người tối đa xuống dưới số người đã được duyệt → 409. Lượt chờ duyệt không tính ở đây:
  nếu hạ xuống dưới tổng chờ duyệt + đã duyệt thì giải tạm hết chỗ, không ai đăng ký thêm được, và
  ban tổ chức chỉ duyệt thêm được tới khi đủ số mới ([entries.md](entries.md), mục Phần ghi).
- Không đổi được trạng thái hay ban tổ chức qua API này: gửi `status` hoặc `organizerId` → 400.

## Mã lỗi

| Mã  | Khi nào                                                                                                                                                               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400 | Dữ liệu sai, có khóa lạ, số ván riêng không hợp thể thức, mốc thời gian sai thứ tự                                                                                    |
| 401 | Chưa đăng nhập hoặc token hết hạn (API cần đăng nhập)                                                                                                                 |
| 403 | Không phải ban tổ chức của giải                                                                                                                                       |
| 404 | Không có giải, hoặc giải nháp mà người xem không phải ban tổ chức                                                                                                     |
| 409 | Sai bước chuyển trạng thái; xóa giải không còn là bản nháp; giải đã bắt đầu mà đổi thể thức, số ván, số người tối đa; hạ số người tối đa xuống dưới số người đã duyệt |
