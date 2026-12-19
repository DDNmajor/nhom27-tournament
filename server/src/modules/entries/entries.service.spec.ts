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
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeEvent } from '../realtime/realtime-events';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { Tournament, TournamentFormat, TournamentStatus } from '../tournaments/tournament.entity';
import { type User, UserRole } from '../users/user.entity';
import { EntriesController } from './entries.controller';
import { Entry, EntryStatus } from './entry.entity';
import {
  compareEntries,
  countEntries,
  EntriesService,
  isEligibleForBracket,
  toEntryView,
  toMyEntry,
  toMyOrganizedTournament,
} from './entries.service';

let nextId = 1;
function entry(overrides: Partial<Entry> = {}): Entry {
  const id = nextId++;
  return Object.assign(new Entry(), {
    id,
    tournamentId: 1,
    userId: 100 + id,
    user: { displayName: `Người ${id}`, mainCharacter: null } as User,
    status: EntryStatus.Approved,
    checkedInAt: null,
    seed: null,
    teamName: null,
    teamMembers: null,
    createdAt: new Date(2026, 11, 1, 0, id),
    ...overrides,
  });
}

function tournament(overrides: Partial<Tournament> = {}): Tournament {
  return Object.assign(new Tournament(), {
    id: 5,
    name: 'Weekly #1 · Đã kết thúc',
    game: 'Street Fighter 6',
    format: TournamentFormat.SingleElimination,
    status: TournamentStatus.Finished,
    startsAt: null,
    checkInStartsAt: null,
    organizerId: 2,
    ...overrides,
  });
}

describe('entries', () => {
  it('sắp hạt giống trước, người chưa có hạt giống xếp sau theo thời điểm đăng ký', () => {
    const late = entry({ createdAt: new Date(2026, 11, 2) });
    const early = entry({ createdAt: new Date(2026, 11, 1) });
    const seed2 = entry({ seed: 2 });
    const seed1 = entry({ seed: 1 });
    expect([late, seed2, early, seed1].sort(compareEntries)).toEqual([seed1, seed2, early, late]);
  });

  it('chỉ người đã duyệt và đã check-in được vào nhánh', () => {
    const now = new Date();
    expect(isEligibleForBracket(entry({ checkedInAt: now }))).toBe(true);
    expect(isEligibleForBracket(entry())).toBe(false);
    expect(isEligibleForBracket(entry({ status: EntryStatus.Pending, checkedInAt: now }))).toBe(
      false,
    );
  });

  it('đếm theo trạng thái', () => {
    const now = new Date();
    const counts = countEntries([
      entry({ checkedInAt: now }),
      entry(),
      entry({ status: EntryStatus.Pending }),
      entry({ status: EntryStatus.Rejected, checkedInAt: now }),
    ]);
    expect(counts).toEqual({ total: 4, pending: 1, approved: 2, rejected: 1, checkedIn: 1 });
  });

  it('dạng trả về client: có checkedIn, ngày dạng ISO, không lộ email', () => {
    const view = toEntryView(entry({ checkedInAt: new Date('2026-12-06T10:00:00Z') }));
    expect(view.checkedIn).toBe(true);
    expect(view.checkedInAt).toBe('2026-12-06T10:00:00.000Z');
    expect(Object.keys(view.player).sort()).toEqual(['displayName', 'mainCharacter', 'userId']);
  });
});

