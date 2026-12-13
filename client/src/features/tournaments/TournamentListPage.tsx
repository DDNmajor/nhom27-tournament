import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Paginated, Tournament, TournamentFormat, TournamentStatus } from '../../api/types';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Loading,
  PageHeader,
  SelectField,
  TextField,
} from '../../components/ui';
import {
  bestOfLabel,
  formatDateTime,
  formatLabel,
  tournamentStatusLabel,
  tournamentStatusTone,
} from '../../lib/labels';
import { useApi } from '../../lib/useApi';
import { useAuth } from '../auth/AuthContext';
import './TournamentListPage.css';

// Owner: Khánh (giao diện, việc #13) + Lợi (API tìm và lọc, việc #9).
// Tìm và lọc bằng server: GET /tournaments?q=&game=&status=&format=&page=&limit= (giải nháp bị ẩn).

const PAGE_SIZE = 9;

const PUBLIC_STATUSES: { value: '' | TournamentStatus; label: string }[] = [
  { value: '', label: 'Tất cả' },
  { value: 'registration', label: tournamentStatusLabel.registration },
  { value: 'check_in', label: tournamentStatusLabel.check_in },
  { value: 'ongoing', label: tournamentStatusLabel.ongoing },
  { value: 'finished', label: tournamentStatusLabel.finished },
];

const FORMAT_OPTIONS = [
  { value: '', label: 'Tất cả thể thức' },
  { value: 'single_elimination', label: formatLabel.single_elimination },
  { value: 'double_elimination', label: formatLabel.double_elimination },
  { value: 'round_robin', label: formatLabel.round_robin },
];

