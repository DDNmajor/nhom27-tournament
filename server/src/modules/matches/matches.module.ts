import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RealtimeModule } from '../realtime/realtime.module';
import { MatchReport } from './match-report.entity';
import { Match } from './match.entity';

// Owner: Khánh (tuần 2).
// TODO: GET /tournaments/:id/matches, POST /matches/:id/reports (báo tỉ số),
// PATCH /matches/:id/resolve (ban tổ chức phân xử). Ghi kết quả xong thì
// đẩy người thắng sang nextMatch và phát RealtimeEvent.MatchUpdated (docs/realtime.md).
@Module({
  imports: [TypeOrmModule.forFeature([Match, MatchReport]), RealtimeModule],
  exports: [TypeOrmModule],
})
export class MatchesModule {}
