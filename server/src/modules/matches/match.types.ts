// Owner: Hòa (việc #16). Bản sao phía client: client/src/api/types.ts.
import type { BracketMatch } from '../brackets/bracket.types';
import type { TournamentStatus } from '../tournaments/tournament.entity';

/** Một lượt báo tỉ số của người chơi trong trận. */
export interface MatchReportView {
  id: number;
  reporterId: number;
  reporterName: string;
  reporterSlot: 1 | 2 | null;
  score1: number;
  score2: number;
  createdAt: string;
}

/** GET /api/matches/:id và phần tử trong GET /api/tournaments/:id/matches. */
export interface MatchDetail extends BracketMatch {
  /** Tổng số vòng của nhánh (giống BracketResponse.rounds), để gọi tên vòng. */
  rounds: number;
  tournamentId: number;
  tournamentName: string;
  tournamentOrganizerId: number | null;
  tournamentStatus: TournamentStatus;
  updatedAt: string;
  reports: MatchReportView[];
}

/** GET /api/tournaments/:id/matches (trận tranh chấp xếp lên đầu cho trang quản lý). */
export interface TournamentMatchesResponse {
  tournamentId: number;
  rounds: number;
  items: MatchDetail[];
}
