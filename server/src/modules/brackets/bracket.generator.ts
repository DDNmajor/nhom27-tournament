// Owner: Hòa (tuần 1–2). Hàm thuần (không đụng DB) để dễ viết unit test.
// BracketsService sẽ gọi các hàm này rồi lưu kết quả thành các Match.

export interface SeededEntry {
  entryId: number;
  /** 1 = mạnh nhất. */
  seed: number;
}

export interface PlannedMatch {
  round: number;
  position: number;
  player1EntryId: number | null;
  player2EntryId: number | null;
  /** Vị trí trận kế tiếp (round + 1). null với trận chung kết. */
  next: { round: number; position: number; slot: 1 | 2 } | null;
}

/** Số lũy thừa của 2 nhỏ nhất ≥ n (8 người → 8, 9 người → 16). */
export function bracketSize(n: number): number {
  if (n < 2) throw new Error('Cần ít nhất 2 người chơi');
  return 2 ** Math.ceil(Math.log2(n));
}

/** Sinh nhánh loại trực tiếp có hạt giống và bye. */
export function generateSingleElimination(_entries: SeededEntry[]): PlannedMatch[] {
  throw new Error('TODO(Hòa): sinh nhánh loại trực tiếp');
}
