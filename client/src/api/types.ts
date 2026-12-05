// Kiểu dữ liệu khớp với entity bên server. Sửa entity nào thì sửa kiểu ở đây.

export type TournamentFormat = 'single_elimination' | 'double_elimination' | 'round_robin';

export type TournamentStatus = 'draft' | 'registration' | 'check_in' | 'ongoing' | 'finished';

export interface Tournament {
  id: number;
  name: string;
  game: string;
  description: string | null;
  rules: string | null;
  format: TournamentFormat;
  status: TournamentStatus;
  maxParticipants: number;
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
