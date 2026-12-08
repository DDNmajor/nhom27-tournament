import { Link, useParams } from 'react-router-dom';
import type { PublicProfile } from '../../api/types';
import { Alert, Badge, ButtonLink, Card, EmptyState, Loading } from '../../components/ui';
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
// TODO: thêm cột thứ hạng cuối ở bảng giải đã tham gia khi Dũng (#15) bổ sung vào PublicProfile.

function avatarInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** /users/:id */
export function ProfilePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: profile, error, loading } = useApi<PublicProfile>(id ? `/users/${id}` : null);

  if (loading && !profile) return <Loading />;
  if (error) {
    return (
      <Alert tone="error" title="Không tải được hồ sơ">
        {error}
      </Alert>
    );
  }
  if (!profile) return null;

  const isOwnProfile = user?.id === profile.id;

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
                {profile.mainCharacter && (
                  <span className="up-char-chip">{profile.mainCharacter}</span>
                )}
              </div>
              <span className="up-joined">Tham gia từ {formatDateTime(profile.createdAt)}</span>
            </div>
          </div>

          <div className="up-right">
            <div className="up-stat-box">
              <div className="up-stat-value">{profile.tournaments.length}</div>
              <div className="up-stat-label">Giải tham gia</div>
            </div>
            <div className="up-stat-box">
              <div className="up-stat-value">{profile.organized.length}</div>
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
          <span className="up-count">{profile.tournaments.length} giải</span>
        </div>

        {profile.tournaments.length === 0 ? (
          <EmptyState title="Chưa tham gia giải nào">
            Người chơi này chưa đăng ký giải đấu công khai nào.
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
                    <th>Đăng ký</th>
                    <th>Bắt đầu</th>
                  </tr>
                </thead>
                <tbody>
                  {profile.tournaments.map((item) => (
                    <tr key={item.entryId}>
                      <td>
                        <div className="up-tname">
                          <Link to={`/tournaments/${item.tournamentId}`} className="up-tlink">
                            {item.name}
                          </Link>
                          {item.teamName && <span className="up-sub">Đội: {item.teamName}</span>}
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
                        <Badge tone={entryStatusTone[item.entryStatus]}>
                          {entryStatusLabel[item.entryStatus]}
                        </Badge>
                      </td>
                      <td className="up-date">{formatDateTime(item.startsAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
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
                  {profile.organized.map((item) => (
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
                        <ButtonLink
                          to={
                            item.status === 'finished'
                              ? `/tournaments/${item.tournamentId}/results`
                              : `/tournaments/${item.tournamentId}`
                          }
                          variant="ghost"
                          size="sm"
                        >
                          {item.status === 'finished' ? 'Kết quả' : 'Xem giải'}
                        </ButtonLink>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </section>
    </section>
  );
}
