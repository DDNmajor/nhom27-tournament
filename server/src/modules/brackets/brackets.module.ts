import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MatchesModule } from '../matches/matches.module';
import { Tournament } from '../tournaments/tournament.entity';
import { BracketsController } from './brackets.controller';
import { BracketsService } from './brackets.service';

// Owner: Hòa. Dạng dữ liệu trả về: bracket.types.ts (thống nhất với Khánh, Lợi).
@Module({
  imports: [MatchesModule, TypeOrmModule.forFeature([Tournament])],
  controllers: [BracketsController],
  providers: [BracketsService],
  exports: [BracketsService],
})
export class BracketsModule {}
