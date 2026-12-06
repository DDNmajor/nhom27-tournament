import { TodoScreen } from '../../components/ui';

// Owner: Khánh (việc #16). Nằm trong khu quản lý (/tournaments/:id/manage/matches) nhưng file
// thuộc thư mục matches để Khánh không phải sửa file của Dũng.
// Lấy dữ liệu giải: const { tournament, reload } = useTournament();  (tournaments/TournamentLayout)

/** /tournaments/:id/manage/matches */
export default function ManageMatchesPage() {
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
