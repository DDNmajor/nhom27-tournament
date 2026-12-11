import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { BracketPlayer, BracketResponse } from '../../../api/types';
import { Alert, ButtonLink, Card, EmptyState, Loading } from '../../../components/ui';
import { RealtimeEvent } from '../../../lib/realtime-events';
import { useTournamentRoom } from '../../../lib/socket';
import { useApi } from '../../../lib/useApi';
import { useTournament } from '../TournamentLayout';
import './ResultsTab.css';

// Owner: Khánh (việc #18).
// TODO: đổi nguồn dữ liệu sang GET /tournaments/:id/standings khi Dũng (#15) đẩy API lên.

interface StandingRow {
  rank: number;
  rankLabel: string;
  entryId: number;
  userId: number;
  displayName: string;
  seed: number | null;
  wins: number;
  losses: number;
  gamesWon: number;
  gamesLost: number;
}

interface PlayerStats {
  player: BracketPlayer;
  wins: number;
  losses: number;
  gamesWon: number;
  gamesLost: number;
}

function avatarInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function compareByPerformance(a: PlayerStats, b: PlayerStats): number {
  if (b.wins !== a.wins) return b.wins - a.wins;
  const diffA = a.gamesWon - a.gamesLost;
  const diffB = b.gamesWon - b.gamesLost;
  if (diffB !== diffA) return diffB - diffA;
  if (b.gamesWon !== a.gamesWon) return b.gamesWon - a.gamesWon;
  const seedA = a.player.seed ?? Number.MAX_SAFE_INTEGER;
  const seedB = b.player.seed ?? Number.MAX_SAFE_INTEGER;
  return seedA - seedB;
}

function standingsFromBracket(bracket: BracketResponse): StandingRow[] {
  const statsMap = new Map<number, PlayerStats>();

  const ensurePlayer = (player: BracketPlayer) => {
    let record = statsMap.get(player.entryId);
    if (!record) {
      record = { player, wins: 0, losses: 0, gamesWon: 0, gamesLost: 0 };
      statsMap.set(player.entryId, record);
    }
    return record;
  };

  for (const match of bracket.matches) {
    if (match.player1) ensurePlayer(match.player1);
    if (match.player2) ensurePlayer(match.player2);
    if (match.isBye || match.status !== 'completed') continue;
    if (!match.player1 || !match.player2 || match.winnerEntryId === null) continue;

    const p1 = ensurePlayer(match.player1);
    const p2 = ensurePlayer(match.player2);
    const s1 = match.score1 ?? 0;
    const s2 = match.score2 ?? 0;

    p1.gamesWon += s1;
    p1.gamesLost += s2;
    p2.gamesWon += s2;
    p2.gamesLost += s1;

    if (match.winnerEntryId === p1.player.entryId) {
      p1.wins += 1;
      p2.losses += 1;
    } else if (match.winnerEntryId === p2.player.entryId) {
      p2.wins += 1;
      p1.losses += 1;
    }
  }

  if (statsMap.size === 0) return [];

  if (bracket.format === 'round_robin') {
    const sorted = Array.from(statsMap.values()).sort(compareByPerformance);
    return sorted.slice(0, 8).map((item, idx) => ({
      rank: idx + 1,
      rankLabel: String(idx + 1),
      entryId: item.player.entryId,
      userId: item.player.userId,
      displayName: item.player.displayName,
      seed: item.player.seed,
      wins: item.wins,
      losses: item.losses,
      gamesWon: item.gamesWon,
      gamesLost: item.gamesLost,
    }));
  }

  const finalMatch = bracket.matches.find(
    (m) => m.round === bracket.rounds && m.position === 0 && m.status === 'completed',
  );
  if (!finalMatch || !finalMatch.player1 || !finalMatch.player2 || !finalMatch.winnerEntryId) {
    return [];
  }

  const ranked = new Set<number>();
  const rows: StandingRow[] = [];

  const pushGroup = (entries: PlayerStats[], rank: number) => {
    if (entries.length === 0) return;
    const sorted = [...entries].sort(compareByPerformance);
    const rankLabel = sorted.length === 1 ? String(rank) : `${rank}-${rank + sorted.length - 1}`;
    for (const item of sorted) {
      ranked.add(item.player.entryId);
      rows.push({
        rank,
        rankLabel,
        entryId: item.player.entryId,
        userId: item.player.userId,
        displayName: item.player.displayName,
        seed: item.player.seed,
        wins: item.wins,
        losses: item.losses,
        gamesWon: item.gamesWon,
        gamesLost: item.gamesLost,
      });
    }
  };

  const championId = finalMatch.winnerEntryId;
  const runnerUpId =
    finalMatch.player1.entryId === championId
      ? finalMatch.player2.entryId
      : finalMatch.player1.entryId;

  const champ = statsMap.get(championId);
  const runner = statsMap.get(runnerUpId);
  if (champ) pushGroup([champ], 1);
  if (runner) pushGroup([runner], 2);

  for (let round = bracket.rounds - 1; round >= 1 && rows.length < 8; round--) {
    const losers: PlayerStats[] = [];
    for (const match of bracket.matches) {
      if (match.round !== round || match.isBye || match.status !== 'completed') continue;
      if (!match.player1 || !match.player2 || match.winnerEntryId === null) continue;
      const loserId =
        match.player1.entryId === match.winnerEntryId
          ? match.player2.entryId
          : match.player1.entryId;
      if (ranked.has(loserId)) continue;
      const record = statsMap.get(loserId);
      if (record) losers.push(record);
    }
    pushGroup(losers, rows.length + 1);
  }

  return rows.slice(0, 8);
}

