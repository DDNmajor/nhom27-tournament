import { Logger, NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { Entry } from '../entries/entry.entity';
import type { RealtimeGateway } from '../realtime/realtime.gateway';
import { Notification, NotificationType } from './notification.entity';
import { NotificationsService } from './notifications.service';

const match = {
  id: 7,
  tournament: { id: 3, name: 'Weekly #3' },
  player1: { userId: 201, displayName: 'Akira' },
  player2: { userId: 202, displayName: 'Bình An' },
};

function setup({ stored = null as Notification | null, approvedUserIds = [] as number[] } = {}) {
  const saved: Notification[] = [];
  const repo = {
    create: jest.fn((data: Partial<Notification>) => Object.assign(new Notification(), data)),
    save: jest.fn(async (list: Notification[]) => {
      saved.push(...list);
      return list;
    }),
    findOneBy: jest.fn(async ({ id, userId }: { id: number; userId: number }) =>
      stored && stored.id === id && stored.userId === userId ? stored : null,
    ),
    update: jest.fn(async () => ({ affected: 1 })),
  };
  const entries = { findBy: jest.fn(async () => approvedUserIds.map((userId) => ({ userId }))) };
  const realtime = { emitToUser: jest.fn() };
  const service = new NotificationsService(
    repo as unknown as Repository<Notification>,
    entries as unknown as Repository<Entry>,
    realtime as unknown as RealtimeGateway,
  );
  return { service, repo, realtime, saved };
}

describe('NotificationsService – gửi', () => {
  it('đối thủ báo tỉ số: chỉ người còn lại nhận, kèm realtime', async () => {
    const { service, saved, realtime } = setup();
    await service.scoreReported(match, 202);
    expect(saved).toEqual([
      expect.objectContaining({
        userId: 201,
        type: NotificationType.ScoreReported,
        message: 'Bình An đã báo tỉ số ở giải Weekly #3, vào xác nhận',
        link: '/matches/7',
      }),
    ]);
    expect(realtime.emitToUser).toHaveBeenCalledTimes(1);
    expect(realtime.emitToUser).toHaveBeenCalledWith(201, 'notification.created', {
      type: NotificationType.ScoreReported,
    });
  });

  it('tranh chấp: ban tổ chức và hai người chơi đều nhận', async () => {
    const { service, saved } = setup();
    await service.matchDisputed(match, 99);
    expect(saved.map((n) => n.userId)).toEqual([99, 201, 202]);
  });

  it('tranh chấp khi ban tổ chức cũng là người chơi: không nhận hai lần', async () => {
    const { service, saved } = setup();
    await service.matchDisputed(match, 201);
    expect(saved.map((n) => n.userId)).toEqual([201, 202]);
  });

  it('đến lượt đấu: mỗi người thấy tên đối thủ của mình', async () => {
    const { service, saved } = setup();
    await service.matchReady(match);
    expect(saved.map((n) => [n.userId, n.message])).toEqual([
      [201, 'Đến lượt bạn đấu với Bình An ở giải Weekly #3'],
      [202, 'Đến lượt bạn đấu với Akira ở giải Weekly #3'],
    ]);
  });

  it('mở check-in: gửi cho từng người đã duyệt; không có ai thì không làm gì', async () => {
    const some = setup({ approvedUserIds: [1, 2] });
    await some.service.checkInOpened(match.tournament);
    expect(some.saved.map((n) => n.userId)).toEqual([1, 2]);

    const none = setup();
    await none.service.checkInOpened(match.tournament);
    expect(none.repo.save).not.toHaveBeenCalled();
  });

  it('lưu hỏng: chỉ ghi log, không ném lỗi làm hỏng việc chính', async () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { service, repo, realtime } = setup();
    repo.save.mockRejectedValueOnce(new Error('mất kết nối'));
    await expect(service.entryApproved(5, match.tournament)).resolves.toBeUndefined();
    expect(realtime.emitToUser).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});

describe('NotificationsService – đánh dấu đã đọc', () => {
  const unread = () => Object.assign(new Notification(), { id: 1, userId: 5, readAt: null });

  it('của mình: ghi readAt; đã đọc rồi thì giữ nguyên', async () => {
    const { service, repo } = setup({ stored: unread() });
    await service.markRead(5, 1);
    expect(repo.update).toHaveBeenCalledWith({ id: 1 }, { readAt: expect.any(Date) });

    const read = setup({ stored: Object.assign(unread(), { readAt: new Date() }) });
    await read.service.markRead(5, 1);
    expect(read.repo.update).not.toHaveBeenCalled();
  });

  it('của người khác → 404, không sửa', async () => {
    const { service, repo } = setup({ stored: unread() });
    await expect(service.markRead(6, 1)).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.update).not.toHaveBeenCalled();
  });
});
