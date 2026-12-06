import { useEffect, useState } from 'react';
import { Badge, ButtonLink, Card, PageHeader } from '../components/ui';

// Owner: Khánh (việc #13).
// TODO(Khánh): giải đang diễn ra và sắp diễn ra, ô tìm kiếm, nút Tạo giải (trang thiết kế, mục
// Danh sách màn hình). Dòng kiểm tra server bên dưới giữ lại khi dev cũng được.
export default function HomePage() {
  const [health, setHealth] = useState<'checking' | 'ok' | 'down'>('checking');

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((h: { db: string }) => setHealth(h.db === 'up' ? 'ok' : 'down'))
      .catch(() => setHealth('down'));
  }, []);

  return (
    <section className="stack">
      <PageHeader
        title="Tổ chức giải đấu game"
        subtitle="Đăng ký, check-in, nhánh đấu tự sinh và tỉ số cập nhật tức thời."
        actions={
          <ButtonLink to="/tournaments" variant="primary">
            Xem các giải
          </ButtonLink>
        }
      />
      {import.meta.env.DEV && (
        <Card title="Dành cho nhóm khi dev">
          <div className="stack">
            <div className="row">
              Server và CSDL:
              <Badge tone={health === 'ok' ? 'success' : health === 'down' ? 'danger' : 'neutral'}>
                {health === 'ok'
                  ? 'đang chạy'
                  : health === 'down'
                    ? 'không kết nối được'
                    : 'đang kiểm tra…'}
              </Badge>
            </div>
            <div className="row">
              <ButtonLink to="/dev/ui" size="sm">
                Bộ giao diện chung
              </ButtonLink>
              <ButtonLink to="/dev/bracket" size="sm">
                Sân thử nhánh đấu
              </ButtonLink>
            </div>
          </div>
        </Card>
      )}
    </section>
  );
}
