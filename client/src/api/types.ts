// Kiểu dữ liệu khớp với entity bên server. Sửa entity nào thì sửa kiểu ở đây.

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
  createdAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}
