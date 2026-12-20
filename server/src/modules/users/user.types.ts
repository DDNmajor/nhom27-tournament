import type { EntryStatus } from '../entries/entry.entity';
import type { TournamentFormat, TournamentStatus } from '../tournaments/tournament.entity';

// Hồ sơ công khai: GET /users/:id. Bản sao phía client: client/src/api/types.ts.
// KHÔNG có email hay vai trò: ai cũng xem được trang này.

export interface ProfileTournament {
  tournamentId: number;
  name: string;
  game: string;
  format: TournamentFormat;
  status: TournamentStatus;
  startsAt: string | null;
  entryId: number;
  entryStatus: EntryStatus;
  teamName: string | null;
  /** Thứ hạng cuối khi giải đã kết thúc và đấu xong chung kết; null nếu chưa có. */
  placement: Placement | null;
}

/** Hạng cuối trong một giải. Đồng hạng: rank = hạng cao nhất của nhóm, label dạng "3-4". */
export interface Placement {
  rank: number;
  label: string;
}

export interface OrganizedTournament {
  tournamentId: number;
  name: string;
  game: string;
  status: TournamentStatus;
  startsAt: string | null;
}

export interface PublicProfile {
  id: number;
  displayName: string;
  mainCharacter: string | null;
  /** Ngày tạo tài khoản, ISO 8601. */
  createdAt: string;
  /** Giải đã đăng ký (bỏ lượt bị loại và giải nháp), mới nhất trước. */
  tournaments: ProfileTournament[];
  /** Giải người này tổ chức (bỏ giải nháp), mới nhất trước. */
  organized: OrganizedTournament[];
}
