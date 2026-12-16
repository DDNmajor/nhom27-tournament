import { bracketSize, generateSingleElimination, type SeededEntry } from './bracket.generator';
import { MatchStatus } from '../matches/match.entity';
import type { BestOf } from '../tournaments/best-of';
import { TournamentFormat, TournamentStatus } from '../tournaments/tournament.entity';
import type { BracketMatch, BracketResponse } from './bracket.types';
import { computeStandings, type StandingRow } from './standings';

/**
 * Một kết quả cần ghi đè lên đúng cặp (hai người gặp nhau đúng một lần ở nhánh loại trực tiếp).
 * Thứ tự p1/p2 không quan trọng; score1/score2 theo đúng thứ tự p1/p2. Mặc định: hạt giống
 * mạnh hơn thắng 2-0.
 */
interface MatchResult {
  p1: number;
  p2: number;
  score1: number;
  score2: number;
}

function playerOf(entryId: number): BracketMatch['player1'] {
  return { entryId, userId: entryId, displayName: `Người ${entryId}`, seed: entryId };
}

/** Dựng một nhánh đã đấu xong (final đều có kết quả) từ số người và các tỉ số ghi đè. */
function play(n: number, overrides: MatchResult[] = [], bestOf: BestOf = 3): BracketResponse {
  const entries: SeededEntry[] = Array.from({ length: n }, (_, i) => ({
    entryId: i + 1,
    seed: i + 1,
  }));
  const planned = generateSingleElimination(entries, { bestOf, bestOfOverrides: null });
  const totalRounds = Math.log2(bracketSize(n));
  const overrideByPair = new Map(
    overrides.map((o) => [`${Math.min(o.p1, o.p2)}:${Math.max(o.p1, o.p2)}`, o]),
  );
  const winnerOf = new Map<string, number>();
  const toWin = Math.ceil(bestOf / 2);
  const key = (round: number, position: number) => `${round}:${position}`;

  const matches: BracketMatch[] = [];
  for (let round = 1; round <= totalRounds; round++) {
    for (const m of planned.filter((p) => p.round === round)) {
      const p1 =
        round === 1 ? m.player1EntryId : (winnerOf.get(key(round - 1, m.position * 2)) ?? null);
      const p2 =
        round === 1 ? m.player2EntryId : (winnerOf.get(key(round - 1, m.position * 2 + 1)) ?? null);
      if (p1 === null && p2 === null) throw new Error('Trận không có ai');
      if (p1 === null || p2 === null) {
        // Bye: xong luôn, không tỉ số.
        const winner = (p1 ?? p2) as number;
        winnerOf.set(key(round, m.position), winner);
        matches.push({
          id: m.position,
          round,
          position: m.position,
          groupNo: null,
          bestOf: m.bestOf,
          status: MatchStatus.Completed,
          player1: p1 === null ? null : playerOf(p1),
          player2: p2 === null ? null : playerOf(p2),
          score1: null,
          score2: null,
          winnerEntryId: winner,
          nextMatchId: null,
          nextMatchSlot: null,
          isBye: true,
        });
        continue;
      }
      const stronger = Math.min(p1, p2);
      const weaker = Math.max(p1, p2);
      const override = overrideByPair.get(`${stronger}:${weaker}`);
      const winner = override
        ? override.score1 > override.score2
          ? override.p1
          : override.p2
        : stronger;
      const loser = winner === p1 ? p2 : p1;
      const score1 = override ? override.score1 : winner === p1 ? toWin : 0;
      const score2 = override ? override.score2 : winner === p2 ? toWin : 0;
      winnerOf.set(key(round, m.position), winner);
      matches.push({
        id: m.position,
        round,
        position: m.position,
        groupNo: null,
        bestOf: m.bestOf,
        status: MatchStatus.Completed,
        player1: playerOf(p1),
        player2: playerOf(p2),
        score1,
        score2,
        winnerEntryId: winner,
        nextMatchId: null,
        nextMatchSlot: null,
        isBye: false,
      });
    }
  }
  return {
    tournamentId: 1,
    format: TournamentFormat.SingleElimination,
    tournamentStatus: TournamentStatus.Finished,
    rounds: totalRounds,
    matches,
  };
}

