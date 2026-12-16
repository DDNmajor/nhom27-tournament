import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import type { JwtPayload } from '../auth/auth-user';
import {
  type RealtimeEventName,
  type RealtimeEventPayloads,
  RoomEvent,
  tournamentRoom,
  type UserEventName,
  type UserEventPayloads,
  userRoom,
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

  constructor(private readonly jwt: JwtService) {}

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

  /**
   * Vào phòng riêng để nhận thông báo. Server tự lấy id từ token, không tin id do client gửi, để
   * không ai nghe được thông báo của người khác. Một kết nối chỉ ở phòng của một người.
   */
  @SubscribeMessage(RoomEvent.UserJoin)
  async joinUser(@ConnectedSocket() client: Socket, @MessageBody() body: unknown) {
    this.leaveUser(client);
    const token = (body as { token?: unknown } | null)?.token;
    if (typeof token !== 'string') return { ok: false };
    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token);
      void client.join(userRoom(payload.sub));
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }

  @SubscribeMessage(RoomEvent.UserLeave)
  leaveUser(@ConnectedSocket() client: Socket) {
    for (const room of client.rooms) {
      if (room.startsWith('user:')) void client.leave(room);
    }
    return { ok: true };
  }

  emitToUser<E extends UserEventName>(userId: number, event: E, payload: UserEventPayloads[E]) {
    this.server.to(userRoom(userId)).emit(event, payload);
  }

  emitToTournament<E extends RealtimeEventName>(
    tournamentId: number,
    event: E,
    payload: RealtimeEventPayloads[E],
  ) {
    this.server.to(tournamentRoom(tournamentId)).emit(event, payload);
  }
}
