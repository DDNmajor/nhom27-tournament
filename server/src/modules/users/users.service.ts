import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { Entry, EntryStatus } from '../entries/entry.entity';
import { Tournament, TournamentStatus } from '../tournaments/tournament.entity';
import { User } from './user.entity';
import type { PublicProfile } from './user.types';

const iso = (date: Date | null) => date?.toISOString() ?? null;

// Owner: Huy. Phần đọc hồ sơ đã xong để Khánh làm trang /users/:id (việc #18).
// TODO(Huy, #19): updateMe (displayName, mainCharacter), changePassword (currentPassword,
//   newPassword; so mật khẩu cũ bằng bcrypt như auth.service.ts).
// TODO(Dũng, #15): khi có thứ hạng cuối, thêm placement vào ProfileTournament.
@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Entry) private readonly entries: Repository<Entry>,
    @InjectRepository(Tournament) private readonly tournaments: Repository<Tournament>,
  ) {}

  async getPublicProfile(id: number): Promise<PublicProfile> {
    const user = await this.users.findOneBy({ id });
    if (!user) throw new NotFoundException(`Không tìm thấy người chơi #${id}`);

    const [entries, organized] = await Promise.all([
      this.entries.find({
        where: {
          userId: id,
          status: Not(EntryStatus.Rejected),
          tournament: { status: Not(TournamentStatus.Draft) },
        },
        relations: { tournament: true },
        order: { createdAt: 'DESC' },
      }),
      this.tournaments.find({
        where: { organizerId: id, status: Not(TournamentStatus.Draft) },
        order: { createdAt: 'DESC' },
      }),
    ]);

    return {
      id: user.id,
      displayName: user.displayName,
      mainCharacter: user.mainCharacter,
      createdAt: user.createdAt.toISOString(),
      tournaments: entries.map((e) => ({
        tournamentId: e.tournament.id,
        name: e.tournament.name,
        game: e.tournament.game,
        format: e.tournament.format,
        status: e.tournament.status,
        startsAt: iso(e.tournament.startsAt),
        entryId: e.id,
        entryStatus: e.status,
        teamName: e.teamName,
      })),
      organized: organized.map((t) => ({
        tournamentId: t.id,
        name: t.name,
        game: t.game,
        status: t.status,
        startsAt: iso(t.startsAt),
      })),
    };
  }
}
