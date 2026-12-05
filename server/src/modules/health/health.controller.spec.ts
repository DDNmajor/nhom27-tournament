import { DataSource } from 'typeorm';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('báo db up khi truy vấn thành công', async () => {
    const ds = { query: jest.fn().mockResolvedValue([{ 1: 1 }]) } as unknown as DataSource;
    await expect(new HealthController(ds).check()).resolves.toEqual({ status: 'ok', db: 'up' });
  });

  it('báo db down khi truy vấn lỗi', async () => {
    const ds = { query: jest.fn().mockRejectedValue(new Error('x')) } as unknown as DataSource;
    await expect(new HealthController(ds).check()).resolves.toEqual({ status: 'ok', db: 'down' });
  });
});