const ids = (rows: StandingRow[]) => rows.map((r) => r.entryId);
const labels = (rows: StandingRow[]) => rows.map((r) => r.rankLabel);

describe('computeStandings', () => {
  it('8 người, hạt giống mạnh luôn thắng', () => {
    const items = computeStandings(play(8));
    expect(ids(items)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(labels(items)).toEqual(['1', '2', '3-4', '3-4', '5-8', '5-8', '5-8', '5-8']);
    expect(items.map((r) => r.rank)).toEqual([1, 2, 3, 3, 5, 5, 5, 5]);
  });

  it('nhà vô địch 8 người', () => {
    const champion = computeStandings(play(8))[0];
    expect(champion).toMatchObject({ wins: 3, losses: 0, gamesWon: 6, gamesLost: 0 });
  });

  it('5 người: bye không tính là trận thắng', () => {
    const items = computeStandings(play(5));
    expect(items).toHaveLength(5);
    expect(items[0]).toMatchObject({ wins: 2, rank: 1, rankLabel: '1' });
    expect(items[4]).toMatchObject({ entryId: 5, rank: 5, rankLabel: '5' });
  });

  it('2 người', () => {
    expect(labels(computeStandings(play(2)))).toEqual(['1', '2']);
  });

  it('hạt giống 2 thắng chung kết', () => {
    const items = computeStandings(play(8, [{ p1: 1, p2: 2, score1: 0, score2: 2 }]));
    expect([items[0].entryId, items[1].entryId]).toEqual([2, 1]);
  });

  it('đồng hạng: ai ít ván thua hơn đứng trước', () => {
    const items = computeStandings(
      play(8, [
        { p1: 1, p2: 4, score1: 2, score2: 1 },
        { p1: 2, p2: 3, score1: 2, score2: 0 },
      ]),
    );
    expect(items[2]).toMatchObject({ entryId: 4, rank: 3, rankLabel: '3-4' });
    expect(items[3]).toMatchObject({ entryId: 3, rank: 3, rankLabel: '3-4' });
  });

  it('chung kết chưa xong → rỗng', () => {
    const bracket = play(8);
    bracket.tournamentStatus = TournamentStatus.Finished;
    const final = bracket.matches.find((m) => m.round === bracket.rounds)!;
    final.status = MatchStatus.Ready;
    final.winnerEntryId = null;
    final.score1 = null;
    final.score2 = null;
    expect(computeStandings(bracket)).toEqual([]);
  });

  it('chưa có nhánh → rỗng', () => {
    const bracket: BracketResponse = {
      tournamentId: 1,
      format: TournamentFormat.SingleElimination,
      tournamentStatus: TournamentStatus.Registration,
      rounds: 0,
      matches: [],
    };
    expect(computeStandings(bracket)).toEqual([]);
  });

  it('thể thức khác loại trực tiếp → rỗng', () => {
    const bracket = play(8);
    bracket.format = TournamentFormat.RoundRobin;
    expect(computeStandings(bracket)).toEqual([]);
  });

  it('chung kết đã xong nhưng thiếu người (entry bị xóa) → rỗng', () => {
    const bracket = play(8);
    const final = bracket.matches.find((m) => m.round === bracket.rounds)!;
    final.player2 = null;
    expect(computeStandings(bracket)).toEqual([]);
  });

  it('đồng hạng: người thắng nhiều trận hơn đứng trước (cần Bo5 để phân biệt)', () => {
    const items = computeStandings(
      play(
        5,
        [
          { p1: 4, p2: 5, score1: 3, score2: 2 },
          { p1: 1, p2: 4, score1: 3, score2: 0 },
          { p1: 2, p2: 3, score1: 3, score2: 2 },
        ],
        5,
      ),
    );
    expect(items[2]).toMatchObject({ entryId: 4, rank: 3, rankLabel: '3-4' });
    expect(items[3]).toMatchObject({ entryId: 3, rank: 3, rankLabel: '3-4' });
  });
});