export default function TournamentListPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get('q') ?? '';
  const game = searchParams.get('game') ?? '';
  const status = (searchParams.get('status') ?? '') as '' | TournamentStatus;
  const format = (searchParams.get('format') ?? '') as '' | TournamentFormat;
  const rawPage = Number(searchParams.get('page') ?? '1');
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  // Chờ người dùng ngừng gõ 300 ms rồi mới gọi server, để không gọi API theo từng phím.
  const [debouncedQ, setDebouncedQ] = useState(q);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(timer);
  }, [q]);

  const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  if (debouncedQ.trim()) query.set('q', debouncedQ.trim());
  if (game) query.set('game', game);
  if (status) query.set('status', status);
  if (format) query.set('format', format);
  const { data, error, loading } = useApi<Paginated<Tournament>>(`/tournaments?${query}`);

  // Danh sách tựa game cho ô chọn: lấy từ tối đa 100 giải công khai mới nhất (không lọc).
  const { data: allData } = useApi<Paginated<Tournament>>('/tournaments?page=1&limit=100');

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value.trim()) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next, { replace: true });
  };

  const resetFilters = () => {
    setSearchParams({}, { replace: true });
  };

  const gameOptions = useMemo(() => {
    const names = new Set((allData?.items ?? []).map((t) => t.game));
    if (game) names.add(game);
    const games = Array.from(names).sort((a, b) => a.localeCompare(b, 'vi'));
    return [{ value: '', label: 'Tất cả tựa game' }, ...games.map((g) => ({ value: g, label: g }))];
  }, [allData, game]);

  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = page;
  const pageItems = data?.items ?? [];
  const hasFilters = Boolean(q.trim() || game || status || format);

  return (
    <section className="tl-page">
      <PageHeader
        title="Danh sách giải đấu"
        actions={
          user && (
            <ButtonLink to="/tournaments/new" variant="primary">
              Tạo giải
            </ButtonLink>
          )
        }
      />

      <Card className="tl-toolbar">
        <div className="tl-filters-grid">
          <TextField
            label="Tìm kiếm"
            type="search"
            placeholder="Tìm theo tên giải hoặc game…"
            value={q}
            onChange={(e) => updateParam('q', e.target.value)}
          />
          <SelectField
            label="Tựa game"
            value={game}
            options={gameOptions}
            onChange={(e) => updateParam('game', e.target.value)}
          />
          <SelectField
            label="Thể thức"
            value={format}
            options={FORMAT_OPTIONS}
            onChange={(e) => updateParam('format', e.target.value)}
          />
        </div>

        <div className="tl-status-row">
          <div className="tl-pills" role="group" aria-label="Lọc theo trạng thái giải">
            {PUBLIC_STATUSES.map((item) => {
              const active = status === item.value;
              return (
                <Button
                  key={item.value || 'all'}
                  size="sm"
                  variant={active ? 'primary' : 'secondary'}
                  className="tl-pill"
                  aria-pressed={active}
                  onClick={() => updateParam('status', item.value)}
                >
                  {item.label}
                </Button>
              );
            })}
          </div>

          <div className="tl-meta-actions">
            {data && (
              <span>
                <strong>{total}</strong>
                {allData && hasFilters ? ` / ${allData.total}` : ''} giải
              </span>
            )}
            {hasFilters && (
              <Button size="sm" variant="ghost" onClick={resetFilters}>
                Xóa bộ lọc
              </Button>
            )}
          </div>
        </div>
      </Card>

      {loading && !data && <Loading />}
      {error && (
        <Alert tone="error" title="Không tải được danh sách giải">
          {error}
        </Alert>
      )}

      {data &&
        (total === 0 && !hasFilters ? (
          <EmptyState title="Chưa có giải nào">
            Chạy <code>npm run db:seed</code> để có giải mẫu.
          </EmptyState>
        ) : total === 0 ? (
          <EmptyState title="Không tìm thấy giải phù hợp">
            <p>Thử từ khóa khác hoặc bỏ bớt bộ lọc.</p>
            <Button size="sm" variant="secondary" onClick={resetFilters}>
              Xóa bộ lọc
            </Button>
          </EmptyState>
        ) : (
          <>
            <div className="tl-grid">
              {pageItems.map((t) => {
                const tone = tournamentStatusTone[t.status];
                const detailLink =
                  t.status === 'finished' ? `/tournaments/${t.id}/results` : `/tournaments/${t.id}`;
                return (
                  <article key={t.id} className="tl-card">
                    <Link
                      to={`/tournaments/${t.id}`}
                      className="tl-cover"
                      data-tone={tone}
                      aria-label={`Mở giải ${t.name}`}
                    >
                      {t.coverUrl ? (
                        <img
                          src={t.coverUrl}
                          alt={t.name}
                          className="tl-cover-img"
                          loading="lazy"
                        />
                      ) : (
                        <div className="tl-cover-fallback">
                          <span className="tl-cover-monogram">{t.game}</span>
                        </div>
                      )}
                      <div className="tl-cover-scrim" />
                      <div className="tl-cover-top">
                        <span className="tl-game-chip" title={t.game}>
                          {t.game}
                        </span>
                        <span className="tl-status-wrap">
                          <Badge tone={tone}>{tournamentStatusLabel[t.status]}</Badge>
                        </span>
                      </div>
                    </Link>

                    <div className="tl-card-body">
                      <h2 className="tl-card-title">
                        <Link to={`/tournaments/${t.id}`}>{t.name}</Link>
                      </h2>

                      <div className="tl-chips">
                        <span className="tl-chip">{formatLabel[t.format]}</span>
                        <span className="tl-chip">{bestOfLabel(t.bestOf)}</span>
                        {t.requireApproval && <span className="tl-chip">Cần duyệt</span>}
                      </div>

                      <div className="tl-info-list">
                        <div className="tl-info-item">
                          <span>Bắt đầu</span>
                          <span className="tl-info-value">{formatDateTime(t.startsAt)}</span>
                        </div>
                        {t.registrationEndsAt && t.status === 'registration' && (
                          <div className="tl-info-item">
                            <span>Hạn đăng ký</span>
                            <span className="tl-info-value">
                              {formatDateTime(t.registrationEndsAt)}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="tl-stage-bar" aria-hidden="true">
                        <div className="tl-stage-fill" data-status={t.status} />
                      </div>

                      <div className="tl-card-footer">
                        <span className="tl-slots">
                          Tối đa <strong>{t.maxParticipants}</strong> người
                        </span>
                        <ButtonLink to={detailLink} variant="ghost" size="sm">
                          {t.status === 'finished' ? 'Kết quả' : 'Xem giải'}
                        </ButtonLink>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {totalPages > 1 && (
              <nav className="tl-pagination" aria-label="Phân trang giải đấu">
                <span className="tl-page-info">
                  Trang {currentPage} / {totalPages}
                </span>
                <div className="row">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={currentPage <= 1}
                    onClick={() => updateParam('page', String(currentPage - 1))}
                  >
                    Trang trước
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={currentPage >= totalPages}
                    onClick={() => updateParam('page', String(currentPage + 1))}
                  >
                    Trang sau
                  </Button>
                </div>
              </nav>
            )}
          </>
        ))}
    </section>
  );
}
