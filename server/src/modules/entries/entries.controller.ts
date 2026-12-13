import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user';
import { Auth, CurrentUser } from '../auth/decorators';
import { EntriesService } from './entries.service';

// Owner: Lợi (việc #14). Đường dẫn theo trang thiết kế, mục Danh sách API.
@ApiTags('entries')
@Controller()
export class EntriesController {
  constructor(private readonly entries: EntriesService) {}

  /** Ai cũng xem được. Dạng EntryListResponse (entry.types.ts, docs/entries.md). */
  @Get('tournaments/:id/entries')
  @ApiOkResponse({
    description: 'EntryListResponse: { tournamentId, maxParticipants, counts, items[] }',
  })
  list(@Param('id', ParseIntPipe) id: number) {
    return this.entries.list(id);
  }

  /**
   * Trang "Giải của tôi" (Khánh). Chỉ dữ liệu của chính người đang đăng nhập, kể cả lượt bị loại và
   * giải nháp mình tổ chức. Trận chờ báo tỉ số không nằm ở đây: đó là GET /me/matches của Hòa (P1).
   */
  @Get('me/tournaments')
  @Auth()
  @ApiOkResponse({ description: 'MyTournamentsResponse: { entries[], organized[] }' })
  mine(@CurrentUser() user: AuthUser) {
    return this.entries.findMine(user.id);
  }

  // TODO(Lợi): @Post('tournaments/:id/entries') @Auth()              → đăng ký
  // TODO(Lợi): @Delete('tournaments/:id/entries/me') @Auth()         → hủy đăng ký
  // TODO(Lợi): @Post('tournaments/:id/check-in') @Auth()             → check-in
  // TODO(Lợi): @Patch('entries/:entryId') + kiểm tra ban tổ chức      → duyệt / loại / hạt giống /
  //   check-in thay. Đường dẫn không có :id của giải nên không dùng được @ManageTournament():
  //   lấy entry → tournament rồi gọi assertCanManage(tournament, user) (tournament-access.ts).
}
