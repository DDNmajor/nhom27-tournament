import { BadRequestException, NotFoundException } from '@nestjs/common';
import { compare, hash } from 'bcryptjs';
import type { Repository } from 'typeorm';
import type { Entry } from '../entries/entry.entity';
import type { Tournament } from '../tournaments/tournament.entity';
import { type User, UserRole } from './user.entity';
import { UsersService } from './users.service';

/** Repository giả lưu một user, đủ cho updateMe và changePassword. */
async function setup() {
  const row: User = {
    id: 1,
    email: 'a@demo.test',
    passwordHash: await hash('123456', 4),
    displayName: 'Người A',
    role: UserRole.Player,
    mainCharacter: 'Ryu',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const find = (id: number) => (id === row.id ? row : null);
  const repo = {
    findOneBy: jest.fn(async ({ id }: { id: number }) => {
      const user = find(id);
      // Giống TypeORM: passwordHash có select: false nên không trả về.
      return user ? ({ ...user, passwordHash: undefined } as unknown as User) : null;
    }),
    save: jest.fn(async (user: User) => {
      Object.assign(row, user, { passwordHash: row.passwordHash });
      return { ...row };
    }),
    update: jest.fn(async (id: number, patch: Partial<User>) => {
      if (id === row.id) Object.assign(row, patch);
    }),
    createQueryBuilder: jest.fn(() => {
      let id = 0;
      const qb = {
        addSelect: () => qb,
        where: (_sql: string, params: { id: number }) => {
          id = params.id;
          return qb;
        },
        getOne: async () => find(id),
      };
      return qb;
    }),
  };
  const service = new UsersService(
    repo as unknown as Repository<User>,
    {} as Repository<Entry>,
    {} as Repository<Tournament>,
  );
  return { row, service };
}

describe('UsersService – sửa hồ sơ (#19)', () => {
  it('updateMe: chỉ đổi khóa có gửi, trả PublicUser không có passwordHash', async () => {
    const { row, service } = await setup();

    const res = await service.updateMe(1, { displayName: 'Tên mới' });
    expect(res).toEqual({
      id: 1,
      email: 'a@demo.test',
      displayName: 'Tên mới',
      role: UserRole.Player,
      mainCharacter: 'Ryu',
    });
    expect(res).not.toHaveProperty('passwordHash');

    // Khóa có mặt với giá trị undefined (class-transformer) không được ghi đè.
    await service.updateMe(1, { displayName: undefined, mainCharacter: null });
    expect(row.displayName).toBe('Tên mới');
    expect(row.mainCharacter).toBeNull();
  });

  it('updateMe: tên hiển thị null → 400; tài khoản không tồn tại → 404', async () => {
    const { service } = await setup();
    await expect(
      service.updateMe(1, { displayName: null as unknown as string }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.updateMe(99, { displayName: 'X' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('changePassword: đúng mật khẩu cũ → lưu mật khẩu mới đã băm', async () => {
    const { row, service } = await setup();
    await service.changePassword(1, { currentPassword: '123456', newPassword: '654321' });

    expect(row.passwordHash).not.toBe('654321');
    expect(await compare('654321', row.passwordHash)).toBe(true);
    expect(await compare('123456', row.passwordHash)).toBe(false);
  });

  it('changePassword: sai mật khẩu cũ hoặc mật khẩu mới trùng cũ → 400 (không phải 401)', async () => {
    const { row, service } = await setup();
    const before = row.passwordHash;

    await expect(
      service.changePassword(1, { currentPassword: 'sai-mat-khau', newPassword: '654321' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.changePassword(1, { currentPassword: '123456', newPassword: '123456' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(row.passwordHash).toBe(before);
  });
});
