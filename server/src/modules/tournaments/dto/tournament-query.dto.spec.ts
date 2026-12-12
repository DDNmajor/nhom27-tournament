import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { TournamentFormat, TournamentStatus } from '../tournament.entity';
import { TournamentQueryDto } from './tournament-query.dto';

// Cùng cấu hình với main.ts để test đúng như khi gọi API thật.
const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });

const parse = (query: Record<string, string>): Promise<TournamentQueryDto> =>
  pipe.transform(query, { type: 'query', metatype: TournamentQueryDto });

describe('TournamentQueryDto', () => {
  it('nhận đủ tham số lọc, cắt khoảng trắng, đổi page/limit sang số', async () => {
    const query = await parse({
      q: '  weekly ',
      game: 'Tekken 8',
      status: 'ongoing',
      format: 'single_elimination',
      page: '2',
      limit: '9',
    });
    expect(query).toMatchObject({
      q: 'weekly',
      game: 'Tekken 8',
      status: TournamentStatus.Ongoing,
      format: TournamentFormat.SingleElimination,
      page: 2,
      limit: 9,
    });
  });

  it('không gửi gì: trang 1, 20 giải, không lọc', async () => {
    const query = await parse({});
    expect(query).toMatchObject({ page: 1, limit: 20 });
    expect([query.q, query.game, query.status, query.format]).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('tham số rỗng coi như không lọc, không báo lỗi', async () => {
    const query = await parse({ q: '   ', game: '', status: '', format: '' });
    expect([query.q, query.game, query.status, query.format]).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('không lọc được giải nháp; trạng thái hoặc thể thức sai → 400', async () => {
    await expect(parse({ status: 'draft' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(parse({ status: 'abc' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(parse({ format: 'swiss' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('tham số lạ vẫn bị chặn → 400', async () => {
    await expect(parse({ sort: 'name' })).rejects.toBeInstanceOf(BadRequestException);
  });
});
