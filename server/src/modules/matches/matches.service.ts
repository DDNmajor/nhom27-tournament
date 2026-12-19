import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, In, Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth-user';
import { BracketsService, toBracketMatch } from '../brackets/brackets.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeEvent } from '../realtime/realtime-events';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { isValidScore } from '../tournaments/best-of';
import { assertCanManage, canManageTournament } from '../tournaments/tournament-access';
import { Tournament, TournamentStatus } from '../tournaments/tournament.entity';
import type { ScoreDto } from './dto/score.dto';
import { MatchReport } from './match-report.entity';
import { Match, MatchStatus } from './match.entity';
import type {
  MatchDetail,
  MatchReportView,
  MyMatch,
  MyMatchesResponse,
  TournamentMatchesResponse,
} from './match.types';

// Owner: Hòa (việc #16).

const STATUS_PRIORITY: Record<MatchStatus, number> = {
  [MatchStatus.Disputed]: 0,
  [MatchStatus.AwaitingConfirmation]: 1,
  [MatchStatus.Ready]: 2,
  [MatchStatus.Pending]: 3,
  [MatchStatus.Completed]: 4,
};

/** Sắp danh sách trận cho trang quản lý: trận tranh chấp lên đầu, rồi chờ xác nhận, sẵn sàng. */
export function compareMatchesForManage(a: Match, b: Match): number {
  const diff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
  if (diff !== 0) return diff;
  return a.round - b.round || a.position - b.position || a.id - b.id;
}

function toReportView(match: Match, report: MatchReport): MatchReportView {
  let reporterSlot: 1 | 2 | null = null;
  if (report.reporterId === match.player1?.userId) reporterSlot = 1;
  else if (report.reporterId === match.player2?.userId) reporterSlot = 2;

  return {
    id: report.id,
    reporterId: report.reporterId,
    reporterName: report.reporter.displayName,
    reporterSlot,
    score1: report.score1,
    score2: report.score2,
    createdAt: report.createdAt.toISOString(),
  };
}

/** Chuyển một Match (đã nạp tournament, player1.user, player2.user) và báo cáo sang dạng trả client. */
export function toMatchDetail(match: Match, reports: MatchReport[], rounds: number): MatchDetail {
  return {
    ...toBracketMatch(match),
    rounds,
    tournamentId: match.tournamentId,
    tournamentName: match.tournament.name,
    tournamentOrganizerId: match.tournament.organizerId,
    tournamentStatus: match.tournament.status,
    updatedAt: match.updatedAt.toISOString(),
    reports: reports.map((r) => toReportView(match, r)),
  };
}

const ACTIVE_MY_MATCH_STATUSES = [
  MatchStatus.Ready,
  MatchStatus.AwaitingConfirmation,
  MatchStatus.Disputed,
];

function myMatchPriority(m: MyMatch): number {
  if (m.needsMyReport && m.opponentReport) return 0;
  if (m.needsMyReport) return 1;
  if (m.status === MatchStatus.Disputed) return 2;
  return 3;
}

/** Sắp trận của mình theo mức độ cần xử lý: chờ mình xác nhận → sẵn sàng → tranh chấp → chờ đối thủ. */
export function compareMyMatches(a: MyMatch, b: MyMatch): number {
  const diff = myMatchPriority(a) - myMatchPriority(b);
  if (diff !== 0) return diff;
  return b.updatedAt.localeCompare(a.updatedAt) || a.id - b.id;
}

