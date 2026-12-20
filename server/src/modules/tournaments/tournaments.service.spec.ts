import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth-user';
import type { NotificationsService } from '../notifications/notifications.service';
import type { RealtimeGateway } from '../realtime/realtime.gateway';
import { UserRole } from '../users/user.entity';
import type { CreateTournamentDto } from './dto/create-tournament.dto';
import type { UpdateTournamentDto } from './dto/update-tournament.dto';
import { Tournament, TournamentFormat, TournamentStatus } from './tournament.entity';
import { escapeLike, TournamentsService } from './tournaments.service';

describe('escapeLike', () => {
  it('thoát %, _ và \\ để tìm đúng nguyên văn', () => {
    expect(escapeLike('100%')).toBe('100\\%');
    expect(escapeLike('a_b')).toBe('a\\_b');
    expect(escapeLike('C:\\')).toBe('C:\\\\');
  });

  it('chữ thường giữ nguyên', () => {
    expect(escapeLike('Weekly #3 · Đang đấu')).toBe('Weekly #3 · Đang đấu');
  });
});

const ORGANIZER: AuthUser = { id: 2, role: UserRole.Player, displayName: 'Ban tổ chức' };
const PLAYER: AuthUser = { id: 3, role: UserRole.Player, displayName: 'Akira' };
const ADMIN: AuthUser = { id: 1, role: UserRole.Admin, displayName: 'Quản trị' };

function tournament(overrides: Partial<Tournament> = {}): Tournament {
  return {
    id: 7,
    name: 'Weekly #9',
    game: 'Tekken 8',
    description: null,
    rules: null,
    format: TournamentFormat.SingleElimination,
    status: TournamentStatus.Draft,
    maxParticipants: 16,
    requireApproval: false,
    bestOf: 3,
    bestOfOverrides: null,
    coverUrl: null,
    registrationEndsAt: null,
    checkInStartsAt: null,
    startsAt: null,
    organizerId: ORGANIZER.id,
    ...overrides,
  } as Tournament;
}

/** Service với repository giả giữ đúng một giải và gateway giả ghi lại sự kiện đã phát. */
function setup(stored: Tournament | null = tournament(), approvedEntries = 0) {
  const findOneBy = jest.fn(async ({ id }: { id: number }) =>
    stored && stored.id === id ? { ...stored } : null,
  );
  const save = jest.fn(async (data: Tournament) => ({ ...data, id: data.id ?? 99 }));
  const count = jest.fn(async () => approvedEntries);
  // Transaction giả: cùng dữ liệu và cùng hàm save / count với repository để test kiểm tra một chỗ.
  const txManager = {
    findOne: jest.fn(async (_target: unknown, opts: { where: { id: number } }) =>
      findOneBy(opts.where),
    ),
    save,
    count,
  };
  const repo = {
    manager: { count, transaction: jest.fn(async (fn: (m: unknown) => unknown) => fn(txManager)) },
    findOneBy,
    create: jest.fn((data: Partial<Tournament>) => ({ ...data }) as Tournament),
    save,
    delete: jest.fn(async () => ({ affected: 1 })),
  };
  const realtime = { emitToTournament: jest.fn() };
  const notifications = { checkInOpened: jest.fn(async () => undefined) };
  const service = new TournamentsService(
    repo as unknown as Repository<Tournament>,
    realtime as unknown as RealtimeGateway,
    notifications as unknown as NotificationsService,
  );
  return { service, repo, realtime, notifications, txManager };
}

/** DTO giống sau ValidationPipe: khóa không gửi vẫn có mặt với giá trị undefined. */
const dto = (body: Partial<UpdateTournamentDto>) =>
  ({
    name: undefined,
    game: undefined,
    format: undefined,
    bestOf: undefined,
    bestOfOverrides: undefined,
    maxParticipants: undefined,
    ...body,
  }) as UpdateTournamentDto;

