import { useNavigate } from 'react-router-dom';
import { api, json } from '../../api/client';
import type { CreateTournamentInput, Tournament } from '../../api/types';
import { PageHeader } from '../../components/ui';
import { TournamentForm } from './manage/TournamentForm';

// Owner: Lợi (việc #10). Route đã bọc RequireAuth: tới được đây là đã đăng nhập.
// Giải mới ở trạng thái bản nháp; tạo xong chuyển tới trang Thiết lập để chỉnh tiếp và mở đăng ký.
export default function CreateTournamentPage() {
  const navigate = useNavigate();

  async function create(input: CreateTournamentInput) {
    const tournament = await api<Tournament>('/tournaments', {
      method: 'POST',
      body: json(input),
    });
    navigate(`/tournaments/${tournament.id}/manage`);
  }

  return (
    <section className="stack">
      <PageHeader
        title="Tạo giải"
        subtitle="Giải mới ở trạng thái bản nháp. Mở đăng ký ở trang Thiết lập khi đã sẵn sàng."
      />
      <TournamentForm submitLabel="Tạo giải" cancelTo="/me/tournaments" onSubmit={create} />
    </section>
  );
}
