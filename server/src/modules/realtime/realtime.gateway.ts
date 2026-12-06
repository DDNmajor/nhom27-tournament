import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import {
  type RealtimeEventName,
  type RealtimeEventPayloads,
  RoomEvent,
  tournamentRoom,
} from './realtime-events';

/** Lấy tournamentId hợp lệ từ dữ liệu client gửi lên; sai thì null. */
export function parseTournamentId(body: unknown): number | null {
  const id = Number((body as { tournamentId?: unknown } | null)?.tournamentId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Owner: Huy (việc #17). Client vào phòng của một giải để nhận cập nhật.
// Module khác phát sự kiện bằng:
//   this.realtime.emitToTournament(id, RealtimeEvent.MatchUpdated, { matchId, status })
// TypeScript báo lỗi nếu gõ sai tên sự kiện hoặc thiếu dữ liệu. Danh sách: realtime-events.ts.
@WebSocketGateway({ cors: { origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173' } })
export class RealtimeGateway {
  @WebSocketServer()
  server: Server;

  @SubscribeMessage(RoomEvent.Join)
  join(@ConnectedSocket() client: Socket, @MessageBody() body: unknown) {
    const tournamentId = parseTournamentId(body);
    if (tournamentId === null) return { ok: false };
    void client.join(tournamentRoom(tournamentId));
    return { ok: true };
  }

  @SubscribeMessage(RoomEvent.Leave)
  leave(@ConnectedSocket() client: Socket, @MessageBody() body: unknown) {
    const tournamentId = parseTournamentId(body);
    if (tournamentId === null) return { ok: false };
    void client.leave(tournamentRoom(tournamentId));
    return { ok: true };
  }

  emitToTournament<E extends RealtimeEventName>(
    tournamentId: number,
    event: E,
    payload: RealtimeEventPayloads[E],
  ) {
    this.server.to(tournamentRoom(tournamentId)).emit(event, payload);
  }
}
