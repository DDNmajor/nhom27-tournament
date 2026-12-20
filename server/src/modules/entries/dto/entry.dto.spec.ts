import { BadRequestException, type Type, ValidationPipe } from '@nestjs/common';
import { MAX_TEAM_MEMBERS, RegisterEntryDto } from './register-entry.dto';
import { UpdateEntryDto } from './update-entry.dto';

// Cùng cấu hình với main.ts để test đúng như khi gọi API thật.
const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });

const parse = <T>(metatype: Type<T>, body: Record<string, unknown>): Promise<T> =>
  pipe.transform(body, { type: 'body', metatype });

const rejects = (metatype: Type<unknown>, body: Record<string, unknown>) =>
  expect(parse(metatype, body)).rejects.toBeInstanceOf(BadRequestException);

describe('RegisterEntryDto', () => {
  it('đăng ký cá nhân: thân rỗng', async () => {
    const dto = await parse(RegisterEntryDto, {});
    expect(dto.teamName).toBeUndefined();
    expect(dto.teamMembers).toBeUndefined();
  });

  it('đăng ký theo đội: cắt khoảng trắng hai đầu', async () => {
    const dto = await parse(RegisterEntryDto, {
      teamName: '  Rồng Xanh ',
      teamMembers: [' An', 'Bình  '],
    });
    expect(dto).toMatchObject({ teamName: 'Rồng Xanh', teamMembers: ['An', 'Bình'] });
  });

  it('tên đội hoặc tên thành viên chỉ có khoảng trắng, quá dài, quá nhiều người → 400', async () => {
    await rejects(RegisterEntryDto, { teamName: '   ' });
    await rejects(RegisterEntryDto, { teamName: 'x'.repeat(65) });
    await rejects(RegisterEntryDto, { teamName: 'Đội', teamMembers: ['An', ' '] });
    await rejects(RegisterEntryDto, { teamName: 'Đội', teamMembers: [] });
    await rejects(RegisterEntryDto, {
      teamName: 'Đội',
      teamMembers: Array.from({ length: MAX_TEAM_MEMBERS + 1 }, (_, i) => `Người ${i}`),
    });
  });

  it('khóa lạ → 400', async () => {
    await rejects(RegisterEntryDto, { status: 'approved' });
  });
});

describe('UpdateEntryDto', () => {
  it('nhận status, seed (cả null để bỏ), checkedIn', async () => {
    expect(await parse(UpdateEntryDto, { status: 'approved' })).toMatchObject({
      status: 'approved',
    });
    expect(await parse(UpdateEntryDto, { seed: null })).toMatchObject({ seed: null });
    expect(await parse(UpdateEntryDto, { seed: 3, checkedIn: true })).toMatchObject({
      seed: 3,
      checkedIn: true,
    });
  });

  it('giá trị sai → 400', async () => {
    await rejects(UpdateEntryDto, { status: 'banned' });
    await rejects(UpdateEntryDto, { status: null });
    await rejects(UpdateEntryDto, { seed: 0 });
    await rejects(UpdateEntryDto, { seed: 1.5 });
    await rejects(UpdateEntryDto, { checkedIn: null });
    await rejects(UpdateEntryDto, { checkedIn: 'yes' });
  });
});
