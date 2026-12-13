import type { BestOf } from '../../api/types';

// Owner: Hòa (việc #16).

/**
 * Kiểm tra tỉ số hợp lệ theo BoN: người thắng đạt ceil(N/2) ván, người thua ít hơn.
 * Bản sao của isValidScore ở server/src/modules/tournaments/best-of.ts (server mới là chuẩn):
 * sửa luật bên đó thì sửa cả ở đây.
 */
export function isValidScore(bestOf: BestOf, score1: number, score2: number): boolean {
  const toWin = Math.ceil(bestOf / 2);
  const ok = (win: number, lose: number) =>
    Number.isInteger(lose) && win === toWin && lose >= 0 && lose < toWin;
  return ok(score1, score2) || ok(score2, score1);
}

/** Chỉ nhận số nguyên không âm; chuỗi rỗng hoặc có ký tự lạ trả null. */
export function parseScoreInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  return Number(trimmed);
}

export function scoreHint(bestOf: BestOf): string {
  const toWin = Math.ceil(bestOf / 2);
  if (toWin === 1) return 'Bo1: người thắng đạt 1 ván (1-0 hoặc 0-1).';
  return `Bo${bestOf}: người thắng đạt ${toWin} ván (ví dụ ${toWin}-0, ${toWin}-${toWin - 1}).`;
}

export function matchRoundLabel(round: number, totalRounds?: number): string {
  if (totalRounds != null) {
    if (round === totalRounds) return 'Chung kết';
    if (round === totalRounds - 1) return 'Bán kết';
    if (round === totalRounds - 2) return 'Tứ kết';
  }
  return `Vòng ${round}`;
}
