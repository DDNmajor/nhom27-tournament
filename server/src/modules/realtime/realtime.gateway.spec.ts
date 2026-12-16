import { JwtService } from '@nestjs/jwt';
import type { Server, Socket } from 'socket.io';
import { NotificationType } from '../notifications/notification.entity';
import { RealtimeEvent, UserEvent } from './realtime-events';
import { parseTournamentId, RealtimeGateway } from './realtime.gateway';

const jwt = new JwtService({ secret: 'test-secret' });

/** Socket giả nhớ các phòng đang ở. */
function fakeSocket() {
  const rooms = new Set<string>(['socket-id']);
  const client = {
    rooms,
    join: (room: string) => rooms.add(room),
    leave: (room: string) => rooms.delete(room),
  } as unknown as Socket;
  return { client, rooms };
}

describe('RealtimeGateway', () => {
  it('phát sự kiện vào đúng phòng của giải', () => {
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));
    const gateway = new RealtimeGateway(jwt);
    gateway.server = { to } as unknown as Server;

    gateway.emitToTournament(7, RealtimeEvent.EntriesUpdated, { tournamentId: 7 });

    expect(to).toHaveBeenCalledWith('tournament:7');
    expect(emit).toHaveBeenCalledWith('entries.updated', { tournamentId: 7 });
  });

  it('vào phòng khi tournamentId hợp lệ, bỏ qua khi sai', () => {
    const join = jest.fn();
    const client = { join } as unknown as Socket;
    const gateway = new RealtimeGateway(jwt);

    expect(gateway.join(client, { tournamentId: 3 })).toEqual({ ok: true });
    expect(gateway.join(client, { tournamentId: 'abc' })).toEqual({ ok: false });
    expect(join).toHaveBeenCalledTimes(1);
    expect(join).toHaveBeenCalledWith('tournament:3');
  });

  it('phòng riêng: lấy id từ token, đổi người thì rời phòng cũ', async () => {
    const { client, rooms } = fakeSocket();
    const gateway = new RealtimeGateway(jwt);

    await expect(gateway.joinUser(client, { token: jwt.sign({ sub: 5 }) })).resolves.toEqual({
      ok: true,
    });
    expect([...rooms]).toEqual(['socket-id', 'user:5']);

    await gateway.joinUser(client, { token: jwt.sign({ sub: 6 }) });
    expect([...rooms]).toEqual(['socket-id', 'user:6']);

    gateway.leaveUser(client);
    expect([...rooms]).toEqual(['socket-id']);
  });

  it('phòng riêng: thiếu token, token giả hoặc tự khai userId → không vào được', async () => {
    const { client, rooms } = fakeSocket();
    const gateway = new RealtimeGateway(jwt);
    const forged = new JwtService({ secret: 'khac' }).sign({ sub: 5 });

    for (const body of [null, {}, { userId: 5 }, { token: 5 }, { token: forged }]) {
      await expect(gateway.joinUser(client, body)).resolves.toEqual({ ok: false });
    }
    expect([...rooms]).toEqual(['socket-id']);
  });

  it('gửi riêng cho một người', () => {
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));
    const gateway = new RealtimeGateway(jwt);
    gateway.server = { to } as unknown as Server;

    gateway.emitToUser(5, UserEvent.NotificationCreated, { type: NotificationType.MatchReady });

    expect(to).toHaveBeenCalledWith('user:5');
    expect(emit).toHaveBeenCalledWith('notification.created', { type: 'match_ready' });
  });

  it('đọc tournamentId', () => {
    expect(parseTournamentId({ tournamentId: 5 })).toBe(5);
    expect(parseTournamentId({ tournamentId: '5' })).toBe(5);
    expect(parseTournamentId({ tournamentId: 0 })).toBeNull();
    expect(parseTournamentId({ tournamentId: 1.5 })).toBeNull();
    expect(parseTournamentId(null)).toBeNull();
  });
});
