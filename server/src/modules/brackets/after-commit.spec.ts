import { Logger } from '@nestjs/common';
import type { DataSource, EntityManager } from 'typeorm';
import { AfterCommit } from './after-commit';

function setup() {
  const dataSource = { subscribers: [] as unknown[] };
  const afterCommit = new AfterCommit(dataSource as unknown as DataSource);
  const queryRunner = { isTransactionActive: true };
  const manager = { queryRunner } as unknown as EntityManager;
  const event = { queryRunner } as never;
  return { dataSource, afterCommit, queryRunner, manager, event };
}

describe('AfterCommit', () => {
  it('tự đăng ký làm subscriber của DataSource', () => {
    const { dataSource, afterCommit } = setup();
    expect(dataSource.subscribers).toContain(afterCommit);
  });

  it('chỉ chạy sau khi commit, đúng thứ tự, đúng một lần', () => {
    const { afterCommit, queryRunner, manager, event } = setup();
    const calls: number[] = [];
    afterCommit.run(manager, () => calls.push(1));
    afterCommit.run(manager, () => calls.push(2));
    expect(calls).toEqual([]);
    queryRunner.isTransactionActive = false;
    afterCommit.afterTransactionCommit(event);
    afterCommit.afterTransactionCommit(event);
    expect(calls).toEqual([1, 2]);
  });

  it('commit savepoint bên trong thì chưa chạy', () => {
    const { afterCommit, manager, event } = setup();
    const task = jest.fn();
    afterCommit.run(manager, task);
    afterCommit.afterTransactionCommit(event); // transaction ngoài vẫn mở
    expect(task).not.toHaveBeenCalled();
  });

  it('rollback thì bỏ hết', () => {
    const { afterCommit, queryRunner, manager, event } = setup();
    const task = jest.fn();
    afterCommit.run(manager, task);
    queryRunner.isTransactionActive = false;
    afterCommit.afterTransactionRollback(event);
    afterCommit.afterTransactionCommit(event);
    expect(task).not.toHaveBeenCalled();
  });

  it('một việc lỗi thì ghi log, không ném ra và không chặn việc sau', () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const { afterCommit, queryRunner, manager, event } = setup();
    const task = jest.fn();
    afterCommit.run(manager, () => {
      throw new Error('mất kết nối');
    });
    afterCommit.run(manager, task);
    queryRunner.isTransactionActive = false;
    expect(() => afterCommit.afterTransactionCommit(event)).not.toThrow();
    expect(task).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });

  it('không có transaction thì chạy ngay', () => {
    const { afterCommit } = setup();
    const task = jest.fn();
    afterCommit.run({} as EntityManager, task);
    expect(task).toHaveBeenCalledTimes(1);
  });
});
