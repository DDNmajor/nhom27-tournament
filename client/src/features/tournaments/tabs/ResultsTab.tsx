import { TodoScreen } from '../../../components/ui';

// Owner: Khánh (việc #18). Lấy dữ liệu giải: const { tournament } = useTournament();

/** /tournaments/:id/results */
export default function ResultsTab() {
  return (
    <TodoScreen
      title="Kết quả"
      owner="Khánh"
      task="#18"
      todo={[
        'Thứ hạng cuối (top 8) khi giải đã kết thúc; giải chưa xong thì báo "Chưa có kết quả".',
        'Dữ liệu: GET /tournaments/:id/standings của Dũng (việc #15). Trong lúc chờ, tính tạm từ GET /tournaments/:id/bracket (đã chạy, docs/bracket.md) với giải mẫu "Weekly #1 · Đã kết thúc".',
      ]}
    />
  );
}
