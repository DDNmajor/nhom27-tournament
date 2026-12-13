import { TournamentStatus } from './tournament.entity';
import { hasStarted, statusChangeError } from './tournament-status';

const { Draft, Registration, CheckIn, Ongoing, Finished } = TournamentStatus;
const ALL = Object.values(TournamentStatus);

describe('statusChangeError', () => {
  it('cho đúng 3 bước ban tổ chức tự chuyển, mọi cặp khác đều bị chặn', () => {
    const allowed = ALL.flatMap((from) =>
      ALL.filter((to) => statusChangeError(from, to) === null).map((to) => `${from} → ${to}`),
    );
    expect(allowed).toEqual([
      'draft → registration',
      'registration → check_in',
      'ongoing → finished',
    ]);
  });

  it('check-in → đang đấu: chỉ cách bấm "Bắt đầu giải"', () => {
    expect(statusChangeError(CheckIn, Ongoing)).toContain('Bắt đầu giải');
  });

  it('nhảy bước hoặc lùi: nói rõ bước tiếp theo', () => {
    expect(statusChangeError(Draft, CheckIn)).toBe(
      'Không chuyển được giải từ "Bản nháp" sang "Đang check-in". Bước tiếp theo: "Đang đăng ký".',
    );
    expect(statusChangeError(Registration, Draft)).toContain('Bước tiếp theo: "Đang check-in"');
    expect(statusChangeError(CheckIn, Finished)).toContain('Bước tiếp theo: bấm "Bắt đầu giải"');
    expect(statusChangeError(Finished, Registration)).toBe(
      'Không chuyển được giải từ "Đã kết thúc" sang "Đang đăng ký".',
    );
  });

  it('chuyển sang đúng trạng thái đang có: báo đã ở trạng thái đó', () => {
    expect(statusChangeError(Registration, Registration)).toBe(
      'Giải đã ở trạng thái "Đang đăng ký"',
    );
  });
});

describe('hasStarted', () => {
  it('chỉ đang đấu và đã kết thúc là đã bắt đầu', () => {
    expect(ALL.filter(hasStarted)).toEqual([Ongoing, Finished]);
  });
});
