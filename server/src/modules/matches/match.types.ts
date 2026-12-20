// Owner: Hòa (việc #16). Bản sao phía client: client/src/api/types.ts.
import type { BracketMatch, BracketPlayer } from '../brackets/bracket.types';
import type { BestOf } from '../tournaments/best-of';
import type { TournamentStatus } from '../tournaments/tournament.entity';
import type { MatchStatus } from './match.entity';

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

/** Một trận đang diễn ra của chính mình (dùng cho trang "Giải của tôi"). */
export interface MyMatch {
  id: number;
  tournamentId: number;
  tournamentName: string;
  game: string;
  round: number;
  /** Tổng số vòng của nhánh để gọi tên vòng (Tứ kết, Bán kết, Chung kết). */
  rounds: number;
  bestOf: BestOf;
  status: MatchStatus;
  opponent: BracketPlayer;
  /** true khi mình chưa báo tỉ số (cần vào báo hoặc xác nhận tỉ số đối thủ). */
  needsMyReport: boolean;
  /** Tỉ số mình đã báo theo góc nhìn (điểm mình - điểm đối thủ); null nếu mình chưa báo. */
  myReport: { myScore: number; opponentScore: number } | null;
  /** Tỉ số đối thủ đã báo theo góc nhìn (điểm mình - điểm đối thủ); null nếu đối thủ chưa báo. */
  opponentReport: { myScore: number; opponentScore: number } | null;
  updatedAt: string;
}

/** GET /api/me/matches */
export interface MyMatchesResponse {
  items: MyMatch[];
}
