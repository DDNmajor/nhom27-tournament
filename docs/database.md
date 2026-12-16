# Cơ sở dữ liệu

Bản nháp ngày 05/12/2026, cập nhật 06/12/2026 theo các tính năng P0 đã chốt. Nguồn chuẩn là các file `*.entity.ts` trong `server/src/modules/`;
đổi entity thì cập nhật sơ đồ này. GitHub tự vẽ khối `mermaid` bên dưới.

```mermaid
erDiagram
  USERS |o--o{ TOURNAMENTS : "tổ chức"
  USERS ||--o{ NOTIFICATIONS : "nhận"
  USERS ||--o{ IMAGES : "tải lên"
  USERS ||--o{ ENTRIES : "đăng ký"
  TOURNAMENTS ||--o{ ENTRIES : "có"
  TOURNAMENTS ||--o{ MATCHES : "gồm"
  ENTRIES |o--o{ MATCHES : "player1, player2, winner"
  MATCHES |o--o{ MATCHES : "nextMatch"
  MATCHES ||--o{ MATCH_REPORTS : "có"
  USERS ||--o{ MATCH_REPORTS : "báo tỉ số"
  USERS {
    int id PK
    varchar email UK
    varchar passwordHash
    varchar displayName
    enum role
    varchar mainCharacter
  }
  TOURNAMENTS {
    int id PK
    int organizerId FK
    varchar name
    varchar game
    text description
    text rules
    enum format
    enum status
    int maxParticipants
    boolean requireApproval
    tinyint bestOf
    json bestOfOverrides
    varchar coverUrl
    datetime registrationEndsAt
    datetime checkInStartsAt
    datetime startsAt
  }
  ENTRIES {
    int id PK
    int tournamentId FK
    int userId FK
    enum status
    datetime checkedInAt
    varchar teamName
    json teamMembers
    int seed
  }
  MATCHES {
    int id PK
    int tournamentId FK
    int round
    int position
    int groupNo
    int player1Id FK
    int player2Id FK
    tinyint bestOf
    int score1
    int score2
    int winnerId FK
    enum status
    int nextMatchId FK
    tinyint nextMatchSlot
  }
  MATCH_REPORTS {
    int id PK
    int matchId FK
    int reporterId FK
    int score1
    int score2
    datetime createdAt
  }
  NOTIFICATIONS {
    int id PK
    int userId FK
    enum type
    varchar message
    varchar link
    datetime readAt
    datetime createdAt
  }
  IMAGES {
    uuid id PK
    int ownerId FK
    varchar mime
    mediumblob data
    datetime createdAt
  }
```

Các bảng đều có thêm `createdAt` / `updatedAt` (lược bớt trên sơ đồ cho gọn).

## Giải thích

| Bảng            | Ý nghĩa                                 | Ghi chú                                                                                                                                                                                                                                                                                |
| --------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`         | Tài khoản                               | `role`: player / admin. Không có vai trò ban tổ chức riêng: ai tạo giải là ban tổ chức của giải đó. `passwordHash` không bao giờ trả về client.                                                                                                                                        |
| `tournaments`   | Giải đấu                                | `format`: single_elimination / double_elimination / round_robin. `status`: draft → registration → check_in → ongoing → finished. `requireApproval`: bật thì đăng ký phải chờ duyệt. `bestOf`: 1 / 3 / 5 / 7 cho cả giải; `bestOfOverrides`: số ván riêng cho vòng đặc biệt (xem dưới). |
| `entries`       | Lượt đăng ký của một người vào một giải | Mỗi người chỉ đăng ký 1 lần/giải. `status`: pending / approved / rejected. `checkedInAt` null = chưa check-in. `seed` 1 = mạnh nhất. Đấu theo đội (P1): `teamName` + `teamMembers` (mảng tên dạng chữ), đấu cá nhân thì null.                                                          |
| `matches`       | Một trận trong nhánh đấu                | Người chơi trỏ tới `entries`, không trỏ thẳng `users`. `nextMatch` + `nextMatchSlot` (1/2): người thắng đi tiếp vào trận nào, ô nào. `groupNo` chỉ dùng cho vòng bảng. `bestOf` ghi lúc sinh nhánh.                                                                                    |
| `match_reports` | Tỉ số mỗi người chơi tự báo             | Hai báo cáo khớp nhau → ghi vào `matches`, `status = completed`. Lệch nhau → `status = disputed`, ban tổ chức phân xử.                                                                                                                                                                 |
| `notifications` | Thông báo của từng người                | `readAt` null = chưa đọc. `link` là trang mở khi bấm vào. Xem [docs/notifications.md](notifications.md).                                                                                                                                                                               |
| `images`        | Ảnh tải lên (ảnh bìa)                   | Lưu nội dung ảnh trong `data`. `tournaments.coverUrl` trỏ tới `/api/uploads/<id>`.                                                                                                                                                                                                     |

## Trạng thái trận đấu (`matches.status`)

1. `pending`: chưa đủ 2 người (đang chờ trận trước).
2. `ready`: đủ 2 người, chờ báo tỉ số.
3. `awaiting_confirmation`: một bên đã báo, chờ bên kia.
4. `disputed`: hai bên báo khác nhau, chờ ban tổ chức.
5. `completed`: đã có kết quả, người thắng được đẩy sang `nextMatch`.

## Số ván (`bestOf`, `bestOfOverrides`)

Khi tạo giải chọn Bo1 / Bo3 / Bo5 / Bo7 cho cả giải (`tournaments.bestOf`). Tick "Chỉnh riêng
vòng đặc biệt" thì `bestOfOverrides` lưu số ván riêng; thiếu khóa nào thì vòng đó dùng mức chung:

| Thể thức         | Khóa được dùng                              | Ví dụ                                               |
| ---------------- | ------------------------------------------- | --------------------------------------------------- |
| Loại trực tiếp   | `semiFinal`, `final`                        | `{"semiFinal":5,"final":7}`                         |
| Nhánh thắng/thua | `winnersFinal`, `losersFinal`, `grandFinal` | `{"winnersFinal":5,"losersFinal":5,"grandFinal":7}` |
| Vòng bảng        | không có, mọi trận như nhau                 | `null`                                              |

Lúc sinh nhánh, mỗi trận được ghi `matches.bestOf`. Tỉ số hợp lệ: người thắng thắng đúng ceil(N/2) ván,
người thua ít hơn (Bo3: 2-0, 2-1). Hàm kiểm tra nằm ở `server/src/modules/tournaments/best-of.ts`.

## Thời gian

Mọi cột ngày giờ lưu theo **UTC**: server đặt `timezone: 'Z'` (`database.config.ts`), MySQL trong
Docker chạy với `--default-time-zone=+00:00` (`docker-compose.yml`). API trả dạng ISO 8601 có chữ `Z`;
client đổi sang giờ Việt Nam khi hiển thị (`formatDateTime` trong `client/src/lib/labels.ts`).

Nếu `createdAt` lệch 7 tiếng so với các cột khác, nghĩa là container MySQL còn chạy cấu hình cũ:
chạy `npm run db:up` để tạo lại container (dữ liệu vẫn giữ), rồi `npm run db:seed`.
