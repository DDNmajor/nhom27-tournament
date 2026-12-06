import { TodoScreen } from '../../../components/ui';

// Owner: Lợi (việc #9, #10). Lấy dữ liệu giải: const { tournament, reload } = useTournament();

/** /tournaments/:id/manage */
export default function ManageOverviewPage() {
  return (
    <TodoScreen
      title="Thiết lập giải"
      owner="Lợi"
      task="#9, #10"
      todo={[
        'Sửa thông tin giải (dùng lại form của trang Tạo giải).',
        'Nút chuyển trạng thái: Mở đăng ký → Mở check-in; Kết thúc khi đang đấu. Lợi chỉ đổi các bước này.',
        '"Bắt đầu giải" chỉ gọi API của Dũng: POST /tournaments/:id/bracket (việc #15). API đó tự sinh nhánh và chuyển giải sang ongoing; Lợi không tự đổi check_in → ongoing.',
        'Xóa giải (chỉ khi còn là bản nháp), hỏi xác nhận trước.',
        'API PATCH/DELETE /tournaments/:id gắn @ManageTournament() bên server.',
      ]}
    />
  );
}
