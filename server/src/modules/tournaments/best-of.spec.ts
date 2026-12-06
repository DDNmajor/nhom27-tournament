import {
  type BestOfOverrides,
  compactOverrides,
  invalidOverrideKeys,
  isValidScore,
  singleEliminationBestOf,
} from './best-of';
import { TournamentFormat } from './tournament.entity';

describe('isValidScore', () => {
  it('Bo1: chỉ 1-0 hoặc 0-1', () => {
    expect(isValidScore(1, 1, 0)).toBe(true);
    expect(isValidScore(1, 0, 1)).toBe(true);
    expect(isValidScore(1, 1, 1)).toBe(false);
    expect(isValidScore(1, 0, 0)).toBe(false);
  });

  it('Bo3: 2-0, 2-1 hợp lệ; 3-1, 1-1, 2-2 không', () => {
    expect(isValidScore(3, 2, 0)).toBe(true);
    expect(isValidScore(3, 1, 2)).toBe(true);
    expect(isValidScore(3, 3, 1)).toBe(false);
    expect(isValidScore(3, 1, 1)).toBe(false);
    expect(isValidScore(3, 2, 2)).toBe(false);
  });

  it('Bo7: 4-3 hợp lệ; 4-4, -1-4 không', () => {
    expect(isValidScore(7, 4, 3)).toBe(true);
    expect(isValidScore(7, 4, 4)).toBe(false);
    expect(isValidScore(7, -1, 4)).toBe(false);
  });
});

describe('invalidOverrideKeys', () => {
  it('loại trực tiếp chỉ nhận bán kết, chung kết', () => {
    expect(
      invalidOverrideKeys(TournamentFormat.SingleElimination, { semiFinal: 5, final: 7 }),
    ).toEqual([]);
    expect(invalidOverrideKeys(TournamentFormat.SingleElimination, { grandFinal: 5 })).toEqual([
      'grandFinal',
    ]);
  });

  it('nhánh thắng/thua chỉ nhận 3 trận chung kết', () => {
    expect(
      invalidOverrideKeys(TournamentFormat.DoubleElimination, {
        winnersFinal: 5,
        losersFinal: 5,
        grandFinal: 7,
      }),
    ).toEqual([]);
    expect(invalidOverrideKeys(TournamentFormat.DoubleElimination, { final: 5 })).toEqual([
      'final',
    ]);
  });

  it('vòng bảng không nhận ghi đè; null luôn hợp lệ', () => {
    expect(invalidOverrideKeys(TournamentFormat.RoundRobin, { final: 5 })).toEqual(['final']);
    expect(invalidOverrideKeys(TournamentFormat.RoundRobin, null)).toEqual([]);
  });

  it('bỏ qua khóa có giá trị undefined (DTO sau khi chuyển từ JSON có sẵn mọi thuộc tính)', () => {
    const fromDto: BestOfOverrides = {
      semiFinal: 5,
      final: 7,
      winnersFinal: undefined,
      grandFinal: undefined,
    };
    expect(invalidOverrideKeys(TournamentFormat.SingleElimination, fromDto)).toEqual([]);
  });
});

describe('compactOverrides', () => {
  it('chỉ giữ khóa có giá trị; không còn gì thì null', () => {
    expect(compactOverrides({ final: 7, grandFinal: undefined })).toEqual({ final: 7 });
    expect(compactOverrides({ semiFinal: undefined })).toBeNull();
    expect(compactOverrides({})).toBeNull();
    expect(compactOverrides(null)).toBeNull();
  });
});

describe('singleEliminationBestOf', () => {
  const t = { bestOf: 3 as const, bestOfOverrides: { semiFinal: 5 as const, final: 7 as const } };

  it('nhánh 8 người (3 vòng): vòng 1 Bo3, bán kết Bo5, chung kết Bo7', () => {
    expect([1, 2, 3].map((r) => singleEliminationBestOf(r, 3, t))).toEqual([3, 5, 7]);
  });

  it('không chỉnh riêng thì mọi vòng như nhau', () => {
    const plain = { bestOf: 1 as const, bestOfOverrides: null };
    expect([1, 2, 3].map((r) => singleEliminationBestOf(r, 3, plain))).toEqual([1, 1, 1]);
  });

  it('chỉ chỉnh chung kết: bán kết dùng mức chung', () => {
    const finalOnly = { bestOf: 3 as const, bestOfOverrides: { final: 5 as const } };
    expect([1, 2].map((r) => singleEliminationBestOf(r, 2, finalOnly))).toEqual([3, 5]);
  });
});
