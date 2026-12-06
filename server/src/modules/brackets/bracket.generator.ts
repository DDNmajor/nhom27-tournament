// Owner: Dũng (tuần 1–2). Hàm thuần (không đụng DB) để dễ viết unit test.
// BracketsService sẽ gọi các hàm này rồi lưu kết quả thành các Match.
// Dạng dữ liệu cuối cùng client nhận: bracket.types.ts và docs/bracket.md.

export interface SeededEntry {
  entryId: number;
  /** 1 = mạnh nhất. */
  seed: number;
}

/**
 * Một trận dự kiến. Quy ước đã thống nhất với Hòa (vẽ nhánh), xem docs/bracket.md:
 * - Nhánh luôn đủ hình: bracketSize(n) / 2 trận ở vòng 1, rồi mỗi vòng giảm một nửa.
 * - Bye: trận vòng 1 chỉ có MỘT người (ô kia null). Người đó thắng luôn và đã có mặt
 *   ở trận vòng 2 tương ứng. Không bao giờ có trận vòng 1 mà cả hai ô đều null.
 * - Trận ở vòng r, vị trí p đi tiếp vào vòng r + 1, vị trí floor(p / 2), ô (p % 2) + 1.
 * - Số ván từng trận: singleEliminationBestOf(round, totalRounds, tournament) trong
 *   tournaments/best-of.ts.
 */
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
  throw new Error('TODO(Dũng): sinh nhánh loại trực tiếp');
}
