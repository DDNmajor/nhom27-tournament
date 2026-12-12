import { escapeLike } from './tournaments.service';

describe('escapeLike', () => {
  it('thoát %, _ và \\ để tìm đúng nguyên văn', () => {
    expect(escapeLike('100%')).toBe('100\\%');
    expect(escapeLike('a_b')).toBe('a\\_b');
    expect(escapeLike('C:\\')).toBe('C:\\\\');
  });

  it('chữ thường giữ nguyên', () => {
    expect(escapeLike('Weekly #3 · Đang đấu')).toBe('Weekly #3 · Đang đấu');
  });
});
