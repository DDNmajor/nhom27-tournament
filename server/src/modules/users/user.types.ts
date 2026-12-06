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
