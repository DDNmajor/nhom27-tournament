import {
  bracketSize,
  generateSingleElimination,
  seedOrder,
  type BestOfConfig,
  type PlannedMatch,
  type SeededEntry,
} from './bracket.generator';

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

describe('seedOrder', () => {
  it.each([
    [2, [1, 2]],
    [4, [1, 4, 2, 3]],
    [8, [1, 8, 4, 5, 2, 7, 3, 6]],
  ])('nhánh %i ô', (size, order) => {
    expect(seedOrder(size)).toEqual(order);
  });

  it('16 ô: mỗi trận vòng 1 có tổng hạt giống = 17, đủ 1..16', () => {
    const order = seedOrder(16);
    expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    for (let i = 0; i < 16; i += 2) expect(order[i] + order[i + 1]).toBe(17);
  });
});

// Entry id = 100 + seed để phân biệt id với hạt giống trong test.
const id = (seed: number) => 100 + seed;
function seeded(n: number): SeededEntry[] {
  return Array.from({ length: n }, (_, i) => ({ entryId: id(i + 1), seed: i + 1 }));
}
const BO3: BestOfConfig = { bestOf: 3, bestOfOverrides: null };

const at = (matches: PlannedMatch[], round: number, position: number) =>
  matches.find((m) => m.round === round && m.position === position)!;
const roundOf = (matches: PlannedMatch[], round: number) =>
  matches.filter((m) => m.round === round);
const isBye = (m: PlannedMatch) =>
  m.round === 1 && (m.player1EntryId === null) !== (m.player2EntryId === null);

/** Ô vòng 1 (0..size-1, ô 2i và 2i + 1 thuộc trận vị trí i) của hạt giống `seed`. */
function firstRoundSlot(matches: PlannedMatch[], seed: number): number {
  for (const m of roundOf(matches, 1)) {
    if (m.player1EntryId === id(seed)) return m.position * 2;
    if (m.player2EntryId === id(seed)) return m.position * 2 + 1;
  }
  throw new Error(`Không thấy hạt giống ${seed} ở vòng 1`);
}

