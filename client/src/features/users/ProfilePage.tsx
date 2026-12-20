import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Placement, PublicProfile, TournamentStatus } from '../../api/types';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Loading,
  SelectField,
} from '../../components/ui';
import {
  entryStatusLabel,
  entryStatusTone,
  formatDateTime,
  formatLabel,
  tournamentStatusLabel,
  tournamentStatusTone,
} from '../../lib/labels';
import { useApi } from '../../lib/useApi';
import { useAuth } from '../auth/AuthContext';
import './ProfilePage.css';

// Owner: Khánh (việc #18).

type PlayedFilter = 'all' | 'ongoing' | 'open' | 'finished';

function avatarInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function quickLinkForTournament(tournamentId: number, status: TournamentStatus) {
  if (status === 'finished') {
    return { to: `/tournaments/${tournamentId}/results`, label: 'Kết quả' };
  }
  if (status === 'ongoing') {
    return { to: `/tournaments/${tournamentId}/bracket`, label: 'Nhánh đấu' };
  }
  return { to: `/tournaments/${tournamentId}`, label: 'Xem giải' };
}

/** Ô "Hạng": vô địch, á quân nổi bật; giải chưa xong hoặc kết thúc sớm thì gạch ngang. */
function PlacementCell({ placement }: { placement: Placement | null }) {
  if (!placement) return <span className="up-muted">—</span>;
  if (placement.rank === 1) return <Badge tone="warning">Vô địch</Badge>;
  if (placement.rank === 2) return <Badge tone="info">Á quân</Badge>;
  return <span className="up-rank">Hạng {placement.label}</span>;
}

