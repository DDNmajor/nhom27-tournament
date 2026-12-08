import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Paginated, Tournament } from '../api/types';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Loading,
  TextField,
} from '../components/ui';
import {
  bestOfLabel,
  formatDateTime,
  formatLabel,
  tournamentStatusLabel,
  tournamentStatusTone,
} from '../lib/labels';
import { useApi } from '../lib/useApi';
import { useAuth } from '../features/auth/AuthContext';
import './HomePage.css';

// Owner: Khánh (việc #13).

const STATUS_PRIORITY: Record<Tournament['status'], number> = {
  check_in: 0,
  registration: 1,
  ongoing: 2,
  finished: 3,
  draft: 4,
};

export default function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState('');
  const [health, setHealth] = useState<'checking' | 'ok' | 'down'>('checking');

  const { data, error, loading } = useApi<Paginated<Tournament>>('/tournaments?page=1&limit=20');

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    fetch('/api/health')
      .then((r) => r.json())
      .then((h: { db: string }) => setHealth(h.db === 'up' ? 'ok' : 'down'))
      .catch(() => setHealth('down'));
  }, []);

  const publicTournaments = useMemo(
    () => (data?.items ?? []).filter((t) => t.status !== 'draft'),
    [data],
  );

  const spotlight = useMemo(() => {
    if (publicTournaments.length === 0) return null;
    return [...publicTournaments].sort(
      (a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status],
    )[0];
  }, [publicTournaments]);

  const activeTournaments = useMemo(
    () =>
      publicTournaments
        .filter(
          (t) => t.status === 'registration' || t.status === 'check_in' || t.status === 'ongoing',
        )
        .sort((a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status]),
    [publicTournaments],
  );

  const finishedTournaments = useMemo(
    () => publicTournaments.filter((t) => t.status === 'finished').slice(0, 3),
    [publicTournaments],
  );

  const openCount = useMemo(
    () =>
      publicTournaments.filter((t) => t.status === 'registration' || t.status === 'check_in')
        .length,
    [publicTournaments],
  );

  const ongoingCount = useMemo(
    () => publicTournaments.filter((t) => t.status === 'ongoing').length,
    [publicTournaments],
  );

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = keyword.trim();
    navigate(q ? `/tournaments?q=${encodeURIComponent(q)}` : '/tournaments');
  };

  const renderTournamentCard = (t: Tournament) => {
    const tone = tournamentStatusTone[t.status];
    const target =
      t.status === 'finished' ? `/tournaments/${t.id}/results` : `/tournaments/${t.id}`;
    return (
      <article key={t.id} className="hp-card">
        <Link
          to={`/tournaments/${t.id}`}
          className="hp-card-cover"
          data-tone={tone}
          aria-label={`Mở giải ${t.name}`}
        >
          {t.coverUrl ? (
            <img src={t.coverUrl} alt={t.name} loading="lazy" />
          ) : (
            <div className="hp-card-fallback">
              <span className="hp-card-monogram">{t.game}</span>
            </div>
          )}
          <div className="hp-card-overlay">
            <span className="hp-game-pill">{t.game}</span>
            <span className="hp-status-backdrop">
              <Badge tone={tone}>{tournamentStatusLabel[t.status]}</Badge>
            </span>
          </div>
        </Link>

        <div className="hp-card-body">
          <h3 className="hp-card-title">
            <Link to={`/tournaments/${t.id}`}>{t.name}</Link>
          </h3>
          <div className="hp-card-meta">
            {formatLabel[t.format]} · {bestOfLabel(t.bestOf)}
            {t.startsAt ? ` · ${formatDateTime(t.startsAt)}` : ''}
          </div>
          <div className="hp-card-footer">
            <span>
              Tối đa <strong>{t.maxParticipants}</strong> người
            </span>
            <ButtonLink to={target} variant="ghost" size="sm">
              {t.status === 'finished' ? 'Kết quả' : 'Xem giải'}
            </ButtonLink>
          </div>
        </div>
      </article>
    );
  };

  return (
    <section className="hp-page">
      <header className="hp-hero">
        <div className="hp-hero-bg" />
        {spotlight?.coverUrl && (
          <img src={spotlight.coverUrl} alt="" className="hp-hero-cover" aria-hidden />
        )}
        <div className="hp-hero-scrim" />

        <div className="hp-hero-content">
          {spotlight ? (
            <>
              <div className="hp-hero-badges">
                <Badge tone={tournamentStatusTone[spotlight.status]}>
                  {tournamentStatusLabel[spotlight.status]}
                </Badge>
                <span className="hp-game-pill">{spotlight.game}</span>
              </div>
              <h1 className="hp-hero-title">{spotlight.name}</h1>
              <div className="hp-hero-meta">
                <span>{formatLabel[spotlight.format]}</span>
                <span>·</span>
                <span>{bestOfLabel(spotlight.bestOf)}</span>
                <span>·</span>
                <span>Tối đa {spotlight.maxParticipants} người</span>
                {spotlight.startsAt && (
                  <>
                    <span>·</span>
                    <span>Bắt đầu {formatDateTime(spotlight.startsAt)}</span>
                  </>
                )}
              </div>
              <div className="hp-hero-actions">
                <ButtonLink to={`/tournaments/${spotlight.id}`} variant="primary">
                  Xem giải
                </ButtonLink>
                <ButtonLink to="/tournaments" variant="secondary">
                  Tất cả giải
                </ButtonLink>
                <ButtonLink to={user ? '/tournaments/new' : '/login'} variant="ghost">
                  Tạo giải
                </ButtonLink>
              </div>
            </>
          ) : (
            <>
              <div className="hp-hero-badges">
                <Badge tone="info">Nhóm 27 · Giải đấu</Badge>
              </div>
              <h1 className="hp-hero-title">Tổ chức giải đấu game</h1>
              <p className="hp-hero-meta">
                Đăng ký, check-in, nhánh đấu tự sinh và tỉ số cập nhật tức thời.
              </p>
              <div className="hp-hero-actions">
                <ButtonLink to="/tournaments" variant="primary">
                  Xem các giải
                </ButtonLink>
                <ButtonLink to={user ? '/tournaments/new' : '/login'} variant="secondary">
                  Tạo giải
                </ButtonLink>
              </div>
            </>
          )}
        </div>
      </header>

      <Card className="hp-search-card">
        <form className="hp-search-form" onSubmit={handleSearch}>
          <div className="hp-search-input">
            <TextField
              label="Tìm giải"
              type="search"
              placeholder="Tìm theo tên giải hoặc tựa game…"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>
          <Button type="submit" variant="primary">
            Tìm giải
          </Button>
          <ButtonLink to={user ? '/tournaments/new' : '/login'} variant="secondary">
            Tạo giải
          </ButtonLink>
        </form>
      </Card>

      <div className="hp-stats" aria-label="Thống kê nhanh">
        <div className="hp-stat-card">
          <div>
            <div className="hp-stat-value">{openCount}</div>
            <div className="hp-stat-label">Đang mở đăng ký</div>
          </div>
          <span className="hp-stat-dot" data-tone="info" aria-hidden />
        </div>
        <div className="hp-stat-card">
          <div>
            <div className="hp-stat-value">{ongoingCount}</div>
            <div className="hp-stat-label">Đang diễn ra</div>
          </div>
          <span className="hp-stat-dot" data-tone="success" aria-hidden />
        </div>
        <div className="hp-stat-card">
          <div>
            <div className="hp-stat-value">{publicTournaments.length}</div>
            <div className="hp-stat-label">Tổng số giải</div>
          </div>
          <span className="hp-stat-dot" data-tone="warning" aria-hidden />
        </div>
      </div>

      {loading && !data && <Loading />}
      {error && (
        <Alert tone="error" title="Không tải được danh sách giải">
          {error}
        </Alert>
      )}

      {data && (
        <section>
          <div className="hp-section-head">
            <h2>Giải đang mở &amp; đang đấu</h2>
            <ButtonLink to="/tournaments" variant="ghost" size="sm">
              Xem tất cả
            </ButtonLink>
          </div>
          {activeTournaments.length === 0 ? (
            <EmptyState title="Chưa có giải nào đang mở">
              Tạo giải mới hoặc xem các giải đã kết thúc bên dưới.
            </EmptyState>
          ) : (
            <div className="hp-grid">{activeTournaments.slice(0, 6).map(renderTournamentCard)}</div>
          )}
        </section>
      )}

      {finishedTournaments.length > 0 && (
        <section>
          <div className="hp-section-head">
            <h2>Đã kết thúc</h2>
            <ButtonLink to="/tournaments?status=finished" variant="ghost" size="sm">
              Xem thêm
            </ButtonLink>
          </div>
          <div className="hp-grid">{finishedTournaments.map(renderTournamentCard)}</div>
        </section>
      )}

      {import.meta.env.DEV && (
        <Card title="Dành cho nhóm khi dev" className="hp-dev-card">
          <div className="row">
            <span>Server và CSDL:</span>
            <Badge tone={health === 'ok' ? 'success' : health === 'down' ? 'danger' : 'neutral'}>
              {health === 'ok'
                ? 'đang chạy'
                : health === 'down'
                  ? 'không kết nối được'
                  : 'đang kiểm tra…'}
            </Badge>
            <ButtonLink to="/dev/ui" size="sm" variant="ghost">
              Bộ giao diện chung
            </ButtonLink>
            <ButtonLink to="/dev/bracket" size="sm" variant="ghost">
              Sân thử nhánh đấu
            </ButtonLink>
          </div>
        </Card>
      )}
    </section>
  );
}
