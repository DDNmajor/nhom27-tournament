import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

const room = (tournamentId: number) => `tournament:${tournamentId}`;

// Owner: Huy. Client vào phòng của một giải để nhận cập nhật nhánh đấu, tỉ số.
@WebSocketGateway({ cors: { origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173' } })
export class RealtimeGateway {
  @WebSocketServer()
  server: Server;

  @SubscribeMessage('tournament.join')
  join(@ConnectedSocket() client: Socket, @MessageBody() body: { tournamentId: number }) {
    void client.join(room(body.tournamentId));
    return { ok: true };
  }

  @SubscribeMessage('tournament.leave')
  leave(@ConnectedSocket() client: Socket, @MessageBody() body: { tournamentId: number }) {
    void client.leave(room(body.tournamentId));
    return { ok: true };
  }

  emitToTournament(tournamentId: number, event: string, payload: unknown) {
    this.server.to(room(tournamentId)).emit(event, payload);
  }
}
