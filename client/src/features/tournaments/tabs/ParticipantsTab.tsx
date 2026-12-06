import { TodoScreen } from '../../../components/ui';

// Owner: Khánh (việc #18). Lấy dữ liệu giải: const { tournament } = useTournament();

/** /tournaments/:id/participants */
export default function ParticipantsTab() {
  return (
    <TodoScreen
      title="Người chơi"
      owner="Khánh"
      task="#18"
      todo={[
        'Bảng người chơi: tên, hạt giống, trạng thái duyệt (entryStatusLabel), đã check-in chưa.',
        'API đã chạy: useApi<EntryListResponse>(`/tournaments/${id}/entries`) (docs/entries.md). Thử với giải Weekly #5 (có người chờ duyệt) và Weekly #4 (có người đã check-in).',
        'Có sẵn counts (đã duyệt, chờ duyệt, đã check-in) để hiện "12/16 người"; ẩn lượt bị loại với người xem thường.',
        'Tự tải lại khi có người đăng ký / check-in: useTournamentRoom(tournament.id, { [RealtimeEvent.EntriesUpdated]: reload }).',
        'Bấm tên mở hồ sơ /users/:userId.',
      ]}
    />
  );
}