function tierTitle(rank: number, rankLabel: string): string {
  if (rank === 1) return 'Vô địch';
  if (rank === 2) return 'Á quân';
  return rankLabel.includes('-') ? 'Đồng hạng 3' : 'Hạng 3';
}

/** /tournaments/:id/results */
export default function ResultsTab() {
  const { tournament } = useTournament();
  const isFinished = tournament.status === 'finished';

  const { data, error, loading, reload } = useApi<BracketResponse>(
    isFinished ? `/tournaments/${tournament.id}/bracket` : null,
  );

  useTournamentRoom(tournament.id, {
    [RealtimeEvent.BracketUpdated]: reload,
    [RealtimeEvent.MatchUpdated]: (payload) => {
      if (payload.status === 'completed') reload();
    },
  });

  const standings = useMemo(() => (data ? standingsFromBracket(data) : []), [data]);

  if (!isFinished) {
    return (
      <section className="rt-section">
        <EmptyState title="Chưa có kết quả">
          <p>Thứ hạng chung cuộc sẽ hiển thị sau khi giải kết thúc.</p>
          <div className="rt-empty-action">
            <ButtonLink to={`/tournaments/${tournament.id}/bracket`} variant="primary" size="sm">
              Xem nhánh đấu
            </ButtonLink>
          </div>
        </EmptyState>
      </section>
    );
  }

  if (loading && !data) return <Loading />;
  if (error) {
    return (
      <Alert tone="error" title="Không tải được kết quả">
        {error}
      </Alert>
    );
  }

  if (standings.length === 0) {
    return (
      <section className="rt-section">
        <EmptyState title="Chưa có kết quả">
          Chưa có dữ liệu trận đấu hoàn tất để xếp hạng cho giải này.
        </EmptyState>
      </section>
    );
  }

  const podium = standings.filter((row) => row.rank <= 3);

  return (
    <section className="rt-section" aria-label="Kết quả chung cuộc">
      <div className="rt-podium">
        {podium.map((row) => (
          <article key={row.entryId} className="rt-podium-card" data-rank={row.rank}>
            <div className="rt-podium-top">
              <span className="rt-rank-tag">#{row.rankLabel}</span>
              <span className="rt-tier-label">{tierTitle(row.rank, row.rankLabel)}</span>
            </div>

            <div className="rt-podium-player">
              <span className="rt-avatar" data-hue={Math.abs(row.userId) % 5} aria-hidden>
                {avatarInitials(row.displayName)}
              </span>
              <div className="rt-player-meta">
                <Link to={`/users/${row.userId}`} className="rt-player-link">
                  {row.displayName}
                </Link>
                <span className="rt-player-sub">
                  {row.seed !== null ? `Hạt giống #${row.seed}` : 'Chưa xếp hạt giống'}
                </span>
              </div>
            </div>

            <div className="rt-podium-stats">
              <span>
                Trận:{' '}
                <strong>
                  {row.wins}T - {row.losses}B
                </strong>
              </span>
              <span>
                Ván:{' '}
                <strong>
                  {row.gamesWon}-{row.gamesLost}
                </strong>
              </span>
            </div>
          </article>
        ))}
      </div>

      <section>
        <div className="rt-head">
          <h2>Bảng xếp hạng chung cuộc</h2>
          <span className="rt-count">Top {standings.length}</span>
        </div>

        <Card className="rt-table-card">
          <div className="rt-table-wrap">
            <table className="table rt-table">
              <thead>
                <tr>
                  <th>Hạng</th>
                  <th>Người chơi</th>
                  <th>Hạt giống</th>
                  <th>Thắng - Thua</th>
                  <th>Tỉ số ván</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((row) => (
                  <tr key={row.entryId}>
                    <td>
                      <span
                        className="rt-rank-badge"
                        data-rank={row.rank <= 3 ? row.rank : undefined}
                      >
                        #{row.rankLabel}
                      </span>
                    </td>
                    <td>
                      <div className="rt-cell-player">
                        <span className="rt-avatar" data-hue={Math.abs(row.userId) % 5} aria-hidden>
                          {avatarInitials(row.displayName)}
                        </span>
                        <Link to={`/users/${row.userId}`} className="rt-player-link">
                          {row.displayName}
                        </Link>
                      </div>
                    </td>
                    <td className="rt-mono">{row.seed !== null ? `#${row.seed}` : '—'}</td>
                    <td className="rt-record">
                      {row.wins} - {row.losses}
                    </td>
                    <td className="rt-mono">
                      {row.gamesWon} - {row.gamesLost}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>
    </section>
  );
}
