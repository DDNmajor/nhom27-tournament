import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
// EntityManager import thường cho thống nhất với các service khác (Nest dùng class làm token).
import { Brackets, EntityManager, Repository } from 'typeorm';
import { Paginated } from '../../common/pagination.dto';
import type { AuthUser } from '../auth/auth-user';
import { Entry, EntryStatus } from '../entries/entry.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeEvent } from '../realtime/realtime-events';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import type { TournamentQueryDto } from './dto/tournament-query.dto';
import type { UpdateTournamentDto } from './dto/update-tournament.dto';
import { type BestOfOverrides, compactOverrides, invalidOverrideKeys } from './best-of';
import { assertVisibleTournament } from './tournament-access';
import { Tournament, TournamentFormat, TournamentStatus } from './tournament.entity';
import { hasStarted, statusChangeError, TOURNAMENT_STATUS_LABEL } from './tournament-status';

/** Thoát ký tự đặc biệt của LIKE (`%`, `_`, `\`) để từ khóa được tìm đúng nguyên văn. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** Không đổi được sau khi đã sinh nhánh (giải đang đấu hoặc đã kết thúc). */
const LOCKED_AFTER_START = {
  format: 'thể thức',
  bestOf: 'số ván mỗi trận',
  bestOfOverrides: 'số ván vòng đặc biệt',
  maxParticipants: 'số người tối đa',
} as const;

const DATE_KEYS = ['registrationEndsAt', 'checkInStartsAt', 'startsAt'];

