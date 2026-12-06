import type { TournamentFormat, TournamentStatus } from '../tournaments/tournament.entity';
import type { EntryStatus } from './entry.entity';

// Dạng dữ liệu lượt đăng ký trả về client. Lợi (ghi), Khánh (tab Người chơi), Dũng (bắt đầu giải)
// dùng chung. Bản sao phía client: client/src/api/types.ts. Quy ước: docs/entries.md.

export interface EntryPlayer {
  userId: number;
  displayName: string;
  mainCharacter: string | null;
}

export interface EntryView {
  id: number;
  tournamentId: number;
  status: EntryStatus;
  /** true khi đã check-in (checkedInAt khác null). */
  checkedIn: boolean;
  /** Thời điểm check-in, ISO 8601. */
  checkedInAt: string | null;
  /** 1 = mạnh nhất; null = chưa xếp. */
  seed: number | null;
  /** Đấu theo đội (P1). Đấu cá nhân thì cả hai là null. */
  teamName: string | null;
  teamMembers: string[] | null;
  /** Thời điểm đăng ký, ISO 8601. */
  createdAt: string;
  player: EntryPlayer;
}

export interface EntryCounts {
  /** Mọi lượt đăng ký, kể cả bị loại. */
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  /** Đã duyệt và đã check-in: số người sẽ vào nhánh nếu bắt đầu giải lúc này. */
  checkedIn: number;
}

/** GET /tournaments/:id/entries */
export interface EntryListResponse {
  tournamentId: number;
  maxParticipants: number;
  counts: EntryCounts;
  /** Sắp theo hạt giống (người chưa có hạt giống xếp sau), rồi theo thời điểm đăng ký. */
  items: EntryView[];
}

// ---------- GET /me/tournaments (Lợi làm API, Khánh làm trang "Giải của tôi") ----------
// Khác hồ sơ công khai GET /users/:id: chỉ chính người đó xem, nên CÓ lượt bị loại, trạng thái
// check-in và giải nháp mình tổ chức.

/** Một giải mình đã đăng ký. */
export interface MyEntry {
  tournamentId: number;
  name: string;
  game: string;
  format: TournamentFormat;
  status: TournamentStatus;
  /** ISO 8601. */
  startsAt: string | null;
  /** ISO 8601; để nhắc "sắp mở check-in". */
  checkInStartsAt: string | null;
  entryId: number;
  /** Có cả 'rejected' để người chơi biết mình bị loại. */
  entryStatus: EntryStatus;
  checkedIn: boolean;
  teamName: string | null;
}

/** Một giải mình tổ chức. */
export interface MyOrganizedTournament {
  tournamentId: number;
  name: string;
  game: string;
  format: TournamentFormat;
  /** Có cả 'draft': đây là chỗ duy nhất ban tổ chức tìm lại giải nháp của mình. */
  status: TournamentStatus;
  startsAt: string | null;
}

/** GET /me/tournaments */
export interface MyTournamentsResponse {
  /** Mọi giải mình đăng ký, kể cả bị loại và giải đã kết thúc; đăng ký mới nhất trước. */
  entries: MyEntry[];
  /** Mọi giải mình tổ chức (organizerId = mình), kể cả nháp; tạo mới nhất trước. */
  organized: MyOrganizedTournament[];
}
