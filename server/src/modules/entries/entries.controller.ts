import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { EntriesService } from './entries.service';

// Owner: Dũng (việc #14). Đường dẫn theo trang thiết kế, mục Danh sách API.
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

  // TODO(Dũng): @Post('tournaments/:id/entries') @Auth()              → đăng ký
  // TODO(Dũng): @Delete('tournaments/:id/entries/me') @Auth()         → hủy đăng ký
  // TODO(Dũng): @Post('tournaments/:id/check-in') @Auth()             → check-in
  // TODO(Dũng): @Patch('entries/:entryId') + kiểm tra ban tổ chức      → duyệt / loại / hạt giống /
  //   check-in thay. Đường dẫn không có :id của giải nên không dùng được @ManageTournament():
  //   lấy entry → tournament rồi gọi assertCanManage(tournament, user) (tournament-access.ts).
  // TODO(Dũng): @Get('me/tournaments') @Auth()                         → trang "Giải của tôi" (Lợi).
  //   Trả MyTournamentsResponse (entry.types.ts, docs/entries.md): entries của user (kể cả bị loại)
  //   + giải có organizerId = user (kể cả nháp). Repository Tournament đã có trong EntriesModule.
  //   Không trả trận chờ báo tỉ số: phần đó là GET /me/matches của Khánh (P1).
}
