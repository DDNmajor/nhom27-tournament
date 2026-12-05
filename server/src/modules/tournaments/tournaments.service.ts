import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Paginated, PaginationQueryDto } from '../../common/pagination.dto';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { Tournament } from './tournament.entity';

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

  create(dto: CreateTournamentDto): Promise<Tournament> {
    // TODO(Dũng): gán organizer = người đang đăng nhập khi đã có JwtAuthGuard.
    return this.repo.save(this.repo.create(dto));
  }
}
