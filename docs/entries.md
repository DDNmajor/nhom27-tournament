# Dữ liệu người chơi trong giải và hồ sơ

Lợi (đăng ký, duyệt, check-in), Khánh (tab Người chơi, trang hồ sơ) và Dũng (bắt đầu giải) dùng chung
các dạng dữ liệu dưới đây. Phần **đọc** đã chạy với dữ liệu mẫu (`npm run db:seed`); phần **ghi**
là việc #14 của Lợi.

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

Phần ghi (Lợi), đường dẫn theo trang thiết kế:

| Method | Đường dẫn                     | Quyền       |
| ------ | ----------------------------- | ----------- |
| POST   | `/tournaments/:id/entries`    | Đăng nhập   |
| DELETE | `/tournaments/:id/entries/me` | Đăng nhập   |
| POST   | `/tournaments/:id/check-in`   | Đăng nhập   |
| PATCH  | `/entries/:id`                | Ban tổ chức |

Ghi xong thì phát `RealtimeEvent.EntriesUpdated` (xem [realtime.md](realtime.md)).

## `GET /api/me/tournaments` (Lợi làm, chưa chạy)

Dữ liệu trang "Giải của tôi" (Khánh). Cần đăng nhập, chỉ trả dữ liệu của chính người đó. Dạng dữ
liệu đã chốt (`MyTournamentsResponse`), nên Khánh làm giao diện với dữ liệu giả cùng dạng trong lúc
chờ.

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
