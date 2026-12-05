import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';

// Một kết nối Socket.IO dùng chung cho cả app (đi qua proxy của Vite khi dev).
export const socket: Socket = io({ autoConnect: false });

/**
 * Nghe sự kiện realtime của một giải. Server phát các sự kiện như
 * 'match.updated', 'bracket.updated' vào phòng `tournament:<id>`.
 */
export function useTournamentRoom(
  tournamentId: number | undefined,
  handlers: Record<string, (payload: unknown) => void>,
) {
  useEffect(() => {
    if (!tournamentId) return;
    if (!socket.connected) socket.connect();
    socket.emit('tournament.join', { tournamentId });
    for (const [event, handler] of Object.entries(handlers)) socket.on(event, handler);

    return () => {
      socket.emit('tournament.leave', { tournamentId });
      for (const [event, handler] of Object.entries(handlers)) socket.off(event, handler);
    };
    // handlers nên được bọc useMemo/useCallback ở component gọi.
  }, [tournamentId, handlers]);
}
