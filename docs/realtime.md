# Realtime (Socket.IO)

Sự kiện chỉ báo **"có thay đổi"**. Client nhận xong thì gọi lại API REST để lấy dữ liệu mới. Cách này
đơn giản và không bao giờ lệch dữ liệu giữa hai đường.

- Danh sách sự kiện: `server/src/modules/realtime/realtime-events.ts` (server) và
  `client/src/lib/realtime-events.ts` (client). Thêm sự kiện thì sửa cả hai và file này.
- Mỗi giải có một phòng `tournament:<id>`. Server chỉ phát vào phòng của giải.

## Sự kiện server → client

| Sự kiện              | Hằng số                           | Dữ liệu                    | Khi nào                                    | Ai phát    |
| -------------------- | --------------------------------- | -------------------------- | ------------------------------------------ | ---------- |
| `tournament.updated` | `RealtimeEvent.TournamentUpdated` | `{ tournamentId, status }` | Sửa thông tin hoặc đổi trạng thái giải     | Lợi (#9)   |
| `entries.updated`    | `RealtimeEvent.EntriesUpdated`    | `{ tournamentId }`         | Đăng ký, hủy, duyệt / loại, check-in       | Lợi (#14)  |
| `bracket.updated`    | `RealtimeEvent.BracketUpdated`    | `{ tournamentId }`         | Sinh hoặc xóa nhánh                        | Dũng (#15) |
| `match.updated`      | `RealtimeEvent.MatchUpdated`      | `{ matchId, status }`      | Báo tỉ số, có kết quả, ban tổ chức phân xử | Hòa (#16)  |

Sự kiện gửi riêng cho một người, vào phòng `user:<id>`:

| Sự kiện                | Hằng số                         | Dữ liệu    | Khi nào                                                      | Ai phát   |
| ---------------------- | ------------------------------- | ---------- | ------------------------------------------------------------ | --------- |
| `notification.created` | `UserEvent.NotificationCreated` | `{ type }` | Có thông báo mới ([docs/notifications.md](notifications.md)) | Huy (#26) |

Client vào phòng này bằng token đăng nhập; server tự đọc id trong token nên không ai vào được phòng
của người khác. Các module khác không phát trực tiếp mà gọi `NotificationsService`.

## Phát ở server

```ts
// Module của mình import RealtimeModule, rồi:
constructor(private readonly realtime: RealtimeGateway) {}

this.realtime.emitToTournament(tournamentId, RealtimeEvent.EntriesUpdated, { tournamentId });
```

Gõ sai tên sự kiện hoặc thiếu dữ liệu thì TypeScript báo lỗi ngay. Chỉ phát **sau khi** đã lưu vào
CSDL xong, để client tải lại là thấy dữ liệu mới.

## Nghe ở client

```tsx
useTournamentRoom(tournament.id, {
  [RealtimeEvent.EntriesUpdated]: reload,
  [RealtimeEvent.MatchUpdated]: (p) => p.status === 'completed' && reloadBracket(),
});
```

- Chỉ khai báo sự kiện mình cần. `reload` lấy từ `useApi`.
- Không cần bọc các hàm bằng `useMemo` / `useCallback`.
- Nhiều component cùng nghe một giải thì vẫn chỉ vào phòng một lần; component cuối cùng thôi nghe thì
  mới rời phòng.
- Mất mạng rồi nối lại thì tự vào lại các phòng đang nghe.
- Đã gắn sẵn: trang giải nghe `tournament.updated`, tab Nhánh đấu nghe `bracket.updated` và
  `match.updated`. Server phát là các trang này tự cập nhật.
