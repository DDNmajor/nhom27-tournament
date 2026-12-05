import { Module } from '@nestjs/common';
import { MatchesModule } from '../matches/matches.module';

// Owner: Hòa.
// TODO: BracketsService.generate(tournamentId): lấy entry đã check-in,
// gọi bracket.generator.ts, lưu Match; POST /tournaments/:id/bracket.
@Module({
  imports: [MatchesModule],
})
export class BracketsModule {}
