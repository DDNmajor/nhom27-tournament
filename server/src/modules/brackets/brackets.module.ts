import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Match } from '../matches/match.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { Tournament } from '../tournaments/tournament.entity';
import { AfterCommit } from './after-commit';
import { BracketsController } from './brackets.controller';
import { BracketsService } from './brackets.service';
import { StandingsController } from './standings.controller';

// Owner: Dũng. Dạng dữ liệu trả về: bracket.types.ts (thống nhất với Hòa, Khánh).
// Không import MatchesModule: MatchesModule sẽ import BracketsModule để gọi advanceWinner,
// import ngược lại sẽ thành vòng lặp. Repository Match khai trực tiếp ở đây.
@Module({
  imports: [TypeOrmModule.forFeature([Match, Tournament]), RealtimeModule, NotificationsModule],
  controllers: [BracketsController, StandingsController],
  providers: [BracketsService, AfterCommit],
  exports: [BracketsService],
})
export class BracketsModule {}
