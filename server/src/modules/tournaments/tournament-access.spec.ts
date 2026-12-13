import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UserRole } from '../users/user.entity';
import { assertCanManage, assertVisibleTournament, canManageTournament } from './tournament-access';
import { TournamentStatus } from './tournament.entity';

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

describe('assertVisibleTournament', () => {
  const draft = { id: 6, status: TournamentStatus.Draft, organizerId: 3 };
  const owner = { id: 3, role: UserRole.Player, displayName: 'Chủ giải' };
  const outsider = { id: 4, role: UserRole.Player, displayName: 'Người ngoài' };
  const admin = { id: 1, role: UserRole.Admin, displayName: 'Quản trị' };

  it('giải nháp: khách và người ngoài nhận 404', () => {
    expect(() => assertVisibleTournament(draft, undefined)).toThrow(NotFoundException);
    expect(() => assertVisibleTournament(draft, outsider)).toThrow(NotFoundException);
  });

  it('giải nháp: ban tổ chức và quản trị xem được', () => {
    expect(() => assertVisibleTournament(draft, owner)).not.toThrow();
    expect(() => assertVisibleTournament(draft, admin)).not.toThrow();
  });

  it('giải đã công khai: ai cũng xem được', () => {
    const open = { ...draft, status: TournamentStatus.Registration };
    expect(() => assertVisibleTournament(open, undefined)).not.toThrow();
  });
});
