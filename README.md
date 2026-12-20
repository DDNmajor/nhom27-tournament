# Nhóm 27 – Website tổ chức giải đấu game

Bài tập nhóm môn DV Web. Người chơi đăng ký giải, check-in, hệ thống tự sinh nhánh đấu,
hai bên tự báo tỉ số và nhánh đấu cập nhật tức thời cho mọi người đang xem.
Tính năng lấy cảm hứng từ Tonamel; tên, logo, giao diện là của nhóm.

| Thành viên                 | Phụ trách                                                       |
| -------------------------- | --------------------------------------------------------------- |
| Lê Quang Huy (trưởng nhóm) | Khung dự án, CSDL, đăng nhập & phân quyền, realtime, triển khai |
| Nguyễn Hữu Dũng            | Nhánh đấu: thuật toán sinh nhánh, vòng bảng                     |
| Lê Xuân Hòa                | Trận đấu: báo tỉ số hai phía, phân xử, vẽ nhánh đấu             |
| Phạm Quốc Khánh            | Trang công khai, hồ sơ người chơi, báo cáo & slide              |
| Trần Bá Lợi                | Giải đấu: tạo/sửa giải, đăng ký, duyệt, check-in                |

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

Trang chủ hiện "Server và CSDL: đang chạy" là cài đúng.

Lần đầu (và mỗi khi muốn làm lại dữ liệu), mở thêm một cửa sổ và chạy `npm run db:seed` để có
giải và tài khoản mẫu (xem mục Phần dùng chung đã có).

## Lệnh hay dùng (chạy ở thư mục gốc)

| Lệnh                                | Tác dụng                                          |
| ----------------------------------- | ------------------------------------------------- |
| `npm run dev`                       | Chạy cả server và client, tự tải lại khi sửa code |
| `npm run db:up` / `npm run db:down` | Bật / tắt MySQL trong Docker                      |
| `npm run db:reset`                  | Xóa sạch dữ liệu MySQL và tạo lại                 |
| `npm run db:seed`                   | Xóa dữ liệu trong bảng, nạp giải và tài khoản mẫu |
| `npm test`                          | Chạy unit test của server                         |
| `npm run typecheck`                 | Kiểm tra kiểu TypeScript cả hai phía              |
| `npm run format`                    | Định dạng code bằng Prettier                      |
| `npm run build`                     | Build server và client                            |

## Cấu trúc thư mục

```text
client/src/
  api/          client.ts (hàm gọi API, tự gắn token), types.ts (kiểu dữ liệu)
  lib/          useApi.ts (gọi API trong component), labels.ts (chữ tiếng Việt cho trạng thái),
                socket.ts (kết nối realtime, hook useTournamentRoom)
  components/   Layout, ui/ (nút, ô nhập, thẻ, nhãn, thông báo… dùng chung)
  pages/        trang chung (trang chủ, 404)
  features/     mỗi khối một thư mục: auth, tournaments, bracket, matches
server/src/
  main.ts       prefix /api, ValidationPipe, CORS, Swagger
  config/       cấu hình CSDL
  common/       DTO / tiện ích dùng chung (phân trang)
  modules/      mỗi khối một module: auth, users, tournaments, entries,
                brackets, matches, realtime, health
  seed/         dữ liệu mẫu cho npm run db:seed
```

`modules/tournaments` là module mẫu đầy đủ (entity → dto → service → controller).
Các module khác làm theo cùng cấu trúc. Mỗi file có ghi chú `Owner:` và `TODO` cho người phụ trách.

## Phần dùng chung đã có

Đã làm sẵn để mọi người làm song song, không phải chờ nhau.

**Dữ liệu mẫu** (`npm run db:seed`, chỉ chạy với CSDL trên máy mình). Mật khẩu mọi tài khoản mẫu:
`123456`.

| Tài khoản                         | Vai trò                                      |
| --------------------------------- | -------------------------------------------- |
| `admin@demo.test`                 | Quản trị                                     |
| `btc@demo.test`                   | Ban tổ chức của 5 giải Weekly #1 đến #5      |
| `p01@demo.test` … `p16@demo.test` | Người chơi (p01 có thêm một giải nháp riêng) |

Các giải mẫu có đủ trạng thái: đang đăng ký (có người chờ duyệt), đang check-in, đang đấu (có trận
chờ xác nhận và trận tranh chấp), có bye, đã kết thúc.

**Đăng nhập và phân quyền ở server** (`server/src/modules/auth`):

```ts
@Auth()                 // cần đăng nhập
@Auth('admin')          // chỉ quản trị
@OptionalAuth()         // không bắt buộc; có token thì vẫn biết ai đang xem
@ManageTournament()     // chỉ ban tổ chức của giải :id (hoặc quản trị)
update(@CurrentUser() user: AuthUser) {}  // nhớ viết: import type { AuthUser }
```

**Phía giao diện:**

- `const { user } = useAuth()` lấy người đang đăng nhập. Route cần đăng nhập đặt trong
  `<RequireAuth>` ở `App.tsx`.
- `const { data, error, loading, reload } = useApi<Kieu>('/duong-dan')` để gọi API trong component.
- Trang con của `/tournaments/:id` lấy giải bằng `useTournament()`.
- Đủ 16 màn hình đã có đường dẫn. Màn hình chưa làm hiện khung vàng ghi người phụ trách và việc
  cần làm.
- http://localhost:5173/dev/ui: mẫu các thành phần giao diện dùng chung.
- http://localhost:5173/dev/bracket: nhánh đấu vẽ từ dữ liệu giả, không cần server.

**API đọc đã chạy với dữ liệu mẫu** (dạng dữ liệu và quy ước trong từng file):

| API                                      | Tài liệu                                       | Ai dùng          |
| ---------------------------------------- | ---------------------------------------------- | ---------------- |
| `GET /api/tournaments/:id/bracket`       | [docs/bracket.md](docs/bracket.md)             | Dũng, Hòa, Khánh |
| `GET /api/tournaments/:id/entries`       | [docs/entries.md](docs/entries.md)             | Lợi, Khánh, Dũng |
| `GET /api/users/:id` (hồ sơ công khai)   | [docs/entries.md](docs/entries.md)             | Khánh, Huy       |
| `GET /api/me/notifications`, ảnh tải lên | [docs/notifications.md](docs/notifications.md) | Lợi, Dũng, Huy   |

**Realtime:** danh sách sự kiện, cách phát ở server và cách nghe ở client trong
[docs/realtime.md](docs/realtime.md). Trang giải và tab Nhánh đấu đã nghe sẵn; server phát là tự
cập nhật.

## Triển khai

Render (một dịch vụ chạy cả API lẫn giao diện) + Aiven MySQL. Từng bước: [docs/trien-khai.md](docs/trien-khai.md).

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
