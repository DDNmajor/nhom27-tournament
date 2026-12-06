import type { MatchStatus, TournamentStatus } from '../api/types';

// Bản sao của server/src/modules/realtime/realtime-events.ts. Sửa một bên thì sửa cả bên kia
// và docs/realtime.md. Sự kiện chỉ báo "có thay đổi"; nhận xong thì gọi lại API (reload()).

export const RealtimeEvent = {
  /** Đổi thông tin hoặc trạng thái giải → tải lại thông tin giải. */
  TournamentUpdated: 'tournament.updated',
  /** Có người đăng ký, hủy, được duyệt / loại, check-in → tải lại danh sách người chơi. */
  EntriesUpdated: 'entries.updated',
  /** Sinh hoặc xóa nhánh → tải lại cả nhánh. */
  BracketUpdated: 'bracket.updated',
  /** Có người báo tỉ số, có kết quả, phân xử → tải lại trận (xong thì cả nhánh). */
  MatchUpdated: 'match.updated',
} as const;

export type RealtimeEventName = (typeof RealtimeEvent)[keyof typeof RealtimeEvent];

export interface RealtimeEventPayloads {
  'tournament.updated': { tournamentId: number; status: TournamentStatus };
  'entries.updated': { tournamentId: number };
  'bracket.updated': { tournamentId: number };
  'match.updated': { matchId: number; status: MatchStatus };
}

/** Các hàm xử lý sự kiện truyền vào useTournamentRoom; chỉ cần khai báo sự kiện mình nghe. */
export type RealtimeHandlers = {
  [E in RealtimeEventName]?: (payload: RealtimeEventPayloads[E]) => void;
};

export const RoomEvent = {
  Join: 'tournament.join',
  Leave: 'tournament.leave',
} as const;
