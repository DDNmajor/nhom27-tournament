# Dữ liệu người chơi trong giải và hồ sơ

Lợi (đăng ký, duyệt, check-in), Khánh (tab Người chơi, trang hồ sơ) và Dũng (bắt đầu giải) dùng chung
các dạng dữ liệu dưới đây. Phần **đọc** và phần **ghi** (đăng ký, duyệt, check-in: việc #14 của
Lợi) đều đã chạy với dữ liệu mẫu (`npm run db:seed`).

- Kiểu dữ liệu: `server/src/modules/entries/entry.types.ts`, `server/src/modules/users/user.types.ts`
  (server) và `client/src/api/types.ts` (client). Sửa một bên thì sửa cả bên kia và file này.

## `GET /api/tournaments/:id/entries`

Ai cũng xem được. Trả về **mọi** lượt đăng ký, kể cả chờ duyệt và bị loại; giao diện tự lọc (ví dụ
tab Người chơi công khai ẩn lượt bị loại, trang quản lý thì hiện hết).

```json
{
  "tournamentId": 2,
  "maxParticipants": 16,
  "counts": { "total": 8, "pending": 0, "approved": 8, "rejected": 0, "checkedIn": 5 },
  "items": [
    {
      "id": 6,
      "tournamentId": 2,
      "status": "approved",
      "checkedIn": true,
      "checkedInAt": "2026-12-06T13:32:44.000Z",
      "seed": 1,
      "teamName": null,
      "teamMembers": null,
      "createdAt": "2026-12-06T13:32:43.997Z",
      "player": { "userId": 3, "displayName": "Akira", "mainCharacter": null }
    }
  ]
}
```

Quy ước:

1. **Thứ tự:** hạt giống trước (1, 2, 3…), người chưa có hạt giống xếp sau theo thời điểm đăng ký.
2. **`status`:** `pending` chờ duyệt, `approved` đã được tham gia, `rejected` bị loại. Giải tắt
   "cần duyệt" thì đăng ký xong là `approved` luôn.
3. **`checkedIn`:** chỉ là `checkedInAt !== null`, có sẵn để giao diện khỏi tự tính.
4. **`counts.checkedIn`:** số người **đã duyệt và đã check-in**, tức số người sẽ vào nhánh nếu bắt
   đầu giải lúc này. Lượt bị loại dù đã check-in cũng không tính.
5. **Đội (P1):** `teamName` + `teamMembers` (mảng tên, chỉ là chữ). Đấu cá nhân thì cả hai là `null`.
6. **Thời gian** là ISO 8601 theo UTC; hiển thị bằng `formatDateTime` (`client/src/lib/labels.ts`).
7. Người chơi không kèm email.

Dũng lấy người vào nhánh bằng `EntriesService.findEligibleForBracket(tournamentId)` (đã lọc đã duyệt

- đã check-in, đã sắp theo hạt giống), không tự viết lại điều kiện.

## Phần ghi: đăng ký, hủy, check-in, ban tổ chức sửa (Lợi, việc #14)

| Method | Đường dẫn                     | Quyền                          | Thân                                   | Trả về          |
| ------ | ----------------------------- | ------------------------------ | -------------------------------------- | --------------- |
| POST   | `/tournaments/:id/entries`    | Đăng nhập                      | `{}` hoặc `{ teamName, teamMembers? }` | 201 `EntryView` |
| DELETE | `/tournaments/:id/entries/me` | Đăng nhập                      | (không có)                             | 204             |
| POST   | `/tournaments/:id/check-in`   | Đăng nhập                      | (không có)                             | 200 `EntryView` |
| PATCH  | `/entries/:id`                | Ban tổ chức của giải, quản trị | `{ status?, seed?, checkedIn? }`       | 200 `EntryView` |

Kiểu thân: `RegisterEntryInput`, `UpdateEntryInput` (`client/src/api/types.ts`; bản gốc
`server/src/modules/entries/dto/`).

**Đăng ký** (`POST /tournaments/:id/entries`)

- Chỉ khi giải đang `registration`. Giải cần duyệt → lượt mới `pending`, không → `approved` luôn.
- **Còn chỗ** khi số lượt `pending` + `approved` chưa đạt `maxParticipants`. Lượt chờ duyệt cũng
  giữ chỗ để không nhận quá số người; lượt bị loại thì nhả chỗ.
- Mỗi người một lượt mỗi giải. Đã đăng ký → 409. Đã bị loại → 409 riêng, không đăng ký lại được.
- Đội: `teamName` (tối đa 64 ký tự) và `teamMembers` (tối đa 10 tên, chỉ là chữ). Gửi
  `teamMembers` mà không có `teamName` → 400. Giải chưa có cột "đấu theo đội" nên giải nào cũng
  nhận cả đăng ký cá nhân lẫn đội.

**Hủy đăng ký** (`DELETE /tournaments/:id/entries/me`)

- Xóa hẳn lượt đăng ký để nhả chỗ. Chỉ trước khi giải bắt đầu (`registration`, `check_in`).
- Lượt đã bị loại → 409: không cho hủy rồi đăng ký lại để lách việc bị loại.

**Check-in** (`POST /tournaments/:id/check-in`)