function topGameName(games: string[]): string | null {
  if (games.length === 0) return null;
  const counts = new Map<string, number>();
  for (const game of games) {
    counts.set(game, (counts.get(game) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [game, count] of counts) {
    if (count > bestCount) {
      best = game;
      bestCount = count;
    }
  }
  return best;
}

/** /users/:id */
export function ProfilePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: profile, error, loading } = useApi<PublicProfile>(id ? `/users/${id}` : null);

  const [statusFilter, setStatusFilter] = useState<PlayedFilter>('all');
  const [gameFilter, setGameFilter] = useState('');

  useEffect(() => {
    setStatusFilter('all');
    setGameFilter('');
  }, [id]);

  const stats = useMemo(() => {
    const played = profile?.tournaments ?? [];
    const organized = profile?.organized ?? [];
    const ongoing = played.filter((t) => t.status === 'ongoing').length;
    const open = played.filter(
      (t) => t.status === 'registration' || t.status === 'check_in',
    ).length;
    const finished = played.filter((t) => t.status === 'finished').length;
    const titles = played.filter((t) => t.placement?.rank === 1).length;
    const favoriteGame = topGameName(
      played.length > 0 ? played.map((t) => t.game) : organized.map((t) => t.game),
    );
    return {
      played: played.length,
      active: ongoing + open,
      ongoing,
      open,
      finished,
      titles,
      organized: organized.length,
      favoriteGame,
    };
  }, [profile]);

  const gameOptions = useMemo(() => {
    const names = Array.from(new Set((profile?.tournaments ?? []).map((t) => t.game))).sort(
      (a, b) => a.localeCompare(b, 'vi'),
    );
    return [{ value: '', label: 'Tất cả tựa game' }, ...names.map((g) => ({ value: g, label: g }))];
  }, [profile]);

  const filteredPlayed = useMemo(() => {
    const items = profile?.tournaments ?? [];
    return items.filter((item) => {
      if (statusFilter === 'ongoing' && item.status !== 'ongoing') return false;
      if (statusFilter === 'open' && item.status !== 'registration' && item.status !== 'check_in') {
        return false;
      }
      if (statusFilter === 'finished' && item.status !== 'finished') return false;
      if (gameFilter && item.game !== gameFilter) return false;
      return true;
    });
  }, [profile, statusFilter, gameFilter]);

  if (loading && !profile) return <Loading />;
  if (error) {
    return (
      <section className="up-page">
        <Alert tone="error" title="Không tải được hồ sơ">
          {error}
        </Alert>
        <div>
          <ButtonLink to="/tournaments" variant="secondary" size="sm">
            Về danh sách giải
          </ButtonLink>
        </div>
      </section>
    );
  }
  if (!profile) return null;

  const isOwnProfile = user?.id === profile.id;
  const hasFilters = statusFilter !== 'all' || Boolean(gameFilter);

  const filterButtons: { value: PlayedFilter; label: string }[] = [
    { value: 'all', label: `Tất cả (${stats.played})` },
    { value: 'ongoing', label: `Đang đấu (${stats.ongoing})` },
    { value: 'open', label: `Đăng ký / Check-in (${stats.open})` },
    { value: 'finished', label: `Đã kết thúc (${stats.finished})` },
  ];

  return (
    <section className="up-page">
      <header className="up-hero">
        <div className="up-hero-inner">
          <div className="up-identity">
            <span className="up-avatar" data-hue={Math.abs(profile.id) % 5} aria-hidden>
              {avatarInitials(profile.displayName)}
            </span>
            <div className="up-info">
              <div className="up-name-row">
                <h1 className="up-name">{profile.displayName}</h1>
                {isOwnProfile && <Badge tone="info">Bạn</Badge>}
                {profile.mainCharacter && (
                  <span className="up-char-chip">{profile.mainCharacter}</span>
                )}
              </div>
              <div className="up-meta-row">
                <span className="up-joined">Tham gia từ {formatDateTime(profile.createdAt)}</span>
                {stats.favoriteGame && (
                  <>
                    <span aria-hidden>·</span>
                    <span className="up-fav-game">
                      Game nổi bật: <strong>{stats.favoriteGame}</strong>
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="up-right" aria-label="Thống kê người chơi">
            <div className="up-stat-box">
              <div className="up-stat-value">{stats.played}</div>
              <div className="up-stat-label">Giải tham gia</div>
            </div>
            <div className="up-stat-box" data-tone="info">
              <div className="up-stat-value">{stats.active}</div>
              <div className="up-stat-label">Đang tham gia</div>
            </div>
            <div className="up-stat-box" data-tone="success">
              <div className="up-stat-value">{stats.finished}</div>
              <div className="up-stat-label">
                Đã hoàn thành{stats.titles > 0 ? ` · ${stats.titles} lần vô địch` : ''}
              </div>
            </div>
            <div className="up-stat-box" data-tone="warning">
              <div className="up-stat-value">{stats.organized}</div>
              <div className="up-stat-label">Giải tổ chức</div>
            </div>
          </div>
        </div>
      </header>

      {isOwnProfile && (
        <div className="up-self-actions">
          <ButtonLink to="/me/tournaments" variant="primary" size="sm">
            Giải của tôi
          </ButtonLink>
          <ButtonLink to="/me/settings" variant="secondary" size="sm">
            Cài đặt tài khoản
          </ButtonLink>
        </div>
      )}

      <section>
        <div className="up-section-head">
          <h2>Giải đã tham gia</h2>
          <span className="up-count">
            {hasFilters
              ? `${filteredPlayed.length} / ${stats.played} giải`
              : `${stats.played} giải`}
          </span>
        </div>

        {profile.tournaments.length === 0 ? (
          <EmptyState title="Chưa tham gia giải nào">
            Người chơi này chưa đăng ký giải đấu công khai nào.
          </EmptyState>
        ) : (
          <div className="up-played-stack">
            <Card className="up-filter-card">
              <div className="up-filter-row">
                <div className="up-filter-pills" role="group" aria-label="Lọc giải đã tham gia">
                  {filterButtons.map((btn) => {
                    const active = statusFilter === btn.value;
                    return (
                      <Button
                        key={btn.value}
                        size="sm"
                        variant={active ? 'primary' : 'secondary'}
                        className="up-filter-pill"
                        aria-pressed={active}
                        onClick={() => setStatusFilter(btn.value)}
                      >
                        {btn.label}
                      </Button>
                    );
                  })}
                </div>

                <div className="up-filter-right">
                  {gameOptions.length > 2 && (
                    <div className="up-game-select">
                      <SelectField
                        label="Tựa game"
                        value={gameFilter}
                        options={gameOptions}
                        onChange={(e) => setGameFilter(e.target.value)}
                      />
                    </div>
                  )}
                  {hasFilters && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setStatusFilter('all');
                        setGameFilter('');
                      }}
                    >
                      Xóa bộ lọc
                    </Button>
                  )}
                </div>
              </div>
            </Card>

            {filteredPlayed.length === 0 ? (
              <EmptyState title="Không có giải khớp bộ lọc">
                <p>Thử chọn trạng thái hoặc tựa game khác.</p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setStatusFilter('all');
                    setGameFilter('');
                  }}
                >
                  Xem tất cả
                </Button>
              </EmptyState>
            ) : (
              <Card className="up-table-card">
                <div className="up-table-wrap">
                  <table className="table up-table">
                    <thead>
                      <tr>
                        <th>Giải đấu</th>
                        <th>Game</th>
                        <th>Thể thức</th>
                        <th>Trạng thái giải</th>
                        <th>Hạng</th>
                        <th>Đăng ký</th>
                        <th>Bắt đầu</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPlayed.map((item) => {
                        const action = quickLinkForTournament(item.tournamentId, item.status);
                        return (
                          <tr key={item.entryId}>
                            <td>
                              <div className="up-tname">
                                <Link to={`/tournaments/${item.tournamentId}`} className="up-tlink">
                                  {item.name}
                                </Link>
                                {item.teamName && (
                                  <span className="up-sub">Đội: {item.teamName}</span>
                                )}
                              </div>
                            </td>
                            <td>{item.game}</td>
                            <td>{formatLabel[item.format]}</td>
                            <td>
                              <Badge tone={tournamentStatusTone[item.status]}>
                                {tournamentStatusLabel[item.status]}
                              </Badge>
                            </td>
                            <td>
                              <PlacementCell placement={item.placement} />
                            </td>
                            <td>
                              <Badge tone={entryStatusTone[item.entryStatus]}>
                                {entryStatusLabel[item.entryStatus]}
                              </Badge>
                            </td>
                            <td className="up-date">{formatDateTime(item.startsAt)}</td>
                            <td>
                              <div className="up-row-actions">
                                <ButtonLink to={action.to} variant="ghost" size="sm">
                                  {action.label}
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
          </div>
        )}
      </section>

      <section>
        <div className="up-section-head">
          <h2>Giải đã tổ chức</h2>
          <span className="up-count">{profile.organized.length} giải</span>
        </div>

        {profile.organized.length === 0 ? (
          <EmptyState title="Chưa tổ chức giải nào">
            Người chơi này chưa tạo giải đấu công khai nào.
          </EmptyState>
        ) : (
          <Card className="up-table-card">
            <div className="up-table-wrap">
              <table className="table up-table">
                <thead>
                  <tr>
                    <th>Giải đấu</th>
                    <th>Game</th>
                    <th>Trạng thái</th>
                    <th>Bắt đầu</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {profile.organized.map((item) => {
                    const action = quickLinkForTournament(item.tournamentId, item.status);
                    return (
                      <tr key={item.tournamentId}>
                        <td>
                          <Link to={`/tournaments/${item.tournamentId}`} className="up-tlink">
                            {item.name}
                          </Link>
                        </td>
                        <td>{item.game}</td>
                        <td>
                          <Badge tone={tournamentStatusTone[item.status]}>
                            {tournamentStatusLabel[item.status]}
                          </Badge>
                        </td>
                        <td className="up-date">{formatDateTime(item.startsAt)}</td>
                        <td>
                          <div className="up-row-actions">
                            {isOwnProfile && (
                              <ButtonLink
                                to={`/tournaments/${item.tournamentId}/manage`}
                                variant="secondary"
                                size="sm"
                              >
                                Quản lý
                              </ButtonLink>
                            )}
                            <ButtonLink to={action.to} variant="ghost" size="sm">
                              {action.label}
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
    </section>
  );
}
