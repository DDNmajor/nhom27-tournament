import { TodoScreen } from '../../../components/ui';

// Các trang trong khu quản lý giải. Tách mỗi trang ra file riêng khi bắt đầu làm thật.
// Lấy dữ liệu giải: const { tournament, reload } = useTournament();  (../TournamentLayout)

/** /tournaments/:id/manage */
export function ManageOverviewPage() {
  return (
    <TodoScreen
      title="Thiết lập giải"
      owner="Dũng"
      task="#9, #10"
      todo={[
        'Sửa thông tin giải (dùng lại form của trang Tạo giải).',
        'Nút chuyển trạng thái theo thứ tự: Mở đăng ký → Mở check-in → Bắt đầu giải → Kết thúc.',
        '"Bắt đầu giải" gọi API sinh nhánh của Hòa (POST /tournaments/:id/bracket, việc #15).',
        'Xóa giải (chỉ khi còn là bản nháp), hỏi xác nhận trước.',
        'API PATCH/DELETE /tournaments/:id gắn @ManageTournament() bên server.',
      ]}
    />
  );
}

/** /tournaments/:id/manage/participants */
export function ManageParticipantsPage() {
  return (
    <TodoScreen
      title="Duyệt và check-in"
      owner="Dũng"
      task="#14"
      todo={[
        'Bảng lượt đăng ký: duyệt / loại (khi giải bật "cần duyệt").',
        'Check-in thay người chơi; xem ai chưa check-in.',
        'Xếp hạt giống (kéo thả hoặc nhập số).',
        'Thử với giải mẫu "Weekly #5 · Đang đăng ký" và "Weekly #4 · Đang check-in" (đăng nhập btc@demo.test).',
      ]}
    />
  );
}

/** /tournaments/:id/manage/matches */
export function ManageMatchesPage() {
  return (
    <TodoScreen
      title="Trận đấu"
      owner="Khánh"
      task="#16"
      todo={[
        'Danh sách trận, trận tranh chấp lên đầu.',
        'Xem tỉ số mỗi bên đã báo; chọn tỉ số đúng hoặc nhập tỉ số khác.',
        'Thử với giải mẫu "Weekly #3 · Đang đấu" (có 1 trận tranh chấp, 1 trận chờ xác nhận).',
      ]}
    />
  );
}
