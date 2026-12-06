import { useParams } from 'react-router-dom';
import { TodoScreen } from '../../components/ui';

// Owner: Khánh (việc #18). Tách mỗi trang ra file riêng khi bắt đầu làm thật.

/** /users/:id */
export function ProfilePage() {
  const { id } = useParams();
  return (
    <TodoScreen
      title={`Hồ sơ người chơi #${id}`}
      owner="Khánh"
      task="#18"
      todo={[
        'Tên hiển thị, nhân vật chính, các giải đã tham gia, các giải đã tổ chức.',
        'API đã chạy: useApi<PublicProfile>(`/users/${id}`) (không có email). Thử /users/2 (btc, tổ chức 5 giải) và /users/3 (Akira, dự nhiều giải).',
        'Thứ hạng cuối mỗi giải: chờ Dũng (việc #15) thêm vào dữ liệu.',
      ]}
    />
  );
}

/** /me/tournaments (cần đăng nhập) */
export function MyTournamentsPage() {
  return (
    <TodoScreen
      title="Giải của tôi"
      owner="Khánh"
      task="#18"
      todo={[
        'Giải đã đăng ký: trạng thái duyệt (kể cả bị loại), đã check-in chưa.',
        'Giải mình tổ chức, kể cả giải nháp (link sang trang quản lý).',
        'Dữ liệu: useApi<MyTournamentsResponse>("/me/tournaments"). Lợi làm API này (docs/entries.md); dạng dữ liệu đã chốt, trong lúc chờ thì dùng dữ liệu giả cùng dạng.',
        'P1: trận đang chờ mình báo tỉ số, từ GET /me/matches của Hòa (link sang /matches/:id).',
      ]}
    />
  );
}
