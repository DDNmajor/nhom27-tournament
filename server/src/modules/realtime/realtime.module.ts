import { Module } from '@nestjs/common';
import { RealtimeGateway } from './realtime.gateway';

// Module khác import RealtimeModule rồi inject RealtimeGateway để phát sự kiện:
//   constructor(private readonly realtime: RealtimeGateway) {}
//   this.realtime.emitToTournament(id, RealtimeEvent.EntriesUpdated, { tournamentId: id })
// Danh sách sự kiện: realtime-events.ts, docs/realtime.md.
@Module({
  providers: [RealtimeGateway],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