// Owner: Lợi. Đây là module mẫu: các module khác làm theo cùng cấu trúc
// entity → dto → service (nghiệp vụ) → controller (chỉ nhận/trả HTTP).
@Injectable()
export class TournamentsService {
  constructor(
    @InjectRepository(Tournament) private readonly repo: Repository<Tournament>,
    private readonly realtime: RealtimeGateway,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * GET /tournaments: danh sách công khai, giải tạo sau đứng trước. Luôn ẩn giải nháp. Lọc thêm theo
   * q (tên giải hoặc tên game), game (đúng tên), status, format; khóa nào trống thì bỏ qua.
   */
  async findAll(query: TournamentQueryDto): Promise<Paginated<Tournament>> {
    const { page, limit, q, game, status, format } = query;
    const qb = this.repo
      .createQueryBuilder('t')
      .where('t.status != :draft', { draft: TournamentStatus.Draft })
      .orderBy('t.createdAt', 'DESC')
      .addOrderBy('t.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (status) qb.andWhere('t.status = :status', { status });
    if (format) qb.andWhere('t.format = :format', { format });
    if (game) qb.andWhere('t.game = :game', { game });
    if (q) {
      const pattern = `%${escapeLike(q)}%`;
      qb.andWhere(
        new Brackets((where) => {
          where.where('t.name LIKE :q', { q: pattern }).orWhere('t.game LIKE :q');
        }),
      );
    }

    const [items, total] = await qb.getManyAndCount();
    return { items, total, page, limit };
  }

  /** Lấy giải theo id, không kiểm tra ai đang xem. API công khai dùng findVisible. */
  async findOne(id: number): Promise<Tournament> {
    const tournament = await this.repo.findOneBy({ id });
    if (!tournament) throw new NotFoundException(`Không tìm thấy giải #${id}`);
    return tournament;
  }

  /**
   * GET /tournaments/:id. Giải nháp chỉ ban tổ chức của giải (hoặc quản trị) xem được; người khác
   * nhận 404 giống giải không tồn tại, để không lộ là có giải nháp đó.
   */
  async findVisible(id: number, viewer: AuthUser | undefined): Promise<Tournament> {
    const tournament = await this.findOne(id);
    assertVisibleTournament(tournament, viewer);
    return tournament;
  }

  async create(dto: CreateTournamentDto, organizer: AuthUser): Promise<Tournament> {
    const format = dto.format ?? TournamentFormat.SingleElimination;
    const tournament = this.repo.create({
      ...sentFields(dto),
      bestOfOverrides: normalizeOverrides(format, dto.bestOfOverrides),
      organizerId: organizer.id,
    });
    assertTimeline(tournament);
    return this.repo.save(tournament);
  }

  /**
   * PATCH /tournaments/:id: gửi khóa nào đổi khóa đó.
   * - Đổi thể thức mà không gửi bestOfOverrides: bỏ số ván riêng cũ, vì mỗi thể thức có vòng đặc biệt
   *   khác nhau. Có gửi thì kiểm tra theo thể thức mới.
   * - Giải đã bắt đầu: không đổi được thể thức, số ván, số người tối đa (409). Gửi lại đúng giá trị
   *   cũ thì vẫn được, vì form sửa giải gửi đủ mọi ô.
   * - Không hạ số người tối đa xuống dưới số người đã duyệt (409).
   * Chạy trong transaction có khóa hàng giải, giống đăng ký / duyệt (EntriesService): đếm người đã
   * duyệt rồi lưu số người tối đa mới không bị một lượt đăng ký hay duyệt chen vào giữa.
   */
  async update(id: number, dto: UpdateTournamentDto): Promise<Tournament> {
    const saved = await this.repo.manager.transaction(async (manager) => {
      const tournament = await manager.findOne(Tournament, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!tournament) throw new NotFoundException(`Không tìm thấy giải #${id}`);
      return this.applyUpdate(manager, tournament, dto);
    });
    this.emitUpdated(saved);
    return saved;
  }

  private async applyUpdate(
    manager: EntityManager,
    tournament: Tournament,
    dto: UpdateTournamentDto,
  ): Promise<Tournament> {
    const changes = sentFields(dto);
    const format = changes.format ?? tournament.format;
    if (dto.bestOfOverrides !== undefined) {
      changes.bestOfOverrides = normalizeOverrides(format, dto.bestOfOverrides);
    } else if (format !== tournament.format) {
      changes.bestOfOverrides = null;
    }

    if (hasStarted(tournament.status)) {
      const locked = Object.entries(LOCKED_AFTER_START)
        .filter(([key]) => {
          const field = key as keyof typeof LOCKED_AFTER_START;
          return field in changes && !sameValue(changes[field], tournament[field]);
        })
        .map(([, label]) => label);
      if (locked.length > 0) {
        throw new ConflictException(`Giải đã bắt đầu nên không đổi được ${locked.join(', ')}`);
      }
    }

    // Không hạ số người tối đa xuống dưới số người đã được duyệt.
    if (
      changes.maxParticipants !== undefined &&
      changes.maxParticipants < tournament.maxParticipants
    ) {
      const approved = await manager.count(Entry, {
        where: { tournamentId: tournament.id, status: EntryStatus.Approved },
      });
      if (changes.maxParticipants < approved) {
        throw new ConflictException(
          `Giải đã duyệt ${approved} người, không hạ số người tối đa xuống ${changes.maxParticipants} được`,
        );
      }
    }

    assertTimeline({ ...tournament, ...changes });
    return manager.save(Object.assign(tournament, changes));
  }

  /**
   * PATCH /tournaments/:id/status: nháp → đăng ký → check-in, đang đấu → kết thúc. Chỉ đi tới.
   * Check-in → đang đấu không đổi ở đây (API sinh nhánh của Dũng làm). Sai bước → 409 kèm lý do.
   */
  async changeStatus(id: number, status: TournamentStatus): Promise<Tournament> {
    const tournament = await this.findOne(id);
    const error = statusChangeError(tournament.status, status);
    if (error) throw new ConflictException(error);

    tournament.status = status;
    const saved = await this.repo.save(tournament);
    this.emitUpdated(saved);
    if (status === TournamentStatus.CheckIn) await this.notifications.checkInOpened(saved);
    return saved;
  }

  /** DELETE /tournaments/:id: chỉ xóa được bản nháp (chưa mở đăng ký nên chưa có ai tham gia). */
  async remove(id: number): Promise<void> {
    const tournament = await this.findOne(id);
    if (tournament.status !== TournamentStatus.Draft) {
      const status = TOURNAMENT_STATUS_LABEL[tournament.status];
      throw new ConflictException(
        `Chỉ xóa được giải còn là bản nháp. Trạng thái hiện tại: "${status}"`,
      );
    }
    await this.repo.delete({ id });
  }

  /** Báo các trang đang mở giải này tải lại (docs/realtime.md). Gọi sau khi đã lưu xong. */
  private emitUpdated(tournament: Tournament): void {
    this.realtime.emitToTournament(tournament.id, RealtimeEvent.TournamentUpdated, {
      tournamentId: tournament.id,
      status: tournament.status,
    });
  }
}

/**
 * Kiểm tra số ván riêng có hợp với thể thức không (ví dụ vòng bảng không có chung kết).
 * Object rỗng coi như không chỉnh riêng → null. Gọi cả lúc tạo và lúc sửa giải.
 */
export function normalizeOverrides(
  format: TournamentFormat,
  overrides: BestOfOverrides | null | undefined,
): BestOfOverrides | null {
  const invalid = invalidOverrideKeys(format, overrides);
  if (invalid.length > 0) {
    throw new BadRequestException(
      `Thể thức ${format} không chỉnh riêng được số ván cho: ${invalid.join(', ')}`,
    );
  }
  return compactOverrides(overrides);
}

/**
 * Các khóa đã gửi trong DTO, đổi sang dạng lưu: bỏ khóa không gửi (DTO có sẵn mọi thuộc tính, giá
 * trị undefined), giữ null (để trống), chuỗi ngày giờ → Date. bestOfOverrides xử lý riêng.
 */
function sentFields(dto: Partial<CreateTournamentDto>): Partial<Tournament> {
  const fields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(dto)) {
    if (value === undefined || key === 'bestOfOverrides') continue;
    fields[key] = DATE_KEYS.includes(key) && value !== null ? new Date(value as string) : value;
  }
  return fields as Partial<Tournament>;
}

/** Giống form: hết hạn đăng ký ≤ mở check-in ≤ bắt đầu. Mốc nào để trống thì bỏ qua. */
export function assertTimeline(
  tournament: Pick<Tournament, 'registrationEndsAt' | 'checkInStartsAt' | 'startsAt'>,
): void {
  const time = (date: Date | null | undefined) => (date ? date.getTime() : null);
  const registrationEnds = time(tournament.registrationEndsAt);
  const checkIn = time(tournament.checkInStartsAt);
  const start = time(tournament.startsAt);
  if (registrationEnds !== null && checkIn !== null && checkIn < registrationEnds) {
    throw new BadRequestException('Check-in phải mở sau khi hết hạn đăng ký');
  }
  if (start !== null && checkIn !== null && start < checkIn) {
    throw new BadRequestException('Giờ bắt đầu phải sau giờ mở check-in');
  }
  if (start !== null && registrationEnds !== null && start < registrationEnds) {
    throw new BadRequestException('Giờ bắt đầu phải sau hạn đăng ký');
  }
}

/** So giá trị trước và sau khi sửa; số ván riêng (object) so theo nội dung, không theo thứ tự khóa. */
function sameValue(a: unknown, b: unknown): boolean {
  const normalize = (value: unknown) =>
    value !== null && typeof value === 'object'
      ? JSON.stringify(Object.entries(value).sort(([x], [y]) => x.localeCompare(y)))
      : value;
  return normalize(a) === normalize(b);
}
