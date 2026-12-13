import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { BracketMatch, BracketPlayer, BracketResponse } from '../../api/types';
import { EmptyState } from '../../components/ui';
import { bestOfLabel, matchStatusLabel } from '../../lib/labels';
import './BracketView.css';

// Owner: Hòa (việc #12).
// Component chỉ nhận dữ liệu qua props, không tự gọi API: thử với dữ liệu giả ở /dev/bracket.

const MATCH_WIDTH = 228;
const MATCH_HEIGHT = 96;
const ROW_GAP = 16;
const COL_GAP = 48;
const SLOT_HEIGHT = MATCH_HEIGHT + ROW_GAP;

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
  isCurrentUser,
}: {
  player: BracketPlayer | null;
  score: number | null;
  match: BracketMatch;
  isCurrentUser: boolean;
}) {
  const isWinner = !!player && player.entryId === match.winnerEntryId;
  const isLoser = match.status === 'completed' && !match.isBye && !!player && !isWinner;
  const emptyLabel = match.isBye ? 'BYE' : 'Chờ người chơi';

  return (
    <div className="bv-slot" data-winner={isWinner} data-loser={isLoser} data-me={isCurrentUser}>
      <span className="bv-player">
        {player?.seed != null && <span className="bv-seed">{player.seed}</span>}
        <span className="bv-name" data-empty={!player} title={player?.displayName}>
          {player ? player.displayName : emptyLabel}
        </span>
      </span>
      <span className="bv-score">{score ?? ''}</span>
    </div>
  );
}

export default function BracketView({
  bracket,
  currentUserId,
}: {
  bracket: BracketResponse;
  currentUserId?: number;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollLeft = 0;
  }, [bracket.tournamentId]);

  if (bracket.matches.length === 0) {
    return (
      <EmptyState title="Chưa có nhánh đấu">
        Nhánh được tạo khi ban tổ chức bấm Bắt đầu giải sau khi check-in xong.
      </EmptyState>
    );
  }

  const matches = bracket.matches.filter((m) => m.round >= 1);
  if (matches.length === 0) {
    return (
      <EmptyState title="Chưa có nhánh đấu">
        Nhánh được tạo khi ban tổ chức bấm Bắt đầu giải sau khi check-in xong.
      </EmptyState>
    );
  }

  const totalRounds = Math.max(bracket.rounds, ...matches.map((m) => m.round));

  // Tính tọa độ từng trận theo (round, position) để cột sau luôn căn giữa cặp 2 trận cột trước.
  const boxes = matches.map((match) => {
    const span = 2 ** (match.round - 1) * SLOT_HEIGHT;
    const x = (match.round - 1) * (MATCH_WIDTH + COL_GAP);
    const cy = (match.position + 0.5) * span;
    const y = cy - MATCH_HEIGHT / 2;
    return { match, x, y, cy };
  });

  const boxById = new Map(boxes.map((b) => [b.match.id, b]));
  const totalWidth = totalRounds * MATCH_WIDTH + (totalRounds - 1) * COL_GAP;
  const maxSlots = Math.max(
    2 ** (totalRounds - 1),
    ...matches.map((m) => (m.position + 1) * 2 ** (m.round - 1)),
  );
  const treeHeight = maxSlots * SLOT_HEIGHT;

  // Vẽ đường nối chữ Z vuông góc từ cạnh phải mỗi trận tới cạnh trái trận kế tiếp.
  const connectors: { id: number; d: string; completed: boolean }[] = [];
  for (const source of boxes) {
    if (source.match.nextMatchId == null) continue;
    const target = boxById.get(source.match.nextMatchId);
    if (!target) continue;

    const x1 = source.x + MATCH_WIDTH;
    const y1 = source.cy;
    const x2 = target.x;
    const y2 = target.cy;
    const midX = (x1 + x2) / 2;

    connectors.push({
      id: source.match.id,
      d: `M ${x1} ${y1} H ${midX} V ${y2} H ${x2}`,
      completed: source.match.status === 'completed' && !source.match.isBye,
    });
  }

  return (
    <div className="bv-scroll" ref={scrollRef}>
      <div className="bv-stage" style={{ width: totalWidth }}>
        <div className="bv-headers" style={{ width: totalWidth }}>
          {Array.from({ length: totalRounds }, (_, i) => {
            const round = i + 1;
            return (
              <div
                className="bv-round-header"
                key={round}
                style={{ left: i * (MATCH_WIDTH + COL_GAP), width: MATCH_WIDTH }}
              >
                {roundName(round, totalRounds)}
              </div>
            );
          })}
        </div>

        <div className="bv-canvas" style={{ width: totalWidth, height: treeHeight }}>
          <svg className="bv-lines" width={totalWidth} height={treeHeight} aria-hidden="true">
            {connectors.map((c) => (
              <path key={c.id} d={c.d} className="bv-line" data-completed={c.completed} />
            ))}
          </svg>

          {boxes.map((box) => {
            const m = box.match;
            const isMine =
              currentUserId != null &&
              (m.player1?.userId === currentUserId || m.player2?.userId === currentUserId);
            const p1Name = m.player1?.displayName ?? (m.isBye ? 'BYE' : 'Chưa xác định');
            const p2Name = m.player2?.displayName ?? (m.isBye ? 'BYE' : 'Chưa xác định');

            return (
              <Link
                to={`/matches/${m.id}`}
                key={m.id}
                className="bv-match"
                data-status={m.status}
                data-bye={m.isBye}
                data-mine={isMine}
                style={{ left: box.x, top: box.y, width: MATCH_WIDTH, height: MATCH_HEIGHT }}
                aria-label={`Trận #${m.id}: ${p1Name} gặp ${p2Name}`}
              >
                <Slot
                  player={m.player1}
                  score={m.score1}
                  match={m}
                  isCurrentUser={currentUserId != null && m.player1?.userId === currentUserId}
                />
                <Slot
                  player={m.player2}
                  score={m.score2}
                  match={m}
                  isCurrentUser={currentUserId != null && m.player2?.userId === currentUserId}
                />
                <div className="bv-meta">
                  <span className="bv-status">
                    <span className="bv-status-dot" aria-hidden="true" />
                    {m.isBye ? 'Bye' : matchStatusLabel[m.status]}
                  </span>
                  <span className="bv-info">
                    {bestOfLabel(m.bestOf)} · #{m.id}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
