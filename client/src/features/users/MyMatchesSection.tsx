import { Link } from 'react-router-dom';
import type { MyMatch } from '../../api/types';
import { Alert, Badge, ButtonLink, Card } from '../../components/ui';
import type { BadgeTone } from '../../components/ui';
import { bestOfLabel } from '../../lib/labels';
import { matchRoundLabel } from '../matches/score';

// Owner: Khánh (việc #18). Mục "Trận cần báo tỉ số" trên trang Giải của tôi, dữ liệu từ
// GET /me/matches (server đã sắp: cần xác nhận → cần báo → tranh chấp → chờ đối thủ).

/** Nhãn tình trạng của một trận, nhìn từ phía mình. */
export function myMatchState(m: MyMatch): { label: string; tone: BadgeTone } {
  if (m.status === 'disputed') return { label: 'Chờ ban tổ chức phân xử', tone: 'danger' };
  if (m.needsMyReport && m.opponentReport) {
    const { myScore, opponentScore } = m.opponentReport;
    return { label: `Cần xác nhận: đối thủ báo ${myScore}-${opponentScore}`, tone: 'warning' };
  }
  if (m.needsMyReport) return { label: 'Cần báo tỉ số', tone: 'info' };
  return { label: 'Chờ đối thủ xác nhận', tone: 'neutral' };
}

interface Props {
  matches: MyMatch[];
  error: string | null;
}

/** Không có trận nào đang đấu thì không hiện gì. */
export function MyMatchesSection({ matches, error }: Props) {
  if (error) {
    return (
      <Alert tone="error" title="Không tải được trận của bạn">
        {error}
      </Alert>
    );
  }
  if (matches.length === 0) return null;

  return (
    <section>
      <div className="mt-section-head">
        <h2>Trận cần báo tỉ số</h2>
        <span className="mt-count">{matches.length} trận</span>
      </div>
      <Card className="mt-table-card">
        <div className="mt-table-wrap">
          <table className="table mt-table">
            <thead>
              <tr>
                <th>Giải đấu</th>
                <th>Vòng</th>
                <th>Đối thủ</th>
                <th>Tình trạng</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {matches.map((m) => {
                const state = myMatchState(m);
                return (
                  <tr key={m.id}>
                    <td>
                      <div className="mt-tname">
                        <Link to={`/tournaments/${m.tournamentId}`} className="mt-tlink">
                          {m.tournamentName}
                        </Link>
                        <span className="mt-sub">{m.game}</span>
                      </div>
                    </td>
                    <td>
                      {matchRoundLabel(m.round, m.rounds)}
                      <span className="mt-sub"> · {bestOfLabel(m.bestOf)}</span>
                    </td>
                    <td>
                      <Link to={`/users/${m.opponent.userId}`} className="mt-tlink">
                        {m.opponent.displayName}
                      </Link>
                    </td>
                    <td>
                      <Badge tone={state.tone}>{state.label}</Badge>
                    </td>
                    <td>
                      <div className="mt-row-actions">
                        <ButtonLink
                          to={`/matches/${m.id}`}
                          variant={m.needsMyReport ? 'primary' : 'ghost'}
                          size="sm"
                        >
                          Vào trận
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
    </section>
  );
}
