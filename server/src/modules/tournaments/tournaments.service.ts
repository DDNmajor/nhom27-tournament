import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { Paginated } from '../../common/pagination.dto';
import type { AuthUser } from '../auth/auth-user';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import type { TournamentQueryDto } from './dto/tournament-query.dto';
import { type BestOfOverrides, compactOverrides, invalidOverrideKeys } from './best-of';
import { Tournament, TournamentFormat, TournamentStatus } from './tournament.entity';

/** Thoát ký tự đặc biệt của LIKE (`%`, `_`, `\`) để từ khóa được tìm đúng nguyên văn. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

// Owner: Lợi. Đây là module mẫu: các module khác làm theo cùng cấu trúc
// entity → dto → service (nghiệp vụ) → controller (chỉ nhận/trả HTTP).
@Injectable()
export class TournamentsService {
  constructor(@InjectRepository(Tournament) private readonly repo: Repository<Tournament>) {}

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

  async findOne(id: number): Promise<Tournament> {
    const tournament = await this.repo.findOneBy({ id });
    if (!tournament) throw new NotFoundException(`Không tìm thấy giải #${id}`);
    return tournament;
  }

  create(dto: CreateTournamentDto, organizer: AuthUser): Promise<Tournament> {
    const format = dto.format ?? TournamentFormat.SingleElimination;
    const bestOfOverrides = normalizeOverrides(format, dto.bestOfOverrides);
    return this.repo.save(this.repo.create({ ...dto, bestOfOverrides, organizerId: organizer.id }));
  }
}

/**
 * Kiểm tra số ván riêng có hợp với thể thức không (ví dụ vòng bảng không có chung kết).
 * Object rỗng coi như không chỉnh riêng → null.
 * TODO(Lợi): gọi lại hàm này ở API sửa giải, vì đổi thể thức có thể làm ghi đè cũ không còn hợp.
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
