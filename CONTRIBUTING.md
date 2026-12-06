# Quy trình làm việc nhóm

## Nhánh Git

- `main`: bản ổn định, dùng để demo và nộp. Chỉ trưởng nhóm gộp `dev` vào `main`.
- `dev`: nhánh chung hằng ngày. **Không push thẳng**, chỉ gộp qua pull request.
- Mỗi việc một nhánh tách từ `dev`:
  - `feat/<việc>` cho tính năng mới, ví dụ `feat/tournament-crud`
  - `fix/<lỗi>` cho sửa lỗi, ví dụ `fix/checkin-timezone`

## Làm một việc từ đầu đến cuối

```powershell
git switch dev
git pull
git switch -c feat/tournament-crud
# ... code, commit nhiều lần cũng được ...
git push -u origin feat/tournament-crud
```

Sau đó lên GitHub mở pull request **vào `dev`**, điền mẫu có sẵn, chọn 1 người duyệt.
CI (format, typecheck, test, build) phải xanh và có 1 người duyệt thì mới gộp.

Trước khi mở pull request, cập nhật nhánh của mình với `dev` mới nhất:

```powershell
git fetch origin
git merge origin/dev
```

## Lời nhắn commit

Viết ngắn, nói làm gì, có thể có tiền tố:

- `feat: thêm API đăng ký tham gia giải`
- `fix: check-in sai múi giờ`
- `docs: cập nhật README`

## Quy ước code

- Bật format khi lưu (VS Code sẽ gợi ý cài Prettier khi mở repo), hoặc chạy `npm run format` trước khi commit.
- Server: logic nằm trong service, controller chỉ nhận và trả HTTP. Dữ liệu vào luôn đi qua DTO có `class-validator`.
- Đổi API thì cập nhật decorator Swagger và `client/src/api/types.ts`, rồi báo người làm giao diện liên quan.
- Không commit `.env`, mật khẩu hay khóa bí mật.
- Giao diện: dùng thành phần trong `client/src/components/ui` (xem `/dev/ui`) thay vì tự viết lại nút, ô nhập.
  Cần thêm thành phần mới thì thêm vào đó để cả nhóm dùng chung.
- Làm xong một màn hình thì xóa `<TodoScreen>` và dòng `TODO` của mình trong file đó.
- Đổi entity thì sửa `server/src/seed/seed.ts` cho khớp và chạy lại `npm run db:seed`.

## Xong một việc nghĩa là

1. Chạy được trên máy người khác (người duyệt tự chạy thử).
2. Đã gộp vào `dev`.
3. Có vài dòng ghi chú cho báo cáo (để ở mô tả pull request là được).
