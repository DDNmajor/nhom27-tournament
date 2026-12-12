import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hash } from 'bcryptjs';
import { Not, Repository } from 'typeorm';
import { BCRYPT_ROUNDS, type PublicUser, toPublicUser } from '../auth/auth-user';
import { Entry, EntryStatus } from '../entries/entry.entity';
import { Tournament, TournamentStatus } from '../tournaments/tournament.entity';
import { User } from './user.entity';
import type { ChangePasswordDto, UpdateMeDto } from './dto/update-me.dto';
import type { PublicProfile } from './user.types';

const iso = (date: Date | null) => date?.toISOString() ?? null;

// Owner: Huy. Đọc hồ sơ công khai (Khánh làm trang /users/:id, việc #18); sửa hồ sơ và đổi mật
// khẩu của chính mình (việc #19).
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

  /** PATCH /users/me: chỉ đổi những khóa có gửi lên. Trả về tài khoản sau khi sửa. */
  async updateMe(userId: number, dto: UpdateMeDto): Promise<PublicUser> {
    const user = await this.users.findOneBy({ id: userId });
    if (!user) throw new NotFoundException('Tài khoản không còn tồn tại');

    // DTO có thể chứa khóa với giá trị undefined, nên kiểm tra từng khóa.
    if (dto.displayName !== undefined) {
      if (typeof dto.displayName !== 'string') {
        throw new BadRequestException('Tên hiển thị không được để trống');
      }
      user.displayName = dto.displayName;
    }
    if (dto.mainCharacter !== undefined) user.mainCharacter = dto.mainCharacter;

    return toPublicUser(await this.users.save(user));
  }

  /** PATCH /users/me/password. Sai mật khẩu hiện tại trả 400 (không dùng 401 để client không tự đăng xuất). */
  async changePassword(userId: number, dto: ChangePasswordDto): Promise<void> {
    // passwordHash có select: false nên phải xin thêm cột này.
    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :id', { id: userId })
      .getOne();
    if (!user) throw new NotFoundException('Tài khoản không còn tồn tại');

    if (!(await compare(dto.currentPassword, user.passwordHash))) {
      throw new BadRequestException('Mật khẩu hiện tại không đúng');
    }
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException('Mật khẩu mới phải khác mật khẩu hiện tại');
    }
    await this.users.update(userId, { passwordHash: await hash(dto.newPassword, BCRYPT_ROUNDS) });
  }
}
