import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '../users/user.entity';
import { assertCanManage, canManageTournament } from './tournament-access';

const organizer = { id: 1, role: UserRole.Player, displayName: 'BTC' };
const other = { id: 2, role: UserRole.Player, displayName: 'Người khác' };
const admin = { id: 3, role: UserRole.Admin, displayName: 'Quản trị' };

describe('canManageTournament', () => {
  const tournament = { organizerId: 1 };

  it('ban tổ chức và quản trị được; người khác và khách thì không', () => {
    expect(canManageTournament(tournament, organizer)).toBe(true);
    expect(canManageTournament(tournament, admin)).toBe(true);
    expect(canManageTournament(tournament, other)).toBe(false);
    expect(canManageTournament(tournament, undefined)).toBe(false);
  });

  it('giải chưa có ban tổ chức: chỉ quản trị', () => {
    expect(canManageTournament({ organizerId: null }, organizer)).toBe(false);
    expect(canManageTournament({ organizerId: null }, admin)).toBe(true);
  });

  it('assertCanManage ném 403 khi không có quyền', () => {
    expect(() => assertCanManage(tournament, other)).toThrow(ForbiddenException);
    expect(() => assertCanManage(tournament, organizer)).not.toThrow();
  });
});
