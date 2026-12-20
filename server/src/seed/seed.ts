// Tạo dữ liệu mẫu để cả nhóm thử tính năng mà không phải tự tạo tay.
// Chạy từ thư mục gốc: npm run db:seed   (XÓA SẠCH dữ liệu cũ trong CSDL đang trỏ tới!)
// Owner: Huy. Ai cần thêm tình huống thử thì thêm vào cuối hàm seed().
import 'reflect-metadata';
import { existsSync } from 'node:fs';
import type { ConfigService } from '@nestjs/config';
import { hash } from 'bcryptjs';
import { DataSource, type DataSourceOptions, type QueryRunner } from 'typeorm';
import { databaseConfig } from '../config/database.config';
import { Entry, EntryStatus } from '../modules/entries/entry.entity';
import { MatchReport } from '../modules/matches/match-report.entity';
import { Match, MatchStatus } from '../modules/matches/match.entity';
import { Image } from '../modules/images/image.entity';
import { Notification, NotificationType } from '../modules/notifications/notification.entity';
import { singleEliminationBestOf, type BestOf } from '../modules/tournaments/best-of';
import {
  Tournament,
  TournamentFormat,
  TournamentStatus,
} from '../modules/tournaments/tournament.entity';
import { User, UserRole } from '../modules/users/user.entity';

export const DEMO_PASSWORD = '123456';

// prettier-ignore
const PLAYER_NAMES = [
  'Akira', 'Bình An', 'Cáo Đen', 'Dũng Sĩ', 'Én Bạc', 'Gió Lốc', 'Hổ Vằn', 'Ít Nói',
  'Khói', 'Lửa Xanh', 'Mèo Mun', 'Nấm Lùn', 'Ốc Sên', 'Phượng', 'Quạ', 'Rồng Con',
];

/** Thứ tự hạt giống ở vòng 1 cho nhánh 4, 8 và 16 ô (viết tay cho dữ liệu mẫu, không phải thuật toán). */
const SEED_ORDER: Record<number, number[]> = {
  4: [1, 4, 2, 3],
  8: [1, 8, 4, 5, 2, 7, 3, 6],
  16: [1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11],
};

function loadEnv() {
  for (const file of ['.env', '../.env']) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
}

function dataSourceOptions(): DataSourceOptions {
  const config = { get: (key: string, fallback?: unknown) => process.env[key] ?? fallback };
  const base = databaseConfig(config as unknown as ConfigService);
  return {
    ...(base as DataSourceOptions),
    entities: [User, Tournament, Entry, Match, MatchReport, Notification, Image],
  } as DataSourceOptions;
}

async function wipe(qr: QueryRunner) {
  await qr.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const table of [
    'images',
    'notifications',
    'match_reports',
    'matches',
    'entries',
    'tournaments',
    'users',
  ]) {
    await qr.query(`TRUNCATE TABLE \`${table}\``);
  }
  await qr.query('SET FOREIGN_KEY_CHECKS = 1');
}

