import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Match } from '../matches/match.entity';
import { Tournament } from '../tournaments/tournament.entity';
import { BracketsController } from './brackets.controller';
import { BracketsService } from './brackets.service';

// Owner: Dũng. Dạng dữ liệu trả về: bracket.types.ts (thống nhất với Hòa, Khánh).
// Không import MatchesModule: MatchesModule sẽ import BracketsModule để gọi advanceWinner,
// import ngược lại sẽ thành vòng lặp. Repository Match khai trực tiếp ở đây.
@Module({
  imports: [TypeOrmModule.forFeature([Match, Tournament])],
  controllers: [BracketsController],
  providers: [BracketsService],
  exports: [BracketsService],
})
export class BracketsModule {}
