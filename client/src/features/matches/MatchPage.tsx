import { useParams } from 'react-router-dom';
import { TodoScreen } from '../../components/ui';

// Owner: Khánh (việc #16).
export default function MatchPage() {
  const { id } = useParams();
  return (
    <TodoScreen
      title={`Trận #${id}`}
      owner="Khánh"
      task="#16"
      todo={[
        'Hai người chơi, số ván (Bo), trạng thái, tỉ số mỗi bên đã báo.',
        'Form báo tỉ số cho 2 người chơi của trận; kiểm tra tỉ số hợp lệ theo Bo trước khi gửi.',
        'API: GET /matches/:id, POST /matches/:id/reports (server dùng isValidScore trong best-of.ts).',
        'Thử với giải mẫu "Weekly #3 · Đang đấu": đăng nhập p02@demo.test (Bình An) để xác nhận trận đang chờ.',
        'Nghe realtime "match.updated" để tỉ số bên kia hiện ngay.',
      ]}
    />
  );
}
