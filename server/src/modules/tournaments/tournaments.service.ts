import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Paginated, PaginationQueryDto } from '../../common/pagination.dto';
import type { AuthUser } from '../auth/auth-user';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { type BestOfOverrides, compactOverrides, invalidOverrideKeys } from './best-of';
import { Tournament, TournamentFormat } from './tournament.entity';

// Owner: Dũng. Đây là module mẫu: các module khác làm theo cùng cấu trúc
// entity → dto → service (nghiệp vụ) → controller (chỉ nhận/trả HTTP).
@Injectable()
export class TournamentsService {
  constructor(@InjectRepository(Tournament) private readonly repo: Repository<Tournament>) {}

  async findAll({ page, limit }: PaginationQueryDto): Promise<Paginated<Tournament>> {
    const [items, total] = await this.repo.findAndCount({
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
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
 * TODO(Dũng): gọi lại hàm này ở API sửa giải, vì đổi thể thức có thể làm ghi đè cũ không còn hợp.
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
