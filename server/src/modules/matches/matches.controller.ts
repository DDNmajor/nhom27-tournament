import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user';
import { Auth, CurrentUser, OptionalAuth } from '../auth/decorators';
import { ScoreDto } from './dto/score.dto';
import { MatchesService } from './matches.service';

// Owner: Hòa (việc #16).
@ApiTags('matches')
@Controller()
export class MatchesController {
  constructor(private readonly service: MatchesService) {}

  @Get('me/matches')
  @Auth()
  @ApiOkResponse({
    description: 'MyMatchesResponse: các trận đang chờ mình báo hoặc xác nhận tỉ số',
  })
  findMyMatches(@CurrentUser() user: AuthUser) {
    return this.service.findMyMatches(user);
  }

  @Get('tournaments/:id/matches')
  @OptionalAuth()
  @ApiOkResponse({ description: 'TournamentMatchesResponse: { tournamentId, rounds, items }' })
  @ApiNotFoundResponse({ description: 'Không thấy giải hoặc là giải nháp của người khác' })
  findByTournament(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser | undefined,
  ) {
    return this.service.findByTournament(id, user);
  }

  @Get('matches/:id')
  @OptionalAuth()
  @ApiOkResponse({ description: 'MatchDetail kèm lịch sử báo tỉ số' })
  @ApiNotFoundResponse({ description: 'Không thấy trận hoặc thuộc giải nháp của người khác' })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser | undefined) {
    return this.service.findOne(id, user);
  }

  @Post('matches/:id/reports')
  @Auth()
  @ApiCreatedResponse({ description: 'MatchDetail sau khi gửi báo cáo tỉ số' })
  @ApiBadRequestResponse({ description: 'Tỉ số sai theo Bo hoặc trận chưa sẵn sàng' })
  @ApiConflictResponse({ description: 'Người chơi đã báo tỉ số cho trận này rồi' })
  reportScore(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: ScoreDto,
  ) {
    return this.service.reportScore(id, user, dto);
  }

  @Patch('matches/:id/resolve')
  @Auth()
  @ApiOkResponse({ description: 'MatchDetail sau khi ban tổ chức phân xử / chốt kết quả' })
  @ApiBadRequestResponse({ description: 'Tỉ số sai theo Bo hoặc trận chưa sẵn sàng / đã xong' })
  resolve(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: ScoreDto,
  ) {
    return this.service.resolve(id, user, dto);
  }
}
