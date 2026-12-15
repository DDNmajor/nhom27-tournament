import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { EntriesService } from '../entries/entries.service';
import type { Entry } from '../entries/entry.entity';
import { Match, MatchStatus } from '../matches/match.entity';
import type { AuthUser } from '../auth/auth-user';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { RealtimeEvent } from '../realtime/realtime-events';
import { assertVisibleTournament } from '../tournaments/tournament-access';
import { Tournament, TournamentFormat, TournamentStatus } from '../tournaments/tournament.entity';
import { TOURNAMENT_STATUS_LABEL } from '../tournaments/tournament-status';
import { AfterCommit } from './after-commit';
import { bracketSize, generateSingleElimination } from './bracket.generator';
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
    private readonly dataSource: DataSource,
    private readonly entries: EntriesService,
    private readonly realtime: RealtimeGateway,
    private readonly afterCommit: AfterCommit,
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
   * Trong một transaction (có khóa hàng giải): kiểm tra giải đang check-in, thể thức loại trực tiếp,
   * chưa có nhánh, ít nhất 2 người đã duyệt và đã check-in; lưu các trận từ chung kết ngược về vòng 1
   * (nối nextMatchId / nextMatchSlot, bestOf từng trận, trạng thái từng trận kể cả bye); chuyển giải
   * check_in → ongoing. Sự kiện BracketUpdated + TournamentUpdated chỉ phát sau khi commit.
   * Người chưa có hạt giống xếp sau theo thứ tự danh sách đã sắp (findEligibleForBracket), seed = chỉ số + 1.
   */
  async generate(tournamentId: number): Promise<BracketResponse> {
    await this.dataSource.transaction(async (manager) => {
      const tournament = await manager.findOne(Tournament, {
        where: { id: tournamentId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!tournament) throw new NotFoundException(`Không tìm thấy giải #${tournamentId}`);
      if (tournament.status !== TournamentStatus.CheckIn) {
        throw new ConflictException(
          `Chỉ bắt đầu được giải đang check-in. Trạng thái hiện tại: "${TOURNAMENT_STATUS_LABEL[tournament.status]}"`,
        );
      }
      if (tournament.format !== TournamentFormat.SingleElimination) {
        throw new ConflictException(
          'Chưa hỗ trợ sinh nhánh cho thể thức này. Hãy đổi sang loại trực tiếp rồi bắt đầu lại',
        );
      }
      if (await manager.existsBy(Match, { tournamentId })) {
        throw new ConflictException('Giải đã có nhánh đấu');
      }

      const entries = await this.entries.findEligibleForBracket(tournamentId);
      if (entries.length < 2) {
        throw new BadRequestException('Cần ít nhất 2 người đã duyệt và đã check-in để bắt đầu giải');
      }

      // seed = chỉ số + 1: findEligibleForBracket đã sắp hạt giống trước, rồi đến thứ tự đăng ký.
      const planned = generateSingleElimination(
        entries.map((entry, index) => ({ entryId: entry.id, seed: index + 1 })),
        tournament,
      );
      const bySlot = new Map<string, Match>();
      for (let round = Math.log2(bracketSize(entries.length)); round >= 1; round--) {
        const rows = planned
          .filter((m) => m.round === round)
          .map((m) => {
            const row = new Match();
            row.tournamentId = tournamentId;
            row.round = m.round;
            row.position = m.position;
            row.bestOf = m.bestOf;
            row.player1Id = m.player1EntryId;
            row.player2Id = m.player2EntryId;
            row.winnerId = null;
            row.nextMatchId = null;
            row.nextMatchSlot = null;
            if (m.next) {
              row.nextMatchId = bySlot.get(`${m.next.round}:${m.next.position}`)!.id;
              row.nextMatchSlot = m.next.slot;
            }
            if (row.player1Id !== null && row.player2Id !== null) row.status = MatchStatus.Ready;
            else if (m.round === 1) {
              row.status = MatchStatus.Completed; // bye: thắng luôn, không tỉ số, đã có mặt ở vòng 2
              row.winnerId = row.player1Id;
            } else row.status = MatchStatus.Pending;
            return row;
          });
        const saved = await manager.save(Match, rows);
        for (const row of saved) bySlot.set(`${row.round}:${row.position}`, row);
      }

      await manager.update(Tournament, { id: tournamentId }, { status: TournamentStatus.Ongoing });
      this.afterCommit.run(manager, () => {
        this.realtime.emitToTournament(tournamentId, RealtimeEvent.BracketUpdated, { tournamentId });
        this.realtime.emitToTournament(tournamentId, RealtimeEvent.TournamentUpdated, {
          tournamentId,
          status: TournamentStatus.Ongoing,
        });
      });
    });
    return this.getBracket(tournamentId);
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
