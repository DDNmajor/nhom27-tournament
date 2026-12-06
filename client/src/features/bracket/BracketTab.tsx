import type { BracketResponse } from '../../api/types';
import { Alert, Loading } from '../../components/ui';
import { useApi } from '../../lib/useApi';
import { useTournament } from '../tournaments/TournamentLayout';
import BracketView from './BracketView';

// Owner: Khánh. Tab "Nhánh đấu" của trang giải: lấy dữ liệu thật rồi đưa cho BracketView.
// TODO(Khánh + Huy, #17): useTournamentRoom(tournament.id, { 'bracket.updated': reload,
// 'match.updated': reload }) để nhánh tự cập nhật khi có người báo tỉ số.
export default function BracketTab() {
  const { tournament } = useTournament();
  const { data, error, loading } = useApi<BracketResponse>(`/tournaments/${tournament.id}/bracket`);

  if (loading && !data) return <Loading />;
  if (error) return <Alert tone="error">{error}</Alert>;
  return data && <BracketView bracket={data} />;
}
