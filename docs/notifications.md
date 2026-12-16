# Thông báo (chuông) và ảnh tải lên

Owner: Huy (việc #26).

## Các loại thông báo

| Loại (`type`)     | Khi nào                 | Ai nhận                                | Hàm gọi ở server              | Ai gọi                   |
| ----------------- | ----------------------- | -------------------------------------- | ----------------------------- | ------------------------ |
| `entry_approved`  | Lượt đăng ký được duyệt | Người đăng ký                          | `entryApproved(userId, giải)` | Lợi (#14), **chưa nối**  |
| `check_in_opened` | Giải mở check-in        | Người đã được duyệt mà chưa check-in   | `checkInOpened(giải)`         | Đã nối                   |
| `match_ready`     | Trận đủ hai người       | Hai người chơi                         | `matchReady(trận)`            | Dũng (#15), **chưa nối** |
| `score_reported`  | Một bên báo tỉ số trước | Đối thủ                                | `scoreReported(trận, userId)` | Đã nối                   |
| `match_disputed`  | Hai bên báo lệch        | Hai người chơi và ban tổ chức của giải | `matchDisputed(trận, btcId)`  | Đã nối                   |

## Gửi thông báo từ module khác

```ts
// xyz.module.ts: imports: [..., NotificationsModule]
constructor(private readonly notifications: NotificationsService) {}

// Duyệt người chơi (Lợi)
await this.notifications.entryApproved(entry.userId, tournament);

// Trận vừa chuyển sang ready (Dũng): lúc sinh nhánh và trong advanceWinner
await this.notifications.matchReady({
  id: match.id,
  tournament,
  player1: { userId: p1.userId, displayName: p1.user.displayName },
  player2: { userId: p2.userId, displayName: p2.user.displayName },
});
```

- Gọi **sau khi** đã lưu xong. Nếu đang trong transaction thì đợi transaction xong mới gọi, để không
  gửi thông báo cho việc bị hủy giữa chừng.
- Các hàm này không ném lỗi: gửi hỏng thì chỉ ghi log, việc chính vẫn xong.
- Chuông tự cập nhật qua sự kiện `notification.created` ([docs/realtime.md](realtime.md)).

## API

| API                                    | Ai gọi được  | Việc                                                        |
| -------------------------------------- | ------------ | ----------------------------------------------------------- |
| `GET /api/me/notifications`            | Đã đăng nhập | `{ unreadCount, items[] }`, 30 thông báo mới nhất của mình. |
| `PATCH /api/me/notifications/:id/read` | Đã đăng nhập | Đánh dấu đã đọc. Thông báo của người khác → 404.            |
| `PATCH /api/me/notifications/read-all` | Đã đăng nhập | Đánh dấu đã đọc hết.                                        |
| `POST /api/uploads`                    | Đã đăng nhập | `multipart/form-data`, khóa `file`. Trả `{ url }`.          |
| `GET /api/uploads/:id`                 | Ai cũng được | Nội dung ảnh.                                               |

## Ảnh tải lên

- Nhận JPG, PNG, WebP, tối đa 2 MB. Server xem nội dung file để biết loại ảnh, không tin đuôi file.
- `url` trả về có dạng `/api/uploads/<id>`, đặt thẳng vào `coverUrl` của giải. `coverUrl` vẫn nhận
  link ảnh ở trang khác như trước.
- Ảnh lưu trong bảng `images` của CSDL, không lưu thư mục `uploads/`: gói miễn phí của Render xóa
  file trên ổ đĩa mỗi lần khởi động lại.
