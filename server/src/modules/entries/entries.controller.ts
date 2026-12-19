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
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user';
import { Auth, CurrentUser, OptionalAuth } from '../auth/decorators';
import { RegisterEntryDto } from './dto/register-entry.dto';
import { UpdateEntryDto } from './dto/update-entry.dto';
import { EntriesService } from './entries.service';

// Owner: Lợi (việc #14). Đường dẫn theo trang thiết kế, mục Danh sách API.
@ApiTags('entries')
@Controller()
export class EntriesController {
  constructor(private readonly entries: EntriesService) {}

  /**
   * Ai cũng xem được, trừ giải nháp (chỉ ban tổ chức của giải). Dạng EntryListResponse
   * (entry.types.ts, docs/entries.md).
   */
  @Get('tournaments/:id/entries')
  @OptionalAuth()
  @ApiOkResponse({
    description: 'EntryListResponse: { tournamentId, maxParticipants, counts, items[] }',
  })
  list(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser | undefined) {
    return this.entries.list(id, user);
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

  /** Đăng ký vào giải đang mở đăng ký. Giải cần duyệt thì lượt mới ở trạng thái chờ duyệt. */
  @Post('tournaments/:id/entries')
  @Auth()
  @ApiCreatedResponse({ description: 'EntryView của lượt vừa đăng ký' })
  @ApiBadRequestResponse({ description: 'Ghi thành viên đội mà không có tên đội' })
  @ApiNotFoundResponse({ description: 'Không có giải, hoặc giải nháp của người khác' })
  @ApiConflictResponse({
    description: 'Giải không mở đăng ký, đã đủ người, đã đăng ký rồi hoặc đã bị loại',
  })
  register(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RegisterEntryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.entries.register(id, user, dto);
  }

  /** Hủy đăng ký của chính mình, chỉ trước khi giải bắt đầu. */
  @Delete('tournaments/:id/entries/me')
  @Auth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Đã hủy đăng ký' })
  @ApiNotFoundResponse({ description: 'Không có giải, hoặc chưa đăng ký giải này' })
  @ApiConflictResponse({ description: 'Giải đã bắt đầu, hoặc lượt đăng ký đã bị loại' })
  withdraw(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.entries.withdraw(id, user);
  }

  /** Người chơi tự check-in khi giải đang check-in. Đã check-in rồi thì trả lại như cũ. */
  @Post('tournaments/:id/check-in')
  @Auth()
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'EntryView sau khi check-in' })
  @ApiNotFoundResponse({ description: 'Không có giải, hoặc chưa đăng ký giải này' })
  @ApiConflictResponse({ description: 'Giải không ở bước check-in, hoặc lượt chưa được duyệt' })
  checkIn(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.entries.checkIn(id, user);
  }

  /**
   * Ban tổ chức duyệt / loại, check-in thay, xếp hạt giống. Đường dẫn không có id giải nên không
   * dùng được @ManageTournament(): service lấy giải của lượt đăng ký rồi gọi assertCanManage.
   */
  @Patch('entries/:entryId')
  @Auth()
  @ApiOkResponse({ description: 'EntryView sau khi sửa' })
  @ApiBadRequestResponse({ description: 'Thân rỗng, hoặc hạt giống ngoài 1..số người tối đa' })
  @ApiForbiddenResponse({ description: 'Không phải ban tổ chức của giải' })
  @ApiNotFoundResponse({ description: 'Không có lượt đăng ký này' })
  @ApiConflictResponse({
    description:
      'Giải đã bắt đầu, đã duyệt đủ người, check-in khi giải không ở bước check-in hoặc lượt chưa duyệt',
  })
  update(
    @Param('entryId', ParseIntPipe) entryId: number,
    @Body() dto: UpdateEntryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.entries.update(entryId, dto, user);
  }
}
