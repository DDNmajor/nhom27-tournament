// Owner: Dũng (tuần 1–2). Hàm thuần (không đụng DB) để dễ viết unit test.
// BracketsService sẽ gọi các hàm này rồi lưu kết quả thành các Match.
// Dạng dữ liệu cuối cùng client nhận: bracket.types.ts và docs/bracket.md.

import { singleEliminationBestOf, type BestOf, type BestOfOverrides } from '../tournaments/best-of';

export interface SeededEntry {
  entryId: number;
  /** 1 = mạnh nhất. */
  seed: number;
}

/** Phần cấu hình số ván của giải mà hàm sinh nhánh cần (lấy thẳng từ Tournament). */
export interface BestOfConfig {
  bestOf: BestOf;
  bestOfOverrides: BestOfOverrides | null;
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
  /** Số ván của trận này (bán kết, chung kết có thể khác mức chung). */
  bestOf: BestOf;
  /** Vị trí trận kế tiếp (round + 1). null với trận chung kết. */
  next: { round: number; position: number; slot: 1 | 2 } | null;
}

/** Số lũy thừa của 2 nhỏ nhất ≥ n (8 người → 8, 9 người → 16). */
export function bracketSize(n: number): number {
  if (n < 2) throw new Error('Cần ít nhất 2 người chơi');
  return 2 ** Math.ceil(Math.log2(n));
}

/**
 * Thứ tự hạt giống trên các ô vòng 1 của nhánh `size` ô (size = 2^k).
 * Ô 2i và 2i + 1 là trận vòng 1 vị trí i. Ví dụ 8 ô: [1, 8, 4, 5, 2, 7, 3, 6].
 *
 * Dựng từ nhánh 2 ô [1, 2]: mỗi lần nhân đôi, hạt giống s gặp hạt giống (2m + 1 − s),
 * tức mạnh nhất gặp yếu nhất. Vì vậy tổng hai hạt giống mỗi trận luôn bằng size + 1,
 * và hạt giống 1, 2 nằm ở hai nửa khác nhau → chỉ gặp nhau ở chung kết.
 */
export function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const doubled = order.length * 2;
    order = order.flatMap((s) => [s, doubled + 1 - s]);
  }
  return order;
}

/**
 * Sinh nhánh loại trực tiếp có hạt giống và bye.
 *
 * - `entries` có thể chưa sắp: hàm sắp theo `seed` tăng dần rồi dùng THỨ HẠNG (1, 2, 3…)
 *   chứ không dùng giá trị seed thô, nên seed bị nhảy số (1, 3, 7) vẫn đúng.
 * - n người, nhánh N = bracketSize(n) ô: N − n ô cuối (hạt giống yếu nhất) để trống,
 *   nên N − n hạt giống mạnh nhất được bye. Mỗi trận vòng 1 ghép s với N + 1 − s, mà s ≤ N/2 ≤ n
 *   (vì n > N/2), nên ô 1 luôn có người → không có trận hai ô trống.
 * - Người được bye đã được điền sẵn vào trận vòng 2 tương ứng.
 * - Trả về các trận theo vòng tăng dần, trong vòng theo vị trí tăng dần.
 */
export function generateSingleElimination(
  entries: SeededEntry[],
  config: BestOfConfig,
): PlannedMatch[] {
  const size = bracketSize(entries.length);
  const ids = new Set(entries.map((e) => e.entryId));
  if (ids.size !== entries.length) throw new Error('Có người chơi bị lặp trong danh sách');

  const ranked = [...entries].sort((a, b) => a.seed - b.seed);
  const entryAtSeed = (s: number): number | null => ranked[s - 1]?.entryId ?? null;
  const totalRounds = Math.log2(size);

  const matches: PlannedMatch[] = [];
  for (let round = 1; round <= totalRounds; round++) {
    const count = size / 2 ** round;
    for (let position = 0; position < count; position++) {
      matches.push({
        round,
        position,
        player1EntryId: null,
        player2EntryId: null,
        bestOf: singleEliminationBestOf(round, totalRounds, config),
        next:
          round < totalRounds
            ? {
                round: round + 1,
                position: Math.floor(position / 2),
                slot: position % 2 === 0 ? 1 : 2,
              }
            : null,
      });
    }
  }
  const find = (round: number, position: number) =>
    matches.find((m) => m.round === round && m.position === position)!;

  const order = seedOrder(size);
  for (const match of matches.filter((m) => m.round === 1)) {
    match.player1EntryId = entryAtSeed(order[match.position * 2]);
    match.player2EntryId = entryAtSeed(order[match.position * 2 + 1]);

    // Bye: chỉ ô 2 có thể trống (xem chú thích ở trên). Đưa người ô 1 lên vòng 2 luôn.
    if (match.player2EntryId === null && match.next) {
      const next = find(match.next.round, match.next.position);
      if (match.next.slot === 1) next.player1EntryId = match.player1EntryId;
      else next.player2EntryId = match.player1EntryId;
    }
  }
  return matches;
}
