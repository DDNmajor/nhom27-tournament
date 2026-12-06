import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MatchesModule } from '../matches/matches.module';
import { Tournament } from '../tournaments/tournament.entity';
import { BracketsController } from './brackets.controller';
import { BracketsService } from './brackets.service';

// Owner: Dũng. Dạng dữ liệu trả về: bracket.types.ts (thống nhất với Hòa, Khánh).
@Module({
  imports: [MatchesModule, TypeOrmModule.forFeature([Tournament])],
  controllers: [BracketsController],
  providers: [BracketsService],
  exports: [BracketsService],
})
export class BracketsModule {}