- Chỉ khi giải đang `check_in` và lượt đã `approved`. Đã check-in rồi thì trả lại như cũ, không
  lỗi, không phát sự kiện.

**Ban tổ chức sửa** (`PATCH /entries/:id`): gửi khóa nào đổi khóa đó, gửi được nhiều khóa một lúc.
Chỉ trước khi giải bắt đầu; giải đã bắt đầu → 409 (danh sách đã chốt). Không phải ban tổ chức → 403.

- `status`: duyệt / loại / đưa về chờ duyệt. Duyệt khi số lượt `approved` đã bằng
  `maxParticipants` → 409. Rời trạng thái `approved` thì bỏ check-in; bị loại thì bỏ cả hạt giống.
  Duyệt xong, người chơi nhận thông báo `entry_approved` ở chuông.
- `checkedIn`: `true` check-in thay, `false` hủy check-in. Chỉ khi giải đang `check_in`; check-in
  thay lượt chưa duyệt → 409.
- `seed`: 1 đến `maxParticipants`, `null` bỏ hạt giống. Số đó đang thuộc người khác thì **hai người
  đổi chỗ** (người kia nhận hạt giống cũ của người này, có thể là `null`), nên không bao giờ trùng.
  Lượt bị loại không xếp hạt giống được (409).

**Chung**

- Mọi thao tác ghi chạy trong một transaction có khóa hàng giải (giống API bắt đầu giải của Dũng):
  hai người đăng ký cùng lúc không vượt số người tối đa; check-in không chen vào lúc đang sinh nhánh.
- Giải nháp của người khác → 404 như giải không tồn tại (giống `GET /tournaments/:id`).
- Ghi xong (sau khi commit) server phát `entries.updated` với `{ tournamentId }`
  ([realtime.md](realtime.md)). Tab Tổng quan, tab Người chơi và trang Duyệt và check-in đều đã nghe.

| Mã  | Khi nào                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------- |
| 400 | Dữ liệu sai, có khóa lạ, thân `PATCH` rỗng, hạt giống ngoài 1..`maxParticipants`, thành viên mà thiếu tên đội |
| 401 | Chưa đăng nhập                                                                                                |
| 403 | `PATCH /entries/:id` mà không phải ban tổ chức của giải                                                       |
| 404 | Không có giải / lượt đăng ký; giải nháp của người khác; hủy hoặc check-in khi chưa đăng ký                    |
| 409 | Sai bước của giải, đã đủ người, đã đăng ký, đã bị loại, lượt chưa duyệt mà check-in, giải đã bắt đầu          |

## `GET /api/me/tournaments`

Dữ liệu trang "Giải của tôi" (Khánh). Cần đăng nhập (không có token hoặc token hết hạn → 401), chỉ
trả dữ liệu của chính người đó. Dạng dữ liệu: `MyTournamentsResponse`.

```json
{
  "entries": [
    {
      "tournamentId": 5,
      "name": "Weekly #5 · Đang đăng ký",
      "game": "Street Fighter 6",
      "format": "single_elimination",
      "status": "registration",
      "startsAt": null,
      "checkInStartsAt": null,
      "entryId": 30,
      "entryStatus": "rejected",
      "checkedIn": false,
      "teamName": null
    }
  ],
  "organized": [
    {
      "tournamentId": 6,
      "name": "Giải nháp của tôi",
      "game": "Tekken 8",
      "format": "single_elimination",
      "status": "draft",
      "startsAt": null
    }
  ]
}
```

Khác `GET /users/:id` (hồ sơ công khai) ở 3 chỗ:

- `entries` có cả lượt **bị loại** (người chơi cần biết mình bị từ chối).
- `entries` có `checkedIn`.
- `organized` có cả **giải nháp**. Danh sách giải công khai ẩn giải nháp, nên đây là chỗ duy nhất
  ban tổ chức tìm lại giải mình đang soạn.

Sắp xếp: `entries` theo thời điểm đăng ký, `organized` theo thời điểm tạo, mới nhất trước.
Trận đang chờ mình báo tỉ số **không** nằm ở đây: đó là `GET /me/matches` của Hòa (P1).

## `GET /api/users/:id`

Hồ sơ công khai, ai cũng xem được. **Không** có email hay vai trò.

```json
{
  "id": 3,
  "displayName": "Akira",
  "mainCharacter": null,
  "createdAt": "2026-12-06T13:32:43.792Z",
  "tournaments": [
    {
      "tournamentId": 3,
      "name": "Weekly #3 · Đang đấu (8 người)",
      "game": "Street Fighter 6",
      "format": "single_elimination",
      "status": "ongoing",
      "startsAt": null,
      "entryId": 14,
      "entryStatus": "approved",
      "teamName": null
    }
  ],
  "organized": []
}
```

- `tournaments`: giải đã đăng ký, bỏ lượt bị loại và giải nháp, mới nhất trước.
- `organized`: giải người này tổ chức, bỏ giải nháp, mới nhất trước.
- Thứ hạng cuối mỗi giải sẽ thêm sau khi Dũng làm việc #15.
- Sửa hồ sơ, đổi mật khẩu (`PATCH /users/me`, `PATCH /users/me/password`) là việc #19 của Huy.