describe('generateSingleElimination', () => {
  describe.each([
    // n người, số ô, số vòng, số bye
    [2, 2, 1, 0],
    [4, 4, 2, 0],
    [5, 8, 3, 3],
    [8, 8, 3, 0],
    [13, 16, 4, 3],
    [16, 16, 4, 0],
  ])('%i người', (n, size, rounds, byes) => {
    const matches = generateSingleElimination(seeded(n), BO3);

    it(`nhánh ${size} ô: ${size - 1} trận, ${rounds} vòng, mỗi vòng giảm một nửa`, () => {
      expect(matches).toHaveLength(size - 1);
      for (let r = 1; r <= rounds; r++) {
        const row = roundOf(matches, r);
        expect(row).toHaveLength(size / 2 ** r);
        expect(row.map((m) => m.position)).toEqual(row.map((_, i) => i));
      }
      expect(roundOf(matches, rounds + 1)).toHaveLength(0);
    });

    it('mỗi người có mặt đúng một lần ở vòng 1, không trận nào trống cả hai ô', () => {
      const ids = roundOf(matches, 1).flatMap((m) => [m.player1EntryId, m.player2EntryId]);
      expect(ids.filter((x) => x !== null).sort()).toEqual(
        seeded(n)
          .map((e) => e.entryId)
          .sort(),
      );
      for (const m of roundOf(matches, 1)) expect(m.player1EntryId).not.toBeNull();
    });

    it(`${byes} bye, rơi vào ${byes} hạt giống mạnh nhất`, () => {
      const byeSeeds = roundOf(matches, 1)
        .filter(isBye)
        .map((m) => (m.player1EntryId ?? m.player2EntryId)! - 100)
        .sort((a, b) => a - b);
      expect(byeSeeds).toEqual(Array.from({ length: byes }, (_, i) => i + 1));
    });

    it('người được bye đã có mặt ở đúng ô của trận vòng 2', () => {
      for (const m of roundOf(matches, 1).filter(isBye)) {
        const next = at(matches, m.next!.round, m.next!.position);
        const slotPlayer = m.next!.slot === 1 ? next.player1EntryId : next.player2EntryId;
        expect(slotPlayer).toBe(m.player1EntryId);
      }
      // Vòng 2 trở đi chỉ có người nhờ bye; các ô còn lại chờ kết quả.
      const filled = matches
        .filter((m) => m.round > 1)
        .flatMap((m) => [m.player1EntryId, m.player2EntryId])
        .filter((x) => x !== null);
      expect(filled).toHaveLength(rounds > 1 ? byes : 0);
    });

    it('mỗi trận (trừ chung kết) trỏ tới (r + 1, ⌊p/2⌋), ô (p mod 2) + 1', () => {
      for (const m of matches) {
        if (m.round === rounds) {
          expect(m.next).toBeNull();
        } else {
          expect(m.next).toEqual({
            round: m.round + 1,
            position: Math.floor(m.position / 2),
            slot: (m.position % 2) + 1,
          });
        }
      }
    });

    if (n >= 4) {
      it('hạt giống 1 và 2 ở hai nửa nhánh → chỉ gặp nhau ở chung kết', () => {
        const half = size / 2; // số ô vòng 1 của mỗi nửa
        expect(firstRoundSlot(matches, 1)).toBeLessThan(half);
        expect(firstRoundSlot(matches, 2)).toBeGreaterThanOrEqual(half);
      });

      it('hạt giống 1–4 ở bốn phần tư khác nhau → chỉ gặp nhau từ bán kết', () => {
        // Ô vòng 1 (0..size-1) của mỗi hạt giống; mỗi phần tư gồm size / 4 ô liền nhau.
        const quarters = [1, 2, 3, 4].map((s) =>
          Math.floor(firstRoundSlot(matches, s) / (size / 4)),
        );
        expect(new Set(quarters).size).toBe(4);
      });
    }
  });

  it('8 người: vòng 1 là 1–8, 4–5, 2–7, 3–6', () => {
    const pairs = roundOf(generateSingleElimination(seeded(8), BO3), 1).map((m) => [
      m.player1EntryId! - 100,
      m.player2EntryId! - 100,
    ]);
    expect(pairs).toEqual([
      [1, 8],
      [4, 5],
      [2, 7],
      [3, 6],
    ]);
  });

  it('5 người: hạt giống 1, 2, 3 được bye; trận thật duy nhất là 4–5', () => {
    const matches = generateSingleElimination(seeded(5), BO3);
    const real = roundOf(matches, 1).filter((m) => !isBye(m));
    expect(real).toHaveLength(1);
    expect([real[0].player1EntryId, real[0].player2EntryId]).toEqual([id(4), id(5)]);
    // Bán kết: 1 chờ người thắng 4–5; 2 gặp 3 ngay.
    expect(at(matches, 2, 0)).toMatchObject({ player1EntryId: id(1), player2EntryId: null });
    expect(at(matches, 2, 1)).toMatchObject({ player1EntryId: id(2), player2EntryId: id(3) });
  });

  it('sắp theo seed dù đầu vào lộn xộn và seed nhảy số', () => {
    const input: SeededEntry[] = [
      { entryId: 7, seed: 30 },
      { entryId: 5, seed: 2 },
      { entryId: 9, seed: 11 },
      { entryId: 3, seed: 5 },
    ];
    const pairs = roundOf(generateSingleElimination(input, BO3), 1).map((m) => [
      m.player1EntryId,
      m.player2EntryId,
    ]);
    // Thứ hạng: 5 (1), 3 (2), 9 (3), 7 (4) → 1–4, 2–3.
    expect(pairs).toEqual([
      [5, 7],
      [3, 9],
    ]);
  });

  it('bestOf: mức chung cho vòng thường, ghi đè cho bán kết và chung kết', () => {
    const matches = generateSingleElimination(seeded(16), {
      bestOf: 1,
      bestOfOverrides: { semiFinal: 3, final: 5 },
    });
    expect(roundOf(matches, 1).every((m) => m.bestOf === 1)).toBe(true);
    expect(roundOf(matches, 2).every((m) => m.bestOf === 1)).toBe(true);
    expect(roundOf(matches, 3).every((m) => m.bestOf === 3)).toBe(true);
    expect(at(matches, 4, 0).bestOf).toBe(5);
  });

  it('bestOf: không ghi đè thì mọi trận dùng mức chung', () => {
    const matches = generateSingleElimination(seeded(8), { bestOf: 5, bestOfOverrides: null });
    expect(matches.every((m) => m.bestOf === 5)).toBe(true);
  });

  it('2 người: chỉ một trận chung kết, dùng bestOf chung kết', () => {
    const matches = generateSingleElimination(seeded(2), {
      bestOf: 1,
      bestOfOverrides: { final: 3 },
    });
    expect(matches).toEqual([
      {
        round: 1,
        position: 0,
        player1EntryId: id(1),
        player2EntryId: id(2),
        bestOf: 3,
        next: null,
      },
    ]);
  });

  it('báo lỗi khi ít hơn 2 người', () => {
    expect(() => generateSingleElimination(seeded(1), BO3)).toThrow();
    expect(() => generateSingleElimination([], BO3)).toThrow();
  });

  it('báo lỗi khi một người bị lặp', () => {
    expect(() =>
      generateSingleElimination(
        [
          { entryId: 1, seed: 1 },
          { entryId: 1, seed: 2 },
        ],
        BO3,
      ),
    ).toThrow();
  });
});
