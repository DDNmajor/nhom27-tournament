import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PaginationQueryDto } from '../../common/pagination.dto';
import type { AuthUser } from '../auth/auth-user';
import { Auth, CurrentUser } from '../auth/decorators';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { TournamentsService } from './tournaments.service';

@ApiTags('tournaments')
@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly service: TournamentsService) {}

  @Get()
  findAll(@Query() query: PaginationQueryDto) {
    return this.service.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  /** Ai đăng nhập cũng tạo được giải; người tạo là ban tổ chức của giải đó. */
  @Post()
  @Auth()
  create(@Body() dto: CreateTournamentDto, @CurrentUser() user: AuthUser) {
    return this.service.create(dto, user);
  }

  // TODO(Dũng): PATCH ':id' và DELETE ':id' gắn @ManageTournament() (tournament-access.ts)
  // để chỉ ban tổ chức của giải hoặc quản trị gọi được.
}
