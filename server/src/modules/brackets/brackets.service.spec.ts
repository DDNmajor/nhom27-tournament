import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { EntityManager, Repository } from 'typeorm';
import { Entry, EntryStatus } from '../entries/entry.entity';
import { Match, MatchStatus } from '../matches/match.entity';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { RealtimeEvent } from '../realtime/realtime-events';
import { Tournament, TournamentFormat, TournamentStatus } from '../tournaments/tournament.entity';
import type { NotificationsService } from '../notifications/notifications.service';
import { AfterCommit } from './after-commit';
import { BracketsService, toBracketMatch } from './brackets.service';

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

interface SetupOptions {
  tournament?: Partial<Tournament> | null;
  entries?: { id: number; seed: number | null }[];
  matches?: Match[];
}

/** Đủ phần của find(Entry, { where: { id: In([...]) } }) mà test cần đọc. */
type FindByIds = { where: { id?: { _value?: number[] } } };

function setupService(opts: SetupOptions = {}) {
  const tournament =
    opts.tournament === null
      ? null
      : Object.assign(new Tournament(), {
          id: 7,
          organizerId: 1,
          format: TournamentFormat.SingleElimination,
          status: TournamentStatus.CheckIn,
          bestOf: 3,
          bestOfOverrides: { final: 5 },
          name: 'Weekly #9',
          ...opts.tournament,
        });
  const rows: Match[] = [...(opts.matches ?? [])];
  let nextId = 1000;

  const foundEntries: Entry[] = (opts.entries ?? []).map((e) =>
    Object.assign(new Entry(), {
      id: e.id,
      tournamentId: 7,
      userId: 100 + e.id,
      seed: e.seed,
      status: EntryStatus.Approved,
      checkedInAt: new Date('2026-12-01'),
      createdAt: new Date('2026-12-01'),
      user: { displayName: `Người ${e.id}` },
    }),
  );

  const manager = {
    // any[]: vài test ghi đè find bằng hàm không tham số.
    find: jest.fn<Promise<Entry[]>, any[]>(async (_entity: unknown, options?: FindByIds) => {
      // find(Entry, { where: { id: In([...]) } }) lúc đẩy người thắng: chỉ trả các entry được hỏi.
      const ids = options?.where.id?._value;
      return ids ? foundEntries.filter((e) => ids.includes(e.id)) : foundEntries;
    }),
    findOne: jest.fn(async (entity: unknown, options: { where: { id: number } }) => {
      if (entity === Tournament)
        return tournament ? Object.assign(new Tournament(), tournament) : null;
      const row = rows.find((m) => m.id === options.where.id);
      return row ? Object.assign(new Match(), row) : null;
    }),
    existsBy: jest.fn(async () => rows.length > 0),
    save: jest.fn(async (_entity: unknown, list: Partial<Match>[]) => {
      const saved = list.map((m) => Object.assign(new Match(), m, { id: nextId++ }));
      rows.push(...saved);
      return saved;
    }),
    update: jest.fn(async (entity: unknown, where: { id: number }, data: object) => {
      const target = entity === Tournament ? tournament : rows.find((m) => m.id === where.id);
      Object.assign(target!, data);
    }),
  };
  const transaction = jest.fn((work: (m: EntityManager) => Promise<unknown>) =>
    work(manager as unknown as EntityManager),
  );
  const emit = jest.fn();
  // Giả lập commit: việc xếp hàng chỉ chạy khi test gọi commit().
  const queued: (() => void)[] = [];
  const commit = () => queued.splice(0).forEach((task) => task());
  const afterCommit = { run: jest.fn((_m: EntityManager, task: () => void) => queued.push(task)) };
  const notifications = { matchReady: jest.fn(async () => undefined) };

  const service = new BracketsService(
    { find: jest.fn(async () => rows) } as unknown as Repository<Match>,
    { findOneBy: jest.fn(async () => tournament) } as unknown as Repository<Tournament>,
    { transaction } as unknown as import('typeorm').DataSource,
    { emitToTournament: emit } as unknown as RealtimeGateway,
    afterCommit as unknown as AfterCommit,
    notifications as unknown as NotificationsService,
  );
  return { service, tournament, rows, manager, transaction, emit, commit, notifications };
}

const seededEntries = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: 101 + i, seed: i + 1 }));

