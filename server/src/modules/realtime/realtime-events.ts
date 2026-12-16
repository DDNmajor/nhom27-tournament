import type { MatchStatus } from '../matches/match.entity';
import type { NotificationType } from '../notifications/notification.entity';
import type { TournamentStatus } from '../tournaments/tournament.entity';

// Danh sách sự kiện realtime (server → client), theo trang thiết kế, mục Realtime.
// Bản sao phía client: client/src/lib/realtime-events.ts. Thêm sự kiện thì sửa cả hai và
// docs/realtime.md. Sự kiện chỉ báo "có thay đổi"; client nhận xong thì gọi lại API REST.

export const RealtimeEvent = {
  /** Đổi thông tin hoặc trạng thái giải. Client tải lại thông tin giải. */
  TournamentUpdated: 'tournament.updated',
  /** Có người đăng ký, hủy, được duyệt / loại, check-in. Client tải lại danh sách người chơi. */
  EntriesUpdated: 'entries.updated',
  /** Sinh hoặc xóa nhánh. Client tải lại cả nhánh. */
  BracketUpdated: 'bracket.updated',
  /** Có người báo tỉ số, có kết quả, ban tổ chức phân xử. Client tải lại trận (xong thì cả nhánh). */
  MatchUpdated: 'match.updated',
} as const;

export type RealtimeEventName = (typeof RealtimeEvent)[keyof typeof RealtimeEvent];

/** Dữ liệu đi kèm từng sự kiện. */
export interface RealtimeEventPayloads {
  'tournament.updated': { tournamentId: number; status: TournamentStatus };
  'entries.updated': { tournamentId: number };
  'bracket.updated': { tournamentId: number };
  'match.updated': { matchId: number; status: MatchStatus };
}

/** Sự kiện gửi riêng cho một người, vào phòng user:<id> (chuông thông báo). */
export const UserEvent = {
  /** Có thông báo mới. Client tải lại GET /me/notifications. */
  NotificationCreated: 'notification.created',
} as const;

export type UserEventName = (typeof UserEvent)[keyof typeof UserEvent];

export interface UserEventPayloads {
  'notification.created': { type: NotificationType };
}

/** Client → server: vào / rời phòng của một giải, phòng riêng của người đang đăng nhập. */
export const RoomEvent = {
  Join: 'tournament.join',
  Leave: 'tournament.leave',
  UserJoin: 'user.join',
  UserLeave: 'user.leave',
} as const;

/** Tên phòng của một giải. */
export const tournamentRoom = (tournamentId: number) => `tournament:${tournamentId}`;

/** Tên phòng riêng của một người. */
export const userRoom = (userId: number) => `user:${userId}`;
