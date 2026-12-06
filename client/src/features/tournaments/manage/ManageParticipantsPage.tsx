import { TodoScreen } from '../../../components/ui';

// Owner: Dũng (việc #14). Lấy dữ liệu giải: const { tournament, reload } = useTournament();

/** /tournaments/:id/manage/participants */
export default function ManageParticipantsPage() {
  return (
    <TodoScreen
      title="Duyệt và check-in"
      owner="Dũng"
      task="#14"
      todo={[
        'Danh sách đọc từ GET /tournaments/:id/entries (đã chạy, dạng EntryListResponse, docs/entries.md). Phần cần viết là các API ghi (entries.controller.ts).',
        'Bảng lượt đăng ký: duyệt / loại (khi giải bật "cần duyệt").',
        'Check-in thay người chơi; xem ai chưa check-in.',
        'Xếp hạt giống (kéo thả hoặc nhập số).',
        'Thử với giải mẫu "Weekly #5 · Đang đăng ký" và "Weekly #4 · Đang check-in" (đăng nhập btc@demo.test).',
      ]}
    />
  );
}
