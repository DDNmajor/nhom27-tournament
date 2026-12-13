import { Injectable, NotFoundException, NotImplementedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { Entry } from '../entries/entry.entity';
import { Match, MatchStatus } from '../matches/match.entity';
import type { AuthUser } from '../auth/auth-user';
import { assertVisibleTournament } from '../tournaments/tournament-access';
import { Tournament } from '../tournaments/tournament.entity';
import type { BracketMatch, BracketPlayer, BracketResponse } from './bracket.types';

function toPlayer(entry: Entry | null): BracketPlayer | null {
  if (!entry) return null;
  return {
    entryId: entry.id,
    userId: entry.userId,
    displayName: entry.user.displayName,
    seed: entry.seed,
  };
}

/** Chuyển một Match (đã nạp player1.user, player2.user) sang dạng trả về client. */
export function toBracketMatch(match: Match): BracketMatch {
  const onlyOnePlayer = (match.player1Id === null) !== (match.player2Id === null);
  return {
    id: match.id,
    round: match.round,
    position: match.position,
    groupNo: match.groupNo,
    bestOf: match.bestOf,
    status: match.status,
    player1: toPlayer(match.player1),
    player2: toPlayer(match.player2),
    score1: match.score1,
    score2: match.score2,
    winnerEntryId: match.winnerId,
    nextMatchId: match.nextMatchId,
    nextMatchSlot: match.nextMatchSlot,
    isBye: match.round === 1 && onlyOnePlayer && match.status === MatchStatus.Completed,
  };
}

// Owner: Dũng (sinh nhánh, đẩy người thắng) + Hòa (đọc nhánh để vẽ).
// Phần đọc nhánh đã xong để Hòa và Khánh dùng ngay với dữ liệu mẫu (npm run db:seed).
@Injectable()
export class BracketsService {
  constructor(
    @InjectRepository(Match) private readonly matches: Repository<Match>,
    @InjectRepository(Tournament) private readonly tournaments: Repository<Tournament>,
  ) {}

  async getBracket(tournamentId: number, viewer?: AuthUser): Promise<BracketResponse> {
    const tournament = await this.tournaments.findOneBy({ id: tournamentId });
    if (!tournament) throw new NotFoundException(`Không tìm thấy giải #${tournamentId}`);
    assertVisibleTournament(tournament, viewer);

    const matches = await this.matches.find({
      where: { tournamentId },
      relations: { player1: { user: true }, player2: { user: true } },
      order: { round: 'ASC', position: 'ASC' },
    });

    return {
      tournamentId,
      format: tournament.format,
      tournamentStatus: tournament.status,
      rounds: matches.reduce((max, m) => Math.max(max, m.round), 0),
      matches: matches.map(toBracketMatch),
    };
  }

  /**
   * Bắt đầu giải: POST /tournaments/:id/bracket (nút "Bắt đầu giải" của Lợi).
   * Chỉ chạy khi giải đang check-in và chưa có nhánh. Trả về nhánh vừa sinh, cùng dạng GET.
   *
   * TODO(Dũng, PR feat/start-tournament):
   * - lấy người vào nhánh bằng EntriesService.findEligibleForBracket (đã duyệt + đã check-in,
   *   sắp theo hạt giống), gọi generateSingleElimination (bracket.generator.ts). Entry.seed có thể
   *   null (chưa xếp hạt giống): đánh số tiếp sau người có hạt giống, theo thứ tự đăng ký, vì
   *   SeededEntry.seed bắt buộc là số;
   * - trong một transaction: lưu các Match (bestOf từng trận), nối nextMatchId / nextMatchSlot,
   *   chuyển giải check_in → ongoing;
   * - phát RealtimeEvent.BracketUpdated và TournamentUpdated (docs/realtime.md).
   */
  async generate(tournamentId: number): Promise<BracketResponse> {
    throw new NotImplementedException(`Chưa làm: sinh nhánh cho giải #${tournamentId}`);
  }

  /**
   * Đẩy người thắng của trận `matchId` sang trận kế tiếp (`nextMatchId`, ô `nextMatchSlot`).
   *
   * Hòa gọi hàm này ngay sau khi đã ghi kết quả trận (status = completed, winnerId có giá trị),
   * cả khi hai bên xác nhận tỉ số lẫn khi ban tổ chức phân xử. Đang trong transaction thì truyền
   * `manager` để việc đẩy người thắng cùng commit / rollback với việc ghi kết quả.
   * Hàm tự phát sự kiện realtime cho trận kế tiếp và cho giải (khi chung kết xong).
   *
   * TODO(Dũng, PR feat/start-tournament): hiện chưa làm gì. Sẽ làm:
   * - điền winnerId vào ô nextMatchSlot của trận kế tiếp; đủ hai người thì trận đó → ready;
   * - trận chung kết (không có trận kế tiếp) xong → giải ongoing → finished;
   * - báo lỗi nếu trận chưa completed hoặc chưa có winnerId.
   */
  async advanceWinner(matchId: number, manager?: EntityManager): Promise<void> {
    void matchId;
    void manager;
  }
}
