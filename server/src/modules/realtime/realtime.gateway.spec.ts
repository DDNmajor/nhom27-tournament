import type { Server, Socket } from 'socket.io';
import { RealtimeEvent } from './realtime-events';
import { parseTournamentId, RealtimeGateway } from './realtime.gateway';

describe('RealtimeGateway', () => {
  it('phát sự kiện vào đúng phòng của giải', () => {
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));
    const gateway = new RealtimeGateway();
    gateway.server = { to } as unknown as Server;

    gateway.emitToTournament(7, RealtimeEvent.EntriesUpdated, { tournamentId: 7 });

    expect(to).toHaveBeenCalledWith('tournament:7');
    expect(emit).toHaveBeenCalledWith('entries.updated', { tournamentId: 7 });
  });

  it('vào phòng khi tournamentId hợp lệ, bỏ qua khi sai', () => {
    const join = jest.fn();
    const client = { join } as unknown as Socket;
    const gateway = new RealtimeGateway();

    expect(gateway.join(client, { tournamentId: 3 })).toEqual({ ok: true });
    expect(gateway.join(client, { tournamentId: 'abc' })).toEqual({ ok: false });
    expect(join).toHaveBeenCalledTimes(1);
    expect(join).toHaveBeenCalledWith('tournament:3');
  });

  it('đọc tournamentId', () => {
    expect(parseTournamentId({ tournamentId: 5 })).toBe(5);
    expect(parseTournamentId({ tournamentId: '5' })).toBe(5);
    expect(parseTournamentId({ tournamentId: 0 })).toBeNull();
    expect(parseTournamentId({ tournamentId: 1.5 })).toBeNull();
    expect(parseTournamentId(null)).toBeNull();
  });
});
