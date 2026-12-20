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

/** PATCH /users/me: khóa nào không gửi thì giữ nguyên; mainCharacter rỗng/null là xóa. */
export interface UpdateMeInput {
  displayName?: string;
  mainCharacter?: string | null;
}

/** PATCH /users/me/password (trả 204, không có body). */
export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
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

/**
 * Thân của POST /tournaments. Bản gốc: server/src/modules/tournaments/dto/create-tournament.dto.ts.
 * Khóa không gửi thì server dùng mặc định; null = để trống. Ngày giờ là ISO 8601 theo UTC.
 */
export interface CreateTournamentInput {
  name: string;
  game: string;
  description?: string | null;
  rules?: string | null;
  coverUrl?: string | null;
  format?: TournamentFormat;
  bestOf?: BestOf;
  /** null = không chỉnh riêng vòng đặc biệt. */
  bestOfOverrides?: BestOfOverrides | null;
  maxParticipants?: number;
  requireApproval?: boolean;
  registrationEndsAt?: string | null;
  checkInStartsAt?: string | null;
  startsAt?: string | null;
}

/**
 * Thân của PATCH /tournaments/:id (trả Tournament): gửi khóa nào đổi khóa đó. Giải đã bắt đầu thì
 * không đổi được format, bestOf, bestOfOverrides, maxParticipants (409).
 * Bản gốc: server/src/modules/tournaments/dto/update-tournament.dto.ts. Luật: docs/tournaments.md.
 */
export type UpdateTournamentInput = Partial<CreateTournamentInput>;

