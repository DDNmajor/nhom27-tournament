import { Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser, OptionalAuth } from '../auth/decorators';
import { ManageTournament } from '../tournaments/tournament-access';
import { BracketsService } from './brackets.service';

// Owner: Dũng. Dạng dữ liệu trả về: bracket.types.ts, docs/bracket.md.
@ApiTags('brackets')
@Controller('tournaments/:id/bracket')
export class BracketsController {
  constructor(private readonly brackets: BracketsService) {}

  /**
   * Toàn bộ nhánh đấu của giải, dạng BracketResponse (xem bracket.types.ts, docs/bracket.md).
   * Giải nháp chỉ ban tổ chức của giải xem được.
   */
  @Get()
  @OptionalAuth()
  @ApiOkResponse({ description: 'BracketResponse: { tournamentId, format, rounds, matches[] }' })
  get(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser | undefined) {
    return this.brackets.getBracket(id, user);
  }

  /**
   * Bắt đầu giải (nút "Bắt đầu giải" của ban tổ chức): sinh nhánh từ những người đã được duyệt
   * và đã check-in, chuyển giải từ check-in sang đang đấu. Trả về nhánh vừa sinh.
   */
  @Post()
  @ManageTournament()
  @ApiCreatedResponse({ description: 'BracketResponse của nhánh vừa sinh' })
  @ApiBadRequestResponse({ description: 'Chưa đủ 2 người đã duyệt và đã check-in' })
  @ApiConflictResponse({
    description: 'Giải không ở trạng thái check-in, đã có nhánh, hoặc thể thức chưa hỗ trợ',
  })
  generate(@Param('id', ParseIntPipe) id: number) {
    return this.brackets.generate(id);
  }
}
