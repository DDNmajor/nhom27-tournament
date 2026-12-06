import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { BracketsService } from './brackets.service';

@ApiTags('brackets')
@Controller('tournaments/:id/bracket')
export class BracketsController {
  constructor(private readonly brackets: BracketsService) {}

  /** Toàn bộ nhánh đấu của giải, dạng BracketResponse (xem bracket.types.ts, docs/bracket.md). */
  @Get()
  @ApiOkResponse({ description: 'BracketResponse: { tournamentId, format, rounds, matches[] }' })
  get(@Param('id', ParseIntPipe) id: number) {
    return this.brackets.getBracket(id);
  }

  // TODO(Dũng): @Post() @ManageTournament() → sinh nhánh khi ban tổ chức bấm "Bắt đầu giải".
}
