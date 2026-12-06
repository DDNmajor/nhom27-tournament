// Dữ liệu GIẢ cho nhánh đấu, đúng dạng GET /api/tournaments/:id/bracket (docs/bracket.md).
// Khánh dùng để vẽ nhánh khi chưa có thuật toán của Hòa. Xem trực tiếp: /dev/bracket
// Thêm tình huống mới: thêm một mục vào `bracketFixtures` ở cuối file.
import type {
  BestOf,
  BracketMatch,
  BracketPlayer,
  BracketResponse,
  MatchStatus,
} from '../../api/types';

// prettier-ignore
const NAMES = [
  'Akira', 'Bình An', 'Cáo Đen', 'Dũng Sĩ', 'Én Bạc', 'Gió Lốc', 'Hổ Vằn', 'Ít Nói',
  'Khói', 'Lửa Xanh', 'Mèo Mun', 'Nấm Lùn', 'Ốc Sên', 'Phượng', 'Quạ', 'Rồng Con',
];

/** Thứ tự hạt giống vòng 1 (viết tay cho dữ liệu giả; thuật toán thật là việc của Hòa). */
const SEED_ORDER: Record<number, number[]> = {
  2: [1, 2],
  4: [1, 4, 2, 3],
  8: [1, 8, 4, 5, 2, 7, 3, 6],
  16: [1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11],
};

const player = (seed: number): BracketPlayer => ({
  entryId: 100 + seed,
  userId: 200 + seed,
  displayName: NAMES[seed - 1],
  seed,
});

interface FixtureOptions {
  /** Số ô của nhánh: 2, 4, 8, 16. */
  size: 2 | 4 | 8 | 16;
  /** Số người thật (≤ size); thiếu thì hạt giống cao được bye. */
  players: number;
  bestOf?: (round: number, totalRounds: number) => BestOf;
  /** Kết quả theo thứ tự diễn ra: [vòng, vị trí, tỉ số ô 1, tỉ số ô 2]. */
  results?: [number, number, number, number][];
  /** Đặt trạng thái riêng cho trận chưa xong, khóa "vòng.vị trí", ví dụ { '1.2': 'disputed' }. */
  statuses?: Record<string, MatchStatus>;
}

function buildBracket(id: number, opts: FixtureOptions): BracketResponse {
  const totalRounds = Math.log2(opts.size);
  const bestOf = opts.bestOf ?? ((r, total) => (r === total ? 5 : 3));
  const matches: BracketMatch[] = [];
  const at = (round: number, position: number) =>
    matches.find((m) => m.round === round && m.position === position)!;

  let nextId = 1;
  for (let round = 1; round <= totalRounds; round++) {
    for (let position = 0; position < opts.size / 2 ** round; position++) {
      matches.push({
        id: nextId++,
        round,
        position,
        groupNo: null,
        bestOf: bestOf(round, totalRounds),
        status: 'pending',
        player1: null,
        player2: null,
        score1: null,
        score2: null,
        winnerEntryId: null,
        nextMatchId: null,
        nextMatchSlot: round < totalRounds ? (((position % 2) + 1) as 1 | 2) : null,
        isBye: false,
      });
    }
  }
  for (const m of matches) {
    if (m.round < totalRounds) m.nextMatchId = at(m.round + 1, Math.floor(m.position / 2)).id;
  }

  const advance = (m: BracketMatch, winner: BracketPlayer) => {
    m.winnerEntryId = winner.entryId;
    m.status = 'completed';
    if (m.round === totalRounds) return;
    const next = at(m.round + 1, Math.floor(m.position / 2));
    if (m.nextMatchSlot === 1) next.player1 = winner;
    else next.player2 = winner;
    if (next.player1 && next.player2) next.status = 'ready';
  };

  const order = SEED_ORDER[opts.size];
  for (const m of matches.filter((x) => x.round === 1)) {
    const s1 = order[m.position * 2];
    const s2 = order[m.position * 2 + 1];
    m.player1 = s1 <= opts.players ? player(s1) : null;
    m.player2 = s2 <= opts.players ? player(s2) : null;
    if (m.player1 && m.player2) m.status = 'ready';
    else {
      m.isBye = true;
      advance(m, (m.player1 ?? m.player2)!);
    }
  }

  for (const [round, position, score1, score2] of opts.results ?? []) {
    const m = at(round, position);
    if (m.status === 'completed' || !m.player1 || !m.player2) {
      throw new Error(`fixtures: trận ${round}.${position} là bye, đã xong hoặc chưa đủ người`);
    }
    m.score1 = score1;
    m.score2 = score2;
    advance(m, (score1 > score2 ? m.player1 : m.player2)!);
  }
  for (const [key, status] of Object.entries(opts.statuses ?? {})) {
    const [round, position] = key.split('.').map(Number);
    at(round, position).status = status;
  }

  const finished = at(totalRounds, 0).status === 'completed';
  return {
    tournamentId: id,
    format: 'single_elimination',
    tournamentStatus: finished ? 'finished' : 'ongoing',
    rounds: totalRounds,
    matches,
  };
}

export interface BracketFixture {
  key: string;
  label: string;
  data: BracketResponse;
}

export const bracketFixtures: BracketFixture[] = [
  {
    key: 'empty',
    label: 'Chưa sinh nhánh',
    data: {
      tournamentId: 900,
      format: 'single_elimination',
      tournamentStatus: 'check_in',
      rounds: 0,
      matches: [],
    },
  },
  {
    key: 'four-finished',
    label: '4 người, đã xong',
    data: buildBracket(901, {
      size: 4,
      players: 4,
      results: [
        [1, 0, 2, 1],
        [1, 1, 0, 2],
        [2, 0, 3, 1],
      ],
    }),
  },
  {
    key: 'six-byes',
    label: '6 người, 2 trận bye',
    data: buildBracket(902, { size: 8, players: 6, bestOf: () => 1 }),
  },
  {
    key: 'eight-mixed',
    label: '8 người, đủ các trạng thái',
    data: buildBracket(903, {
      size: 8,
      players: 8,
      results: [
        [1, 0, 2, 0],
        [1, 1, 1, 2],
      ],
      statuses: { '1.2': 'awaiting_confirmation', '1.3': 'disputed' },
    }),
  },
  {
    key: 'thirteen-progress',
    label: '13 người (3 bye), đang ở vòng 2',
    data: buildBracket(904, {
      size: 16,
      players: 13,
      bestOf: (r, total) => (r === total ? 7 : r === total - 1 ? 5 : 3),
      results: [
        [1, 1, 2, 1],
        [1, 2, 2, 0],
        [1, 3, 0, 2],
        [1, 5, 2, 1],
        [1, 7, 1, 2],
        [2, 0, 2, 0],
      ],
      statuses: { '2.1': 'awaiting_confirmation' },
    }),
  },
];
