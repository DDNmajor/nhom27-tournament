import { Module } from '@nestjs/common';
import { RealtimeGateway } from './realtime.gateway';

// Module khác import RealtimeModule rồi inject RealtimeGateway để phát sự kiện:
//   this.realtime.emitToTournament(id, 'match.updated', match)
@Module({
  providers: [RealtimeGateway],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