describe('GET /me/tournaments', () => {
  it('lượt đăng ký: giữ cả lượt bị loại, ngày dạng ISO, đúng các khóa của MyEntry', () => {
    const view = toMyEntry(
      entry({
        id: 30,
        status: EntryStatus.Rejected,
        tournament: tournament({
          startsAt: new Date('2026-12-01T12:30:00Z'),
          checkInStartsAt: new Date('2026-12-01T12:00:00Z'),
        }),
      }),
    );
    expect(view).toEqual({
      tournamentId: 5,
      name: 'Weekly #1 · Đã kết thúc',
      game: 'Street Fighter 6',
      format: 'single_elimination',
      status: 'finished',
      startsAt: '2026-12-01T12:30:00.000Z',
      checkInStartsAt: '2026-12-01T12:00:00.000Z',
      entryId: 30,
      entryStatus: 'rejected',
      checkedIn: false,
      teamName: null,
    });
  });

  it('checkedIn lấy từ checkedInAt', () => {
    const view = toMyEntry(entry({ checkedInAt: new Date(), tournament: tournament() }));
    expect(view.checkedIn).toBe(true);
  });

  it('giải mình tổ chức: giữ cả giải nháp, đúng các khóa của MyOrganizedTournament', () => {
    const draft = tournament({
      id: 6,
      name: 'Giải nháp của Akira',
      format: TournamentFormat.DoubleElimination,
      status: TournamentStatus.Draft,
    });
    expect(toMyOrganizedTournament(draft)).toEqual({
      tournamentId: 6,
      name: 'Giải nháp của Akira',
      game: 'Street Fighter 6',
      format: 'double_elimination',
      status: 'draft',
      startsAt: null,
    });
  });

  it('chỉ lấy dữ liệu của chính người gọi, không bỏ lượt bị loại hay giải nháp, mới nhất trước', async () => {
    const entriesRepo = {
      find: jest
        .fn()
        .mockResolvedValue([entry({ status: EntryStatus.Rejected, tournament: tournament() })]),
    };
    const tournamentsRepo = {
      find: jest.fn().mockResolvedValue([tournament({ id: 6, status: TournamentStatus.Draft })]),
    };
    const service = new EntriesService(
      entriesRepo as unknown as Repository<Entry>,
      tournamentsRepo as unknown as Repository<Tournament>,
      {} as DataSource,
      {} as RealtimeGateway,
      {} as NotificationsService,
    );

    const result = await service.findMine(7);

    expect(entriesRepo.find).toHaveBeenCalledWith({
      where: { userId: 7 },
      relations: { tournament: true },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    expect(tournamentsRepo.find).toHaveBeenCalledWith({
      where: { organizerId: 7 },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    expect(result.entries.map((e) => e.entryStatus)).toEqual(['rejected']);
    expect(result.organized.map((t) => t.status)).toEqual(['draft']);
  });
});

// ---------- Phần ghi: đăng ký, hủy, check-in, ban tổ chức sửa ----------

const organizer: AuthUser = { id: 2, displayName: 'Ban tổ chức', role: UserRole.Player };
const admin: AuthUser = { id: 1, displayName: 'Quản trị', role: UserRole.Admin };
const player: AuthUser = { id: 50, displayName: 'Akira', role: UserRole.Player };

/**
 * CSDL giả trong bộ nhớ cho một giải (id 1). `events` ghi thứ tự lưu / commit / phát sự kiện /
 * gửi thông báo để kiểm tra sự kiện chỉ phát sau khi commit.
 */
function setup(tournamentOverrides: Partial<Tournament>, initial: Entry[] = []) {
  const t = tournament({
    id: 1,
    status: TournamentStatus.Registration,
    maxParticipants: 16,
    requireApproval: false,
    ...tournamentOverrides,
  });
  let rows = [...initial];
  const events: string[] = [];

  const manager = {
    findOne: jest.fn(async (_target: unknown, opts: { where: { id: number } }) =>
      opts.where.id === t.id ? t : null,
    ),
    findBy: jest.fn(async (_target: unknown, where: { tournamentId: number }) =>
      rows.filter((e) => e.tournamentId === where.tournamentId),
    ),
    findOneBy: jest.fn(
      async (_target: unknown, where: { tournamentId: number; userId: number }) =>
        rows.find((e) => e.tournamentId === where.tournamentId && e.userId === where.userId) ??
        null,
    ),
    findOneOrFail: jest.fn(async (_target: unknown, opts: { where: { id: number } }) => {
      const found = rows.find((e) => e.id === opts.where.id);
      if (!found) throw new Error('EntityNotFound');
      return found;
    }),
    create: jest.fn((_target: unknown, data: Partial<Entry>) => Object.assign(new Entry(), data)),
    save: jest.fn(async (row: Entry) => {
      if (!row.id) {
        Object.assign(row, {
          id: nextId++,
          createdAt: new Date(),
          user: { displayName: 'Người mới', mainCharacter: null } as User,
        });
        rows.push(row);
      }
      events.push(`save:${row.id}`);
      return row;
    }),
    delete: jest.fn(async (_target: unknown, where: { id: number }) => {
      rows = rows.filter((e) => e.id !== where.id);
      events.push(`delete:${where.id}`);
    }),
  };
  const dataSource = {
    transaction: jest.fn(async (fn: (m: EntityManager) => Promise<unknown>) => {
      const result = await fn(manager as unknown as EntityManager);
      events.push('commit');
      return result;
    }),
  };
  const entriesRepo = {
    findOneBy: jest.fn(
      async (where: { id: number }) => rows.find((e) => e.id === where.id) ?? null,
    ),
  };
  const realtime = { emitToTournament: jest.fn(() => events.push('emit')) };
  const notifications = {
    entryApproved: jest.fn(async () => {
      events.push('notify');
    }),
  };

  const service = new EntriesService(
    entriesRepo as unknown as Repository<Entry>,
    {} as Repository<Tournament>,
    dataSource as unknown as DataSource,
    realtime as unknown as RealtimeGateway,
    notifications as unknown as NotificationsService,
  );
  return {
    service,
    tournament: t,
    rows: () => rows,
    events,
    realtime,
    notifications,
    manager,
    providers: [
      { provide: getRepositoryToken(Entry), useValue: entriesRepo },
      { provide: getRepositoryToken(Tournament), useValue: {} },
      { provide: DataSource, useValue: dataSource },
      { provide: RealtimeGateway, useValue: realtime },
      { provide: NotificationsService, useValue: notifications },
    ],
  };
}

describe('EntriesModule', () => {
  it('dựng được bằng NestJS DI thật (DataSource, realtime, thông báo) và gọi qua controller', async () => {
    const { providers, rows } = setup({});
    const moduleRef = await Test.createTestingModule({
      controllers: [EntriesController],
      providers: [
        EntriesService,
        ...providers,
        { provide: JwtService, useValue: new JwtService({ secret: 'test-secret' }) },
      ],
    }).compile();

    const view = await moduleRef.get(EntriesController).register(1, {}, player);

    expect(view.status).toBe('approved');
    expect(rows()).toHaveLength(1);
    await moduleRef.close();
  });
});

describe('POST /tournaments/:id/entries', () => {
  it('giải không cần duyệt: được duyệt luôn; phát entries.updated sau khi commit', async () => {
    const { service, rows, events, realtime } = setup({});
    const view = await service.register(1, player, {});

    expect(view.status).toBe('approved');
    expect(view.teamName).toBeNull();
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toMatchObject({ userId: player.id, checkedInAt: null, seed: null });
    expect(events.slice(-2)).toEqual(['commit', 'emit']);
    expect(realtime.emitToTournament).toHaveBeenCalledWith(1, RealtimeEvent.EntriesUpdated, {
      tournamentId: 1,
    });
  });

  it('giải cần duyệt: lượt mới chờ duyệt', async () => {
    const { service } = setup({ requireApproval: true });
    expect((await service.register(1, player, {})).status).toBe('pending');
  });

  it('đăng ký theo đội: lưu tên đội và thành viên', async () => {
    const { service } = setup({});
    const view = await service.register(1, player, {
      teamName: 'Rồng Xanh',
      teamMembers: ['An', 'Bình'],
    });
    expect(view.teamName).toBe('Rồng Xanh');
    expect(view.teamMembers).toEqual(['An', 'Bình']);
  });

  it('ghi thành viên mà không có tên đội → 400', async () => {
    const { service, rows } = setup({});
    await expect(service.register(1, player, { teamMembers: ['An'] })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(rows()).toHaveLength(0);
  });

  it('chỉ đăng ký được khi giải đang mở đăng ký', async () => {
    const { service, realtime } = setup({ status: TournamentStatus.CheckIn });
    await expect(service.register(1, player, {})).rejects.toBeInstanceOf(ConflictException);
    expect(realtime.emitToTournament).not.toHaveBeenCalled();
  });

  it('giải nháp của người khác → 404 như giải không tồn tại', async () => {
    const { service } = setup({ status: TournamentStatus.Draft });
    await expect(service.register(1, player, {})).rejects.toBeInstanceOf(NotFoundException);
  });

  it('không có giải → 404', async () => {
    const { service } = setup({});
    await expect(service.register(999, player, {})).rejects.toBeInstanceOf(NotFoundException);
  });

  it('đã đăng ký rồi → 409; đã bị loại → 409 kèm lý do riêng', async () => {
    const mine = entry({ userId: player.id, status: EntryStatus.Pending });
    await expect(setup({}, [mine]).service.register(1, player, {})).rejects.toThrow(
      'Bạn đã đăng ký giải này rồi',
    );
    const rejected = entry({ userId: player.id, status: EntryStatus.Rejected });
    await expect(setup({}, [rejected]).service.register(1, player, {})).rejects.toThrow(
      'Bạn đã bị ban tổ chức loại khỏi giải này',
    );
  });

  it('còn chỗ: tính cả lượt chờ duyệt, không tính lượt bị loại', async () => {
    const full = setup({ maxParticipants: 2 }, [entry(), entry({ status: EntryStatus.Pending })]);
    await expect(full.service.register(1, player, {})).rejects.toThrow('Giải đã đủ 2 người');

    const freed = setup({ maxParticipants: 2 }, [entry(), entry({ status: EntryStatus.Rejected })]);
    await expect(freed.service.register(1, player, {})).resolves.toMatchObject({
      status: 'approved',
    });
  });
});

describe('DELETE /tournaments/:id/entries/me', () => {
  it('xóa lượt đăng ký của mình rồi phát sự kiện', async () => {
    const mine = entry({ userId: player.id });
    const other = entry();
    const { service, rows, events } = setup({ status: TournamentStatus.CheckIn }, [mine, other]);

    await service.withdraw(1, player);

    expect(rows()).toEqual([other]);
    expect(events).toEqual([`delete:${mine.id}`, 'commit', 'emit']);
  });

  it('giải đã bắt đầu → 409', async () => {
    const { service, rows } = setup({ status: TournamentStatus.Ongoing }, [
      entry({ userId: player.id }),
    ]);
    await expect(service.withdraw(1, player)).rejects.toBeInstanceOf(ConflictException);
    expect(rows()).toHaveLength(1);
  });

  it('lượt đã bị loại → 409 (không hủy rồi đăng ký lại được)', async () => {
    const { service } = setup({}, [entry({ userId: player.id, status: EntryStatus.Rejected })]);
    await expect(service.withdraw(1, player)).rejects.toBeInstanceOf(ConflictException);
  });

  it('chưa đăng ký → 404', async () => {
    const { service } = setup({}, [entry()]);
    await expect(service.withdraw(1, player)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('POST /tournaments/:id/check-in', () => {
  it('lượt đã duyệt check-in được khi giải đang check-in', async () => {
    const mine = entry({ userId: player.id });
    const { service, events } = setup({ status: TournamentStatus.CheckIn }, [mine]);

    const view = await service.checkIn(1, player);

    expect(view.checkedIn).toBe(true);
    expect(mine.checkedInAt).toBeInstanceOf(Date);
    expect(events).toEqual([`save:${mine.id}`, 'commit', 'emit']);
  });

  it('giải chưa tới bước check-in → 409', async () => {
    const { service } = setup({ status: TournamentStatus.Registration }, [
      entry({ userId: player.id }),
    ]);
    await expect(service.checkIn(1, player)).rejects.toBeInstanceOf(ConflictException);
  });

  it('lượt chưa được duyệt hoặc đã bị loại → 409', async () => {
    for (const status of [EntryStatus.Pending, EntryStatus.Rejected]) {
      const { service } = setup({ status: TournamentStatus.CheckIn }, [
        entry({ userId: player.id, status }),
      ]);
      await expect(service.checkIn(1, player)).rejects.toBeInstanceOf(ConflictException);
    }
  });

  it('đã check-in rồi: trả lại như cũ, không lưu, không phát sự kiện', async () => {
    const at = new Date('2026-12-19T12:00:00Z');
    const { service, events } = setup({ status: TournamentStatus.CheckIn }, [
      entry({ userId: player.id, checkedInAt: at }),
    ]);
    const view = await service.checkIn(1, player);
    expect(view.checkedInAt).toBe(at.toISOString());
    expect(events).toEqual(['commit']);
  });
});

describe('PATCH /entries/:id', () => {
  it('chỉ ban tổ chức của giải hoặc quản trị', async () => {
    const target = entry({ status: EntryStatus.Pending });
    const { service } = setup({}, [target]);
    await expect(
      service.update(target.id, { status: EntryStatus.Approved }, player),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.update(target.id, { status: EntryStatus.Approved }, admin),
    ).resolves.toMatchObject({ status: 'approved' });
  });

  it('duyệt: phát sự kiện và báo người chơi, cả hai sau khi commit', async () => {
    const target = entry({ status: EntryStatus.Pending });
    const { service, events, notifications, tournament: t } = setup({}, [target]);

    await service.update(target.id, { status: EntryStatus.Approved }, organizer);

    expect(events).toEqual([`save:${target.id}`, 'commit', 'emit', 'notify']);
    expect(notifications.entryApproved).toHaveBeenCalledWith(target.userId, t);
  });

  it('không đổi trạng thái thì không báo "đã được duyệt"', async () => {
    const target = entry();
    const { service, notifications } = setup({}, [target]);
    await service.update(target.id, { status: EntryStatus.Approved, seed: 1 }, organizer);
    expect(notifications.entryApproved).not.toHaveBeenCalled();
  });

  it('đã duyệt đủ số người tối đa → 409', async () => {
    const target = entry({ status: EntryStatus.Pending });
    const { service } = setup({ maxParticipants: 2 }, [entry(), entry(), target]);
    await expect(
      service.update(target.id, { status: EntryStatus.Approved }, organizer),
    ).rejects.toThrow('Giải đã duyệt đủ 2 người');
  });

  it('loại: bỏ check-in và hạt giống', async () => {
    const target = entry({ checkedInAt: new Date(), seed: 3 });
    const { service } = setup({ status: TournamentStatus.CheckIn }, [target]);
    const view = await service.update(target.id, { status: EntryStatus.Rejected }, organizer);
    expect(view).toMatchObject({ status: 'rejected', checkedIn: false, seed: null });
  });

  it('check-in thay / hủy check-in: chỉ khi giải đang check-in và lượt đã duyệt', async () => {
    const target = entry();
    const { service } = setup({ status: TournamentStatus.CheckIn }, [target]);
    expect((await service.update(target.id, { checkedIn: true }, organizer)).checkedIn).toBe(true);
    expect((await service.update(target.id, { checkedIn: false }, organizer)).checkedIn).toBe(
      false,
    );

    const pending = entry({ status: EntryStatus.Pending });
    const second = setup({ status: TournamentStatus.CheckIn }, [pending]);
    await expect(second.service.update(pending.id, { checkedIn: true }, organizer)).rejects.toThrow(
      'Chỉ check-in được lượt đã duyệt',
    );

    const early = entry();
    const third = setup({ status: TournamentStatus.Registration }, [early]);
    await expect(
      third.service.update(early.id, { checkedIn: true }, organizer),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('hạt giống đang thuộc người khác thì hai người đổi chỗ', async () => {
    const a = entry({ seed: 1 });
    const b = entry({ seed: 2 });
    const c = entry();
    const { service } = setup({}, [a, b, c]);

    await service.update(b.id, { seed: 1 }, organizer);
    expect([a.seed, b.seed]).toEqual([2, 1]);

    await service.update(c.id, { seed: 1 }, organizer);
    expect([a.seed, b.seed, c.seed]).toEqual([2, null, 1]);

    await service.update(c.id, { seed: null }, organizer);
    expect(c.seed).toBeNull();
  });

  it('hạt giống quá số người tối đa → 400; lượt bị loại không có hạt giống → 409', async () => {
    const target = entry();
    const rejected = entry({ status: EntryStatus.Rejected });
    const { service } = setup({ maxParticipants: 8 }, [target, rejected]);
    await expect(service.update(target.id, { seed: 9 }, organizer)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.update(rejected.id, { seed: 1 }, organizer)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('giải đã bắt đầu → 409, danh sách đã chốt', async () => {
    const target = entry({ status: EntryStatus.Pending });
    const { service } = setup({ status: TournamentStatus.Ongoing }, [target]);
    await expect(
      service.update(target.id, { status: EntryStatus.Approved }, organizer),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('thân rỗng → 400; không có lượt đăng ký → 404', async () => {
    const { service } = setup({}, [entry()]);
    await expect(service.update(1, {}, organizer)).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.update(999, { status: EntryStatus.Approved }, organizer),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('GET /tournaments/:id/entries', () => {
  function listService(stored: Tournament) {
    return new EntriesService(
      {
        find: jest.fn(async () => [entry({ tournamentId: stored.id })]),
      } as unknown as Repository<Entry>,
      { findOneBy: jest.fn(async () => stored) } as unknown as Repository<Tournament>,
      {} as DataSource,
      {} as RealtimeGateway,
      {} as NotificationsService,
    );
  }

  it('giải nháp: khách và người ngoài nhận 404, ban tổ chức và quản trị xem được', async () => {
    const service = listService(tournament({ id: 1, status: TournamentStatus.Draft }));
    await expect(service.list(1, undefined)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.list(1, player)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.list(1, organizer)).resolves.toMatchObject({ tournamentId: 1 });
    await expect(service.list(1, admin)).resolves.toMatchObject({ tournamentId: 1 });
  });

  it('giải đã công khai: ai cũng xem được, kèm counts', async () => {
    const service = listService(tournament({ id: 1, status: TournamentStatus.Registration }));
    const res = await service.list(1, undefined);
    expect(res.counts.total).toBe(1);
  });
});
