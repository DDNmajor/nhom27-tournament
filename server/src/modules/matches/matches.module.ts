import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BracketsModule } from '../brackets/brackets.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { Tournament } from '../tournaments/tournament.entity';
import { MatchReport } from './match-report.entity';
import { Match } from './match.entity';
import { MatchesController } from './matches.controller';
import { MatchesService } from './matches.service';

// Owner: Hòa (tuần 2).
@Module({
  imports: [
    TypeOrmModule.forFeature([Match, MatchReport, Tournament]),
    RealtimeModule,
    NotificationsModule,
    // Gọi BracketsService.advanceWinner sau khi trận có kết quả. BracketsModule không import
    // MatchesModule nên không bị vòng lặp.
    BracketsModule,
  ],
  controllers: [MatchesController],
  providers: [MatchesService],
  exports: [TypeOrmModule, MatchesService],
})
export class MatchesModule {}
