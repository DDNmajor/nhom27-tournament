import { TournamentStatus } from './tournament.entity';

// Owner: Lợi (việc #9). Vòng đời một giải: draft → registration → check_in → ongoing → finished.
// Ai đổi bước nào: docs/tournaments.md.

/** Nhãn tiếng Việt cho thông báo lỗi; giống tournamentStatusLabel ở client/src/lib/labels.ts. */
export const TOURNAMENT_STATUS_LABEL: Record<TournamentStatus, string> = {
  [TournamentStatus.Draft]: 'Bản nháp',
  [TournamentStatus.Registration]: 'Đang đăng ký',
  [TournamentStatus.CheckIn]: 'Đang check-in',
  [TournamentStatus.Ongoing]: 'Đang đấu',
  [TournamentStatus.Finished]: 'Đã kết thúc',
};

/**
 * Bước ban tổ chức tự chuyển được (PATCH /tournaments/:id/status), chỉ đi tới, không lùi.
 * Không có check_in → ongoing: bước đó do API sinh nhánh của Dũng (POST /tournaments/:id/bracket).
 */
export const MANUAL_NEXT_STATUS: Partial<Record<TournamentStatus, TournamentStatus>> = {
  [TournamentStatus.Draft]: TournamentStatus.Registration,
  [TournamentStatus.Registration]: TournamentStatus.CheckIn,
  [TournamentStatus.Ongoing]: TournamentStatus.Finished,
};

/** Đã sinh nhánh (đang đấu hoặc đã kết thúc): không đổi được thể thức, số ván, số người tối đa. */
export function hasStarted(status: TournamentStatus): boolean {
  return status === TournamentStatus.Ongoing || status === TournamentStatus.Finished;
}

/** Lý do không chuyển được giải từ `from` sang `to`; null = chuyển được. */
export function statusChangeError(from: TournamentStatus, to: TournamentStatus): string | null {
  if (MANUAL_NEXT_STATUS[from] === to) return null;
  const label = (status: TournamentStatus) => `"${TOURNAMENT_STATUS_LABEL[status]}"`;
  if (from === to) return `Giải đã ở trạng thái ${label(from)}`;
  if (from === TournamentStatus.CheckIn && to === TournamentStatus.Ongoing) {
    return 'Giải chuyển sang "Đang đấu" khi ban tổ chức bấm "Bắt đầu giải" (sinh nhánh), không đổi trực tiếp được';
  }
  const next = MANUAL_NEXT_STATUS[from];
  const hint = next
    ? ` Bước tiếp theo: ${label(next)}.`
    : from === TournamentStatus.CheckIn
      ? ' Bước tiếp theo: bấm "Bắt đầu giải".'
      : '';
  return `Không chuyển được giải từ ${label(from)} sang ${label(to)}.${hint}`;
}
