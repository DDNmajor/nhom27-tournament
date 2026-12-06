import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Tournament } from '../tournaments/tournament.entity';
import { EntriesController } from './entries.controller';
import { EntriesService } from './entries.service';
import { Entry } from './entry.entity';

// Owner: Dũng. Module khác cần danh sách người chơi thì import EntriesModule rồi inject
// EntriesService (ví dụ Hòa gọi findEligibleForBracket khi bắt đầu giải).
@Module({
  imports: [TypeOrmModule.forFeature([Entry, Tournament])],
  controllers: [EntriesController],
  providers: [EntriesService],
  exports: [EntriesService, TypeOrmModule],
})
export class EntriesModule {}
