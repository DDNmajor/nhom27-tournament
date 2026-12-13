import {
  applyDecorators,
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiForbiddenResponse } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { type AuthUser, isAdmin } from '../auth/auth-user';
import { Auth } from '../auth/decorators';
import type { AuthRequest } from '../auth/guards/jwt-auth.guard';
import { Tournament, TournamentStatus } from './tournament.entity';

// Owner: Huy. Quyền quản lý một giải nằm DUY NHẤT ở đây.
// TODO(Lợi, P1): thêm trợ lý ban tổ chức (bảng tournament_staff) vào canManageTournament.

/**
 * Giải nháp chỉ ban tổ chức của giải (hoặc quản trị) xem được. Người khác gọi API đọc của giải
 * nháp thì trả 404 như giải không tồn tại. Dùng cho mọi API đọc theo giải (entries, bracket…).
 */
export function assertVisibleTournament(
  tournament: Pick<Tournament, 'id' | 'status' | 'organizerId'>,
  viewer: AuthUser | undefined,
): void {
  if (tournament.status === TournamentStatus.Draft && !canManageTournament(tournament, viewer)) {
    throw new NotFoundException(`Không tìm thấy giải #${tournament.id}`);
  }
}

/** Ban tổ chức của giải hoặc quản trị thì được quản lý giải. */
export function canManageTournament(
  tournament: Pick<Tournament, 'organizerId'>,
  user: AuthUser | undefined,
): boolean {
  if (!user) return false;
  return isAdmin(user) || tournament.organizerId === user.id;
}

/** Ném 403 nếu `user` không quản lý được giải. Dùng trong service khi không có `:id` trên URL. */
export function assertCanManage(
  tournament: Pick<Tournament, 'organizerId'>,
  user: AuthUser | undefined,
): void {
  if (!canManageTournament(tournament, user)) {
    throw new ForbiddenException('Chỉ ban tổ chức của giải mới làm được việc này');
  }
}

/** Tên tham số trên URL chứa id giải (mặc định `id`). */
const TournamentParam = Reflector.createDecorator<string>();

@Injectable()
export class ManageTournamentGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly dataSource: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    const param = this.reflector.get(TournamentParam, context.getHandler()) ?? 'id';
    const id = Number(req.params[param]);
    if (!Number.isInteger(id)) throw new BadRequestException(`Tham số :${param} phải là số`);

    const tournament = await this.dataSource
      .getRepository(Tournament)
      .findOne({ where: { id }, select: { id: true, organizerId: true } });
    if (!tournament) throw new NotFoundException(`Không tìm thấy giải #${id}`);
    assertCanManage(tournament, req.user);
    return true;
  }
}

/**
 * Chỉ ban tổ chức của giải (hoặc quản trị) gọi được API này. Đã gồm `@Auth()`.
 *
 *   @Patch(':id')
 *   @ManageTournament()                 // id giải nằm ở :id
 *
 *   @Patch(':tournamentId/entries/:entryId')
 *   @ManageTournament('tournamentId')   // id giải nằm ở tham số khác
 */
export function ManageTournament(param = 'id') {
  return applyDecorators(
    TournamentParam(param),
    Auth(),
    UseGuards(ManageTournamentGuard),
    ApiForbiddenResponse({ description: 'Không phải ban tổ chức của giải' }),
  );
}
