import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { MyEntry, MyMatchesResponse, MyTournamentsResponse } from '../../api/types';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Loading,
  PageHeader,
} from '../../components/ui';
import {
  entryStatusLabel,
  entryStatusTone,
  formatDateTime,
  formatLabel,
  tournamentStatusLabel,
  tournamentStatusTone,
} from '../../lib/labels';
import { UserEvent } from '../../lib/realtime-events';
import { useUserRoom } from '../../lib/socket';
import { useApi } from '../../lib/useApi';
import { useAuth } from '../auth/AuthContext';
import { MyMatchesSection } from './MyMatchesSection';
import './MyTournamentsPage.css';

// Owner: Khánh (việc #18).

type ViewTab = 'all' | 'entries' | 'organized';

const EMPTY: MyTournamentsResponse = { entries: [], organized: [] };

/** /me/tournaments (cần đăng nhập) */
export function MyTournamentsPage() {
  const { user } = useAuth();
  const [view, setView] = useState<ViewTab>('all');

  const { data: apiData, error, loading } = useApi<MyTournamentsResponse>('/me/tournaments');
  const data = apiData ?? EMPTY;
  // Trận đang đấu của mình. Lỗi ở đây chỉ báo trong mục trận, phần còn lại của trang vẫn hiện.
  const myMatches = useApi<MyMatchesResponse>('/me/matches');
  const matches = myMatches.data?.items ?? [];
  // Đến lượt đấu, đối thủ báo tỉ số, tranh chấp đều có thông báo → tải lại danh sách trận.
  // BTC phân xử xong thì không có thông báo: trận chỉ biến mất khi tải lại trang.
  useUserRoom(user?.id, { [UserEvent.NotificationCreated]: myMatches.reload });

  const stats = useMemo(() => {
    const checkedIn = data.entries.filter(
      (e) => e.entryStatus === 'approved' && e.checkedIn,
    ).length;
    const drafts = data.organized.filter((t) => t.status === 'draft').length;
    return {
      entries: data.entries.length,
      checkedIn,
      organized: data.organized.length,
      drafts,
    };
  }, [data]);
  const matchesToReport = matches.filter((m) => m.needsMyReport).length;

  if (loading && !apiData) return <Loading />;
  if (error) {
    return (
      <Alert tone="error" title="Không tải được giải của bạn">
        {error}
      </Alert>
    );
  }

  const renderCheckInCell = (entry: MyEntry) => {
    if (entry.entryStatus === 'rejected') {
      return <span className="mt-muted">—</span>;
    }
    if (entry.checkedIn) {
      return <Badge tone="success">Đã check-in</Badge>;
    }
    if (entry.status === 'check_in' && entry.entryStatus === 'approved') {
      return <Badge tone="warning">Cần check-in</Badge>;
    }
    return <span className="mt-muted">Chưa check-in</span>;
  };

  return (
    <section className="mt-page">
      <PageHeader
        title="Giải của tôi"
        actions={
          <>
            {user && (
              <ButtonLink to={`/users/${user.id}`} variant="secondary">
                Hồ sơ công khai
              </ButtonLink>
            )}
            <ButtonLink to="/tournaments/new" variant="primary">
              Tạo giải
            </ButtonLink>
          </>
        }
      />

      <div className="mt-stats">
        <div className="mt-stat-card">
          <div>
            <div className="mt-stat-value">{matchesToReport}</div>
            <div className="mt-stat-label">Trận cần xử lý</div>
          </div>
          <span className="mt-dot" data-tone="danger" aria-hidden />
        </div>
        <div className="mt-stat-card">
          <div>
            <div className="mt-stat-value">{stats.entries}</div>
            <div className="mt-stat-label">Đã đăng ký</div>
          </div>
          <span className="mt-dot" data-tone="info" aria-hidden />
        </div>
        <div className="mt-stat-card">
          <div>
            <div className="mt-stat-value">{stats.checkedIn}</div>
            <div className="mt-stat-label">Đã check-in</div>
          </div>
          <span className="mt-dot" data-tone="success" aria-hidden />
        </div>
        <div className="mt-stat-card">
          <div>
            <div className="mt-stat-value">{stats.organized}</div>
            <div className="mt-stat-label">Tôi tổ chức</div>
          </div>
          <span className="mt-dot" data-tone="warning" aria-hidden />
        </div>
        <div className="mt-stat-card">
          <div>
            <div className="mt-stat-value">{stats.drafts}</div>
            <div className="mt-stat-label">Bản nháp</div>
          </div>
          <span className="mt-dot" data-tone="neutral" aria-hidden />
        </div>
      </div>

      <MyMatchesSection matches={matches} error={myMatches.error} />

      <div className="mt-view-bar" role="group" aria-label="Chọn mục hiển thị">
        <Button
          size="sm"
          variant={view === 'all' ? 'primary' : 'secondary'}
          className="mt-view-btn"
          aria-pressed={view === 'all'}
          onClick={() => setView('all')}
        >
          Tất cả
        </Button>
        <Button
          size="sm"
          variant={view === 'entries' ? 'primary' : 'secondary'}
          className="mt-view-btn"
          aria-pressed={view === 'entries'}
          onClick={() => setView('entries')}
        >
          Đã đăng ký ({data.entries.length})
        </Button>
        <Button
          size="sm"
          variant={view === 'organized' ? 'primary' : 'secondary'}
          className="mt-view-btn"
          aria-pressed={view === 'organized'}
          onClick={() => setView('organized')}
        >
          Tôi tổ chức ({data.organized.length})
        </Button>
      </div>

      {(view === 'all' || view === 'entries') && (
        <section>
          <div className="mt-section-head">
            <h2>Giải đã đăng ký</h2>
            <span className="mt-count">{data.entries.length} giải</span>
          </div>

          {data.entries.length === 0 ? (
            <EmptyState title="Chưa đăng ký giải nào">
              <p>Tìm giải đang mở đăng ký ở trang danh sách giải đấu.</p>
              <ButtonLink to="/tournaments" variant="primary" size="sm">
                Xem danh sách giải
              </ButtonLink>
            </EmptyState>
          ) : (
            <Card className="mt-table-card">
              <div className="mt-table-wrap">
                <table className="table mt-table">
                  <thead>
                    <tr>
                      <th>Giải đấu</th>
                      <th>Trạng thái giải</th>
                      <th>Trạng thái duyệt</th>
                      <th>Check-in</th>
                      <th>Bắt đầu</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {data.entries.map((entry) => {
                      const needsCheckIn =
                        entry.status === 'check_in' &&
                        entry.entryStatus === 'approved' &&
                        !entry.checkedIn;
                      return (
                        <tr key={entry.entryId}>
                          <td>
                            <div className="mt-tname">
                              <Link to={`/tournaments/${entry.tournamentId}`} className="mt-tlink">
                                {entry.name}
                              </Link>
                              <span className="mt-sub">
                                {entry.game} · {formatLabel[entry.format]}
                                {entry.teamName ? ` · Đội ${entry.teamName}` : ''}
                              </span>
                            </div>
                          </td>
                          <td>
                            <Badge tone={tournamentStatusTone[entry.status]}>
                              {tournamentStatusLabel[entry.status]}
                            </Badge>
                          </td>
                          <td>
                            <Badge tone={entryStatusTone[entry.entryStatus]}>
                              {entryStatusLabel[entry.entryStatus]}
                            </Badge>
                          </td>
                          <td>{renderCheckInCell(entry)}</td>
                          <td className="mt-date">{formatDateTime(entry.startsAt)}</td>
                          <td>
                            <div className="mt-row-actions">
                              <ButtonLink
                                to={
                                  entry.status === 'finished'
                                    ? `/tournaments/${entry.tournamentId}/results`
                                    : `/tournaments/${entry.tournamentId}`
                                }
                                variant={needsCheckIn ? 'primary' : 'ghost'}
                                size="sm"
                              >
                                {needsCheckIn
                                  ? 'Check-in'
                                  : entry.status === 'finished'
                                    ? 'Kết quả'
                                    : 'Xem giải'}
                              </ButtonLink>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </section>
      )}

      {(view === 'all' || view === 'organized') && (
        <section>
          <div className="mt-section-head">
            <h2>Giải tôi tổ chức</h2>
            <span className="mt-count">{data.organized.length} giải</span>
          </div>

          {data.organized.length === 0 ? (
            <EmptyState title="Chưa tổ chức giải nào">
              <p>Tạo giải đầu tiên để quản lý đăng ký và nhánh đấu.</p>
              <ButtonLink to="/tournaments/new" variant="primary" size="sm">
                Tạo giải
              </ButtonLink>
            </EmptyState>
          ) : (
            <Card className="mt-table-card">
              <div className="mt-table-wrap">
                <table className="table mt-table">
                  <thead>
                    <tr>
                      <th>Giải đấu</th>
                      <th>Thể thức</th>
                      <th>Trạng thái</th>
                      <th>Bắt đầu</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {data.organized.map((item) => (
                      <tr key={item.tournamentId}>
                        <td>
                          <div className="mt-tname">
                            <Link
                              to={`/tournaments/${item.tournamentId}/manage`}
                              className="mt-tlink"
                            >
                              {item.name}
                            </Link>
                            <span className="mt-sub">{item.game}</span>
                          </div>
                        </td>
                        <td>{formatLabel[item.format]}</td>
                        <td>
                          <Badge tone={tournamentStatusTone[item.status]}>
                            {tournamentStatusLabel[item.status]}
                          </Badge>
                        </td>
                        <td className="mt-date">{formatDateTime(item.startsAt)}</td>
                        <td>
                          <div className="mt-row-actions">
                            <ButtonLink
                              to={`/tournaments/${item.tournamentId}/manage`}
                              variant="secondary"
                              size="sm"
                            >
                              Quản lý
                            </ButtonLink>
                            <ButtonLink
                              to={`/tournaments/${item.tournamentId}`}
                              variant="ghost"
                              size="sm"
                            >
                              Trang giải
                            </ButtonLink>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </section>
      )}
    </section>
  );
}
