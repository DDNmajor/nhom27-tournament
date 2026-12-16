import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, type EntityManager, type Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth-user';
import { BracketsService } from '../brackets/brackets.service';
import type { Entry } from '../entries/entry.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeEvent } from '../realtime/realtime-events';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { Tournament, TournamentFormat, TournamentStatus } from '../tournaments/tournament.entity';
import { UserRole } from '../users/user.entity';
import { MatchReport } from './match-report.entity';
import { Match, MatchStatus } from './match.entity';
import { MatchesController } from './matches.controller';
import { compareMatchesForManage, MatchesService, toMatchDetail } from './matches.service';

function makeTournament(overrides: Partial<Tournament> = {}): Tournament {
  return Object.assign(new Tournament(), {
    id: 10,
    name: 'Weekly #3',
    format: TournamentFormat.SingleElimination,
    status: TournamentStatus.Ongoing,
    organizerId: 99,
    ...overrides,
  });
}

function makeEntry(id: number, userId: number, displayName: string, seed: number | null): Entry {
  return {
    id,
    userId,
    seed,
    user: { id: userId, displayName },
  } as unknown as Entry;
}

function makeMatch(overrides: Partial<Match> = {}): Match {
  const tournament = overrides.tournament ?? makeTournament();
  const p1 = overrides.player1 !== undefined ? overrides.player1 : makeEntry(11, 201, 'Akira', 1);
  const p2 = overrides.player2 !== undefined ? overrides.player2 : makeEntry(12, 202, 'Bình An', 2);

  return Object.assign(new Match(), {
    id: 1,
    tournamentId: tournament.id,
    tournament,
    round: 1,
    position: 0,
    groupNo: null,
    player1Id: p1?.id ?? null,
    player1: p1,
    player2Id: p2?.id ?? null,
    player2: p2,
    bestOf: 3 as const,
    score1: null,
    score2: null,
    winnerId: null,
    status: MatchStatus.Ready,
    nextMatchId: null,
    nextMatchSlot: null,
    updatedAt: new Date('2026-12-06T12:00:00Z'),
    ...overrides,
  });
}

function makeReport(
  id: number,
  matchId: number,
  reporterId: number,
  reporterName: string,
  score1: number,
  score2: number,
): MatchReport {
  return Object.assign(new MatchReport(), {
    id,
    matchId,
    reporterId,
    reporter: { id: reporterId, displayName: reporterName },
    score1,
    score2,
    createdAt: new Date(`2026-12-06T12:0${id}:00Z`),
  });
}

function createFakePersistence(initialMatch: Match | null, initialReports: MatchReport[] = []) {
  let matchState = initialMatch;
  const reportsState = [...initialReports];
  const events: string[] = [];

  const matchRepo = {
    findOne: jest.fn(async () => matchState),
    maximum: jest.fn(async () => matchState?.round ?? null),
    find: jest.fn(async () => (matchState ? [matchState] : [])),
    save: jest.fn(async (m: Match) => {
      events.push('match.save');
      matchState = m;
      return m;
    }),
  } as unknown as Repository<Match>;

  const reportRepo = {
    find: jest.fn(async () => [...reportsState]),
    create: jest.fn((data: Partial<MatchReport>) => Object.assign(new MatchReport(), data)),
    save: jest.fn(async (r: MatchReport) => {
      events.push('report.save');
      const saved = Object.assign(new MatchReport(), r, {
        id: reportsState.length + 1,
        reporter: {
          id: r.reporterId,
          displayName: r.reporterId === 201 ? 'Akira' : 'Bình An',
        },
        createdAt: new Date('2026-12-06T12:05:00Z'),
      });
      reportsState.push(saved);
      return saved;
    }),
  } as unknown as Repository<MatchReport>;

  const tournamentRepo = {
    findOneBy: jest.fn(async () => matchState?.tournament ?? null),
  } as unknown as Repository<Tournament>;

  const manager = {
    createQueryBuilder: jest.fn(() => {
      const qb = {
        setLock: () => qb,
        where: () => qb,
        getOne: async () => matchState,
      };
      return qb;
    }),
    getRepository: jest.fn((entity: unknown) => {
      if (entity === Match) return matchRepo;
      if (entity === MatchReport) return reportRepo;
      return tournamentRepo;
    }),
  } as unknown as EntityManager;

  const dataSource = {
    transaction: jest.fn(async (fn: (m: EntityManager) => Promise<unknown>) => {
      const res = await fn(manager);
      events.push('tx.commit');
      return res;
    }),
  } as unknown as DataSource;

  return { matchRepo, reportRepo, tournamentRepo, dataSource, events };
}

