import { MatchStatus } from '../matches/match.entity';
import { TournamentFormat, TournamentStatus } from '../tournaments/tournament.entity';
import type { BracketResponse } from './bracket.types';

// Thứ hạng cuối của giải, tính khi gọi API (không lưu CSDL). Tên trường giống StandingRow
// trong ResultsTab.tsx để Khánh thay nguồn dữ liệu mà không phải đổi client.

/** Một dòng thứ hạng: mỗi người vào nhánh một dòng, hạng 1 đứng đầu. */
export interface StandingRow {
  rank: number;
  /** "1", "2", "3-4", "5-8"… (đồng hạng ghi dạng "từ-tới"). */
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

/** GET /api/tournaments/:id/standings */
export interface StandingsResponse {
  tournamentId: number;
  tournamentStatus: TournamentStatus;
  /** Đủ mọi người trong nhánh, hạng 1 đứng đầu. Rỗng khi chung kết chưa xong. */
  items: StandingRow[];
}

interface PlayerStats {
  entryId: number;
  userId: number;
  displayName: string;
  seed: number | null;
  wins: number;
  losses: number;
  gamesWon: number;
  gamesLost: number;
}

/**
 * Tính thứ hạng cuối từ nhánh đã đấu xong (hàm thuần, không đụng DB).
 *
 * Hạng 1 và 2 lấy từ chung kết; rồi đi từ vòng áp chót về vòng 1, mỗi vòng là một nhóm
 * đồng hạng gồm những người thua (không có trận tranh hạng 3). `rank` của nhóm = số người
 * đã xếp + 1; trong nhóm sắp theo: số trận thắng giảm, hiệu số ván giảm, số ván thắng giảm,
 * hạt giống tăng (null cuối), entryId tăng. Bye không tính là trận thắng, không có tỉ số.
 */
export function computeStandings(bracket: BracketResponse): StandingRow[] {
  if (bracket.format !== TournamentFormat.SingleElimination) return [];
  if (bracket.rounds < 1 || bracket.matches.length === 0) return [];
  const final = bracket.matches.find((m) => m.round === bracket.rounds);
  if (
    !final ||
    final.status !== MatchStatus.Completed ||
    final.winnerEntryId === null ||
    !final.player1 ||
    !final.player2
  )
    return [];

  const stats = new Map<number, PlayerStats>();
  const seedRow = (player: BracketResponse['matches'][number]['player1']) => {
    if (!player || stats.has(player.entryId)) return;
    stats.set(player.entryId, {
      entryId: player.entryId,
      userId: player.userId,
      displayName: player.displayName,
      seed: player.seed,
      wins: 0,
      losses: 0,
      gamesWon: 0,
      gamesLost: 0,
    });
  };
  for (const m of bracket.matches) {
    seedRow(m.player1);
    seedRow(m.player2);
  }
  // Chỉ trận thật sự đấu mới tính phong độ; trận bye / chưa đấu bỏ qua.
  for (const m of bracket.matches) {
    if (m.status !== MatchStatus.Completed || !m.player1 || !m.player2) continue;
    const s1 = m.score1 ?? 0;
    const s2 = m.score2 ?? 0;
    const p1s = stats.get(m.player1.entryId)!;
    const p2s = stats.get(m.player2.entryId)!;
    p1s.gamesWon += s1;
    p1s.gamesLost += s2;
    p2s.gamesWon += s2;
    p2s.gamesLost += s1;
    if (m.winnerEntryId === m.player1.entryId) {
      p1s.wins += 1;
      p2s.losses += 1;
    } else {
      p2s.wins += 1;
      p1s.losses += 1;
    }
  }

  const toRow = (entryId: number, rank: number, rankLabel: string): StandingRow => {
    const s = stats.get(entryId)!;
    return {
      rank,
      rankLabel,
      entryId: s.entryId,
      userId: s.userId,
      displayName: s.displayName,
      seed: s.seed,
      wins: s.wins,
      losses: s.losses,
      gamesWon: s.gamesWon,
      gamesLost: s.gamesLost,
    };
  };

  const rows: StandingRow[] = [];
  const finalWinner = final.winnerEntryId;
  const runnerUp =
    final.player1.entryId === finalWinner ? final.player2.entryId : final.player1.entryId;
  rows.push(toRow(finalWinner, 1, '1'), toRow(runnerUp, 2, '2'));
  let placed = 2;

  const byGroup = (row: StandingRow) =>
    row.wins * 10_000 + (row.gamesWon - row.gamesLost) * 100 + row.gamesWon;

  for (let round = bracket.rounds - 1; round >= 1; round--) {
    const losers = bracket.matches
      .filter(
        (m) =>
          m.round === round &&
          m.status === MatchStatus.Completed &&
          m.player1 &&
          m.player2 &&
          m.winnerEntryId !== null,
      )
      .map((m) =>
        m.winnerEntryId === m.player1!.entryId ? m.player2!.entryId : m.player1!.entryId,
      );
    if (losers.length === 0) continue;
    const groupRank = placed + 1;
    const label =
      losers.length > 1 ? `${groupRank}-${groupRank + losers.length - 1}` : `${groupRank}`;
    const group = losers
      .map((entryId) => {
        const s = stats.get(entryId)!;
        return toRow(entryId, groupRank, label);
      })
      .sort(
        (a, b) =>
          byGroup(b) - byGroup(a) ||
          (a.seed ?? Infinity) - (b.seed ?? Infinity) ||
          a.entryId - b.entryId,
      );
    rows.push(...group);
    placed += losers.length;
  }
  return rows;
}
