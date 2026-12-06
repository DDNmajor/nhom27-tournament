import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hash } from 'bcryptjs';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity';
import { type AuthResponse, type JwtPayload, type PublicUser, toPublicUser } from './auth-user';
import { LoginDto, RegisterDto } from './dto/auth.dto';

const BCRYPT_ROUNDS = 10;

// Owner: Huy.
@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    if (await this.users.existsBy({ email: dto.email })) {
      throw new ConflictException('Email này đã có tài khoản');
    }
    const user = await this.users.save(
      this.users.create({
        email: dto.email,
        passwordHash: await hash(dto.password, BCRYPT_ROUNDS),
        displayName: dto.displayName,
        mainCharacter: dto.mainCharacter ?? null,
      }),
    );
    return this.issueToken(user);
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    // passwordHash có select: false nên phải xin thêm cột này.
    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: dto.email })
      .getOne();
    if (!user || !(await compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    }
    return this.issueToken(user);
  }

  async me(userId: number): Promise<PublicUser> {
    const user = await this.users.findOneBy({ id: userId });
    if (!user) throw new UnauthorizedException('Tài khoản không còn tồn tại');
    return toPublicUser(user);
  }

  private async issueToken(user: User): Promise<AuthResponse> {
    const payload: JwtPayload = { sub: user.id, role: user.role, name: user.displayName };
    return { accessToken: await this.jwt.signAsync(payload), user: toPublicUser(user) };
  }
}
