import type { BracketResponse } from '../../api/types';
import { Alert, Loading } from '../../components/ui';
import { RealtimeEvent } from '../../lib/realtime-events';
import { useTournamentRoom } from '../../lib/socket';
import { useApi } from '../../lib/useApi';
import { useAuth } from '../auth/AuthContext';
import { useTournament } from '../tournaments/TournamentLayout';
import BracketView from './BracketView';

// Owner: Hòa. Tab "Nhánh đấu" của trang giải: lấy dữ liệu thật rồi đưa cho BracketView.
// Nhánh tự tải lại khi server phát bracket.updated / match.updated (server phát: Huy #17,
// Dũng #15, Hòa #16).
export default function BracketTab() {
  const { user } = useAuth();
  const { tournament } = useTournament();
  const { data, error, loading, reload } = useApi<BracketResponse>(
    `/tournaments/${tournament.id}/bracket`,
  );

  useTournamentRoom(tournament.id, {
    [RealtimeEvent.BracketUpdated]: reload,
    [RealtimeEvent.MatchUpdated]: reload,
  });

  if (loading && !data) return <Loading />;
  if (error) return <Alert tone="error">{error}</Alert>;
  return data && <BracketView bracket={data} currentUserId={user?.id} />;
}