/** Chuyển một Match đang diễn ra (đã nạp tournament, player1.user, player2.user) sang MyMatch. */
export function toMyMatch(
  match: Match,
  reports: MatchReport[],
  rounds: number,
  userId: number,
): MyMatch {
  const bracketMatch = toBracketMatch(match);
  const isPlayer1 = match.player1?.userId === userId;
  const opponent = (isPlayer1 ? bracketMatch.player2 : bracketMatch.player1)!;
  const myReport = reports.find((r) => r.reporterId === userId);
  const otherReport = reports.find((r) => r.reporterId !== userId);
  const toScore = (r: MatchReport | undefined) =>
    r
      ? isPlayer1
        ? { myScore: r.score1, opponentScore: r.score2 }
        : { myScore: r.score2, opponentScore: r.score1 }
      : null;
  const needsMyReport =
    (match.status === MatchStatus.Ready || match.status === MatchStatus.AwaitingConfirmation) &&
    !myReport;

  return {
    id: match.id,
    tournamentId: match.tournamentId,
    tournamentName: match.tournament.name,
    game: match.tournament.game,
    round: match.round,
    rounds,
    bestOf: match.bestOf,
    status: match.status,
    opponent,
    needsMyReport,
    myReport: toScore(myReport),
    opponentReport: toScore(otherReport),
    updatedAt: match.updatedAt.toISOString(),
  };
}

@Injectable()
export class MatchesService {
  constructor(
    @InjectRepository(Match) private readonly matches: Repository<Match>,
    @InjectRepository(MatchReport) private readonly reports: Repository<MatchReport>,
    @InjectRepository(Tournament) private readonly tournaments: Repository<Tournament>,
    private readonly dataSource: DataSource,
    private readonly realtime: RealtimeGateway,
    private readonly brackets: BracketsService,
    private readonly notifications: NotificationsService,
  ) {}

  async findByTournament(
    tournamentId: number,
    viewer?: AuthUser,
  ): Promise<TournamentMatchesResponse> {
    const tournament = await this.tournaments.findOneBy({ id: tournamentId });
    if (!tournament) throw new NotFoundException(`Không tìm thấy giải #${tournamentId}`);
    if (tournament.status === TournamentStatus.Draft && !canManageTournament(tournament, viewer)) {
      throw new NotFoundException(`Không tìm thấy giải #${tournamentId}`);
    }

    const matches = await this.matches.find({
      where: { tournamentId },
      relations: { tournament: true, player1: { user: true }, player2: { user: true } },
    });

    const reportsByMatch = new Map<number, MatchReport[]>();
    if (matches.length > 0) {
      const matchIds = matches.map((m) => m.id);
      const allReports = await this.reports.find({
        where: { matchId: In(matchIds) },
        relations: { reporter: true },
        order: { createdAt: 'ASC', id: 'ASC' },
      });
      for (const r of allReports) {
        const list = reportsByMatch.get(r.matchId) ?? [];
        list.push(r);
        reportsByMatch.set(r.matchId, list);
      }
    }

    const rounds = matches.reduce((max, m) => Math.max(max, m.round), 0);
    const items = [...matches]
      .sort(compareMatchesForManage)
      .map((m) => toMatchDetail(m, reportsByMatch.get(m.id) ?? [], rounds));

    return { tournamentId, rounds, items };
  }

