import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RealtimeModule } from '../realtime/realtime.module';
import { Tournament } from './tournament.entity';
import { ManageTournamentGuard } from './tournament-access';
import { TournamentsController } from './tournaments.controller';
import { TournamentsService } from './tournaments.service';

@Module({
  imports: [TypeOrmModule.forFeature([Tournament]), RealtimeModule],
  controllers: [TournamentsController],
  providers: [TournamentsService, ManageTournamentGuard],
  exports: [TournamentsService, TypeOrmModule],
})
export class TournamentsModule {}
