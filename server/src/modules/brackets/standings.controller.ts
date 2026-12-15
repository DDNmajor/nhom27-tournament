import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser, OptionalAuth } from '../auth/decorators';
import { BracketsService } from './brackets.service';

// Owner: Dũng. Dạng dữ liệu trả về: standings.ts (trường giống StandingRow trong ResultsTab.tsx).
@ApiTags('brackets')
@Controller('tournaments/:id/standings')
export class StandingsController {
  constructor(private readonly brackets: BracketsService) {}

  /**
   * Thứ hạng cuối của giải (đủ mọi người trong nhánh, hạng 1 đứng đầu).
   * Rỗng khi chung kết chưa xong; giải nháp chỉ ban tổ chức của giải xem được.
   */
  @Get()
  @OptionalAuth()
  @ApiOkResponse({ description: 'StandingsResponse: { tournamentId, tournamentStatus, items[] }' })
  get(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser | undefined) {
    return this.brackets.getStandings(id, user);
  }
}
