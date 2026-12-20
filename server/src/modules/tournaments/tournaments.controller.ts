import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user';
import { Auth, CurrentUser, OptionalAuth } from '../auth/decorators';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { TournamentQueryDto } from './dto/tournament-query.dto';
import { UpdateTournamentDto, UpdateTournamentStatusDto } from './dto/update-tournament.dto';
import { ManageTournament } from './tournament-access';
import { TournamentsService } from './tournaments.service';

// Owner: Lợi (việc #9). Tài liệu: docs/tournaments.md.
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

  /** Ai cũng xem được, trừ giải nháp: chỉ ban tổ chức của giải hoặc quản trị. */
  @Get(':id')
  @OptionalAuth()
  @ApiOkResponse({ description: 'Tournament' })
  @ApiNotFoundResponse({ description: 'Không có giải, hoặc là giải nháp của người khác' })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser | undefined) {
    return this.service.findVisible(id, user);
  }

  /** Ai đăng nhập cũng tạo được giải; người tạo là ban tổ chức của giải đó. */
  @Post()
  @Auth()
  @ApiBadRequestResponse({ description: 'Dữ liệu sai hoặc các mốc thời gian sai thứ tự' })
  create(@Body() dto: CreateTournamentDto, @CurrentUser() user: AuthUser) {
    return this.service.create(dto, user);
  }

  /** Sửa thông tin giải: gửi khóa nào đổi khóa đó. */
  @Patch(':id')
  @ManageTournament()
  @ApiOkResponse({ description: 'Tournament sau khi sửa' })
  @ApiBadRequestResponse({
    description: 'Dữ liệu sai, số ván riêng không hợp thể thức, mốc thời gian sai thứ tự',
  })
  @ApiConflictResponse({
    description:
      'Giải đã bắt đầu: không đổi được thể thức, số ván, số người tối đa; hoặc hạ số người tối đa xuống dưới số người đã duyệt',
  })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTournamentDto) {
    return this.service.update(id, dto);
  }

  /** Chuyển trạng thái: nháp → đăng ký → check-in; đang đấu → kết thúc. */
  @Patch(':id/status')
  @ManageTournament()
  @ApiOkResponse({ description: 'Tournament sau khi đổi trạng thái' })
  @ApiConflictResponse({
    description: 'Không chuyển được từ trạng thái hiện tại sang trạng thái này',
  })
  changeStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTournamentStatusDto) {
    return this.service.changeStatus(id, dto.status);
  }

  /** Xóa giải, chỉ khi còn là bản nháp. */
  @Delete(':id')
  @ManageTournament()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Đã xóa' })
  @ApiConflictResponse({ description: 'Giải không còn là bản nháp' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
