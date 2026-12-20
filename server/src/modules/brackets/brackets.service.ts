import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { Entry } from '../entries/entry.entity';
import { compareEntries, isEligibleForBracket } from '../entries/entries.service';
import { Match, MatchStatus } from '../matches/match.entity';
import type { AuthUser } from '../auth/auth-user';
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { RealtimeEvent } from '../realtime/realtime-events';
import { assertVisibleTournament } from '../tournaments/tournament-access';
import { Tournament, TournamentFormat, TournamentStatus } from '../tournaments/tournament.entity';
import { TOURNAMENT_STATUS_LABEL } from '../tournaments/tournament-status';
import { AfterCommit } from './after-commit';
import { bracketSize, generateSingleElimination } from './bracket.generator';
import type { BracketMatch, BracketPlayer, BracketResponse } from './bracket.types';
import { computeStandings, type StandingsResponse } from './standings';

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
    private readonly realtime: RealtimeGateway,
    private readonly afterCommit: AfterCommit,
    private readonly notifications: NotificationsService,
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
   * Thứ hạng cuối của giải: GET /tournaments/:id/standings.
   * Tính từ nhánh khi gọi (không lưu CSDL); rỗng khi chung kết chưa xong.
   * Gọi getBracket nên giải nháp tự trả 404 cho người ngoài như các API đọc khác.
   */
  async getStandings(tournamentId: number, viewer?: AuthUser): Promise<StandingsResponse> {
    const bracket = await this.getBracket(tournamentId, viewer);
    return {
      tournamentId,
      tournamentStatus: bracket.tournamentStatus,
      items: computeStandings(bracket),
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

      const entries = (
        await manager.find(Entry, { where: { tournamentId }, relations: { user: true } })
      )
        .filter(isEligibleForBracket)
        .sort(compareEntries);
      if (entries.length < 2) {
        throw new BadRequestException(
          'Cần ít nhất 2 người đã duyệt và đã check-in để bắt đầu giải',
        );
      }

      // seed = chỉ số + 1: đã lọc đủ điều kiện, sắp hạt giống trước, rồi đến thứ tự đăng ký.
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
      // Trận đủ hai người ngay từ đầu (vòng 1, hoặc vòng 2 khi cả hai đều được bye) → báo đến lượt đấu.
      this.notifyReady(manager, tournament, [...bySlot.values()], entries);
      this.afterCommit.run(manager, () => {
        this.realtime.emitToTournament(tournamentId, RealtimeEvent.BracketUpdated, {
          tournamentId,
        });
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
   * Hàm tự phát sự kiện realtime cho trận kế tiếp và cho giải (khi chung kết xong), nhưng chỉ
   * sau khi transaction commit (xem AfterCommit).
   *
   * Trận kế tiếp được đọc có khóa `pessimistic_write`: hai bán kết xong cùng lúc không ghi đè nhau.
   * Trận chung kết (không có trận kế tiếp, thuộc nhánh loại trực tiếp) xong → giải ongoing → finished.
   */
  async advanceWinner(matchId: number, manager?: EntityManager): Promise<void> {
    if (manager) {
      await this.advanceWinnerInTransaction(matchId, manager);
      return;
    }
    await this.dataSource.transaction((tx) => this.advanceWinnerInTransaction(matchId, tx));
  }

  private async advanceWinnerInTransaction(matchId: number, manager: EntityManager): Promise<void> {
    const match = await manager.findOne(Match, { where: { id: matchId } });
    if (!match) throw new NotFoundException(`Không tìm thấy trận #${matchId}`);
    if (match.status !== MatchStatus.Completed || match.winnerId === null) {
      throw new ConflictException('Trận chưa có kết quả để đẩy người thắng đi tiếp');
    }

    if (match.nextMatchId !== null) {
      const { winnerId } = match;
      const slot = match.nextMatchSlot ?? 1;
      const next = await manager.findOne(Match, {
        where: { id: match.nextMatchId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!next) throw new NotFoundException(`Không tìm thấy trận kế tiếp #${match.nextMatchId}`);
      const occupant = slot === 2 ? next.player2Id : next.player1Id;
      if (occupant === winnerId) return; // đã đẩy người thắng rồi: không ghi, không phát
      if (occupant !== null) {
        throw new ConflictException(`Ô ${slot} của trận kế tiếp đã có người #${occupant}`);
      }
      const other = slot === 2 ? next.player1Id : next.player2Id;
      const status = other !== null ? MatchStatus.Ready : MatchStatus.Pending;
      const update: Partial<Pick<Match, 'player1Id' | 'player2Id' | 'status'>> = { status };
      if (slot === 2) update.player2Id = winnerId;
      else update.player1Id = winnerId;
      await manager.update(Match, { id: next.id }, update);
      if (status === MatchStatus.Ready && other !== null) {
        const [players, tournament] = await Promise.all([
          manager.find(Entry, { where: { id: In([winnerId, other]) }, relations: { user: true } }),
          manager.findOne(Tournament, { where: { id: next.tournamentId } }),
        ]);
        const ready = { ...next, ...update };
        if (tournament) this.notifyReady(manager, tournament, [ready], players);
      }
      this.afterCommit.run(manager, () => {
        this.realtime.emitToTournament(next.tournamentId, RealtimeEvent.MatchUpdated, {
          matchId: next.id,
          status,
        });
      });
      return;
    }

    // Không có trận kế tiếp: chung kết (hoặc trận vòng bảng). Chỉ kết thúc giải khi thuộc nhánh loại trực tiếp.
    if (match.groupNo !== null) return;
    const tournament = await manager.findOne(Tournament, {
      where: { id: match.tournamentId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!tournament) throw new NotFoundException(`Không tìm thấy giải #${match.tournamentId}`);
    if (tournament.status !== TournamentStatus.Ongoing) return;
    await manager.update(Tournament, { id: tournament.id }, { status: TournamentStatus.Finished });
    this.afterCommit.run(manager, () => {
      this.realtime.emitToTournament(tournament.id, RealtimeEvent.TournamentUpdated, {
        tournamentId: tournament.id,
        status: TournamentStatus.Finished,
      });
    });
  }

  /**
   * Báo "đến lượt đấu" cho hai người chơi của mỗi trận đang ready, sau khi transaction commit (để
   * bấm vào thông báo là thấy trận đã sẵn sàng). Gửi thông báo hỏng thì chỉ ghi log, xem
   * NotificationsService. `entries` phải đã nạp `user`.
   */
  private notifyReady(
    manager: EntityManager,
    tournament: Pick<Tournament, 'id' | 'name'>,
    matches: Pick<Match, 'id' | 'status' | 'player1Id' | 'player2Id'>[],
    entries: Entry[],
  ): void {
    const byId = new Map(entries.map((e) => [e.id, e]));
    const player = (entryId: number | null) => {
      const entry = entryId === null ? undefined : byId.get(entryId);
      return entry ? { userId: entry.userId, displayName: entry.user.displayName } : null;
    };
    const notices = matches.flatMap((m) => {
      const player1 = player(m.player1Id);
      const player2 = player(m.player2Id);
      if (m.status !== MatchStatus.Ready || !player1 || !player2) return [];
      return [
        { id: m.id, tournament: { id: tournament.id, name: tournament.name }, player1, player2 },
      ];
    });
    if (notices.length === 0) return;
    this.afterCommit.run(manager, () => {
      for (const notice of notices) void this.notifications.matchReady(notice);
    });
  }
}
