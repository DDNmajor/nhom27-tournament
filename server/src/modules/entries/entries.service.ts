import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
// DataSource / EntityManager phải import thường: Nest dùng class làm token để inject DataSource.
import { DataSource, EntityManager, Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth-user';
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeEvent } from '../realtime/realtime-events';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { assertCanManage, assertVisibleTournament } from '../tournaments/tournament-access';
import { Tournament, TournamentStatus } from '../tournaments/tournament.entity';
import { hasStarted, TOURNAMENT_STATUS_LABEL } from '../tournaments/tournament-status';
import type { RegisterEntryDto } from './dto/register-entry.dto';
import type { UpdateEntryDto } from './dto/update-entry.dto';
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

/** Lượt còn giữ chỗ trong giải: đang chờ duyệt hoặc đã duyệt. Lượt bị loại thì nhả chỗ. */
export function holdsSlot(entry: Entry): boolean {
  return entry.status === EntryStatus.Pending || entry.status === EntryStatus.Approved;
}

const statusLabel = (status: TournamentStatus) => `"${TOURNAMENT_STATUS_LABEL[status]}"`;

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

// Owner: Lợi (đăng ký, duyệt, check-in: việc #14). Luật đầy đủ: docs/entries.md.
// Mọi thao tác ghi chạy trong một transaction có khóa hàng giải (giống API bắt đầu giải của Dũng):
// hai người đăng ký cùng lúc không vượt số người tối đa, check-in không chen vào lúc đang sinh nhánh.
// Sự kiện EntriesUpdated và thông báo chỉ gửi sau khi transaction commit.
@Injectable()
export class EntriesService {
  constructor(
    @InjectRepository(Entry) private readonly entries: Repository<Entry>,
    @InjectRepository(Tournament) private readonly tournaments: Repository<Tournament>,
    private readonly dataSource: DataSource,
    private readonly realtime: RealtimeGateway,
    private readonly notifications: NotificationsService,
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
   * POST /tournaments/:id/entries. Chỉ khi giải đang mở đăng ký và còn chỗ: số lượt chờ duyệt cộng
   * đã duyệt chưa đạt số người tối đa (lượt bị loại không giữ chỗ). Giải cần duyệt → chờ duyệt,
   * không → được duyệt luôn. Mỗi người một lượt: đã đăng ký (kể cả đã bị loại) → 409.
   */
  async register(tournamentId: number, user: AuthUser, dto: RegisterEntryDto): Promise<EntryView> {
    const teamName = dto.teamName ?? null;
    const teamMembers = dto.teamMembers ?? null;
    if (teamMembers && !teamName) {
      throw new BadRequestException('Nhập tên đội trước khi ghi thành viên');
    }

    const view = await this.dataSource.transaction(async (manager) => {
      const tournament = await this.lockTournament(manager, tournamentId);
      assertVisibleTournament(tournament, user);
      if (tournament.status !== TournamentStatus.Registration) {
        throw new ConflictException(
          `Giải không mở đăng ký. Trạng thái hiện tại: ${statusLabel(tournament.status)}`,
        );
      }

      const entries = await manager.findBy(Entry, { tournamentId });
      const existing = entries.find((e) => e.userId === user.id);
      if (existing?.status === EntryStatus.Rejected) {
        throw new ConflictException('Bạn đã bị ban tổ chức loại khỏi giải này');
      }
      if (existing) throw new ConflictException('Bạn đã đăng ký giải này rồi');
      if (entries.filter(holdsSlot).length >= tournament.maxParticipants) {
        throw new ConflictException(`Giải đã đủ ${tournament.maxParticipants} người`);
      }

      const saved = await manager.save(
        manager.create(Entry, {
          tournamentId,
          userId: user.id,
          status: tournament.requireApproval ? EntryStatus.Pending : EntryStatus.Approved,
          checkedInAt: null,
          seed: null,
          teamName,
          teamMembers,
        }),
      );
      return this.loadView(manager, saved.id);
    });
    this.emitUpdated(tournamentId);
    return view;
  }

  /**
   * DELETE /tournaments/:id/entries/me: hủy đăng ký, xóa hẳn lượt đăng ký để nhả chỗ. Chỉ trước
   * khi giải bắt đầu. Lượt đã bị loại thì không hủy được, để không đăng ký lại được.
   */
  async withdraw(tournamentId: number, user: AuthUser): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const tournament = await this.lockTournament(manager, tournamentId);
      assertVisibleTournament(tournament, user);
      const entry = await this.findOwnEntry(manager, tournamentId, user);
      if (hasStarted(tournament.status)) {
        throw new ConflictException('Giải đã bắt đầu, không hủy đăng ký được nữa');
      }
      if (entry.status === EntryStatus.Rejected) {
        throw new ConflictException('Bạn đã bị ban tổ chức loại khỏi giải nên không hủy được');
      }
      await manager.delete(Entry, { id: entry.id });
    });
    this.emitUpdated(tournamentId);
  }

  /**
   * POST /tournaments/:id/check-in: người chơi tự check-in. Chỉ khi giải đang check-in và lượt đã
   * được duyệt. Đã check-in rồi thì trả lại như cũ, không báo lỗi.
   */
  async checkIn(tournamentId: number, user: AuthUser): Promise<EntryView> {
    const { view, changed } = await this.dataSource.transaction(async (manager) => {
      const tournament = await this.lockTournament(manager, tournamentId);
      assertVisibleTournament(tournament, user);
      const entry = await this.findOwnEntry(manager, tournamentId, user);
      if (tournament.status !== TournamentStatus.CheckIn) {
        throw new ConflictException(
          `Chỉ check-in được khi giải đang check-in. Trạng thái hiện tại: ${statusLabel(tournament.status)}`,
        );
      }
      if (entry.status === EntryStatus.Pending) {
        throw new ConflictException('Lượt đăng ký của bạn chưa được duyệt nên chưa check-in được');
      }
      if (entry.status === EntryStatus.Rejected) {
        throw new ConflictException('Bạn đã bị ban tổ chức loại khỏi giải này');
      }
      const changed = entry.checkedInAt === null;
      if (changed) {
        entry.checkedInAt = new Date();
        await manager.save(entry);
      }
      return { view: await this.loadView(manager, entry.id), changed };
    });
    if (changed) this.emitUpdated(tournamentId);
    return view;
  }

  /**
   * PATCH /entries/:id (ban tổ chức của giải hoặc quản trị), chỉ trước khi giải bắt đầu:
   * - `status`: duyệt / loại / đưa về chờ duyệt. Duyệt khi đã đủ số người tối đa → 409. Rời trạng
   *   thái "đã duyệt" thì bỏ check-in; bị loại thì bỏ cả hạt giống.
   * - `checkedIn`: check-in thay hoặc hủy check-in, chỉ khi giải đang check-in và lượt đã duyệt.
   * - `seed`: 1..số người tối đa, null = bỏ. Hạt giống đang thuộc người khác thì hai người đổi chỗ.
   * Duyệt xong thì báo người chơi qua chuông thông báo.
   */
  async update(entryId: number, dto: UpdateEntryDto, user: AuthUser): Promise<EntryView> {
    if (dto.status === undefined && dto.seed === undefined && dto.checkedIn === undefined) {
      throw new BadRequestException('Gửi ít nhất một trong các khóa: status, seed, checkedIn');
    }
    const found = await this.entries.findOneBy({ id: entryId });
    if (!found) throw new NotFoundException(`Không tìm thấy lượt đăng ký #${entryId}`);

    const { view, approvedIn } = await this.dataSource.transaction(async (manager) => {
      const tournament = await this.lockTournament(manager, found.tournamentId);
      assertCanManage(tournament, user);
      // Đọc lại sau khi khóa: người chơi có thể vừa hủy đăng ký.
      const entries = await manager.findBy(Entry, { tournamentId: tournament.id });
      const entry = entries.find((e) => e.id === entryId);
      if (!entry) throw new NotFoundException(`Không tìm thấy lượt đăng ký #${entryId}`);
      if (hasStarted(tournament.status)) {
        throw new ConflictException('Giải đã bắt đầu, danh sách người chơi đã chốt');
      }

      // Giải để báo "đã được duyệt" sau khi commit; null = lần sửa này không duyệt ai.
      let approvedIn: Tournament | null = null;
      if (dto.status !== undefined && dto.status !== entry.status) {
        if (dto.status === EntryStatus.Approved) {
          const approved = entries.filter((e) => e.status === EntryStatus.Approved).length;
          if (approved >= tournament.maxParticipants) {
            throw new ConflictException(
              `Giải đã duyệt đủ ${tournament.maxParticipants} người. Loại bớt người khác hoặc tăng số người tối đa trước`,
            );
          }
          approvedIn = tournament;
        } else {
          entry.checkedInAt = null;
          if (dto.status === EntryStatus.Rejected) entry.seed = null;
        }
        entry.status = dto.status;
      }

      if (dto.checkedIn !== undefined) {
        if (tournament.status !== TournamentStatus.CheckIn) {
          throw new ConflictException(
            `Chỉ check-in được khi giải đang check-in. Trạng thái hiện tại: ${statusLabel(tournament.status)}`,
          );
        }
        if (dto.checkedIn && entry.status !== EntryStatus.Approved) {
          throw new ConflictException('Chỉ check-in được lượt đã duyệt');
        }
        entry.checkedInAt = dto.checkedIn ? (entry.checkedInAt ?? new Date()) : null;
      }

      if (dto.seed !== undefined && dto.seed !== entry.seed) {
        if (dto.seed !== null && dto.seed > tournament.maxParticipants) {
          throw new BadRequestException(`Hạt giống phải từ 1 đến ${tournament.maxParticipants}`);
        }
        if (dto.seed !== null && entry.status === EntryStatus.Rejected) {
          throw new ConflictException('Lượt đã bị loại thì không xếp hạt giống');
        }
        const holder = dto.seed === null ? undefined : entries.find((e) => e.seed === dto.seed);
        if (holder) {
          holder.seed = entry.seed;
          await manager.save(holder);
        }
        entry.seed = dto.seed;
      }

      await manager.save(entry);
      return { view: await this.loadView(manager, entry.id), approvedIn };
    });

    this.emitUpdated(found.tournamentId);
    if (approvedIn) await this.notifications.entryApproved(view.player.userId, approvedIn);
    return view;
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

  /** Đọc giải và khóa hàng đó tới hết transaction. Không có giải → 404. */
  private async lockTournament(manager: EntityManager, id: number): Promise<Tournament> {
    const tournament = await manager.findOne(Tournament, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!tournament) throw new NotFoundException(`Không tìm thấy giải #${id}`);
    return tournament;
  }

  /** Lượt đăng ký của chính người gọi trong giải; chưa đăng ký → 404. */
  private async findOwnEntry(
    manager: EntityManager,
    tournamentId: number,
    user: AuthUser,
  ): Promise<Entry> {
    const entry = await manager.findOneBy(Entry, { tournamentId, userId: user.id });
    if (!entry) throw new NotFoundException('Bạn chưa đăng ký giải này');
    return entry;
  }

  private async loadView(manager: EntityManager, entryId: number): Promise<EntryView> {
    const entry = await manager.findOneOrFail(Entry, {
      where: { id: entryId },
      relations: { user: true },
    });
    return toEntryView(entry);
  }

  /** Báo các trang đang mở giải này tải lại danh sách người chơi. Gọi sau khi transaction commit. */
  private emitUpdated(tournamentId: number): void {
    this.realtime.emitToTournament(tournamentId, RealtimeEvent.EntriesUpdated, { tournamentId });
  }
}
