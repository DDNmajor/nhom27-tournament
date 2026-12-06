// Kiểu dữ liệu khớp với entity / response bên server. Sửa server thì sửa kiểu ở đây.

// ---------- Tài khoản ----------

export type UserRole = 'player' | 'admin';

/** Tài khoản như server trả về (không bao giờ có mật khẩu). */
export interface PublicUser {
  id: number;
  email: string;
  displayName: string;
  role: UserRole;
  mainCharacter: string | null;
}

/** POST /auth/login, POST /auth/register */
export interface AuthResponse {
  accessToken: string;
  user: PublicUser;
}

// ---------- Giải đấu ----------

export type TournamentFormat = 'single_elimination' | 'double_elimination' | 'round_robin';

export type TournamentStatus = 'draft' | 'registration' | 'check_in' | 'ongoing' | 'finished';

/** Số ván mỗi trận (Bo1/Bo3/Bo5/Bo7). */
export type BestOf = 1 | 3 | 5 | 7;

/**
 * Số ván riêng cho vòng đặc biệt (ô tick "Chỉnh riêng vòng đặc biệt").
 * Loại trực tiếp: semiFinal, final. Nhánh thắng/thua: winnersFinal, losersFinal, grandFinal.
 * Vòng bảng: không có (null).
 */
export interface BestOfOverrides {
  semiFinal?: BestOf;
  final?: BestOf;
  winnersFinal?: BestOf;
  losersFinal?: BestOf;
  grandFinal?: BestOf;
}

export interface Tournament {
  id: number;
  name: string;
  game: string;
  description: string | null;
  rules: string | null;
  format: TournamentFormat;
  status: TournamentStatus;
  maxParticipants: number;
  requireApproval: boolean;
  bestOf: BestOf;
  bestOfOverrides: BestOfOverrides | null;
  coverUrl: string | null;
  registrationEndsAt: string | null;
  checkInStartsAt: string | null;
  startsAt: string | null;
  /** Người tạo giải = ban tổ chức. null ở giải cũ tạo trước khi có đăng nhập. */
  organizerId: number | null;
  createdAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

// ---------- Đăng ký, trận đấu ----------

export type EntryStatus = 'pending' | 'approved' | 'rejected';

export type MatchStatus =
  | 'pending' // chưa đủ 2 người
  | 'ready' // đủ 2 người, chờ báo tỉ số
  | 'awaiting_confirmation' // một bên đã báo
  | 'disputed' // hai bên báo khác nhau
  | 'completed';

// ---------- Nhánh đấu: GET /tournaments/:id/bracket ----------
// Bản gốc: server/src/modules/brackets/bracket.types.ts. Quy ước: docs/bracket.md.

export interface BracketPlayer {
  entryId: number;
  userId: number;
  displayName: string;
  /** 1 = mạnh nhất; null = chưa xếp. */
  seed: number | null;
}

export interface BracketMatch {
  id: number;
  /** 1 = vòng đầu; vòng cuối là chung kết. */
  round: number;
  /** Vị trí trong vòng, từ 0, từ trên xuống. */
  position: number;
  groupNo: number | null;
  bestOf: BestOf;
  status: MatchStatus;
  /** null = chưa có người (chờ trận trước) hoặc ô trống của trận bye. */
  player1: BracketPlayer | null;
  player2: BracketPlayer | null;
  score1: number | null;
  score2: number | null;
  winnerEntryId: number | null;
  nextMatchId: number | null;
  nextMatchSlot: 1 | 2 | null;
  /** Trận bye: vòng 1, một người, đã xong, không có tỉ số. Vẽ ô "BYE" mờ. */
  isBye: boolean;
}

export interface BracketResponse {
  tournamentId: number;
  format: TournamentFormat;
  tournamentStatus: TournamentStatus;
  /** 0 khi chưa sinh nhánh. */
  rounds: number;
  /** Sắp theo round rồi position. */
  matches: BracketMatch[];
}