  async findOne(matchId: number, viewer?: AuthUser): Promise<MatchDetail> {
    const match = await this.loadMatchOrThrow(this.matches, matchId);
    if (
      match.tournament.status === TournamentStatus.Draft &&
      !canManageTournament(match.tournament, viewer)
    ) {
      throw new NotFoundException(`Không tìm thấy trận #${matchId}`);
    }

    const reports = await this.reports.find({
      where: { matchId },
      relations: { reporter: true },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
    // Tổng số vòng của nhánh để client gọi đúng tên vòng (Tứ kết, Bán kết, Chung kết).
    const rounds = (await this.matches.maximum('round', { tournamentId: match.tournamentId })) ?? 0;
    return toMatchDetail(match, reports, rounds);
  }

  async findMyMatches(user: AuthUser): Promise<MyMatchesResponse> {
    const matches = await this.matches
      .createQueryBuilder('m')
      .innerJoinAndSelect('m.tournament', 't')
      .innerJoinAndSelect('m.player1', 'p1')
      .innerJoinAndSelect('p1.user', 'u1')
      .innerJoinAndSelect('m.player2', 'p2')
      .innerJoinAndSelect('p2.user', 'u2')
      .where('t.status = :ongoing', { ongoing: TournamentStatus.Ongoing })
      .andWhere('m.status IN (:...statuses)', { statuses: ACTIVE_MY_MATCH_STATUSES })
      .andWhere('(p1.userId = :userId OR p2.userId = :userId)', { userId: user.id })
      .getMany();

    if (matches.length === 0) return { items: [] };

    const matchIds = matches.map((m) => m.id);
    const allReports = await this.reports.find({
      where: { matchId: In(matchIds) },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
    const reportsByMatch = new Map<number, MatchReport[]>();
    for (const r of allReports) {
      const list = reportsByMatch.get(r.matchId) ?? [];
      list.push(r);
      reportsByMatch.set(r.matchId, list);
    }

    const tournamentIds = [...new Set(matches.map((m) => m.tournamentId))];
    const roundRows = await this.matches
      .createQueryBuilder('m')
      .select('m.tournamentId', 'tournamentId')
      .addSelect('MAX(m.round)', 'rounds')
      .where('m.tournamentId IN (:...tournamentIds)', { tournamentIds })
      .groupBy('m.tournamentId')
      .getRawMany<{ tournamentId: number; rounds: string | number }>();
    const roundsByTournament = new Map(
      roundRows.map((row) => [Number(row.tournamentId), Number(row.rounds)]),
    );

    const items = matches
      .map((m) =>
        toMyMatch(
          m,
          reportsByMatch.get(m.id) ?? [],
          roundsByTournament.get(m.tournamentId) ?? m.round,
          user.id,
        ),
      )
      .sort(compareMyMatches);

    return { items };
  }

  async reportScore(matchId: number, user: AuthUser, dto: ScoreDto): Promise<MatchDetail> {
    const result = await this.dataSource.transaction(async (manager) => {
      await this.lockMatchRow(manager, matchId);
      const matchRepo = manager.getRepository(Match);
      const reportRepo = manager.getRepository(MatchReport);
      const match = await this.loadMatchOrThrow(matchRepo, matchId);

      if (
        match.tournament.status === TournamentStatus.Draft &&
        !canManageTournament(match.tournament, user)
      ) {
        throw new NotFoundException(`Không tìm thấy trận #${matchId}`);
      }
      if (match.tournament.status !== TournamentStatus.Ongoing) {
        throw new BadRequestException('Chỉ báo tỉ số được khi giải đang đấu');
      }
      if (!match.player1 || !match.player2 || match.status === MatchStatus.Pending) {
        throw new BadRequestException('Trận đấu chưa đủ hai người chơi');
      }
      if (match.status === MatchStatus.Completed) {
        throw new BadRequestException('Trận đấu đã có kết quả');
      }
      if (match.status === MatchStatus.Disputed) {
        throw new BadRequestException('Trận đấu đang tranh chấp, chờ ban tổ chức phân xử');
      }
      if (user.id !== match.player1.userId && user.id !== match.player2.userId) {
        throw new ForbiddenException('Chỉ hai người chơi của trận mới được báo tỉ số');
      }
      if (!isValidScore(match.bestOf, dto.score1, dto.score2)) {
        throw new BadRequestException(
          `Tỉ số ${dto.score1}-${dto.score2} không hợp lệ cho trận Bo${match.bestOf}`,
        );
      }

      const existing = await reportRepo.find({
        where: { matchId },
        order: { createdAt: 'ASC', id: 'ASC' },
      });
      if (existing.some((r) => r.reporterId === user.id)) {
        throw new ConflictException('Bạn đã báo tỉ số cho trận này rồi');
      }

      await reportRepo.save(
        reportRepo.create({
          matchId,
          reporterId: user.id,
          score1: dto.score1,
          score2: dto.score2,
        }),
      );

      const other = existing.find((r) => r.reporterId !== user.id);
      if (!other) {
        match.status = MatchStatus.AwaitingConfirmation;
      } else if (other.score1 === dto.score1 && other.score2 === dto.score2) {
        match.score1 = dto.score1;
        match.score2 = dto.score2;
        match.winnerId = dto.score1 > dto.score2 ? match.player1Id : match.player2Id;
        match.status = MatchStatus.Completed;
      } else {
        match.status = MatchStatus.Disputed;
      }
      await matchRepo.save(match);
      if (match.status === MatchStatus.Completed) {
        await this.brackets.advanceWinner(match.id, manager);
      }

      return {
        tournamentId: match.tournamentId,
        matchId: match.id,
        status: match.status,
        organizerId: match.tournament.organizerId,
        // Dữ liệu cho thông báo, gửi sau khi transaction xong.
        notice: {
          id: match.id,
          tournament: match.tournament,
          player1: { userId: match.player1.userId, displayName: match.player1.user.displayName },
          player2: { userId: match.player2.userId, displayName: match.player2.user.displayName },
        },
      };
    });

    this.realtime.emitToTournament(result.tournamentId, RealtimeEvent.MatchUpdated, {
      matchId: result.matchId,
      status: result.status,
    });
    if (result.status === MatchStatus.AwaitingConfirmation) {
      await this.notifications.scoreReported(result.notice, user.id);
    } else if (result.status === MatchStatus.Disputed) {
      await this.notifications.matchDisputed(result.notice, result.organizerId);
    }
    return this.findOne(matchId, user);
  }

  async resolve(matchId: number, user: AuthUser, dto: ScoreDto): Promise<MatchDetail> {
    const result = await this.dataSource.transaction(async (manager) => {
      await this.lockMatchRow(manager, matchId);
      const matchRepo = manager.getRepository(Match);
      const match = await this.loadMatchOrThrow(matchRepo, matchId);
      assertCanManage(match.tournament, user);

      if (match.tournament.status !== TournamentStatus.Ongoing) {
        throw new BadRequestException('Chỉ phân xử hoặc nhập tỉ số khi giải đang đấu');
      }
      if (!match.player1 || !match.player2 || match.status === MatchStatus.Pending) {
        throw new BadRequestException('Trận đấu chưa đủ hai người chơi');
      }
      if (match.status === MatchStatus.Completed) {
        throw new BadRequestException('Trận đấu đã có kết quả');
      }
      if (!isValidScore(match.bestOf, dto.score1, dto.score2)) {
        throw new BadRequestException(
          `Tỉ số ${dto.score1}-${dto.score2} không hợp lệ cho trận Bo${match.bestOf}`,
        );
      }

      match.score1 = dto.score1;
      match.score2 = dto.score2;
      match.winnerId = dto.score1 > dto.score2 ? match.player1Id : match.player2Id;
      match.status = MatchStatus.Completed;
      await matchRepo.save(match);
      await this.brackets.advanceWinner(match.id, manager);

      return { tournamentId: match.tournamentId, matchId: match.id, status: match.status };
    });

    this.realtime.emitToTournament(result.tournamentId, RealtimeEvent.MatchUpdated, {
      matchId: result.matchId,
      status: result.status,
    });
    return this.findOne(matchId, user);
  }

  /** Khóa riêng hàng matches trước khi đọc quan hệ để tránh lỗi outer join với FOR UPDATE trên MySQL. */
  private async lockMatchRow(manager: EntityManager, matchId: number): Promise<void> {
    const locked = await manager
      .createQueryBuilder(Match, 'm')
      .setLock('pessimistic_write')
      .where('m.id = :id', { id: matchId })
      .getOne();
    if (!locked) throw new NotFoundException(`Không tìm thấy trận #${matchId}`);
  }

  private async loadMatchOrThrow(repo: Repository<Match>, matchId: number): Promise<Match> {
    const match = await repo.findOne({
      where: { id: matchId },
      relations: { tournament: true, player1: { user: true }, player2: { user: true } },
    });
    if (!match) throw new NotFoundException(`Không tìm thấy trận #${matchId}`);
    return match;
  }
}
