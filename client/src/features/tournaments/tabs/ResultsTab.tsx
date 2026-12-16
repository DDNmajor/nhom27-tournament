import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { BracketPlayer, BracketResponse } from '../../../api/types';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Loading,
  TextField,
} from '../../../components/ui';
import { RealtimeEvent } from '../../../lib/realtime-events';
import { useTournamentRoom } from '../../../lib/socket';
import { useApi } from '../../../lib/useApi';
import { useAuth } from '../../auth/AuthContext';
import { useTournament } from '../TournamentLayout';
import './ResultsTab.css';

// Owner: Khánh (việc #18).
// TODO: đổi nguồn dữ liệu chung cuộc sang GET /tournaments/:id/standings khi Dũng (#15) đẩy API lên.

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
  eliminated: boolean;
}

interface PlayerStats {
  player: BracketPlayer;
  wins: number;
  losses: number;
  gamesWon: number;
  gamesLost: number;
  highestRound: number;
  eliminated: boolean;
}

interface BracketSummary {
  totalMatches: number;
  completedMatches: number;
  readyMatches: number;
  awaitingMatches: number;
  disputedMatches: number;
  totalGames: number;
  progressPercent: number;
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

function collectStats(bracket: BracketResponse): Map<number, PlayerStats> {
  const statsMap = new Map<number, PlayerStats>();

  const ensurePlayer = (player: BracketPlayer, round: number) => {
    let record = statsMap.get(player.entryId);
    if (!record) {
      record = {
        player,
        wins: 0,
        losses: 0,
        gamesWon: 0,
        gamesLost: 0,
        highestRound: round,
        eliminated: false,
      };
      statsMap.set(player.entryId, record);
    } else if (round > record.highestRound) {
      record.highestRound = round;
    }
    return record;
  };

  for (const match of bracket.matches) {
    if (match.player1) ensurePlayer(match.player1, match.round);
    if (match.player2) ensurePlayer(match.player2, match.round);
    if (match.isBye || match.status !== 'completed') continue;
    if (!match.player1 || !match.player2 || match.winnerEntryId === null) continue;

    const p1 = ensurePlayer(match.player1, match.round);
    const p2 = ensurePlayer(match.player2, match.round);
    const s1 = match.score1 ?? 0;
    const s2 = match.score2 ?? 0;

    p1.gamesWon += s1;
    p1.gamesLost += s2;
    p2.gamesWon += s2;
    p2.gamesLost += s1;

    if (match.winnerEntryId === p1.player.entryId) {
      p1.wins += 1;
      p2.losses += 1;
      if (bracket.format === 'single_elimination') p2.eliminated = true;
    } else if (match.winnerEntryId === p2.player.entryId) {
      p2.wins += 1;
      p1.losses += 1;
      if (bracket.format === 'single_elimination') p1.eliminated = true;
    }
  }

  return statsMap;
}

function toStandingRow(item: PlayerStats, rank: number, rankLabel: string): StandingRow {
  return {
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
    eliminated: item.eliminated,
  };
}

function standingsFromBracket(
  bracket: BracketResponse,
  mode: 'final' | 'provisional',
): StandingRow[] {
  const statsMap = collectStats(bracket);
  if (statsMap.size === 0) return [];

  if (mode === 'provisional' || bracket.format === 'round_robin') {
    const sorted = Array.from(statsMap.values()).sort((a, b) => {
      if (mode === 'provisional' && bracket.format === 'single_elimination') {
        if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
        if (b.highestRound !== a.highestRound) return b.highestRound - a.highestRound;
      }
      return compareByPerformance(a, b);
    });
    return sorted.map((item, idx) => toStandingRow(item, idx + 1, String(idx + 1)));
  }

  const finalMatch =
    bracket.matches.find(
      (m) => m.round === bracket.rounds && m.position === 0 && m.status === 'completed',
    ) ?? bracket.matches.find((m) => m.nextMatchId === null && m.status === 'completed');

  if (!finalMatch || !finalMatch.player1 || !finalMatch.player2 || !finalMatch.winnerEntryId) {
    // Dự phòng nếu giải đánh dấu kết thúc nhưng chưa đủ dữ liệu trận chung kết.
    const fallback = Array.from(statsMap.values()).sort(compareByPerformance);
    return fallback.map((item, idx) => toStandingRow(item, idx + 1, String(idx + 1)));
  }

  const ranked = new Set<number>();
  const rows: StandingRow[] = [];

  const pushGroup = (entries: PlayerStats[], rank: number) => {
    if (entries.length === 0) return;
    const sorted = [...entries].sort(compareByPerformance);
    const rankLabel = sorted.length === 1 ? String(rank) : `${rank}-${rank + sorted.length - 1}`;
    for (const item of sorted) {
      ranked.add(item.player.entryId);
      rows.push(toStandingRow(item, rank, rankLabel));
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

  for (let round = bracket.rounds - 1; round >= 1; round--) {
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

  // Đảm bảo không bỏ sót người chơi nào còn lại trong nhánh (kể cả khi nhánh lớn hơn 8 người).
  const remaining = Array.from(statsMap.values()).filter((s) => !ranked.has(s.player.entryId));
  pushGroup(remaining, rows.length + 1);

  return rows;
}

function summarizeBracket(bracket: BracketResponse): BracketSummary {
  const nonBye = bracket.matches.filter((m) => !m.isBye);
  let completedMatches = 0;
  let readyMatches = 0;
  let awaitingMatches = 0;
  let disputedMatches = 0;
  let totalGames = 0;

  for (const match of nonBye) {
    if (match.status === 'completed') {
      completedMatches += 1;
      totalGames += (match.score1 ?? 0) + (match.score2 ?? 0);
    } else if (match.status === 'ready') {
      readyMatches += 1;
    } else if (match.status === 'awaiting_confirmation') {
      awaitingMatches += 1;
    } else if (match.status === 'disputed') {
      disputedMatches += 1;
    }
  }

  const totalMatches = nonBye.length;
  const progressPercent =
    totalMatches > 0 ? Math.round((completedMatches / totalMatches) * 100) : 0;

  return {
    totalMatches,
    completedMatches,
    readyMatches,
    awaitingMatches,
    disputedMatches,
    totalGames,
    progressPercent,
  };
}

function tierTitle(rank: number, rankLabel: string): string {
  if (rank === 1) return 'Vô địch';
  if (rank === 2) return 'Á quân';
  return rankLabel.includes('-') ? 'Đồng hạng 3' : 'Hạng 3';
}

function formatGameDiff(won: number, lost: number): string {
  const diff = won - lost;
  if (diff > 0) return `+${diff}`;
  return String(diff);
}

/** /tournaments/:id/results */
export default function ResultsTab() {
  const { user } = useAuth();
  const { tournament } = useTournament();
  const isFinished = tournament.status === 'finished';
  const isOngoing = tournament.status === 'ongoing';
  const shouldFetch = isFinished || isOngoing;

  const { data, error, loading, reload } = useApi<BracketResponse>(
    shouldFetch ? `/tournaments/${tournament.id}/bracket` : null,
  );

  useTournamentRoom(tournament.id, {
    [RealtimeEvent.BracketUpdated]: reload,
    [RealtimeEvent.MatchUpdated]: reload,
  });

  const [keyword, setKeyword] = useState('');

  const summary = useMemo(() => (data ? summarizeBracket(data) : null), [data]);
  const standings = useMemo(
    () => (data ? standingsFromBracket(data, isFinished ? 'final' : 'provisional') : []),
    [data, isFinished],
  );

  const filteredStandings = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return standings;
    return standings.filter((row) => row.displayName.toLowerCase().includes(q));
  }, [standings, keyword]);

  if (!shouldFetch) {
    return (
      <section className="rt-section">
        <EmptyState title="Chưa có kết quả">
          <p>
            Giải chưa bắt đầu thi đấu. Bảng thành tích tạm tính sẽ xuất hiện khi giải vào vòng đấu
            và thứ hạng chung cuộc được chốt sau trận chung kết.
          </p>
          <div className="rt-empty-action">
            <ButtonLink
              to={`/tournaments/${tournament.id}/participants`}
              variant="secondary"
              size="sm"
            >
              Xem người chơi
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

  if (!data || !summary || standings.length === 0) {
    return (
      <section className="rt-section">
        <EmptyState title="Chưa có dữ liệu kết quả">
          <p>Nhánh đấu chưa có trận nào được tạo để thống kê cho giải này.</p>
          <div className="rt-empty-action">
            <ButtonLink to={`/tournaments/${tournament.id}/bracket`} variant="primary" size="sm">
              Xem nhánh đấu
            </ButtonLink>
          </div>
        </EmptyState>
      </section>
    );
  }

  const podium = isFinished ? standings.filter((row) => row.rank <= 3) : [];
  const showSearch = standings.length > 6;

  return (
    <section
      className="rt-section"
      aria-label={isFinished ? 'Kết quả chung cuộc' : 'Tiến độ và thành tích tạm tính'}
    >
      {isOngoing ? (
        <Card className="rt-live-card">
          <div className="rt-live-top">
            <div className="rt-live-badges">
              <Badge tone="warning">Giải đang diễn ra · Tạm tính</Badge>
              <span className="rt-live-pill" title="Tự động cập nhật khi có kết quả trận mới">
                <span className="rt-live-dot" aria-hidden />
                Trực tiếp
              </span>
            </div>
            <ButtonLink to={`/tournaments/${tournament.id}/bracket`} variant="primary" size="sm">
              Xem nhánh đấu
            </ButtonLink>
          </div>

          <p className="rt-live-note">
            Bảng dưới tổng hợp kết quả tạm tính từ nhánh đấu hiện tại. Thứ hạng chung cuộc sẽ được
            chốt sau khi giải kết thúc.
          </p>

          <div className="rt-kpi-row">
            <span className="rt-kpi-chip">
              <span className="rt-dot rt-dot-success" aria-hidden />
              Hoàn tất:{' '}
              <strong>
                {summary.completedMatches}/{summary.totalMatches}
              </strong>{' '}
              trận
            </span>
            <span className="rt-kpi-chip">
              <span className="rt-dot rt-dot-info" aria-hidden />
              Sẵn sàng đấu: <strong>{summary.readyMatches}</strong>
            </span>
            {summary.awaitingMatches > 0 && (
              <span className="rt-kpi-chip">
                <span className="rt-dot rt-dot-warning" aria-hidden />
                Chờ xác nhận: <strong>{summary.awaitingMatches}</strong>
              </span>
            )}
            {summary.disputedMatches > 0 && (
              <span className="rt-kpi-chip">
                <span className="rt-dot rt-dot-danger" aria-hidden />
                Tranh chấp: <strong>{summary.disputedMatches}</strong>
              </span>
            )}
            <span className="rt-kpi-chip">
              <span className="rt-dot rt-dot-neutral" aria-hidden />
              Tổng ván đã đấu: <strong>{summary.totalGames}</strong>
            </span>
          </div>

          <div className="rt-progress-wrap">
            <div className="rt-progress-meta">
              <span>Tiến độ hoàn tất nhánh đấu</span>
              <span>{summary.progressPercent}%</span>
            </div>
            <div className="rt-progress-track" aria-hidden>
              <div className="rt-progress-fill" style={{ width: `${summary.progressPercent}%` }} />
            </div>
          </div>
        </Card>
      ) : (
        <>
          <Card className="rt-summary-card">
            <div className="rt-live-top">
              <div className="rt-kpi-row">
                <span className="rt-kpi-chip">
                  <span className="rt-dot rt-dot-info" aria-hidden />
                  Người chơi: <strong>{standings.length}</strong>
                </span>
                <span className="rt-kpi-chip">
                  <span className="rt-dot rt-dot-success" aria-hidden />
                  Trận hoàn tất:{' '}
                  <strong>
                    {summary.completedMatches}/{summary.totalMatches}
                  </strong>
                </span>
                <span className="rt-kpi-chip">
                  <span className="rt-dot rt-dot-warning" aria-hidden />
                  Tổng số ván: <strong>{summary.totalGames}</strong>
                </span>
              </div>
              <ButtonLink
                to={`/tournaments/${tournament.id}/bracket`}
                variant="secondary"
                size="sm"
              >
                Xem nhánh đấu
              </ButtonLink>
            </div>
          </Card>

          <div className="rt-podium">
            {podium.map((row) => {
              const isMe = user?.id === row.userId;
              return (
                <article
                  key={row.entryId}
                  className="rt-podium-card"
                  data-rank={row.rank}
                  data-me={isMe || undefined}
                >
                  <div className="rt-podium-top">
                    <span className="rt-rank-tag">#{row.rankLabel}</span>
                    <div className="rt-podium-badges">
                      {isMe && <Badge tone="info">Bạn</Badge>}
                      <span className="rt-tier-label">{tierTitle(row.rank, row.rankLabel)}</span>
                    </div>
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
              );
            })}
          </div>
        </>
      )}

      <section>
        <div className="rt-head-bar">
          <div className="rt-head">
            <h2>{isFinished ? 'Bảng xếp hạng chung cuộc' : 'Bảng thành tích tạm tính'}</h2>
            <span className="rt-count">{standings.length} người chơi</span>
          </div>
          {showSearch && (
            <div className="rt-search-box">
              <TextField
                label="Tìm người chơi"
                type="search"
                placeholder="Lọc theo tên…"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>
          )}
        </div>

        {filteredStandings.length === 0 ? (
          <EmptyState title="Không tìm thấy người chơi">
            <p>Không có người chơi nào khớp với từ khóa “{keyword}”.</p>
            <Button size="sm" variant="secondary" onClick={() => setKeyword('')}>
              Xóa tìm kiếm
            </Button>
          </EmptyState>
        ) : (
          <Card className="rt-table-card">
            <div className="rt-table-wrap">
              <table className="table rt-table">
                <thead>
                  <tr>
                    <th>{isFinished ? 'Hạng' : 'Tạm xếp'}</th>
                    <th>Người chơi</th>
                    {isOngoing && <th>Trạng thái</th>}
                    <th>Hạt giống</th>
                    <th>Thắng - Thua</th>
                    <th>Tỉ số ván</th>
                    <th>Hiệu số</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStandings.map((row) => {
                    const isMe = user?.id === row.userId;
                    const diff = row.gamesWon - row.gamesLost;
                    return (
                      <tr key={row.entryId} data-me={isMe || undefined}>
                        <td>
                          <span
                            className="rt-rank-badge"
                            data-rank={isFinished && row.rank <= 3 ? row.rank : undefined}
                          >
                            #{row.rankLabel}
                          </span>
                        </td>
                        <td>
                          <div className="rt-cell-player">
                            <span
                              className="rt-avatar"
                              data-hue={Math.abs(row.userId) % 5}
                              aria-hidden
                            >
                              {avatarInitials(row.displayName)}
                            </span>
                            <Link to={`/users/${row.userId}`} className="rt-player-link">
                              {row.displayName}
                            </Link>
                            {isMe && <Badge tone="info">Bạn</Badge>}
                          </div>
                        </td>
                        {isOngoing && (
                          <td>
                            <Badge tone={row.eliminated ? 'neutral' : 'success'}>
                              {row.eliminated ? 'Dừng bước' : 'Đang thi đấu'}
                            </Badge>
                          </td>
                        )}
                        <td className="rt-mono">{row.seed !== null ? `#${row.seed}` : '—'}</td>
                        <td className="rt-record">
                          {row.wins} - {row.losses}
                        </td>
                        <td className="rt-mono">
                          {row.gamesWon} - {row.gamesLost}
                        </td>
                        <td
                          className="rt-diff"
                          data-sign={diff > 0 ? 'pos' : diff < 0 ? 'neg' : 'zero'}
                        >
                          {formatGameDiff(row.gamesWon, row.gamesLost)}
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
