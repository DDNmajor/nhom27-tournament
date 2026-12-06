import { Link } from 'react-router-dom';
import type { Paginated, Tournament } from '../../api/types';
import { Alert, Badge, ButtonLink, EmptyState, Loading, PageHeader } from '../../components/ui';
import { formatLabel, tournamentStatusLabel, tournamentStatusTone } from '../../lib/labels';
import { useApi } from '../../lib/useApi';
import { useAuth } from '../auth/AuthContext';

// Owner: Khánh (giao diện, việc #13) + Lợi (API tìm và lọc, việc #9).
// Mẫu cho cả nhóm: gọi API bằng useApi, xử lý đang tải / lỗi / rỗng bằng components/ui.
// TODO(Khánh): ô tìm theo tên; lọc theo game, trạng thái, thể thức (?q=&game=&status=&format=);
// phân trang; hiển thị dạng thẻ có ảnh bìa.
export default function TournamentListPage() {
  const { user } = useAuth();
  const { data, error, loading } = useApi<Paginated<Tournament>>('/tournaments');

  return (
    <section>
      <PageHeader
        title="Giải đấu"
        actions={
          user && (
            <ButtonLink to="/tournaments/new" variant="primary">
              Tạo giải
            </ButtonLink>
          )
        }
      />
      {loading && !data && <Loading />}
      {error && <Alert tone="error">{error}</Alert>}
      {data &&
        (data.items.length === 0 ? (
          <EmptyState title="Chưa có giải nào">
            Chạy <code>npm run db:seed</code> để có giải mẫu.
          </EmptyState>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Tên giải</th>
                <th>Game</th>
                <th>Thể thức</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((t) => (
                <tr key={t.id}>
                  <td>
                    <Link to={`/tournaments/${t.id}`}>{t.name}</Link>
                  </td>
                  <td>{t.game}</td>
                  <td>{formatLabel[t.format]}</td>
                  <td>
                    <Badge tone={tournamentStatusTone[t.status]}>
                      {tournamentStatusLabel[t.status]}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
    </section>
  );
}
