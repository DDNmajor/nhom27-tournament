import type { Repository } from 'typeorm';
import { Tournament, TournamentFormat, TournamentStatus } from '../tournaments/tournament.entity';
import type { User } from '../users/user.entity';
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
