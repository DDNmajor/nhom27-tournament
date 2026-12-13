import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth-user';
import { assertVisibleTournament } from '../tournaments/tournament-access';
import { Tournament } from '../tournaments/tournament.entity';
import { Entry, EntryStatus } from './entry.entity';
import type {
  EntryCounts,
  EntryListResponse,
  EntryView,
  MyEntry,
  MyOrganizedTournament,
  MyTournamentsResponse,
} from './entry.types';

const iso = (date: Date | null) => date?.toISOString() ?? null;

/** Chuyển một Entry (đã nạp user) sang dạng trả về client. */
export function toEntryView(entry: Entry): EntryView {
  return {
    id: entry.id,
    tournamentId: entry.tournamentId,
    status: entry.status,
    checkedIn: entry.checkedInAt !== null,
    checkedInAt: entry.checkedInAt?.toISOString() ?? null,
    seed: entry.seed,
    teamName: entry.teamName,
    teamMembers: entry.teamMembers,
    createdAt: entry.createdAt.toISOString(),
    player: {
      userId: entry.userId,
      displayName: entry.user.displayName,
      mainCharacter: entry.user.mainCharacter,
    },
  };
}

/** Hạt giống trước (1, 2, 3…), người chưa có hạt giống xếp sau; cùng hạng thì ai đăng ký trước đứng trước. */
export function compareEntries(a: Entry, b: Entry): number {
  if (a.seed !== b.seed) {
    if (a.seed === null) return 1;
    if (b.seed === null) return -1;
    return a.seed - b.seed;
  }
  return a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id;
}

/** Được vào nhánh khi bắt đầu giải: đã duyệt và đã check-in. */
export function isEligibleForBracket(entry: Entry): boolean {
  return entry.status === EntryStatus.Approved && entry.checkedInAt !== null;
}

export function countEntries(entries: Entry[]): EntryCounts {
  return {
    total: entries.length,
    pending: entries.filter((e) => e.status === EntryStatus.Pending).length,
    approved: entries.filter((e) => e.status === EntryStatus.Approved).length,
    rejected: entries.filter((e) => e.status === EntryStatus.Rejected).length,
    checkedIn: entries.filter(isEligibleForBracket).length,
  };
}

/** Một lượt đăng ký của chính mình (đã nạp tournament) → một dòng ở mục "Giải đã đăng ký". */
export function toMyEntry(entry: Entry): MyEntry {
  const { tournament } = entry;
  return {
    tournamentId: tournament.id,
    name: tournament.name,
    game: tournament.game,
    format: tournament.format,
    status: tournament.status,
    startsAt: iso(tournament.startsAt),
    checkInStartsAt: iso(tournament.checkInStartsAt),
    entryId: entry.id,
    entryStatus: entry.status,
    checkedIn: entry.checkedInAt !== null,
    teamName: entry.teamName,
  };
}

/** Một giải mình tổ chức → một dòng ở mục "Giải tôi tổ chức". */
export function toMyOrganizedTournament(tournament: Tournament): MyOrganizedTournament {
  return {
    tournamentId: tournament.id,
    name: tournament.name,
    game: tournament.game,
    format: tournament.format,
    status: tournament.status,
    startsAt: iso(tournament.startsAt),
  };
}

// Owner: Lợi (đăng ký, duyệt, check-in: việc #14).
// Phần đọc đã xong để Khánh làm tab Người chơi và Dũng lấy người vào nhánh ngay.
// TODO(Lợi): register(tournamentId, user, dto) – chỉ khi giải đang 'registration', còn chỗ,
//   chưa đăng ký (trùng → 409); requireApproval ? Pending : Approved.
// TODO(Lợi): withdraw(tournamentId, user) – chỉ trước khi giải bắt đầu.
// TODO(Lợi): checkIn(tournamentId, user) – chỉ khi giải đang 'check_in' và lượt đã duyệt.
// TODO(Lợi): update(entryId, dto) cho ban tổ chức – {status?, seed?, checkedIn?}.
// Ghi xong thì phát RealtimeEvent.EntriesUpdated (xem docs/realtime.md).
@Injectable()
export class EntriesService {
  constructor(
    @InjectRepository(Entry) private readonly entries: Repository<Entry>,
    @InjectRepository(Tournament) private readonly tournaments: Repository<Tournament>,
  ) {}

  /** GET /tournaments/:id/entries */
  async list(tournamentId: number, viewer?: AuthUser): Promise<EntryListResponse> {
    const tournament = await this.tournaments.findOneBy({ id: tournamentId });
    if (!tournament) throw new NotFoundException(`Không tìm thấy giải #${tournamentId}`);
    assertVisibleTournament(tournament, viewer);

    const entries = await this.findByTournament(tournamentId);
    return {
      tournamentId,
      maxParticipants: tournament.maxParticipants,
      counts: countEntries(entries),
      items: entries.map(toEntryView),
    };
  }

  /**
   * GET /me/tournaments: dữ liệu trang "Giải của tôi", chỉ của chính người đang đăng nhập. Khác hồ
   * sơ công khai (UsersService.getPublicProfile): giữ cả lượt bị loại và giải nháp mình tổ chức.
   */
  async findMine(userId: number): Promise<MyTournamentsResponse> {
    const [entries, organized] = await Promise.all([
      this.entries.find({
        where: { userId },
        relations: { tournament: true },
        order: { createdAt: 'DESC', id: 'DESC' },
      }),
      this.tournaments.find({
        where: { organizerId: userId },
        order: { createdAt: 'DESC', id: 'DESC' },
      }),
    ]);
    return {
      entries: entries.map(toMyEntry),
      organized: organized.map(toMyOrganizedTournament),
    };
  }

  /**
   * Người sẽ vào nhánh khi bắt đầu giải (đã duyệt + đã check-in), đã sắp theo hạt giống.
   * Dũng dùng hàm này ở việc #15 (POST /tournaments/:id/bracket).
   */
  async findEligibleForBracket(tournamentId: number): Promise<Entry[]> {
    const entries = await this.findByTournament(tournamentId);
    return entries.filter(isEligibleForBracket);
  }

  private async findByTournament(tournamentId: number): Promise<Entry[]> {
    const entries = await this.entries.find({ where: { tournamentId }, relations: { user: true } });
    return entries.sort(compareEntries);
  }
}
