import { Injectable, Logger } from '@nestjs/common';
// DataSource / EntityManager phải import thường: Nest dùng class làm token để inject DataSource.
import { DataSource, EntityManager } from 'typeorm';
import type {
  EntitySubscriberInterface,
  QueryRunner,
  TransactionCommitEvent,
  TransactionRollbackEvent,
} from 'typeorm';

/**
 * Xếp việc chạy SAU KHI transaction commit, để hành động nhìn thấy dữ liệu mới (phát sự kiện
 * realtime…). Hòa gọi `advanceWinner` trong transaction của cô ấy → phát ngay thì client tải lại
 * vẫn thấy dữ liệu cũ (docs/realtime.md: chỉ phát sau khi đã lưu xong).
 *
 * Hàng đợi gắn theo QueryRunner bằng WeakMap: nhiều lời gọi trong cùng một transaction thì cùng
 * một hàng đợi, mỗi việc chạy đúng một lần theo đúng thứ tự xếp. Rollback thì bỏ hết, không chạy gì.
 *
 * Giới hạn: nếu một transaction con (savepoint) rollback nhưng transaction ngoài vẫn commit,
 * việc đã xếp trong transaction con vẫn chạy. Hiện chưa có chỗ nào dùng transaction lồng nhau.
 */
@Injectable()
export class AfterCommit implements EntitySubscriberInterface {
  private readonly logger = new Logger(AfterCommit.name);
  private readonly queued = new WeakMap<QueryRunner, (() => void)[]>();

  constructor(dataSource: DataSource) {
    dataSource.subscribers.push(this);
  }

  /** Xếp `task` chạy sau khi transaction của `manager` commit. Không có transaction thì chạy ngay. */
  run(manager: EntityManager, task: () => void): void {
    const runner = manager.queryRunner;
    if (!runner?.isTransactionActive) {
      task();
      return;
    }
    const tasks = this.queued.get(runner) ?? [];
    tasks.push(task);
    this.queued.set(runner, tasks);
  }

  /** Commit xong transaction ngoài cùng thì chạy hàng đợi; commit savepoint bên trong thì chưa. */
  afterTransactionCommit(event: TransactionCommitEvent): void {
    this.flush(event.queryRunner);
  }

  /** Rollback xong thì bỏ hết việc đã xếp; rollback savepoint bên trong thì chưa. */
  afterTransactionRollback(event: TransactionRollbackEvent): void {
    if (event.queryRunner.isTransactionActive) return;
    this.queued.delete(event.queryRunner);
  }

  private flush(runner: QueryRunner): void {
    if (runner.isTransactionActive) return; // mới xong savepoint, transaction ngoài vẫn mở
    const tasks = this.queued.get(runner);
    if (!tasks) return;
    this.queued.delete(runner);
    for (const task of tasks) {
      try {
        task();
      } catch (error) {
        // Dữ liệu đã commit; ném lỗi lúc này sẽ làm API trả 500 sai.
        this.logger.error(error);
      }
    }
  }
}
