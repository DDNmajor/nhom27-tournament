import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

// Owner: Lợi (trang chủ). Hiện chỉ kiểm tra kết nối tới server.
export default function HomePage() {
  const [health, setHealth] = useState<string>('đang kiểm tra…');

  useEffect(() => {
    api<{ status: string; db: string }>('/health')
      .then((h) => setHealth(`server ${h.status}, database ${h.db}`))
      .catch(() => setHealth('không kết nối được server'));
  }, []);

  return (
    <section>
      <h1>Tổ chức giải đấu game</h1>
      <p className="muted">Trạng thái hệ thống: {health}</p>
      <Link to="/tournaments">Xem danh sách giải →</Link>
    </section>
  );
}
