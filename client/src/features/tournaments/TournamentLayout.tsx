import { Outlet, useOutletContext, useParams } from 'react-router-dom';
import type { Tournament } from '../../api/types';
import { Alert, Badge, ButtonLink, Loading, Tabs } from '../../components/ui';
import {
  bestOfLabel,
  formatDateTime,
  formatLabel,
  tournamentStatusLabel,
  tournamentStatusTone,
} from '../../lib/labels';
import { RealtimeEvent } from '../../lib/realtime-events';
import { useTournamentRoom } from '../../lib/socket';
import { useApi } from '../../lib/useApi';
import { canManage, useAuth } from '../auth/AuthContext';
import './TournamentLayout.css';

// Owner: Khánh (việc #13). Khung chung của mọi trang /tournaments/:id/...:
// đầu trang (ảnh bìa, tên, game, trạng thái) + 4 tab. Trang con lấy dữ liệu giải bằng useTournament().
// Thông tin giải tự tải lại khi server phát tournament.updated (server phát: Lợi #9, Huy #17).

export interface TournamentContext {
  tournament: Tournament;
  /** Tải lại thông tin giải (sau khi sửa, đăng ký, check-in…). */
  reload: () => void;
  /** Người đang xem là ban tổ chức của giải hoặc quản trị. */
  canManage: boolean;
}

/** Dùng trong các trang con của /tournaments/:id. */
export const useTournament = () => useOutletContext<TournamentContext>();

export default function TournamentLayout() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: tournament, error, loading, reload } = useApi<Tournament>(`/tournaments/${id}`);
  useTournamentRoom(tournament?.id, { [RealtimeEvent.TournamentUpdated]: reload });

  if (loading && !tournament) return <Loading />;
  if (error)
    return (
      <Alert tone="error" title="Không tải được giải">
        {error}
      </Alert>
    );
  if (!tournament) return null;

  const manage = canManage(user, tournament);
  const base = `/tournaments/${tournament.id}`;
  const tone = tournamentStatusTone[tournament.status];

  return (
    <>
      <header className="tlayout-hero" data-tone={tone}>
        <div className="tlayout-hero-bg" />
        {tournament.coverUrl && (
          <img src={tournament.coverUrl} alt="" className="tlayout-cover-img" aria-hidden />
        )}
        <div className="tlayout-hero-scrim" />

        <div className="tlayout-hero-inner">
          <div className="tlayout-hero-main">
            <div className="tlayout-badges">
              <span className="tlayout-status-wrap">
                <Badge tone={tone}>{tournamentStatusLabel[tournament.status]}</Badge>
              </span>
              <span className="tlayout-game-chip">{tournament.game}</span>
            </div>

            <h1 className="tlayout-title">{tournament.name}</h1>

            <div className="tlayout-meta">
              <span className="tlayout-meta-item">{formatLabel[tournament.format]}</span>
              <span aria-hidden>·</span>
              <span className="tlayout-meta-item">{bestOfLabel(tournament.bestOf)}</span>
              <span aria-hidden>·</span>
              <span className="tlayout-meta-item">Tối đa {tournament.maxParticipants} người</span>
              {tournament.startsAt && (
                <>
                  <span aria-hidden>·</span>
                  <span className="tlayout-meta-item">
                    Bắt đầu {formatDateTime(tournament.startsAt)}
                  </span>
                </>
              )}
            </div>
          </div>

          {manage && (
            <div className="tlayout-actions">
              <ButtonLink to={`${base}/manage`} variant="primary">
                Quản lý giải
              </ButtonLink>
            </div>
          )}
        </div>
      </header>

      <Tabs
        items={[
          { to: base, label: 'Tổng quan', end: true },
          { to: `${base}/participants`, label: 'Người chơi' },
          { to: `${base}/bracket`, label: 'Nhánh đấu' },
          { to: `${base}/results`, label: 'Kết quả' },
          ...(manage ? [{ to: `${base}/manage`, label: 'Quản lý' }] : []),
        ]}
      />
      <Outlet context={{ tournament, reload, canManage: manage } satisfies TournamentContext} />
    </>
  );
}
