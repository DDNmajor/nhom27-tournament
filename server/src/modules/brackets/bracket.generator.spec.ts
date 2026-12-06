import { bracketSize } from './bracket.generator';

describe('bracketSize', () => {
  it.each([
    [2, 2],
    [5, 8],
    [8, 8],
    [9, 16],
  ])('%i người → nhánh %i ô', (n, size) => {
    expect(bracketSize(n)).toBe(size);
  });

  it('báo lỗi khi ít hơn 2 người', () => {
    expect(() => bracketSize(1)).toThrow();
  });
});

// Các ca kiểm thử cần có cho generateSingleElimination (Dũng viết):
describe('generateSingleElimination', () => {
  it.todo('8 người: 7 trận, 3 vòng');
  it.todo('hạt giống 1 và 2 chỉ gặp nhau ở chung kết');
  it.todo('5 người: 3 bye, hạt giống cao được bye trước');
  it.todo('mỗi trận (trừ chung kết) trỏ đúng tới trận kế tiếp và ô 1/2');
});
