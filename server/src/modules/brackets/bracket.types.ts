// HỢP ĐỒNG DỮ LIỆU NHÁNH ĐẤU giữa Dũng (sinh nhánh), Hòa (vẽ nhánh, báo tỉ số) và Khánh (trang giải).
// Bản sao bên client: client/src/api/types.ts. Sửa một bên thì sửa cả bên kia + docs/bracket.md.
import type { BestOf } from '../tournaments/best-of';
import type { TournamentFormat, TournamentStatus } from '../tournaments/tournament.entity';
import type { MatchStatus } from '../matches/match.entity';

/** Một người chơi trong trận (lấy từ lượt đăng ký + tài khoản). */
export interface BracketPlayer {
  entryId: number;
  userId: number;
  displayName: string;
  /** 1 = mạnh nhất; null = chưa xếp. */
  seed: number | null;
}

/** Một trận trong nhánh, đúng thứ tự vẽ. */
export interface BracketMatch {
  id: number;
  /** 1 = vòng đầu; vòng cuối là chung kết. */
  round: number;
  /** Vị trí trong vòng, từ 0, từ trên xuống. Vòng r có (số ô / 2^r) trận. */
  position: number;
  /** Số bảng (vòng bảng); null với nhánh loại trực tiếp. */
  groupNo: number | null;
  bestOf: BestOf;
  status: MatchStatus;
  /** null = chưa có người (chờ trận trước) hoặc là ô trống của trận bye. */
  player1: BracketPlayer | null;
  player2: BracketPlayer | null;
  /** Số ván thắng của player1 / player2; null khi chưa có kết quả. */
  score1: number | null;
  score2: number | null;
  winnerEntryId: number | null;
  /** Người thắng đi tiếp vào trận nào, ô 1 hay ô 2. null với chung kết. */
  nextMatchId: number | null;
  nextMatchSlot: 1 | 2 | null;
  /**
   * Trận bye: vòng 1, chỉ có một người, status = completed, người đó thắng luôn, không có tỉ số.
   * Vẽ thành ô mờ "BYE" thay vì ẩn đi, để cây nhánh luôn đủ hình.
   */
  isBye: boolean;
}

/** GET /api/tournaments/:id/bracket */
export interface BracketResponse {
  tournamentId: number;
  format: TournamentFormat;
  tournamentStatus: TournamentStatus;
  /** Số vòng (0 khi chưa sinh nhánh). */
  rounds: number;
  /** Sắp theo round rồi position. Rỗng khi chưa sinh nhánh. */
  matches: BracketMatch[];
}
