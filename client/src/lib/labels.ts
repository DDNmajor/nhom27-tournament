// Nhãn tiếng Việt cho các giá trị enum. Dùng chung để cả web gọi tên giống nhau.
import type {
  BestOf,
  EntryStatus,
  MatchStatus,
  TournamentFormat,
  TournamentStatus,
} from '../api/types';
import type { BadgeTone } from '../components/ui';

export const formatLabel: Record<TournamentFormat, string> = {
  single_elimination: 'Loại trực tiếp',
  double_elimination: 'Nhánh thắng/thua',
  round_robin: 'Vòng bảng',
};

export const tournamentStatusLabel: Record<TournamentStatus, string> = {
  draft: 'Bản nháp',
  registration: 'Đang đăng ký',
  check_in: 'Đang check-in',
  ongoing: 'Đang đấu',
  finished: 'Đã kết thúc',
};

export const tournamentStatusTone: Record<TournamentStatus, BadgeTone> = {
  draft: 'neutral',
  registration: 'info',
  check_in: 'warning',
  ongoing: 'success',
  finished: 'neutral',
};

export const matchStatusLabel: Record<MatchStatus, string> = {
  pending: 'Chờ người chơi',
  ready: 'Sẵn sàng',
  awaiting_confirmation: 'Chờ xác nhận',
  disputed: 'Tranh chấp',
  completed: 'Đã xong',
};

export const matchStatusTone: Record<MatchStatus, BadgeTone> = {
  pending: 'neutral',
  ready: 'info',
  awaiting_confirmation: 'warning',
  disputed: 'danger',
  completed: 'success',
};

export const entryStatusLabel: Record<EntryStatus, string> = {
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt',
  rejected: 'Bị loại',
};

export const entryStatusTone: Record<EntryStatus, BadgeTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

export const bestOfLabel = (bestOf: BestOf) => `Bo${bestOf}`;

/** "06/12/2026 19:30" theo giờ máy người xem; null → "—". */
export function formatDateTime(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
