import { Outlet, useOutletContext, useParams } from 'react-router-dom';
import type { Tournament } from '../../api/types';
import { Alert, Badge, ButtonLink, Loading, PageHeader, Tabs } from '../../components/ui';
import {
  bestOfLabel,
  formatLabel,
  tournamentStatusLabel,
  tournamentStatusTone,
} from '../../lib/labels';
import { RealtimeEvent } from '../../lib/realtime-events';
import { useTournamentRoom } from '../../lib/socket';
import { useApi } from '../../lib/useApi';
import { canManage, useAuth } from '../auth/AuthContext';

// Owner: Khánh (việc #13). Khung chung của mọi trang /tournaments/:id/...:
// đầu trang (tên, game, trạng thái) + tab. Trang con lấy dữ liệu giải bằng useTournament().
// Thông tin giải tự tải lại khi server phát tournament.updated (server phát: Lợi #9, Huy #17).
// TODO(Khánh): ảnh bìa ở đầu trang.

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

  return (
    <>
      <PageHeader
        title={tournament.name}
        subtitle={
          <>
            <span>{tournament.game}</span>
            <span>·</span>
            <span>{formatLabel[tournament.format]}</span>
            <span>·</span>
            <span>{bestOfLabel(tournament.bestOf)}</span>
            <Badge tone={tournamentStatusTone[tournament.status]}>
              {tournamentStatusLabel[tournament.status]}
            </Badge>
          </>
        }
        actions={
          manage && (
            <ButtonLink to={`${base}/manage`} variant="primary">
              Quản lý giải
            </ButtonLink>
          )
        }
      />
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