/** Thân của PATCH /tournaments/:id/status (trả Tournament). Các bước đi được: docs/tournaments.md. */
export interface UpdateTournamentStatusInput {
  status: TournamentStatus;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Tham số tìm và lọc của GET /tournaments (trả Paginated<Tournament>). Khóa nào bỏ trống thì không
 * lọc theo khóa đó. Giải nháp luôn bị ẩn; giải nháp của mình xem ở GET /me/tournaments.
 * Bản gốc: server/src/modules/tournaments/dto/tournament-query.dto.ts.
 */
export interface TournamentQuery {
  /** Tìm trong tên giải và tên game, không phân biệt hoa thường. */
  q?: string;
  /** Đúng tên game. */
  game?: string;
  status?: Exclude<TournamentStatus, 'draft'>;
  format?: TournamentFormat;
  /** Mặc định 1. */
  page?: number;
  /** Mặc định 20, tối đa 100. */
  limit?: number;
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

// ---------- Thứ hạng chung cuộc: GET /tournaments/:id/standings ----------
// Bản gốc: server/src/modules/brackets/standings.ts.

/** Một dòng thứ hạng: mỗi người vào nhánh một dòng, hạng 1 đứng đầu. */
export interface StandingRow {
  rank: number;
  /** "1", "2", "3-4", "5-8"… (đồng hạng ghi dạng "từ-tới"). */
  rankLabel: string;
  entryId: number;
  userId: number;
  displayName: string;
  seed: number | null;
  wins: number;
  losses: number;
  gamesWon: number;
  gamesLost: number;
}

export interface StandingsResponse {
  tournamentId: number;
  tournamentStatus: TournamentStatus;
  /** Rỗng khi chung kết chưa xong (kể cả giải bị kết thúc sớm). */
  items: StandingRow[];
}

// ---------- Người chơi trong giải: GET /tournaments/:id/entries ----------
// Bản gốc: server/src/modules/entries/entry.types.ts. Quy ước: docs/entries.md.

export interface EntryPlayer {
  userId: number;
  displayName: string;
  mainCharacter: string | null;
}

export interface EntryView {
  id: number;
  tournamentId: number;
  status: EntryStatus;
  checkedIn: boolean;
  checkedInAt: string | null;
  /** 1 = mạnh nhất; null = chưa xếp. */
  seed: number | null;
  /** Đấu theo đội (P1). Đấu cá nhân thì cả hai là null. */
  teamName: string | null;
  teamMembers: string[] | null;
  createdAt: string;
  player: EntryPlayer;
}

export interface EntryCounts {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  /** Đã duyệt và đã check-in: số người sẽ vào nhánh nếu bắt đầu giải lúc này. */
  checkedIn: number;
}

export interface EntryListResponse {
  tournamentId: number;
  maxParticipants: number;
  counts: EntryCounts;
  /** Sắp theo hạt giống (chưa có hạt giống xếp sau), rồi theo thời điểm đăng ký. */
  items: EntryView[];
}

// ---------- Đăng ký, duyệt, check-in (Lợi, việc #14) ----------
// Bản gốc: server/src/modules/entries/dto/. Luật: docs/entries.md, mục Phần ghi.

/** POST /tournaments/:id/entries. Cá nhân: `{}`. Đội: có `teamName`, có thể kèm `teamMembers`. */
export interface RegisterEntryInput {
  teamName?: string;
  /** Tối đa 10 người, chỉ là chữ. Chỉ gửi khi có teamName. */
  teamMembers?: string[];
}

/** PATCH /entries/:id (ban tổ chức). Gửi khóa nào đổi khóa đó. */
export interface UpdateEntryInput {
  status?: EntryStatus;
  /** 1..maxParticipants; null = bỏ. Hạt giống đang thuộc người khác thì hai người đổi chỗ. */
  seed?: number | null;
  /** Check-in thay (true) hoặc hủy check-in (false). */
  checkedIn?: boolean;
}

// ---------- Giải của tôi: GET /me/tournaments (Lợi làm API) ----------
// Bản gốc: server/src/modules/entries/entry.types.ts. Khác hồ sơ công khai: có lượt bị loại,
// trạng thái check-in và giải nháp mình tổ chức.

export interface MyEntry {
  tournamentId: number;
  name: string;
  game: string;
  format: TournamentFormat;
  status: TournamentStatus;
  startsAt: string | null;
  checkInStartsAt: string | null;
  entryId: number;
  /** Có cả 'rejected' để người chơi biết mình bị loại. */
  entryStatus: EntryStatus;
  checkedIn: boolean;
  teamName: string | null;
}

export interface MyOrganizedTournament {
  tournamentId: number;
  name: string;
  game: string;
  format: TournamentFormat;
  /** Có cả 'draft'. */
  status: TournamentStatus;
  startsAt: string | null;
}

export interface MyTournamentsResponse {
  /** Mọi giải mình đăng ký, kể cả bị loại; đăng ký mới nhất trước. */
  entries: MyEntry[];
  /** Mọi giải mình tổ chức, kể cả nháp; tạo mới nhất trước. */
  organized: MyOrganizedTournament[];
}

// ---------- Hồ sơ công khai: GET /users/:id ----------
// Bản gốc: server/src/modules/users/user.types.ts. Không có email.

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
  createdAt: string;
  /** Giải đã đăng ký (bỏ lượt bị loại và giải nháp), mới nhất trước. */
  tournaments: ProfileTournament[];
  /** Giải người này tổ chức (bỏ giải nháp), mới nhất trước. */
  organized: OrganizedTournament[];
}

// ---------- Trận đấu và báo tỉ số (Hòa, việc #16) ----------
// Bản gốc: server/src/modules/matches/match.types.ts.

export interface MatchReportView {
  id: number;
  reporterId: number;
  reporterName: string;
  reporterSlot: 1 | 2 | null;
  score1: number;
  score2: number;
  createdAt: string;
}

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

export interface TournamentMatchesResponse {
  tournamentId: number;
  rounds: number;
  items: MatchDetail[];
}

export interface MatchScoreInput {
  score1: number;
  score2: number;
}

/** Một trận đang diễn ra của chính mình: GET /me/matches. */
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

export interface MyMatchesResponse {
  items: MyMatch[];
}

// ---- Thông báo (chuông trên thanh điều hướng) ----

export type NotificationType =
  'entry_approved' | 'check_in_opened' | 'match_ready' | 'score_reported' | 'match_disputed';

export interface NotificationView {
  id: number;
  type: NotificationType;
  message: string;
  /** Trang cần mở khi bấm vào, ví dụ /matches/7. */
  link: string;
  read: boolean;
  createdAt: string;
}

/** GET /me/notifications: tối đa 30 cái mới nhất. */
export interface NotificationListResponse {
  /** Tổng số chưa đọc, tính cả những cái không nằm trong items. */
  unreadCount: number;
  items: NotificationView[];
}

/** POST /uploads: đường dẫn ảnh để đặt vào coverUrl. */
export interface UploadResponse {
  url: string;
}
