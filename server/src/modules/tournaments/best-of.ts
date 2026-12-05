import { TournamentFormat } from './tournament.entity';

// Số ván mỗi trận (Bo). Owner: Hòa (ghi vào từng trận khi sinh nhánh), Khánh (kiểm tra tỉ số).

export const BEST_OF_VALUES = [1, 3, 5, 7] as const;
export type BestOf = (typeof BEST_OF_VALUES)[number];

/**
 * Số ván riêng cho vòng đặc biệt, khi ban tổ chức tick "Chỉnh riêng vòng đặc biệt".
 * Thiếu khóa nào thì vòng đó dùng mức chung `tournaments.bestOf`.
 */
export interface BestOfOverrides {
  /** Loại trực tiếp: bán kết. */
  semiFinal?: BestOf;
  /** Loại trực tiếp: chung kết. */
  final?: BestOf;
  /** Nhánh thắng/thua: chung kết nhánh thắng. */
  winnersFinal?: BestOf;
  /** Nhánh thắng/thua: chung kết nhánh thua. */
  losersFinal?: BestOf;
  /** Nhánh thắng/thua: chung kết tổng. */
  grandFinal?: BestOf;
}

/** Khóa ghi đè dùng được với từng thể thức. Vòng bảng: mọi trận như nhau. */
export const OVERRIDE_KEYS_BY_FORMAT: Record<TournamentFormat, (keyof BestOfOverrides)[]> = {
  [TournamentFormat.SingleElimination]: ['semiFinal', 'final'],
  [TournamentFormat.DoubleElimination]: ['winnersFinal', 'losersFinal', 'grandFinal'],
  [TournamentFormat.RoundRobin]: [],
};

/**
 * Chỉ giữ các khóa có giá trị. Cần thiết vì DTO sau khi chuyển từ JSON có sẵn mọi thuộc tính
 * (giá trị `undefined`), kể cả khóa người dùng không gửi. Không còn khóa nào → null.
 */
export function compactOverrides(
  overrides: BestOfOverrides | null | undefined,
): BestOfOverrides | null {
  if (!overrides) return null;
  const entries = Object.entries(overrides).filter(([, value]) => value != null);
  return entries.length > 0 ? (Object.fromEntries(entries) as BestOfOverrides) : null;
}

/** Các khóa trong `overrides` không hợp với thể thức `format` (rỗng = hợp lệ). */
export function invalidOverrideKeys(
  format: TournamentFormat,
  overrides: BestOfOverrides | null | undefined,
): string[] {
  const allowed: string[] = OVERRIDE_KEYS_BY_FORMAT[format];
  return Object.keys(compactOverrides(overrides) ?? {}).filter((key) => !allowed.includes(key));
}

/**
 * Tỉ số hợp lệ của một trận BoN: người thắng thắng đúng ceil(N/2) ván,
 * người thua ít hơn số đó. Ví dụ Bo3: 2-0, 2-1 hợp lệ; 3-1, 1-1 không hợp lệ.
 */
export function isValidScore(bestOf: BestOf, score1: number, score2: number): boolean {
  const toWin = Math.ceil(bestOf / 2);
  const ok = (win: number, lose: number) =>
    Number.isInteger(lose) && win === toWin && lose >= 0 && lose < toWin;
  return ok(score1, score2) || ok(score2, score1);
}