describe('TournamentsService.findVisible', () => {
  it('giải công khai: ai cũng xem được, kể cả chưa đăng nhập', async () => {
    const { service } = setup(tournament({ status: TournamentStatus.Registration }));
    await expect(service.findVisible(7, undefined)).resolves.toMatchObject({ id: 7 });
  });

  it('giải nháp: người ngoài nhận 404 như giải không tồn tại', async () => {
    const { service } = setup();
    for (const viewer of [undefined, PLAYER]) {
      await expect(service.findVisible(7, viewer)).rejects.toThrow(
        new NotFoundException('Không tìm thấy giải #7'),
      );
    }
  });

  it('giải nháp: ban tổ chức của giải và quản trị vẫn xem được', async () => {
    const { service } = setup();
    await expect(service.findVisible(7, ORGANIZER)).resolves.toMatchObject({ id: 7 });
    await expect(service.findVisible(7, ADMIN)).resolves.toMatchObject({ id: 7 });
  });

  it('không có giải → 404', async () => {
    const { service } = setup(null);
    await expect(service.findVisible(7, ADMIN)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('TournamentsService.create', () => {
  const input = { name: 'Weekly #9', game: 'Tekken 8' } as CreateTournamentDto;

  it('đổi ngày giờ sang Date, gán ban tổ chức, bỏ khóa không gửi', async () => {
    const { service, repo } = setup();
    await service.create(
      { ...input, description: undefined, startsAt: '2026-12-19T13:00:00.000Z' },
      ORGANIZER,
    );
    const created = repo.create.mock.calls[0][0];
    expect(created).toEqual({
      name: 'Weekly #9',
      game: 'Tekken 8',
      startsAt: new Date('2026-12-19T13:00:00.000Z'),
      bestOfOverrides: null,
      organizerId: ORGANIZER.id,
    });
  });

  it('mốc thời gian sai thứ tự → 400, không lưu', async () => {
    const { service, repo } = setup();
    await expect(
      service.create(
        {
          ...input,
          checkInStartsAt: '2026-12-19T12:30:00.000Z',
          startsAt: '2026-12-19T12:00:00.000Z',
        },
        ORGANIZER,
      ),
    ).rejects.toThrow(new BadRequestException('Giờ bắt đầu phải sau giờ mở check-in'));
    expect(repo.save).not.toHaveBeenCalled();
  });
});

describe('TournamentsService.update', () => {
  it('chỉ đổi khóa đã gửi, lưu rồi phát tournament.updated', async () => {
    const { service, repo, realtime } = setup();
    const saved = await service.update(7, dto({ name: 'Weekly #10', coverUrl: null }));

    expect(saved).toMatchObject({ id: 7, name: 'Weekly #10', game: 'Tekken 8', bestOf: 3 });
    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(realtime.emitToTournament).toHaveBeenCalledWith(7, 'tournament.updated', {
      tournamentId: 7,
      status: TournamentStatus.Draft,
    });
  });

  it('ngày giờ gửi lên được lưu dạng Date; null xóa trống', async () => {
    const { service } = setup(
      tournament({ registrationEndsAt: new Date('2026-12-19T12:00:00.000Z') }),
    );
    const saved = await service.update(
      7,
      dto({ registrationEndsAt: null, startsAt: '2026-12-19T13:00:00.000Z' }),
    );
    expect(saved.registrationEndsAt).toBeNull();
    expect(saved.startsAt).toEqual(new Date('2026-12-19T13:00:00.000Z'));
  });

  it('đổi thể thức mà không gửi số ván riêng: bỏ số ván riêng của thể thức cũ', async () => {
    const { service } = setup(tournament({ bestOfOverrides: { final: 5 } }));
    const saved = await service.update(7, dto({ format: TournamentFormat.DoubleElimination }));
    expect(saved).toMatchObject({
      format: TournamentFormat.DoubleElimination,
      bestOfOverrides: null,
    });
  });

  it('không đổi thể thức: số ván riêng cũ giữ nguyên', async () => {
    const { service } = setup(tournament({ bestOfOverrides: { final: 5 } }));
    const saved = await service.update(7, dto({ name: 'Weekly #10' }));
    expect(saved.bestOfOverrides).toEqual({ final: 5 });
  });

  it('số ván riêng gửi lên được kiểm tra theo thể thức mới', async () => {
    const { service, repo } = setup();
    const saved = await service.update(
      7,
      dto({ format: TournamentFormat.DoubleElimination, bestOfOverrides: { grandFinal: 5 } }),
    );
    expect(saved.bestOfOverrides).toEqual({ grandFinal: 5 });

    repo.save.mockClear();
    await expect(
      service.update(
        7,
        dto({ format: TournamentFormat.RoundRobin, bestOfOverrides: { final: 5 } }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('mốc thời gian sai thứ tự khi ghép với mốc đã lưu → 400, không phát sự kiện', async () => {
    const { service, realtime } = setup(
      tournament({ checkInStartsAt: new Date('2026-12-19T12:30:00.000Z') }),
    );
    await expect(service.update(7, dto({ startsAt: '2026-12-19T12:00:00.000Z' }))).rejects.toThrow(
      new BadRequestException('Giờ bắt đầu phải sau giờ mở check-in'),
    );
    expect(realtime.emitToTournament).not.toHaveBeenCalled();
  });

  it('giải đã bắt đầu: đổi thể thức, số ván, số người tối đa → 409, không lưu', async () => {
    const { service, repo } = setup(tournament({ status: TournamentStatus.Ongoing }));
    await expect(
      service.update(7, dto({ format: TournamentFormat.RoundRobin, maxParticipants: 8 })),
    ).rejects.toThrow(
      new ConflictException('Giải đã bắt đầu nên không đổi được thể thức, số người tối đa'),
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('giải đã bắt đầu: gửi lại đúng giá trị cũ (như form) mà chỉ đổi tên thì vẫn được', async () => {
    const { service } = setup(
      tournament({
        status: TournamentStatus.Finished,
        bestOfOverrides: { semiFinal: 3, final: 5 },
      }),
    );
    const saved = await service.update(
      7,
      dto({
        name: 'Weekly #9 (đã sửa)',
        format: TournamentFormat.SingleElimination,
        bestOf: 3,
        bestOfOverrides: { final: 5, semiFinal: 3 },
        maxParticipants: 16,
      }),
    );
    expect(saved.name).toBe('Weekly #9 (đã sửa)');
  });
});

describe('TournamentsService.update – số người tối đa', () => {
  it('đọc giải có khóa hàng trong transaction (đăng ký / duyệt cũng khóa hàng này)', async () => {
    const { service, repo, txManager } = setup(tournament(), 4);
    await service.update(7, dto({ maxParticipants: 8 }));
    expect(repo.manager.transaction).toHaveBeenCalledTimes(1);
    expect(txManager.findOne).toHaveBeenCalledWith(Tournament, {
      where: { id: 7 },
      lock: { mode: 'pessimistic_write' },
    });
  });

  it('hạ xuống dưới số người đã duyệt → 409, không lưu', async () => {
    const { service, repo } = setup(tournament(), 10);
    await expect(service.update(7, dto({ maxParticipants: 8 }))).rejects.toThrow(
      new ConflictException('Giải đã duyệt 10 người, không hạ số người tối đa xuống 8 được'),
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('hạ xuống nhưng vẫn ≥ số người đã duyệt → lưu', async () => {
    const { service } = setup(tournament(), 8);
    const saved = await service.update(7, dto({ maxParticipants: 8 }));
    expect(saved.maxParticipants).toBe(8);
  });

  it('tăng hoặc giữ nguyên: không cần đếm người', async () => {
    const { service, repo } = setup(tournament(), 99);
    await service.update(7, dto({ maxParticipants: 32 }));
    expect(repo.manager.count).not.toHaveBeenCalled();
  });
});

describe('TournamentsService.changeStatus', () => {
  it('đúng bước: lưu trạng thái mới và phát tournament.updated kèm trạng thái đó', async () => {
    const { service, realtime } = setup();
    const saved = await service.changeStatus(7, TournamentStatus.Registration);
    expect(saved.status).toBe(TournamentStatus.Registration);
    expect(realtime.emitToTournament).toHaveBeenCalledWith(7, 'tournament.updated', {
      tournamentId: 7,
      status: TournamentStatus.Registration,
    });
  });

  it('chỉ khi mở check-in mới gửi thông báo cho người đã được duyệt', async () => {
    const opening = setup();
    await opening.service.changeStatus(7, TournamentStatus.Registration);
    expect(opening.notifications.checkInOpened).not.toHaveBeenCalled();

    const { service, notifications } = setup(tournament({ status: TournamentStatus.Registration }));
    await service.changeStatus(7, TournamentStatus.CheckIn);
    expect(notifications.checkInOpened).toHaveBeenCalledWith(expect.objectContaining({ id: 7 }));
  });

  it('sai bước → 409, không lưu, không phát sự kiện', async () => {
    const cases: [TournamentStatus, TournamentStatus][] = [
      [TournamentStatus.CheckIn, TournamentStatus.Ongoing],
      [TournamentStatus.Draft, TournamentStatus.CheckIn],
      [TournamentStatus.Finished, TournamentStatus.Registration],
    ];
    for (const [from, to] of cases) {
      const { service, repo, realtime } = setup(tournament({ status: from }));
      await expect(service.changeStatus(7, to)).rejects.toBeInstanceOf(ConflictException);
      expect(repo.save).not.toHaveBeenCalled();
      expect(realtime.emitToTournament).not.toHaveBeenCalled();
    }
  });
});

describe('TournamentsService.remove', () => {
  it('bản nháp: xóa', async () => {
    const { service, repo } = setup();
    await service.remove(7);
    expect(repo.delete).toHaveBeenCalledWith({ id: 7 });
  });

  it('đã mở đăng ký → 409, không xóa', async () => {
    const { service, repo } = setup(tournament({ status: TournamentStatus.Registration }));
    await expect(service.remove(7)).rejects.toThrow(
      new ConflictException(
        'Chỉ xóa được giải còn là bản nháp. Trạng thái hiện tại: "Đang đăng ký"',
      ),
    );
    expect(repo.delete).not.toHaveBeenCalled();
  });
});
