import { useParams } from 'react-router-dom';
import { TodoScreen } from '../../components/ui';

// Owner: Lợi (việc #18). Tách mỗi trang ra file riêng khi bắt đầu làm thật.

/** /users/:id */
export function ProfilePage() {
  const { id } = useParams();
  return (
    <TodoScreen
      title={`Hồ sơ người chơi #${id}`}
      owner="Lợi"
      task="#18"
      todo={[
        'Tên hiển thị, nhân vật chính, các giải đã tham gia và thứ hạng.',
        'API: GET /users/:id (Huy thêm khi làm việc #19; KHÔNG trả email người khác).',
      ]}
    />
  );
}

/** /me/tournaments (cần đăng nhập) */
export function MyTournamentsPage() {
  return (
    <TodoScreen
      title="Giải của tôi"
      owner="Lợi"
      task="#18"
      todo={[
        'Giải đã đăng ký (kèm trạng thái duyệt, check-in).',
        'Trận đang chờ mình báo tỉ số (link sang /matches/:id).',
        'Giải mình tổ chức (link sang trang quản lý).',
        'Người đang đăng nhập: const { user } = useAuth();',
      ]}
    />
  );
}
