import type { Entry } from '../entries/entry.entity';
import { Match, MatchStatus } from '../matches/match.entity';
import { toBracketMatch } from './brackets.service';

function player(id: number): Entry {
  return { id, userId: 100 + id, seed: id, user: { displayName: `Người ${id}` } } as Entry;
}

function match(overrides: Partial<Match> = {}): Match {
  return Object.assign(new Match(), {
    id: 1,
    tournamentId: 1,
    round: 1,
    position: 0,
    groupNo: null,
    bestOf: 3,
    player1Id: 1,
    player1: player(1),
    player2Id: 2,
    player2: player(2),
    score1: null,
    score2: null,
    winnerId: null,
    status: MatchStatus.Ready,
    nextMatchId: 9,
    nextMatchSlot: 1,
    ...overrides,
  });
}

describe('toBracketMatch', () => {
  it('trận đủ hai người không phải bye', () => {
    const view = toBracketMatch(match());
    expect(view.isBye).toBe(false);
    expect(view.player1).toEqual({ entryId: 1, userId: 101, displayName: 'Người 1', seed: 1 });
    expect(view.nextMatchId).toBe(9);
  });

  it('vòng 1, một người, đã xong là bye', () => {
    const view = toBracketMatch(
      match({ player2Id: null, player2: null, winnerId: 1, status: MatchStatus.Completed }),
    );
    expect(view.isBye).toBe(true);
    expect(view.player2).toBeNull();
    expect(view.winnerEntryId).toBe(1);
  });

  it('vòng 2 đang chờ trận trước không phải bye', () => {
    const view = toBracketMatch(
      match({ round: 2, player2Id: null, player2: null, status: MatchStatus.Pending }),
    );
    expect(view.isBye).toBe(false);
  });
});

// Các ca kiểm thử cho phần Dũng làm ở PR sau (feat/start-tournament).
describe('BracketsService.generate (POST /tournaments/:id/bracket)', () => {
  it.todo('giải không ở trạng thái check_in → 409');
  it.todo('giải đã có nhánh → 409');
  it.todo('ít hơn 2 người đã duyệt và check-in → 400');
  it.todo('lưu đủ trận, nối nextMatchId / nextMatchSlot, ghi bestOf từng trận');
  it.todo('trận bye lưu completed, người được bye đã có mặt ở vòng 2');
  it.todo('chuyển giải check_in → ongoing và phát BracketUpdated + TournamentUpdated');
});

describe('BracketsService.advanceWinner (Hòa gọi khi trận có kết quả)', () => {
  it.todo('đưa người thắng vào đúng ô nextMatchSlot của trận kế tiếp');
  it.todo('trận kế tiếp đủ hai người → ready');
  it.todo('trận chung kết xong → giải finished, không có trận kế tiếp');
  it.todo('trận chưa completed hoặc chưa có winnerId → báo lỗi');
  it.todo('chạy trong transaction của người gọi khi truyền EntityManager');
});
