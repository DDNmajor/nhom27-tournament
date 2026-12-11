import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { EntryListResponse, EntryView } from '../../../api/types';
import { Alert, Badge, Button, Card, EmptyState, Loading, TextField } from '../../../components/ui';
import { entryStatusLabel, entryStatusTone, formatDateTime } from '../../../lib/labels';
import { RealtimeEvent } from '../../../lib/realtime-events';
import { useTournamentRoom } from '../../../lib/socket';
import { useApi } from '../../../lib/useApi';
import { useTournament } from '../TournamentLayout';
import './ParticipantsTab.css';

// Owner: Khánh (việc #18).

type ParticipantFilter = 'all' | 'approved' | 'checked_in' | 'pending';

function avatarInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function avatarHue(userId: number): number {
  return Math.abs(userId) % 5;
}

/** /tournaments/:id/participants */
export default function ParticipantsTab() {
  const { tournament, canManage } = useTournament();
  const { data, error, loading, reload } = useApi<EntryListResponse>(
    `/tournaments/${tournament.id}/entries`,
  );

  // Nghe sự kiện realtime để tải lại danh sách khi có đăng ký / duyệt / check-in.
  useTournamentRoom(tournament.id, {
    [RealtimeEvent.EntriesUpdated]: reload,
  });

  const [filter, setFilter] = useState<ParticipantFilter>('all');
  const [keyword, setKeyword] = useState('');

  // Người xem thường không thấy lượt bị loại (docs/entries.md).
  const visibleItems = useMemo(() => {
    const items = data?.items ?? [];
    return canManage ? items : items.filter((item) => item.status !== 'rejected');
  }, [data, canManage]);

  const filteredItems = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return visibleItems.filter((item) => {
      if (filter === 'approved' && item.status !== 'approved') return false;
      if (filter === 'checked_in' && !(item.status === 'approved' && item.checkedIn)) return false;
      if (filter === 'pending' && item.status !== 'pending') return false;
      if (q) {
        const hitName = item.player.displayName.toLowerCase().includes(q);
        const hitChar = item.player.mainCharacter?.toLowerCase().includes(q) ?? false;
        const hitTeam = item.teamName?.toLowerCase().includes(q) ?? false;
        if (!hitName && !hitChar && !hitTeam) return false;
      }
      return true;
    });
  }, [visibleItems, filter, keyword]);

  if (loading && !data) return <Loading />;
  if (error) {
    return (
      <Alert tone="error" title="Không tải được danh sách người chơi">
        {error}
      </Alert>
    );
  }
  if (!data) return null;

  const { counts, maxParticipants } = data;
  const approvedPercent =
    maxParticipants > 0 ? Math.min(100, Math.round((counts.approved / maxParticipants) * 100)) : 0;
  const checkedInPercent =
    maxParticipants > 0 ? Math.min(100, Math.round((counts.checkedIn / maxParticipants) * 100)) : 0;

  const filterButtons: { value: ParticipantFilter; label: string }[] = [
    { value: 'all', label: `Tất cả (${visibleItems.length})` },
    { value: 'approved', label: `Đã duyệt (${counts.approved})` },
    { value: 'checked_in', label: `Đã check-in (${counts.checkedIn})` },
    ...(counts.pending > 0 || tournament.requireApproval
      ? [{ value: 'pending' as const, label: `Chờ duyệt (${counts.pending})` }]
      : []),
  ];

  const renderCheckIn = (entry: EntryView) => {
    if (entry.status === 'rejected') {
      return <span className="pt-checkin-none">—</span>;
    }
    if (entry.checkedIn) {
      return (
        <div className="pt-checkin-ok">
          <Badge tone="success">Đã check-in</Badge>
          {entry.checkedInAt && (
            <span className="pt-checkin-time">{formatDateTime(entry.checkedInAt)}</span>
          )}
        </div>
      );
    }
    return <span className="pt-checkin-none">Chưa check-in</span>;
  };

  return (
    <section className="pt-section" aria-label="Danh sách người chơi">
      <Card className="pt-summary-card">
        <div className="pt-top-row">
          <div className="pt-kpis">
            <span className="pt-kpi-chip">
              <span className="pt-dot pt-dot-success" aria-hidden />
              Đã duyệt:{' '}
              <strong>
                {counts.approved}/{maxParticipants}
              </strong>{' '}
              người
            </span>
            <span className="pt-kpi-chip">
              <span className="pt-dot pt-dot-info" aria-hidden />
              Đã check-in: <strong>{counts.checkedIn}</strong>
            </span>
            {(counts.pending > 0 || tournament.requireApproval) && (
              <span className="pt-kpi-chip">
                <span className="pt-dot pt-dot-warning" aria-hidden />
                Chờ duyệt: <strong>{counts.pending}</strong>
              </span>
            )}
            <span className="pt-kpi-chip">
              <span className="pt-dot pt-dot-neutral" aria-hidden />
              Tổng đăng ký: <strong>{visibleItems.length}</strong>
            </span>
          </div>

          <span className="pt-realtime" title="Danh sách tự cập nhật theo thời gian thực">
            <span className="pt-realtime-dot" aria-hidden />
            Trực tiếp
          </span>
        </div>

        <div className="pt-progress-wrap">
          <div className="pt-progress-track" aria-hidden>
            <div className="pt-progress-approved" style={{ width: `${approvedPercent}%` }} />
            <div className="pt-progress-checkedin" style={{ width: `${checkedInPercent}%` }} />
          </div>
        </div>

        {visibleItems.length > 0 && (
          <div className="pt-controls-row">
            <div className="pt-filter-pills" role="group" aria-label="Lọc danh sách người chơi">
              {filterButtons.map((btn) => {
                const active = filter === btn.value;
                return (
                  <Button
                    key={btn.value}
                    size="sm"
                    variant={active ? 'primary' : 'secondary'}
                    className="pt-filter-pill"
                    aria-pressed={active}
                    onClick={() => setFilter(btn.value)}
                  >
                    {btn.label}
                  </Button>
                );
              })}
            </div>

            <div className="pt-search-box">
              <TextField
                label="Tìm người chơi"
                type="search"
                placeholder="Tìm theo tên…"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>
          </div>
        )}
      </Card>

      {visibleItems.length === 0 ? (
        <EmptyState title="Chưa có người chơi nào">
          Chưa có ai đăng ký tham gia giải này.
        </EmptyState>
      ) : filteredItems.length === 0 ? (
        <EmptyState title="Không tìm thấy người chơi">
          <p>Không có kết quả khớp với bộ lọc hiện tại.</p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setFilter('all');
              setKeyword('');
            }}
          >
            Xem tất cả
          </Button>
        </EmptyState>
      ) : (
        <Card className="pt-table-card">
          <div className="pt-table-wrap">
            <table className="table pt-table">
              <thead>
                <tr>
                  <th>Hạt giống</th>
                  <th>Người chơi</th>
                  <th>Trạng thái duyệt</th>
                  <th>Check-in</th>
                  <th>Đăng ký lúc</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((entry) => (
                  <tr key={entry.id}>
                    <td className="pt-seed">
                      {entry.seed !== null ? (
                        <span className={entry.seed <= 4 ? 'pt-seed-top' : undefined}>
                          #{entry.seed}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      <div className="pt-player-cell">
                        <span
                          className="pt-avatar"
                          data-hue={avatarHue(entry.player.userId)}
                          aria-hidden
                        >
                          {avatarInitials(entry.player.displayName)}
                        </span>
                        <div className="pt-player-info">
                          <Link to={`/users/${entry.player.userId}`} className="pt-player-link">
                            {entry.player.displayName}
                          </Link>
                          {(entry.teamName || entry.player.mainCharacter) && (
                            <span className="pt-player-sub">
                              {[entry.teamName, entry.player.mainCharacter]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <Badge tone={entryStatusTone[entry.status]}>
                        {entryStatusLabel[entry.status]}
                      </Badge>
                    </td>
                    <td>{renderCheckIn(entry)}</td>
                    <td className="pt-date">{formatDateTime(entry.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </section>
  );
}
