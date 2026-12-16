import { BadRequestException, type Type, ValidationPipe } from '@nestjs/common';
import { TournamentFormat, TournamentStatus } from '../tournament.entity';
import { CreateTournamentDto } from './create-tournament.dto';
import { UpdateTournamentDto, UpdateTournamentStatusDto } from './update-tournament.dto';

// Cùng cấu hình với main.ts để test đúng như khi gọi API thật.
const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });

const parse = <T>(metatype: Type<T>, body: Record<string, unknown>): Promise<T> =>
  pipe.transform(body, { type: 'body', metatype });

/** Ô có mặc định hoặc bắt buộc: không được gửi null. */
const NOT_NULL_KEYS = ['name', 'game', 'format', 'bestOf', 'maxParticipants', 'requireApproval'];

/** Ô được để trống: null nghĩa là xóa trống. */
const NULLABLE = {
  description: null,
  rules: null,
  coverUrl: null,
  registrationEndsAt: null,
  checkInStartsAt: null,
  startsAt: null,
  bestOfOverrides: null,
};

describe('UpdateTournamentDto', () => {
  it('gửi một phần: chỉ kiểm tra khóa đã gửi', async () => {
    const dto = await parse(UpdateTournamentDto, { name: 'Weekly #9', maxParticipants: 8 });
    expect(dto).toMatchObject({ name: 'Weekly #9', maxParticipants: 8 });
    expect(dto.game).toBeUndefined();
  });

  it('gửi đủ như form sửa giải: hợp lệ', async () => {
    const dto = await parse(UpdateTournamentDto, {
      ...NULLABLE,
      name: 'Weekly #9',
      game: 'Tekken 8',
      format: 'double_elimination',
      bestOf: 3,
      bestOfOverrides: { grandFinal: 5 },
      maxParticipants: 8,
      requireApproval: true,
    });
    expect(dto).toMatchObject({ format: TournamentFormat.DoubleElimination, bestOf: 3 });
    expect(dto.bestOfOverrides).toMatchObject({ grandFinal: 5 });
  });

  it('null xóa trống ô không bắt buộc', async () => {
    const dto = await parse(UpdateTournamentDto, NULLABLE);
    expect(dto).toMatchObject(NULLABLE);
  });

  it.each(NOT_NULL_KEYS)('null ở %s → 400', async (key) => {
    await expect(parse(UpdateTournamentDto, { [key]: null })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('giá trị sai vẫn bị chặn như lúc tạo', async () => {
    for (const body of [
      { name: '' },
      { maxParticipants: 300 },
      { bestOf: 2 },
      { format: 'swiss' },
    ]) {
      await expect(parse(UpdateTournamentDto, body)).rejects.toBeInstanceOf(BadRequestException);
    }
  });

  it('ảnh bìa: nhận link ảnh và ảnh đã tải lên, chặn đường dẫn khác', async () => {
    const uploaded = '/api/uploads/3f2b8c1e-5d4a-4f6b-9c7d-0a1b2c3d4e5f';
    for (const coverUrl of ['https://example.com/anh.png', uploaded]) {
      await expect(parse(UpdateTournamentDto, { coverUrl })).resolves.toMatchObject({ coverUrl });
    }
    for (const coverUrl of ['/api/auth/me', '/api/uploads/1', `${uploaded}/x`, 'javascript:1', 5]) {
      await expect(parse(UpdateTournamentDto, { coverUrl })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }
  });

  it('không đổi được trạng thái hay ban tổ chức qua API sửa → 400', async () => {
    for (const body of [{ status: 'finished' }, { organizerId: 3 }]) {
      await expect(parse(UpdateTournamentDto, body)).rejects.toBeInstanceOf(BadRequestException);
    }
  });
});

describe('CreateTournamentDto', () => {
  const base = { name: 'Weekly #9', game: 'Tekken 8' };

  it('chỉ gửi tên và game: hợp lệ, phần còn lại server dùng mặc định', async () => {
    const dto = await parse(CreateTournamentDto, base);
    expect(dto).toMatchObject(base);
    expect(dto.format).toBeUndefined();
  });

  it('null ở ô được để trống: hợp lệ', async () => {
    await expect(parse(CreateTournamentDto, { ...base, ...NULLABLE })).resolves.toMatchObject(
      NULLABLE,
    );
  });

  it.each(['format', 'bestOf', 'maxParticipants', 'requireApproval'])(
    'null ở %s → 400 (trước đây lọt qua rồi lỗi 500 lúc lưu)',
    async (key) => {
      await expect(parse(CreateTournamentDto, { ...base, [key]: null })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    },
  );
});

describe('UpdateTournamentStatusDto', () => {
  it('nhận trạng thái hợp lệ (đúng bước hay không do service kiểm tra)', async () => {
    const dto = await parse(UpdateTournamentStatusDto, { status: 'registration' });
    expect(dto.status).toBe(TournamentStatus.Registration);
  });

  it('thiếu, null hoặc sai trạng thái → 400', async () => {
    for (const body of [{}, { status: null }, { status: 'started' }]) {
      await expect(parse(UpdateTournamentStatusDto, body)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }
  });
});
