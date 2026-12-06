import type { Tournament } from '../../api/types';
import { Alert } from '../../components/ui';

// Owner: Lợi (việc #14). Khánh đã đặt sẵn component này vào tab Tổng quan
// (tournaments/tabs/OverviewTab.tsx); Lợi chỉ sửa file này, không cần sửa tab của Khánh.
//
// TODO(Lợi): nút đổi theo trạng thái giải và người xem (bảng trong trang thiết kế, mục Danh sách
// màn hình):
//   - Chưa đăng nhập: nút "Đăng nhập để đăng ký" → /login?next=...
//   - Đang đăng ký, chưa đăng ký: "Đăng ký" (POST /tournaments/:id/entries)
//   - Đã đăng ký, chưa bắt đầu: "Hủy đăng ký" (DELETE /tournaments/:id/entries/me) + trạng thái
//     duyệt (entryStatusLabel)
//   - Đang check-in, đã được duyệt: "Check-in" (POST /tournaments/:id/check-in)
// Biết mình đã đăng ký chưa: tìm user.id trong GET /tournaments/:id/entries (useApi).
// Làm xong một thao tác thì gọi onChanged() để trang giải tải lại.

export interface RegistrationActionsProps {
  tournament: Tournament;
  /** Gọi sau khi đăng ký / hủy / check-in xong để trang giải tải lại. */
  onChanged: () => void;
}

export default function RegistrationActions(_props: RegistrationActionsProps) {
  return (
    <Alert tone="warning" title="Chưa làm · Lợi · việc #14">
      Nút Đăng ký / Hủy đăng ký / Check-in sẽ nằm ở đây (features/entries/RegistrationActions.tsx).
    </Alert>
  );
}
