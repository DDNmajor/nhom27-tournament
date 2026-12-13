import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user';
import { Auth, CurrentUser } from '../auth/decorators';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { TournamentQueryDto } from './dto/tournament-query.dto';
import { TournamentsService } from './tournaments.service';

@ApiTags('tournaments')
@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly service: TournamentsService) {}

  /** Danh sách công khai: luôn ẩn giải nháp; tìm và lọc bằng q, game, status, format. */
  @Get()
  @ApiOkResponse({ description: 'Paginated<Tournament>: { items, total, page, limit }' })
  @ApiBadRequestResponse({ description: 'Tham số lọc sai hoặc có tham số lạ' })
  findAll(@Query() query: TournamentQueryDto) {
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

  // TODO(Lợi): PATCH ':id' và DELETE ':id' gắn @ManageTournament() (tournament-access.ts)
  // để chỉ ban tổ chức của giải hoặc quản trị gọi được.
}
