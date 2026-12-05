# Nhóm 27 – Website tổ chức giải đấu game

Bài tập nhóm môn DV Web. Người chơi đăng ký giải, check-in, hệ thống tự sinh nhánh đấu,
hai bên tự báo tỉ số và nhánh đấu cập nhật tức thời cho mọi người đang xem.
Tính năng lấy cảm hứng từ Tonamel; tên, logo, giao diện là của nhóm.

| Thành viên                 | Phụ trách                                                       |
| -------------------------- | --------------------------------------------------------------- |
| Lê Quang Huy (trưởng nhóm) | Khung dự án, CSDL, đăng nhập & phân quyền, realtime, triển khai |
| Nguyễn Hữu Dũng            | Giải đấu: tạo/sửa giải, đăng ký, duyệt, check-in                |
| Lê Xuân Hòa                | Nhánh đấu: thuật toán sinh nhánh, vòng bảng                     |
| Phạm Quốc Khánh            | Trận đấu: báo tỉ số hai phía, phân xử, vẽ nhánh đấu             |
| Trần Bá Lợi                | Trang công khai, hồ sơ người chơi, báo cáo & slide              |

## Công nghệ

- **client/**: React 19 + Vite + TypeScript, React Router, Socket.IO client
- **server/**: NestJS 12 + TypeORM + MySQL 8.4, Socket.IO, JWT, Swagger
- Docker Compose chạy MySQL; GitHub Actions kiểm tra mỗi pull request

## Cài đặt lần đầu

Cần có: **Node.js 24**, **Git**, **Docker Desktop** (đang chạy).

```powershell
git clone <link-repo>
cd nhom27-tournament
npm install
Copy-Item .env.example .env
npm run db:up
npm run dev
```

Mở:

- Web: http://localhost:5173
- API: http://localhost:4000/api
- Tài liệu API (Swagger): http://localhost:4000/api/docs

Trang chủ hiện "server ok, database up" là cài đúng.

## Lệnh hay dùng (chạy ở thư mục gốc)

| Lệnh                                | Tác dụng                                          |
| ----------------------------------- | ------------------------------------------------- |
| `npm run dev`                       | Chạy cả server và client, tự tải lại khi sửa code |
| `npm run db:up` / `npm run db:down` | Bật / tắt MySQL trong Docker                      |
| `npm run db:reset`                  | Xóa sạch dữ liệu MySQL và tạo lại                 |
| `npm test`                          | Chạy unit test của server                         |
| `npm run typecheck`                 | Kiểm tra kiểu TypeScript cả hai phía              |
| `npm run format`                    | Định dạng code bằng Prettier                      |
| `npm run build`                     | Build server và client                            |

## Cấu trúc thư mục

```text
client/src/
  api/          client.ts (hàm gọi API, tự gắn token), types.ts (kiểu dữ liệu)
  lib/          socket.ts (kết nối realtime, hook useTournamentRoom)
  components/   thành phần dùng chung (Layout...)
  pages/        trang chung (trang chủ, 404)
  features/     mỗi khối một thư mục: auth, tournaments, bracket, matches
server/src/
  main.ts       prefix /api, ValidationPipe, CORS, Swagger
  config/       cấu hình CSDL
  common/       DTO / tiện ích dùng chung (phân trang)
  modules/      mỗi khối một module: auth, users, tournaments, entries,
                brackets, matches, realtime, health
```

`modules/tournaments` là module mẫu đầy đủ (entity → dto → service → controller).
Các module khác làm theo cùng cấu trúc. Mỗi file có ghi chú `Owner:` và `TODO` cho người phụ trách.

## Cơ sở dữ liệu (bản nháp)

Sơ đồ quan hệ (ERD) và giải thích chi tiết: [docs/database.md](docs/database.md).

| Bảng            | Ý nghĩa                                                          |
| --------------- | ---------------------------------------------------------------- |
| `users`         | Tài khoản, vai trò: player / admin                               |
| `tournaments`   | Giải đấu: game, thể thức, trạng thái, mốc thời gian, số ván      |
| `entries`       | Lượt đăng ký của người chơi vào giải: duyệt, check-in, hạt giống |
| `matches`       | Trận đấu: vòng, vị trí, hai người chơi, tỉ số, trận kế tiếp      |
| `match_reports` | Tỉ số mỗi bên tự báo, dùng để đối chiếu                          |

Khi dev, `DB_SYNC=true` cho TypeORM tự tạo/sửa bảng theo entity. Đổi entity xong
chỉ cần chạy lại server. Nếu bảng bị lệch, chạy `npm run db:reset`.

## Quy trình làm việc

Xem [CONTRIBUTING.md](CONTRIBUTING.md).
