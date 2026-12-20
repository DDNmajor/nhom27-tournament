# Triển khai lên Render + Aiven (việc #20)

Một dịch vụ web trên **Render** chạy cả API lẫn giao diện, CSDL MySQL đặt trên **Aiven**. Cả hai đều có
gói miễn phí, đủ cho bài tập.

```text
Trình duyệt ──► Render (Node 24)                       ──► Aiven MySQL (SSL)
                server/dist/main.js
                ├─ /api/*, /socket.io  → NestJS
                └─ mọi đường dẫn khác  → client/dist (React)
```

Vì giao diện và API cùng một địa chỉ, client vẫn gọi `/api` và `/socket.io` như lúc dev: không phải
sửa URL, không vướng CORS. Ảnh bìa lưu trong CSDL nên Render không cần ổ đĩa.

## Đã làm sẵn trong code

| File                                   | Việc                                                                                               |
| -------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `server/src/main.ts`                   | Có `client/dist` thì server phục vụ luôn giao diện; đường dẫn lạ trả `index.html` cho React Router |
| `server/src/config/database.config.ts` | `DB_SSL=true` kèm `DB_CA_CERT` (chứng chỉ CA của Aiven)                                            |
| `render.yaml`                          | Cấu hình Render: lệnh build, lệnh chạy, kiểm tra sức khỏe, danh sách biến môi trường               |

## Bước 1. Tạo CSDL trên Aiven

1. Vào <https://console.aiven.io>, đăng ký (đăng nhập bằng GitHub được).
2. **Create service** → **MySQL** → gói **Free**. Chọn vùng gần Việt Nam nếu được. Đặt tên, ví dụ
   `nhom27-mysql`, rồi bấm tạo. Chờ trạng thái **Running** (vài phút).
3. Ở trang **Overview** của dịch vụ, ghi lại: **Host**, **Port**, **User** (`avnadmin`), **Password**,
   **Database name** (`defaultdb`).
4. Cũng ở trang đó, bấm tải **CA certificate** → được file `ca.pem`. Không đẩy file này lên GitHub.

## Bước 2. Đưa code lên nhánh `main`

`render.yaml` đặt Render lấy code từ `main`. Mở pull request `dev` → `main` trên GitHub và gộp, sau khi
các nhánh đang chờ đã vào `dev`.

## Bước 3. Tạo dịch vụ trên Render

1. Vào <https://dashboard.render.com>, đăng nhập bằng GitHub, cho Render đọc repo `nhom27-tournament`
   (repo private: chọn **Only select repositories** rồi chọn repo này).
2. **New** → **Blueprint** → chọn repo. Render đọc `render.yaml` và hỏi các biến có `sync: false`:

   | Biến            | Điền                                                                                                        |
   | --------------- | ----------------------------------------------------------------------------------------------------------- |
   | `DB_HOST`       | Host trên Aiven                                                                                             |
   | `DB_PORT`       | Port trên Aiven (không phải 3306 hay 3307)                                                                  |
   | `DB_PASSWORD`   | Password trên Aiven                                                                                         |
   | `DB_CA_CERT`    | Mở `ca.pem` bằng Notepad, chép **toàn bộ** từ `-----BEGIN CERTIFICATE-----` tới `-----END CERTIFICATE-----` |
   | `CLIENT_ORIGIN` | Tạm để `https://nhom27-tournament.onrender.com`, sửa lại sau nếu Render cấp tên khác                        |

   `JWT_SECRET` Render tự sinh chuỗi ngẫu nhiên. Các biến còn lại đã có giá trị trong `render.yaml`.

3. Bấm **Apply**. Lần build đầu mất khoảng 3–5 phút. Xem tab **Logs**: thấy dòng
   `Giao diện (bản build): ...` là server đã chạy.
4. Mở `https://<tên-dịch-vụ>.onrender.com/api/health`, phải thấy `{"status":"ok","db":"up"}`.
   Lần chạy đầu TypeORM tự tạo bảng (`DB_SYNC=true`).

## Bước 4. Nạp dữ liệu mẫu lên Aiven (từ máy mình)

Seed **xóa sạch** dữ liệu rồi tạo lại, nên chỉ chạy trước buổi demo. Ở thư mục gốc repo, trong PowerShell:

```powershell
$env:DB_HOST = "<Host trên Aiven>"
$env:DB_PORT = "<Port trên Aiven>"
$env:DB_NAME = "defaultdb"
$env:DB_USER = "avnadmin"
$env:DB_PASSWORD = "<Password trên Aiven>"
$env:DB_SSL = "true"
$env:DB_CA_CERT = Get-Content -Raw "<đường dẫn tới ca.pem>"
npm run seed -w server -- --force
```

- Biến đặt trong PowerShell được ưu tiên hơn file `.env`, nên không phải sửa `.env`.
- Phải gõ đúng `npm run seed -w server -- --force`. Lệnh `npm run db:seed -- --force` **không** chuyển
  được cờ `--force` vào script, seed sẽ dừng.
- Xong thì đóng cửa sổ PowerShell để các biến trên mất đi, tránh lỡ chạy seed vào Aiven lần nữa.

Đăng nhập thử trên web bằng `btc@demo.test` / `123456`. Mật khẩu này công khai trong repo: chỉ dùng cho
buổi demo, không dùng cho dữ liệu thật.

## Bước 5. Kiểm tra trên web

- Trang chủ, danh sách giải, tab Kết quả của giải "Cúp Mùa Đông 2026" hiện đúng.
- Mở hai trình duyệt (một cửa sổ ẩn danh), đăng nhập hai người chơi cùng trận, báo tỉ số: bên kia tự
  cập nhật không cần tải lại (realtime qua WebSocket).
- Tải ảnh bìa khi sửa giải, rồi tải lại trang: ảnh vẫn còn.

## Lưu ý gói miễn phí

- Render free **ngủ sau 15 phút** không ai vào; lần mở sau chờ khoảng 1 phút. Trước buổi demo mở trang
  trước vài phút.
- Mỗi lần gộp vào `main`, Render tự build và triển khai lại.
- Aiven free có thể tắt dịch vụ không dùng lâu ngày; vào console bấm bật lại nếu thấy **Powered off**.

## Gặp lỗi

| Hiện tượng                                                | Nguyên nhân hay gặp                                       |
| --------------------------------------------------------- | --------------------------------------------------------- |
| Log có `self-signed certificate in certificate chain`     | Thiếu hoặc dán sai `DB_CA_CERT`                           |
| `ETIMEDOUT` / `ECONNREFUSED` tới CSDL                     | Sai `DB_HOST`/`DB_PORT`, hoặc dịch vụ Aiven đang tắt      |
| `Access denied for user`                                  | Sai `DB_PASSWORD`                                         |
| Build lỗi `tsc: not found` / `vite: not found`            | Lệnh build thiếu `--include=dev`                          |
| Trang trắng, F12 báo lỗi tải file `.js`                   | Build client lỗi: xem log build trên Render               |
| Đăng nhập xong bị đăng xuất sau khi Render triển khai lại | Đổi `JWT_SECRET` làm token cũ hết hiệu lực; đăng nhập lại |