function setupService(initialMatch: Match | null, initialReports: MatchReport[] = []) {
  const persistence = createFakePersistence(initialMatch, initialReports);
  const emitToTournament = jest.fn(() => {
    persistence.events.push('realtime.emit');
  });
  const realtime = { emitToTournament } as unknown as RealtimeGateway;
  const advanceWinner = jest.fn(async () => {
    persistence.events.push('brackets.advanceWinner');
  });
  const brackets = { advanceWinner } as unknown as BracketsService;
  const notifications = {
    scoreReported: jest.fn(async () => undefined),
    matchDisputed: jest.fn(async () => undefined),
  };

  const service = new MatchesService(
    persistence.matchRepo,
    persistence.reportRepo,
    persistence.tournamentRepo,
    persistence.dataSource,
    realtime,
    brackets,
    notifications as unknown as NotificationsService,
  );
  return { ...persistence, service, emitToTournament, advanceWinner, notifications };
}

const player1User: AuthUser = { id: 201, displayName: 'Akira', role: UserRole.Player };
const player2User: AuthUser = { id: 202, displayName: 'Bình An', role: UserRole.Player };
const outsiderUser: AuthUser = { id: 203, displayName: 'Cáo Đen', role: UserRole.Player };
const organizerUser: AuthUser = { id: 99, displayName: 'Ban tổ chức', role: UserRole.Player };
const adminUser: AuthUser = { id: 1, displayName: 'Quản trị', role: UserRole.Admin };

