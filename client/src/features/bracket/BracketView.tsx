import { Link } from 'react-router-dom';
import type { BracketMatch, BracketPlayer, BracketResponse } from '../../api/types';
import { EmptyState } from '../../components/ui';
import { bestOfLabel, matchStatusLabel } from '../../lib/labels';

// Owner: Khánh (việc #12). BẢN TẠM: các vòng xếp thành cột, chưa có đường nối giữa các trận.
// TODO(Khánh): vẽ nhánh thật (đường nối trận → trận kế tiếp, căn giữa theo cặp trận trước),
// làm nổi trận của người đang xem, bấm vào trận mở /matches/:id.
// Component chỉ nhận dữ liệu qua props, không tự gọi API: thử với dữ liệu giả ở /dev/bracket.

function roundName(round: number, total: number) {
  if (round === total) return 'Chung kết';
  if (round === total - 1) return 'Bán kết';
  if (round === total - 2) return 'Tứ kết';
  return `Vòng ${round}`;
}

function Slot({
  player,
  score,
  match,
}: {
  player: BracketPlayer | null;
  score: number | null;
  match: BracketMatch;
}) {
  const isWinner = !!player && player.entryId === match.winnerEntryId;
  const empty = match.isBye ? 'BYE' : 'Chờ người thắng';
  return (
    <div className="bracket-slot" data-winner={isWinner}>
      <span>
        {player?.seed != null && <span className="bracket-seed">{player.seed}</span>}
        {player ? player.displayName : <span className="muted">{empty}</span>}
      </span>
      <span className="bracket-score">{score ?? ''}</span>
    </div>
  );
}

export default function BracketView({ bracket }: { bracket: BracketResponse }) {
  if (bracket.matches.length === 0) {
    return (
      <EmptyState title="Chưa có nhánh đấu">
        Nhánh được tạo khi ban tổ chức bấm Bắt đầu giải sau khi check-in xong.
      </EmptyState>
    );
  }

  const rounds = Array.from({ length: bracket.rounds }, (_, i) =>
    bracket.matches.filter((m) => m.round === i + 1),
  );

  return (
    <div className="bracket">
      {rounds.map((matches, i) => (
        <div className="bracket-round" key={i}>
          <div className="bracket-round-title">{roundName(i + 1, bracket.rounds)}</div>
          <div className="bracket-round-matches">
            {matches.map((m) => (
              <article
                className="bracket-match"
                key={m.id}
                data-status={m.status}
                data-bye={m.isBye}
              >
                <Slot player={m.player1} score={m.score1} match={m} />
                <Slot player={m.player2} score={m.score2} match={m} />
                <div className="bracket-meta">
                  <span>{m.isBye ? 'Bye' : matchStatusLabel[m.status]}</span>
                  <span>
                    {bestOfLabel(m.bestOf)} · <Link to={`/matches/${m.id}`}>#{m.id}</Link>
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
