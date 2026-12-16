import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import { tokenStore } from '../api/client';
import {
  RealtimeEvent,
  type RealtimeHandlers,
  RoomEvent,
  UserEvent,
  type UserHandlers,
} from './realtime-events';

// Owner: Huy (việc #17). Một kết nối Socket.IO dùng chung cho cả app (đi qua proxy của Vite khi dev).
export const socket: Socket = io({ autoConnect: false });

/**
 * Số component đang nghe mỗi giải. Trang giải và tab nhánh đấu có thể cùng nghe một giải:
 * chỉ rời phòng khi component cuối cùng thôi nghe, để component kia không bị mất sự kiện.
 */
const listeners = new Map<number, number>();

/** Số component đang nghe phòng riêng của người đăng nhập (hiện chỉ có chuông thông báo). */
let userListeners = 0;

/** Gửi token để server tự biết mình là ai; không gửi userId. */
const joinUserRoom = () => socket.emit(RoomEvent.UserJoin, { token: tokenStore.get() });

/** Không còn ai nghe gì nữa thì ngắt kết nối. */
function disconnectIfIdle() {
  if (listeners.size === 0 && userListeners === 0) socket.disconnect();
}

// Mỗi lần kết nối (cả lần đầu và khi mạng chập chờn rồi nối lại), server đã quên các phòng cũ,
// nên vào lại mọi phòng đang nghe.
socket.on('connect', () => {
  for (const tournamentId of listeners.keys()) socket.emit(RoomEvent.Join, { tournamentId });
  if (userListeners > 0) joinUserRoom();
});

function enterRoom(tournamentId: number) {
  const count = listeners.get(tournamentId) ?? 0;
  listeners.set(tournamentId, count + 1);
  if (count > 0) return;
  if (socket.connected) socket.emit(RoomEvent.Join, { tournamentId });
  else socket.connect(); // vào phòng trong sự kiện 'connect' ở trên
}

function leaveRoom(tournamentId: number) {
  const count = (listeners.get(tournamentId) ?? 1) - 1;
  if (count > 0) {
    listeners.set(tournamentId, count);
    return;
  }
  listeners.delete(tournamentId);
  if (socket.connected) socket.emit(RoomEvent.Leave, { tournamentId });
  disconnectIfIdle();
}

/**
 * Nghe sự kiện realtime của một giải. Nhận sự kiện thì gọi lại API, ví dụ:
 *
 *   useTournamentRoom(tournament.id, {
 *     [RealtimeEvent.BracketUpdated]: reload,
 *     [RealtimeEvent.MatchUpdated]: (p) => p.status === 'completed' && reload(),
 *   });
 *
 * Không cần bọc handlers bằng useMemo / useCallback: hook luôn gọi bản mới nhất.
 */
export function useTournamentRoom(tournamentId: number | undefined, handlers: RealtimeHandlers) {
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!tournamentId) return;
    enterRoom(tournamentId);

    const subscriptions = Object.values(RealtimeEvent).map((event) => {
      const listener = (payload: { tournamentId?: number }) => {
        // Bỏ qua sự kiện của giải khác (khi app đang nghe nhiều giải cùng lúc).
        if (payload.tournamentId !== undefined && payload.tournamentId !== tournamentId) return;
        const handler = handlersRef.current[event] as ((p: unknown) => void) | undefined;
        handler?.(payload);
      };
      socket.on(event, listener);
      return () => socket.off(event, listener);
    });

    return () => {
      subscriptions.forEach((unsubscribe) => unsubscribe());
      leaveRoom(tournamentId);
    };
  }, [tournamentId]);
}

/**
 * Nghe sự kiện gửi riêng cho người đang đăng nhập (chuông thông báo). Truyền `undefined` khi chưa
 * đăng nhập. Đổi người đăng nhập thì rời phòng cũ và vào phòng mới.
 */
export function useUserRoom(userId: number | undefined, handlers: UserHandlers) {
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!userId) return;
    userListeners += 1;
    if (socket.connected) joinUserRoom();
    else socket.connect(); // vào phòng trong sự kiện 'connect' ở trên

    const subscriptions = Object.values(UserEvent).map((event) => {
      const listener = (payload: unknown) => {
        const handler = handlersRef.current[event] as ((p: unknown) => void) | undefined;
        handler?.(payload);
      };
      socket.on(event, listener);
      return () => socket.off(event, listener);
    });

    return () => {
      subscriptions.forEach((unsubscribe) => unsubscribe());
      userListeners -= 1;
      if (userListeners === 0 && socket.connected) socket.emit(RoomEvent.UserLeave);
      disconnectIfIdle();
    };
  }, [userId]);
}
