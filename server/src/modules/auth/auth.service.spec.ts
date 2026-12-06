import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Repository } from 'typeorm';
import { type User, UserRole } from '../users/user.entity';
import type { JwtPayload } from './auth-user';
import { AuthService } from './auth.service';

/** Repository giả lưu user trong mảng, đủ cho các hàm AuthService dùng. */
function fakeUserRepo() {
  const rows: User[] = [];
  const repo = {
    existsBy: jest.fn(async ({ email }: { email: string }) => rows.some((u) => u.email === email)),
    create: jest.fn((data: Partial<User>) => ({ role: UserRole.Player, ...data }) as User),
    save: jest.fn(async (user: User) => {
      const saved = { ...user, id: rows.length + 1 };
      rows.push(saved);
      return saved;
    }),
    findOneBy: jest.fn(async ({ id }: { id: number }) => rows.find((u) => u.id === id) ?? null),
    createQueryBuilder: jest.fn(() => {
      let email = '';
      const qb = {
        addSelect: () => qb,
        where: (_sql: string, params: { email: string }) => {
          email = params.email;
          return qb;
        },
        getOne: async () => rows.find((u) => u.email === email) ?? null,
      };
      return qb;
    }),
  };
  return { rows, repo: repo as unknown as Repository<User> };
}

describe('AuthService', () => {
  const jwt = new JwtService({ secret: 'test-secret' });
  const input = { email: 'a@demo.test', password: '123456', displayName: 'Người A' };

  it('đăng ký: lưu mật khẩu đã băm, trả token và không lộ passwordHash', async () => {
    const { rows, repo } = fakeUserRepo();
    const res = await new AuthService(repo, jwt).register(input);

    expect(rows[0].passwordHash).not.toBe('123456');
    expect(res.user).toEqual({
      id: 1,
      email: 'a@demo.test',
      displayName: 'Người A',
      role: UserRole.Player,
      mainCharacter: null,
    });
    expect(res.user).not.toHaveProperty('passwordHash');
    const payload = await jwt.verifyAsync<JwtPayload>(res.accessToken);
    expect(payload).toMatchObject({ sub: 1, role: 'player', name: 'Người A' });
  });

  it('đăng ký trùng email → 409', async () => {
    const { repo } = fakeUserRepo();
    const auth = new AuthService(repo, jwt);
    await auth.register(input);
    await expect(auth.register(input)).rejects.toBeInstanceOf(ConflictException);
  });

  it('đăng nhập đúng mật khẩu → token; sai mật khẩu hoặc sai email → 401', async () => {
    const { repo } = fakeUserRepo();
    const auth = new AuthService(repo, jwt);
    await auth.register(input);

    await expect(auth.login({ email: input.email, password: '123456' })).resolves.toHaveProperty(
      'accessToken',
    );
    await expect(auth.login({ email: input.email, password: 'sai' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(
      auth.login({ email: 'khong-co@demo.test', password: '123456' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