async function seed(ds: DataSource) {
  const users = ds.getRepository(User);
  const tournaments = ds.getRepository(Tournament);
  const entries = ds.getRepository(Entry);
  const matches = ds.getRepository(Match);
  const reports = ds.getRepository(MatchReport);

  // ---- Tài khoản: cùng mật khẩu DEMO_PASSWORD ----
  const passwordHash = await hash(DEMO_PASSWORD, 10);
  const admin = await users.save(
    users.create({
      email: 'admin@demo.test',
      passwordHash,
      displayName: 'Quản trị',
      role: UserRole.Admin,
    }),
  );
  const organizer = await users.save(
    users.create({ email: 'btc@demo.test', passwordHash, displayName: 'Ban tổ chức Demo' }),
  );
  const players: User[] = [];
  for (const [i, name] of PLAYER_NAMES.entries()) {
    const no = String(i + 1).padStart(2, '0');
    players.push(
      await users.save(
        users.create({ email: `p${no}@demo.test`, passwordHash, displayName: name }),
      ),
    );
  }

  // ---- Hàm phụ ----
  const createTournament = (data: Partial<Tournament>) =>
    tournaments.save(
      tournaments.create({
        game: 'Street Fighter 6',
        format: TournamentFormat.SingleElimination,
        maxParticipants: 16,
        bestOf: 3,
        bestOfOverrides: { final: 5 },
        organizerId: organizer.id,
        description: 'Giải mẫu tạo bởi npm run db:seed.',
        rules: 'Bo3, chung kết Bo5. Hai bên tự báo tỉ số sau mỗi trận.',
        ...data,
      }),
    );

  /** Đăng ký `list` vào giải; seed theo thứ tự trong list (1 = đầu tiên). */
  const register = (
    t: Tournament,
    list: User[],
    opts: { approved?: number; checkedIn?: number; seeded?: boolean } = {},
  ) =>
    entries.save(
      list.map((user, i) =>
        entries.create({
          tournamentId: t.id,
          userId: user.id,
          status: i < (opts.approved ?? list.length) ? EntryStatus.Approved : EntryStatus.Pending,
          checkedInAt: i < (opts.checkedIn ?? 0) ? new Date() : null,
          seed: opts.seeded ? i + 1 : null,
        }),
      ),
    );

  /** Tạo nhánh loại trực tiếp đủ hình (4, 8 hoặc 16 ô) cho các entry đã xếp hạt giống. */
  async function createBracket(t: Tournament, seeded: Entry[], size: 4 | 8 | 16) {
    const totalRounds = Math.log2(size);
    const byRound = new Map<number, Match[]>();
    // Tạo từ chung kết ngược về vòng 1 để trận sau đã có id khi trận trước trỏ tới.
    for (let round = totalRounds; round >= 1; round--) {
      const count = size / 2 ** round;
      const row: Match[] = [];
      for (let position = 0; position < count; position++) {
        const next = round < totalRounds ? byRound.get(round + 1)![Math.floor(position / 2)] : null;
        row.push(
          await matches.save(
            matches.create({
              tournamentId: t.id,
              round,
              position,
              bestOf: singleEliminationBestOf(round, totalRounds, t),
              status: MatchStatus.Pending,
              nextMatchId: next?.id ?? null,
              nextMatchSlot: next ? (((position % 2) + 1) as 1 | 2) : null,
            }),
          ),
        );
      }
      byRound.set(round, row);
    }
    // Xếp người vào vòng 1; ô không có người = bye.
    const order = SEED_ORDER[size];
    for (const match of byRound.get(1)!) {
      const p1 = seeded[order[match.position * 2] - 1] ?? null;
      const p2 = seeded[order[match.position * 2 + 1] - 1] ?? null;
      match.player1Id = p1?.id ?? null;
      match.player2Id = p2?.id ?? null;
      if (p1 && p2) {
        match.status = MatchStatus.Ready;
        await matches.save(match);
      } else {
        await finish(match, null, null, (p1 ?? p2)!.id);
      }
    }
    return byRound;
  }

  /** Ghi kết quả và đẩy người thắng sang trận kế tiếp. */
  async function finish(
    match: Match,
    score1: number | null,
    score2: number | null,
    winner?: number,
  ) {
    match.score1 = score1;
    match.score2 = score2;
    match.winnerId = winner ?? ((score1 ?? 0) > (score2 ?? 0) ? match.player1Id : match.player2Id);
    match.status = MatchStatus.Completed;
    await matches.save(match);
    if (!match.nextMatchId) return;
    const next = await matches.findOneByOrFail({ id: match.nextMatchId });
    if (match.nextMatchSlot === 1) next.player1Id = match.winnerId;
    else next.player2Id = match.winnerId;
    if (next.player1Id && next.player2Id) next.status = MatchStatus.Ready;
    await matches.save(next);
  }

  /**
   * Đánh hết nhánh từ vòng 1 tới chung kết: hạt giống tốt hơn thắng, trừ các trận ghi trong
   * `upsets` (dạng "vòng-vị trí"). Tỉ số đổi theo trận cho đỡ giống nhau, đúng số ván của trận.
   */
  async function playOut(byRound: Map<number, Match[]>, seeded: Entry[], upsets: string[]) {
    const seedOf = new Map(seeded.map((e) => [e.id, e.seed ?? Infinity]));
    for (const [round, row] of [...byRound.entries()].sort(([a], [b]) => a - b)) {
      for (const stale of row) {
        const match = await matches.findOneByOrFail({ id: stale.id });
        if (match.status === MatchStatus.Completed) continue; // bye đã xong
        const p1Better = seedOf.get(match.player1Id!)! < seedOf.get(match.player2Id!)!;
        const p1Wins = upsets.includes(`${round}-${match.position}`) ? !p1Better : p1Better;
        const need = (match.bestOf + 1) / 2;
        const lost = (round * 3 + match.position) % need;
        await finish(match, p1Wins ? need : lost, p1Wins ? lost : need);
      }
    }
  }

  const report = (match: Match, reporter: User, score1: number, score2: number) =>
    reports.save(reports.create({ matchId: match.id, reporterId: reporter.id, score1, score2 }));

  const userOf = (entry: Entry) => players.find((p) => p.id === entry.userId)!;

  // ---- 1. Đang đăng ký, cần duyệt: 3 người đã duyệt, 2 người chờ duyệt ----
  const t1 = await createTournament({
    name: 'Weekly #5 · Đang đăng ký',
    status: TournamentStatus.Registration,
    requireApproval: true,
  });
  await register(t1, players.slice(0, 5), { approved: 3 });

  // ---- 2. Đang check-in: 8 người đã duyệt, 5 người đã check-in ----
  const t2 = await createTournament({
    name: 'Weekly #4 · Đang check-in',
    game: 'Tekken 8',
    status: TournamentStatus.CheckIn,
  });
  await register(t2, players.slice(0, 8), { checkedIn: 5, seeded: true });

  // ---- 3. Đang đấu, 8 người: đủ mọi trạng thái trận để thử báo tỉ số ----
  const t3 = await createTournament({
    name: 'Weekly #3 · Đang đấu (8 người)',
    status: TournamentStatus.Ongoing,
  });
  const e3 = await register(t3, players.slice(0, 8), { checkedIn: 8, seeded: true });
  const b3 = await createBracket(t3, e3, 8);
  const [m1, m2, m3, m4] = b3.get(1)!; // 1v8, 4v5, 2v7, 3v6
  await finish(m1, 2, 0); // hạt giống 1 thắng
  await finish(m2, 1, 2); // hạt giống 5 thắng → bán kết 1 đủ người (ready)
  await report(m3, userOf(e3[1]), 2, 1); // hạt giống 2 đã báo, chờ bên kia
  await matches.update(m3.id, { status: MatchStatus.AwaitingConfirmation });
  await report(m4, userOf(e3[2]), 2, 0); // hai bên báo khác nhau → tranh chấp
  await report(m4, userOf(e3[5]), 1, 2);
  await matches.update(m4.id, { status: MatchStatus.Disputed });

  // ---- 4. Đang đấu, 6 người: có 2 trận bye ----
  const t4 = await createTournament({
    name: 'Weekly #2 · Có bye (6 người)',
    game: 'Idol Showdown',
    status: TournamentStatus.Ongoing,
    bestOf: 1 as BestOf,
    bestOfOverrides: null,
    rules: 'Bo1 mọi trận.',
  });
  const e4 = await register(t4, players.slice(8, 14), { checkedIn: 6, seeded: true });
  await createBracket(t4, e4, 8);

  // ---- 5. Đã kết thúc, 4 người ----
  const t5 = await createTournament({
    name: 'Weekly #1 · Đã kết thúc',
    status: TournamentStatus.Finished,
  });
  const e5 = await register(t5, players.slice(8, 12), { checkedIn: 4, seeded: true });
  const b5 = await createBracket(t5, e5, 4);
  await finish(b5.get(1)![0], 2, 1);
  await finish(b5.get(1)![1], 0, 2);
  await finish(await matches.findOneByOrFail({ id: b5.get(2)![0].id }), 3, 1);

  // ---- 6. Bản nháp do một người chơi tạo (người chơi cũng là ban tổ chức của giải mình) ----
  await createTournament({
    name: 'Giải nháp của Akira',
    status: TournamentStatus.Draft,
    format: TournamentFormat.DoubleElimination,
    organizerId: players[0].id,
  });

  // ---- Giải demo (#29): to hơn, để trình diễn trước lớp ----
  // 7. Đã kết thúc, 16 người: nhánh 4 vòng đủ tỉ số, có vài trận lật kèo; hồ sơ có hạng cuối.
  const t7 = await createTournament({
    name: 'Cúp Mùa Đông 2026 · 16 người',
    game: 'Tekken 8',
    status: TournamentStatus.Finished,
    bestOfOverrides: { semiFinal: 3, final: 5 },
    description: 'Giải demo 16 người đã đấu xong, xem tab Kết quả và hồ sơ người chơi.',
    startsAt: new Date('2026-12-13T12:00:00Z'),
  });
  const e7 = await register(t7, players, { checkedIn: 16, seeded: true });
  await playOut(await createBracket(t7, e7, 16), e7, ['1-5', '2-1', '3-1', '4-0']);

  // 8. Đang check-in, 16 người đã check-in đủ: BTC bấm "Bắt đầu giải" là có nhánh 16 người.
  const t8 = await createTournament({
    name: 'Demo trực tiếp · 16 người',
    status: TournamentStatus.CheckIn,
    description: 'Giải demo: mọi người đã check-in, ban tổ chức bấm Bắt đầu giải trên lớp.',
    startsAt: new Date('2026-12-31T12:00:00Z'),
  });
  await register(t8, [...players].reverse(), { checkedIn: 16, seeded: true });

  // 9. Đang check-in, 8 người đã check-in đủ: bản nhỏ để demo nhanh.
  const t9 = await createTournament({
    name: 'Demo trực tiếp · 8 người',
    game: 'Idol Showdown',
    status: TournamentStatus.CheckIn,
    bestOf: 1 as BestOf,
    bestOfOverrides: { final: 3 },
    rules: 'Bo1, chung kết Bo3.',
    description: 'Giải demo 8 người: bắt đầu, báo tỉ số, xem kết quả trong vài phút.',
    startsAt: new Date('2026-12-31T13:00:00Z'),
  });
  await register(t9, players.slice(4, 12), { checkedIn: 8, seeded: true });

  // ---- 10. Thông báo khớp với trạng thái các giải trên, để chuông có sẵn nội dung ----
  const notifications = ds.getRepository(Notification);
  const notify = (user: User, type: NotificationType, message: string, link: string) =>
    notifications.save(notifications.create({ userId: user.id, type, message, link }));

  for (const player of players.slice(0, 3)) {
    const message = `Bạn đã được duyệt vào giải ${t1.name}`;
    await notify(player, NotificationType.EntryApproved, message, `/tournaments/${t1.id}`);
  }
  for (const player of players.slice(5, 8)) {
    const message = `Giải ${t2.name} đã mở check-in, vào xác nhận tham gia`;
    await notify(player, NotificationType.CheckInOpened, message, `/tournaments/${t2.id}`);
  }
  const [p2, p3, p6, p7] = [players[1], players[2], players[5], players[6]];
  await notify(
    p7,
    NotificationType.ScoreReported,
    `${p2.displayName} đã báo tỉ số ở giải ${t3.name}, vào xác nhận`,
    `/matches/${m3.id}`,
  );
  const pair = `${p3.displayName} – ${p6.displayName}`;
  await notify(
    organizer,
    NotificationType.MatchDisputed,
    `Trận ${pair} ở giải ${t3.name} bị tranh chấp, cần bạn phân xử`,
    `/matches/${m4.id}`,
  );
  for (const player of [p3, p6]) {
    const message = `Tỉ số trận ${pair} ở giải ${t3.name} bị lệch, chờ ban tổ chức phân xử`;
    await notify(player, NotificationType.MatchDisputed, message, `/matches/${m4.id}`);
  }

  return { admin, organizer, players, tournaments: [t1, t2, t3, t4, t5, t7, t8, t9] };
}

async function main() {
  loadEnv();
  const host = process.env.DB_HOST ?? 'localhost';
  const isLocal = ['localhost', '127.0.0.1', '::1'].includes(host);
  if (!isLocal && !process.argv.includes('--force')) {
    console.error(`Dừng: DB_HOST=${host} không phải máy mình. Seed sẽ XÓA SẠCH dữ liệu.`);
    console.error('Chắc chắn muốn chạy thì thêm --force.');
    process.exit(1);
  }

  const ds = await new DataSource(dataSourceOptions()).initialize();
  const qr = ds.createQueryRunner();
  try {
    await qr.connect();
    await wipe(qr);
    const result = await seed(ds);
    console.log('\nĐã tạo dữ liệu mẫu. Mật khẩu mọi tài khoản:', DEMO_PASSWORD);
    console.log('  admin@demo.test   quản trị');
    console.log('  btc@demo.test     ban tổ chức các giải mẫu');
    console.log(`  p01..p${result.players.length}@demo.test  người chơi (p01 = Akira)`);
    console.log('\nGiải:');
    for (const t of result.tournaments) console.log(`  #${t.id}  ${t.name}`);
  } finally {
    await qr.release();
    await ds.destroy();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