describe('matches', () => {
  it('sắp xếp danh sách quản lý: tranh chấp lên đầu, rồi chờ xác nhận, sẵn sàng, chờ người, đã xong', () => {
    const list = [
      makeMatch({ id: 5, status: MatchStatus.Completed, round: 1, position: 0 }),
      makeMatch({ id: 4, status: MatchStatus.Pending, round: 2, position: 0 }),
      makeMatch({ id: 3, status: MatchStatus.Ready, round: 1, position: 2 }),
      makeMatch({ id: 2, status: MatchStatus.AwaitingConfirmation, round: 1, position: 1 }),
      makeMatch({ id: 1, status: MatchStatus.Disputed, round: 1, position: 3 }),
    ];
    expect(list.sort(compareMatchesForManage).map((m) => m.id)).toEqual([1, 2, 3, 4, 5]);
  });

  it('toMatchDetail gắn đúng slot người báo và thông tin giải', () => {
    const match = makeMatch({ status: MatchStatus.Disputed });
    const detail = toMatchDetail(
      match,
      [makeReport(1, 1, 201, 'Akira', 2, 0), makeReport(2, 1, 202, 'Bình An', 1, 2)],
      3,
    );

    expect(detail.tournamentName).toBe('Weekly #3');
    expect(detail.rounds).toBe(3);
    expect(detail.reports.map((r) => r.reporterSlot)).toEqual([1, 2]);
    expect(detail.reports[0]).not.toHaveProperty('email');
  });

  it('ẩn giải nháp với khách/người ngoài, cho ban tổ chức và quản trị xem', async () => {
    const draftMatch = makeMatch({
      tournament: makeTournament({ status: TournamentStatus.Draft, organizerId: 99 }),
    });
    const { service } = setupService(draftMatch);

    await expect(service.findByTournament(10, undefined)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.findByTournament(10, outsiderUser)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.findOne(1, undefined)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.findOne(1, outsiderUser)).rejects.toBeInstanceOf(NotFoundException);

    await expect(service.findByTournament(10, organizerUser)).resolves.toMatchObject({
      tournamentId: 10,
    });
    await expect(service.findOne(1, adminUser)).resolves.toMatchObject({ id: 1 });
  });

  it('trả 404 khi không tìm thấy giải hoặc trận đấu', async () => {
    const { service } = setupService(null);

    await expect(service.findByTournament(999)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.findOne(999)).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.reportScore(999, player1User, { score1: 2, score2: 0 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.resolve(999, organizerUser, { score1: 2, score2: 0 }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  describe('reportScore', () => {
    it('người đầu tiên báo tỉ số hợp lệ → awaiting_confirmation và phát match.updated', async () => {
      const match = makeMatch();
      const { service, emitToTournament, advanceWinner } = setupService(match);

      const res = await service.reportScore(1, player1User, { score1: 2, score2: 1 });

      expect(res.status).toBe(MatchStatus.AwaitingConfirmation);
      expect(res.winnerEntryId).toBeNull();
      expect(res.reports).toHaveLength(1);
      expect(advanceWinner).not.toHaveBeenCalled();
      expect(emitToTournament).toHaveBeenCalledWith(10, RealtimeEvent.MatchUpdated, {
        matchId: 1,
        status: MatchStatus.AwaitingConfirmation,
      });
    });

    it('người thứ hai báo khớp → commit transaction trước khi gọi advanceWinner và phát realtime', async () => {
      const match = makeMatch({ status: MatchStatus.AwaitingConfirmation });
      const firstReport = makeReport(1, 1, 201, 'Akira', 2, 1);
      const { service, emitToTournament, advanceWinner, events } = setupService(match, [
        firstReport,
      ]);

      const res = await service.reportScore(1, player2User, { score1: 2, score2: 1 });

      expect(res.status).toBe(MatchStatus.Completed);
      expect(res.score1).toBe(2);
      expect(res.score2).toBe(1);
      expect(res.winnerEntryId).toBe(11);
      expect(advanceWinner).toHaveBeenCalledWith(1, expect.anything());
      expect(emitToTournament).toHaveBeenCalledWith(10, RealtimeEvent.MatchUpdated, {
        matchId: 1,
        status: MatchStatus.Completed,
      });
      expect(events).toEqual([
        'report.save',
        'match.save',
        'brackets.advanceWinner',
        'tx.commit',
        'realtime.emit',
      ]);
    });

    it('người thứ hai báo lệch → disputed, không ghi winner và không gọi advanceWinner', async () => {
      const match = makeMatch({ status: MatchStatus.AwaitingConfirmation });
      const firstReport = makeReport(1, 1, 201, 'Akira', 2, 0);
      const { service, emitToTournament, advanceWinner } = setupService(match, [firstReport]);

      const res = await service.reportScore(1, player2User, { score1: 1, score2: 2 });

      expect(res.status).toBe(MatchStatus.Disputed);
      expect(res.winnerEntryId).toBeNull();
      expect(advanceWinner).not.toHaveBeenCalled();
      expect(emitToTournament).toHaveBeenCalledWith(10, RealtimeEvent.MatchUpdated, {
        matchId: 1,
        status: MatchStatus.Disputed,
      });
    });

    it('thông báo: báo lần đầu → đối thủ; lệch → cả hai và ban tổ chức; khớp → không gửi', async () => {
      const first = setupService(makeMatch());
      await first.service.reportScore(1, player1User, { score1: 2, score2: 1 });
      expect(first.notifications.scoreReported).toHaveBeenCalledWith(
        expect.objectContaining({ id: 1 }),
        201,
      );
      expect(first.notifications.matchDisputed).not.toHaveBeenCalled();

      const report = () => makeReport(1, 1, 201, 'Akira', 2, 0);
      const awaiting = () => makeMatch({ status: MatchStatus.AwaitingConfirmation });
      const disputed = setupService(awaiting(), [report()]);
      await disputed.service.reportScore(1, player2User, { score1: 0, score2: 2 });
      expect(disputed.notifications.matchDisputed).toHaveBeenCalledWith(
        expect.objectContaining({ id: 1 }),
        99,
      );

      const agreed = setupService(awaiting(), [report()]);
      await agreed.service.reportScore(1, player2User, { score1: 2, score2: 0 });
      expect(agreed.notifications.scoreReported).not.toHaveBeenCalled();
      expect(agreed.notifications.matchDisputed).not.toHaveBeenCalled();
    });

    it('từ chối người ngoài trận (403) và báo trùng lần 2 (409)', async () => {
      const match = makeMatch({ status: MatchStatus.AwaitingConfirmation });
      const firstReport = makeReport(1, 1, 201, 'Akira', 2, 0);
      const { service } = setupService(match, [firstReport]);

      await expect(
        service.reportScore(1, outsiderUser, { score1: 2, score2: 0 }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        service.reportScore(1, player1User, { score1: 2, score2: 0 }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('chặn tỉ số sai Bo3 và trận chưa sẵn sàng / đã xong / giải chưa đấu (400)', async () => {
      const badScore = setupService(makeMatch());
      await expect(
        badScore.service.reportScore(1, player1User, { score1: 3, score2: 1 }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        badScore.service.reportScore(1, player1User, { score1: 1, score2: 1 }),
      ).rejects.toBeInstanceOf(BadRequestException);

      const pending = setupService(makeMatch({ status: MatchStatus.Pending, player2: null }));
      await expect(
        pending.service.reportScore(1, player1User, { score1: 2, score2: 0 }),
      ).rejects.toBeInstanceOf(BadRequestException);

      const completed = setupService(makeMatch({ status: MatchStatus.Completed }));
      await expect(
        completed.service.reportScore(1, player1User, { score1: 2, score2: 0 }),
      ).rejects.toBeInstanceOf(BadRequestException);

      const disputed = setupService(makeMatch({ status: MatchStatus.Disputed }));
      await expect(
        disputed.service.reportScore(1, player1User, { score1: 2, score2: 0 }),
      ).rejects.toBeInstanceOf(BadRequestException);

      const notOngoing = setupService(
        makeMatch({ tournament: makeTournament({ status: TournamentStatus.Finished }) }),
      );
      await expect(
        notOngoing.service.reportScore(1, player1User, { score1: 2, score2: 0 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('resolve', () => {
    it('ban tổ chức phân xử trận tranh chấp → completed, gọi advanceWinner và phát realtime', async () => {
      const match = makeMatch({ status: MatchStatus.Disputed });
      const { service, emitToTournament, advanceWinner, events } = setupService(match);

      const res = await service.resolve(1, organizerUser, { score1: 1, score2: 2 });

      expect(res.status).toBe(MatchStatus.Completed);
      expect(res.winnerEntryId).toBe(12);
      expect(advanceWinner).toHaveBeenCalledWith(1, expect.anything());
      expect(emitToTournament).toHaveBeenCalledWith(10, RealtimeEvent.MatchUpdated, {
        matchId: 1,
        status: MatchStatus.Completed,
      });
      expect(events).toEqual([
        'match.save',
        'brackets.advanceWinner',
        'tx.commit',
        'realtime.emit',
      ]);
    });

    it('quản trị phân xử hoặc ban tổ chức nhập tỉ số trực tiếp cho trận sẵn sàng', async () => {
      const match = makeMatch({ status: MatchStatus.Ready });
      const { service, advanceWinner } = setupService(match);

      const res = await service.resolve(1, adminUser, { score1: 2, score2: 0 });
      expect(res.status).toBe(MatchStatus.Completed);
      expect(res.winnerEntryId).toBe(11);
      expect(advanceWinner).toHaveBeenCalledWith(1, expect.anything());
    });

    it('chặn người chơi thường (403) và tỉ số sai / trận đã xong (400)', async () => {
      const match = makeMatch({ status: MatchStatus.Disputed });
      const { service } = setupService(match);

      await expect(
        service.resolve(1, player1User, { score1: 2, score2: 0 }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        service.resolve(1, organizerUser, { score1: 4, score2: 0 }),
      ).rejects.toBeInstanceOf(BadRequestException);

      const done = setupService(makeMatch({ status: MatchStatus.Completed }));
      await expect(
        done.service.resolve(1, organizerUser, { score1: 2, score2: 0 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  it('khởi tạo NestJS DI thật với ModuleRef để gọi BracketsService.advanceWinner không lỗi vòng phụ thuộc', async () => {
    const persistence = createFakePersistence(makeMatch({ status: MatchStatus.Disputed }));
    const emitToTournament = jest.fn();
    const advanceWinner = jest.fn(async () => undefined);

    const moduleRef = await Test.createTestingModule({
      controllers: [MatchesController],
      providers: [
        MatchesService,
        { provide: getRepositoryToken(Match), useValue: persistence.matchRepo },
        { provide: getRepositoryToken(MatchReport), useValue: persistence.reportRepo },
        { provide: getRepositoryToken(Tournament), useValue: persistence.tournamentRepo },
        { provide: DataSource, useValue: persistence.dataSource },
        { provide: RealtimeGateway, useValue: { emitToTournament } },
        { provide: BracketsService, useValue: { advanceWinner } },
        { provide: NotificationsService, useValue: {} },
        { provide: JwtService, useValue: new JwtService({ secret: 'test-secret' }) },
      ],
    }).compile();

    const controller = moduleRef.get(MatchesController);
    const res = await controller.resolve(1, organizerUser, { score1: 2, score2: 1 });

    expect(res.status).toBe(MatchStatus.Completed);
    expect(advanceWinner).toHaveBeenCalledWith(1, expect.anything());
    expect(emitToTournament).toHaveBeenCalledWith(10, RealtimeEvent.MatchUpdated, {
      matchId: 1,
      status: MatchStatus.Completed,
    });
    await moduleRef.close();
  });
});