describe('BracketsService.generate (POST /tournaments/:id/bracket)', () => {
  const rowAt = (rows: Match[], round: number, position: number) =>
    rows.find((m) => m.round === round && m.position === position)!;

  it('không có giải → 404', async () => {
    const { service } = setupService({ tournament: null });
    await expect(service.generate(7)).rejects.toThrow(NotFoundException);
  });

  it.each([
    TournamentStatus.Draft,
    TournamentStatus.Registration,
    TournamentStatus.Ongoing,
    TournamentStatus.Finished,
  ])('giải đang %s (không phải check_in) → 409, không lưu gì', async (status) => {
    const { service, manager } = setupService({
      tournament: { status },
      entries: seededEntries(4),
    });
    await expect(service.generate(7)).rejects.toThrow(ConflictException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it.each([TournamentFormat.DoubleElimination, TournamentFormat.RoundRobin])(
    'thể thức %s chưa hỗ trợ → 409',
    async (format) => {
      const { service } = setupService({ tournament: { format }, entries: seededEntries(4) });
      await expect(service.generate(7)).rejects.toThrow(ConflictException);
    },
  );

  it('giải đã có nhánh → 409', async () => {
    const { service } = setupService({ matches: [match()], entries: seededEntries(4) });
    await expect(service.generate(7)).rejects.toThrow(ConflictException);
  });

  it.each([0, 1])('%i người đã duyệt và check-in → 400, giải giữ nguyên check_in', async (n) => {
    const { service, tournament } = setupService({ entries: seededEntries(n) });
    await expect(service.generate(7)).rejects.toThrow(BadRequestException);
    expect(tournament!.status).toBe(TournamentStatus.CheckIn);
  });

  it('khóa hàng giải trước khi kiểm tra, để bấm hai lần không sinh hai nhánh', async () => {
    const { service, manager } = setupService({ entries: seededEntries(4) });
    await service.generate(7);
    expect(manager.findOne).toHaveBeenCalledWith(Tournament, {
      where: { id: 7 },
      lock: { mode: 'pessimistic_write' },
    });
    await expect(service.generate(7)).rejects.toThrow(ConflictException);
  });

  it('chỉ người đã duyệt và đã check-in mới vào nhánh, đọc Entry bằng chính manager', async () => {
    const { service, manager, rows } = setupService({
      entries: [
        { id: 101, seed: 1 },
        { id: 102, seed: 2 },
        { id: 103, seed: 3 },
        { id: 104, seed: 4 },
      ],
    });
    // Ghi đè manager.find để trả về danh sách có cả người chưa duyệt / chưa check-in.
    manager.find = jest.fn(
      async () =>
        [
          Object.assign(new Entry(), {
            id: 101,
            tournamentId: 7,
            seed: 1,
            status: EntryStatus.Approved,
            checkedInAt: new Date(),
            createdAt: new Date('2026-12-01'),
            user: { displayName: 'Người 101' },
          }),
          Object.assign(new Entry(), {
            id: 102,
            tournamentId: 7,
            seed: 2,
            status: EntryStatus.Pending,
            checkedInAt: new Date(),
            createdAt: new Date('2026-12-02'),
            user: { displayName: 'Người 102' },
          }),
          Object.assign(new Entry(), {
            id: 103,
            tournamentId: 7,
            seed: 3,
            status: EntryStatus.Approved,
            checkedInAt: null,
            createdAt: new Date('2026-12-03'),
            user: { displayName: 'Người 103' },
          }),
          Object.assign(new Entry(), {
            id: 104,
            tournamentId: 7,
            seed: 4,
            status: EntryStatus.Approved,
            checkedInAt: new Date(),
            createdAt: new Date('2026-12-04'),
            user: { displayName: 'Người 104' },
          }),
        ] as Entry[],
    );
    await service.generate(7);
    expect(manager.find).toHaveBeenCalledWith(Entry, {
      where: { tournamentId: 7 },
      relations: { user: true },
    });
    // Chỉ 101 và 104 vào nhánh; 102 chưa duyệt, 103 chưa check-in.
    const round1 = rows.filter((m) => m.round === 1);
    expect(round1).toHaveLength(1);
    expect(round1[0]).toMatchObject({ player1Id: 101, player2Id: 104 });
  });

  it('sắp xếp theo hạt giống rồi thời gian đăng ký khi manager.find trả lộn xộn', async () => {
    const { service, manager, rows } = setupService({ entries: [] });
    manager.find = jest.fn(
      async () =>
        [
          Object.assign(new Entry(), {
            id: 103,
            tournamentId: 7,
            seed: null,
            status: EntryStatus.Approved,
            checkedInAt: new Date(),
            createdAt: new Date('2026-12-01'),
            user: { displayName: 'Người 103' },
          }),
          Object.assign(new Entry(), {
            id: 102,
            tournamentId: 7,
            seed: 2,
            status: EntryStatus.Approved,
            checkedInAt: new Date(),
            createdAt: new Date('2026-12-02'),
            user: { displayName: 'Người 102' },
          }),
          Object.assign(new Entry(), {
            id: 104,
            tournamentId: 7,
            seed: null,
            status: EntryStatus.Approved,
            checkedInAt: new Date(),
            createdAt: new Date('2026-12-03'),
            user: { displayName: 'Người 104' },
          }),
          Object.assign(new Entry(), {
            id: 101,
            tournamentId: 7,
            seed: 1,
            status: EntryStatus.Approved,
            checkedInAt: new Date(),
            createdAt: new Date('2026-12-04'),
            user: { displayName: 'Người 101' },
          }),
        ] as Entry[],
    );
    await service.generate(7);
    const round1 = rows.filter((m) => m.round === 1).sort((a, b) => a.position - b.position);
    expect(round1).toHaveLength(2);
    expect(round1[0]).toMatchObject({ player1Id: 101, player2Id: 104 });
    expect(round1[1]).toMatchObject({ player1Id: 102, player2Id: 103 });
  });

  it('5 người: 7 trận, nối đúng trận kế tiếp, ghi bestOf và trạng thái từng trận', async () => {
    const { service, rows } = setupService({ entries: seededEntries(5) });
    await service.generate(7);
    expect(rows).toHaveLength(7);
    for (const m of rows.filter((r) => r.round < 3)) {
      expect(m.tournamentId).toBe(7);
      expect(m.nextMatchId).toBe(rowAt(rows, m.round + 1, Math.floor(m.position / 2)).id);
      expect(m.nextMatchSlot).toBe((m.position % 2) + 1);
      expect(m.bestOf).toBe(3);
    }
    expect(rowAt(rows, 3, 0)).toMatchObject({ bestOf: 5, nextMatchId: null, nextMatchSlot: null });
    // Bye: xong luôn, không tỉ số.
    expect(rowAt(rows, 1, 0)).toMatchObject({
      player1Id: 101,
      player2Id: null,
      winnerId: 101,
      status: MatchStatus.Completed,
    });
    expect(rowAt(rows, 1, 0).score1 ?? null).toBeNull();
    expect(rowAt(rows, 1, 1)).toMatchObject({
      player1Id: 104,
      player2Id: 105,
      status: MatchStatus.Ready,
    });
    expect(rowAt(rows, 1, 1).winnerId ?? null).toBeNull();
    expect(rowAt(rows, 2, 0)).toMatchObject({
      player1Id: 101,
      player2Id: null,
      status: MatchStatus.Pending,
    });
    // Hai người cùng được bye gặp nhau ở vòng 2 → đấu được ngay.
    expect(rowAt(rows, 2, 1)).toMatchObject({
      player1Id: 102,
      player2Id: 103,
      status: MatchStatus.Ready,
    });
  });

  it('người chưa có hạt giống, hoặc trùng hạt giống, xếp theo thứ tự danh sách đã sắp', async () => {
    const { service, rows } = setupService({
      entries: [
        { id: 101, seed: 5 },
        { id: 102, seed: 5 },
        { id: 103, seed: null },
        { id: 104, seed: null },
      ],
    });
    await service.generate(7);
    const pairs = [0, 1].map((p) => [rowAt(rows, 1, p).player1Id, rowAt(rows, 1, p).player2Id]);
    expect(pairs).toEqual([
      [101, 104],
      [102, 103],
    ]);
  });

  it('chuyển giải sang ongoing và phát BracketUpdated + TournamentUpdated sau commit', async () => {
    const { service, tournament, emit, commit } = setupService({ entries: seededEntries(2) });
    await service.generate(7);
    expect(tournament!.status).toBe(TournamentStatus.Ongoing);
    expect(emit).not.toHaveBeenCalled();
    commit();
    expect(emit.mock.calls).toEqual([
      [7, RealtimeEvent.BracketUpdated, { tournamentId: 7 }],
      [7, RealtimeEvent.TournamentUpdated, { tournamentId: 7, status: TournamentStatus.Ongoing }],
    ]);
  });
});

describe('BracketsService – thông báo đến lượt đấu', () => {
  it('bắt đầu giải: báo cho hai người của từng trận ready, chỉ sau commit', async () => {
    // 3 người: hạt giống 1 được bye, trận 2 vs 3 ready ngay.
    const { service, notifications, commit } = setupService({ entries: seededEntries(3) });
    await service.generate(7);
    expect(notifications.matchReady).not.toHaveBeenCalled();
    commit();
    expect(notifications.matchReady).toHaveBeenCalledTimes(1);
    expect(notifications.matchReady).toHaveBeenCalledWith({
      id: expect.any(Number),
      tournament: { id: 7, name: 'Weekly #9' },
      player1: { userId: 202, displayName: 'Người 102' },
      player2: { userId: 203, displayName: 'Người 103' },
    });
  });

  it('đẩy người thắng làm trận sau đủ người → báo; trận sau còn chờ → không báo', async () => {
    const ongoing = { status: TournamentStatus.Ongoing };
    const done = match({ id: 1, tournamentId: 7, status: MatchStatus.Completed, winnerId: 2 });
    const entries = [
      { id: 2, seed: 2 },
      { id: 3, seed: 3 },
    ];
    const next = (player2Id: number | null) =>
      match({
        id: 9,
        tournamentId: 7,
        round: 2,
        player1Id: null,
        player2Id,
        status: MatchStatus.Pending,
        nextMatchId: null,
        nextMatchSlot: null,
      });

    const full = setupService({ tournament: ongoing, entries, matches: [done, next(3)] });
    await full.service.advanceWinner(1);
    full.commit();
    expect(full.notifications.matchReady).toHaveBeenCalledWith({
      id: 9,
      tournament: { id: 7, name: 'Weekly #9' },
      player1: { userId: 102, displayName: 'Người 2' },
      player2: { userId: 103, displayName: 'Người 3' },
    });

    const waiting = setupService({ tournament: ongoing, entries, matches: [done, next(null)] });
    await waiting.service.advanceWinner(1);
    waiting.commit();
    expect(waiting.notifications.matchReady).not.toHaveBeenCalled();
  });
});

describe('BracketsService.advanceWinner (Hòa gọi khi trận có kết quả)', () => {
  const ongoing = { status: TournamentStatus.Ongoing };
  const done = (o: Partial<Match> = {}) =>
    match({
      id: 1,
      tournamentId: 7,
      status: MatchStatus.Completed,
      winnerId: 2,
      score1: 0,
      score2: 2,
      ...o,
    });
  const next = (o: Partial<Match> = {}) =>
    match({
      id: 9,
      tournamentId: 7,
      round: 2,
      player1Id: null,
      player1: null,
      player2Id: null,
      player2: null,
      status: MatchStatus.Pending,
      nextMatchId: null,
      nextMatchSlot: null,
      ...o,
    });

  it.each([
    [1, 'player1Id'],
    [2, 'player2Id'],
  ] as const)(
    'đưa người thắng vào ô %i của trận kế tiếp, chưa đủ người thì vẫn pending',
    async (slot, field) => {
      const { service, rows, emit, commit } = setupService({
        tournament: ongoing,
        matches: [done({ nextMatchSlot: slot }), next()],
      });
      await service.advanceWinner(1);
      expect(rows[1]).toMatchObject({ [field]: 2, status: MatchStatus.Pending });
      commit();
      expect(emit.mock.calls).toEqual([
        [7, RealtimeEvent.MatchUpdated, { matchId: 9, status: MatchStatus.Pending }],
      ]);
    },
  );

  it('trận kế tiếp đủ hai người → ready; đọc trận kế tiếp có khóa, chỉ ghi ô của mình', async () => {
    const { service, rows, manager } = setupService({
      tournament: ongoing,
      matches: [done(), next({ player2Id: 3 })],
    });
    await service.advanceWinner(1);
    expect(rows[1]).toMatchObject({ player1Id: 2, player2Id: 3, status: MatchStatus.Ready });
    expect(manager.findOne).toHaveBeenCalledWith(Match, {
      where: { id: 9 },
      lock: { mode: 'pessimistic_write' },
    });
    expect(manager.update).toHaveBeenCalledWith(
      Match,
      { id: 9 },
      { player1Id: 2, status: MatchStatus.Ready },
    );
  });

  it('gọi lại lần hai → không đổi trận kế tiếp đang chờ xác nhận', async () => {
    const { service, rows, manager } = setupService({
      tournament: ongoing,
      matches: [
        done(),
        next({ player1Id: 2, player2Id: 3, status: MatchStatus.AwaitingConfirmation }),
      ],
    });
    await service.advanceWinner(1);
    expect(rows[1].status).toBe(MatchStatus.AwaitingConfirmation);
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('ô của trận kế tiếp đã có người khác → 409', async () => {
    const { service } = setupService({
      tournament: ongoing,
      matches: [done(), next({ player1Id: 5 })],
    });
    await expect(service.advanceWinner(1)).rejects.toThrow(ConflictException);
  });

  it('chung kết xong → giải finished, phát TournamentUpdated sau commit', async () => {
    const { service, tournament, emit, commit } = setupService({
      tournament: ongoing,
      matches: [done({ nextMatchId: null, nextMatchSlot: null })],
    });
    await service.advanceWinner(1);
    expect(tournament!.status).toBe(TournamentStatus.Finished);
    expect(emit).not.toHaveBeenCalled();
    commit();
    expect(emit.mock.calls).toEqual([
      [7, RealtimeEvent.TournamentUpdated, { tournamentId: 7, status: TournamentStatus.Finished }],
    ]);
  });

  it('trận vòng bảng (có groupNo) xong thì không kết thúc giải', async () => {
    const { service, tournament } = setupService({
      tournament: ongoing,
      matches: [done({ groupNo: 1, nextMatchId: null, nextMatchSlot: null })],
    });
    await service.advanceWinner(1);
    expect(tournament!.status).toBe(TournamentStatus.Ongoing);
  });

  it('không có trận → 404', async () => {
    await expect(setupService({ tournament: ongoing }).service.advanceWinner(1)).rejects.toThrow(
      NotFoundException,
    );
  });

  it.each([{ status: MatchStatus.Ready }, { winnerId: null }])(
    'trận chưa có kết quả %j → 409',
    async (o) => {
      const { service } = setupService({ tournament: ongoing, matches: [done(o), next()] });
      await expect(service.advanceWinner(1)).rejects.toThrow(ConflictException);
    },
  );

  it('truyền EntityManager thì dùng transaction của người gọi, không thì tự mở', async () => {
    const a = setupService({ tournament: ongoing, matches: [done(), next()] });
    await a.service.advanceWinner(1, a.manager as unknown as EntityManager);
    expect(a.transaction).not.toHaveBeenCalled();
    const b = setupService({ tournament: ongoing, matches: [done(), next()] });
    await b.service.advanceWinner(1);
    expect(b.transaction).toHaveBeenCalledTimes(1);
  });

  it('có trận kế tiếp: chỉ phát MatchUpdated sau khi transaction commit', async () => {
    const { service, emit, commit } = setupService({
      tournament: ongoing,
      matches: [done(), next()],
    });
    await service.advanceWinner(1);
    expect(emit).not.toHaveBeenCalled();
    commit();
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith(7, RealtimeEvent.MatchUpdated, {
      matchId: 9,
      status: MatchStatus.Pending,
    });
  });

  it('chung kết xong: đọc giải có khóa pessimistic_write', async () => {
    const { service, manager } = setupService({
      tournament: ongoing,
      matches: [done({ nextMatchId: null, nextMatchSlot: null })],
    });
    await service.advanceWinner(1);
    expect(manager.findOne).toHaveBeenCalledWith(Tournament, {
      where: { id: 7 },
      lock: { mode: 'pessimistic_write' },
    });
  });

  it('giải đã finished, gọi lại advanceWinner chung kết: không update, không phát', async () => {
    const { service, tournament, manager, emit, commit } = setupService({
      tournament: { status: TournamentStatus.Finished },
      matches: [done({ nextMatchId: null, nextMatchSlot: null })],
    });
    await service.advanceWinner(1);
    expect(manager.update).not.toHaveBeenCalled();
    expect(tournament!.status).toBe(TournamentStatus.Finished);
    commit();
    expect(emit).not.toHaveBeenCalled();
  });
});
