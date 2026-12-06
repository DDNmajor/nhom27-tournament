import type { User } from '../users/user.entity';
import { Entry, EntryStatus } from './entry.entity';
import { compareEntries, countEntries, isEligibleForBracket, toEntryView } from './entries.service';

let nextId = 1;
function entry(overrides: Partial<Entry> = {}): Entry {
  const id = nextId++;
  return Object.assign(new Entry(), {
    id,
    tournamentId: 1,
    userId: 100 + id,
    user: { displayName: `Người ${id}`, mainCharacter: null } as User,
    status: EntryStatus.Approved,
    checkedInAt: null,
    seed: null,
    teamName: null,
    teamMembers: null,
    createdAt: new Date(2026, 11, 1, 0, id),
    ...overrides,
  });
}

describe('entries', () => {
  it('sắp hạt giống trước, người chưa có hạt giống xếp sau theo thời điểm đăng ký', () => {
    const late = entry({ createdAt: new Date(2026, 11, 2) });
    const early = entry({ createdAt: new Date(2026, 11, 1) });
    const seed2 = entry({ seed: 2 });
    const seed1 = entry({ seed: 1 });
    expect([late, seed2, early, seed1].sort(compareEntries)).toEqual([seed1, seed2, early, late]);
  });

  it('chỉ người đã duyệt và đã check-in được vào nhánh', () => {
    const now = new Date();
    expect(isEligibleForBracket(entry({ checkedInAt: now }))).toBe(true);
    expect(isEligibleForBracket(entry())).toBe(false);
    expect(isEligibleForBracket(entry({ status: EntryStatus.Pending, checkedInAt: now }))).toBe(
      false,
    );
  });

  it('đếm theo trạng thái', () => {
    const now = new Date();
    const counts = countEntries([
      entry({ checkedInAt: now }),
      entry(),
      entry({ status: EntryStatus.Pending }),
      entry({ status: EntryStatus.Rejected, checkedInAt: now }),
    ]);
    expect(counts).toEqual({ total: 4, pending: 1, approved: 2, rejected: 1, checkedIn: 1 });
  });

  it('dạng trả về client: có checkedIn, ngày dạng ISO, không lộ email', () => {
    const view = toEntryView(entry({ checkedInAt: new Date('2026-12-06T10:00:00Z') }));
    expect(view.checkedIn).toBe(true);
    expect(view.checkedInAt).toBe('2026-12-06T10:00:00.000Z');
    expect(Object.keys(view.player).sort()).toEqual(['displayName', 'mainCharacter', 'userId']);
  });
});
