import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { Paginated, Tournament } from '../../api/types';

// Owner: Dũng (API giải đấu) + Lợi (giao diện danh sách).
// Đây là ví dụ mẫu cho cả nhóm: gọi API, xử lý loading / lỗi / rỗng.
export default function TournamentListPage() {
  const [data, setData] = useState<Paginated<Tournament> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Paginated<Tournament>>('/tournaments')
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p>Lỗi: {error}</p>;
  if (!data) return <p className="muted">Đang tải…</p>;

  return (
    <section>
      <h1>Giải đấu</h1>
      {data.items.length === 0 ? (
        <p className="muted">Chưa có giải nào.</p>
      ) : (
        <ul>
          {data.items.map((t) => (
            <li key={t.id}>
              <Link to={`/tournaments/${t.id}`}>{t.name}</Link>{' '}
              <span className="muted">
                · {t.game} · {t.status}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
