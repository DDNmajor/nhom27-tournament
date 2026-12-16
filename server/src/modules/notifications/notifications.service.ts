import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Entry, EntryStatus } from '../entries/entry.entity';
import { UserEvent } from '../realtime/realtime-events';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { Notification, NotificationType } from './notification.entity';
import type { NotificationListResponse, NotificationView } from './notification.types';

/** Số thông báo mới nhất hiện trong chuông. */
export const NOTIFICATION_LIMIT = 30;

interface TournamentRef {
  id: number;
  name: string;
}

interface PlayerRef {
  userId: number;
  displayName: string;
}

interface MatchRef {
  id: number;
  tournament: TournamentRef;
  player1: PlayerRef;
  player2: PlayerRef;
}

function toView(n: Notification): NotificationView {
  return {
    id: n.id,
    type: n.type,
    message: n.message,
    link: n.link,
    read: n.readAt !== null,
    createdAt: n.createdAt.toISOString(),
  };
}

// Owner: Huy (việc #26). Tài liệu: docs/notifications.md.
// Module khác import NotificationsModule rồi gọi các hàm "Gửi thông báo" bên dưới, SAU KHI đã lưu
// xong (sau transaction). Các hàm này không ném lỗi: gửi thông báo hỏng thì chỉ ghi log, không làm
// hỏng việc chính (duyệt người chơi, báo tỉ số...).
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectRepository(Notification) private readonly repo: Repository<Notification>,
    @InjectRepository(Entry) private readonly entries: Repository<Entry>,
    private readonly realtime: RealtimeGateway,
  ) {}

  // ---- Đọc (API của chuông) ----

  async list(userId: number): Promise<NotificationListResponse> {
    const [items, unreadCount] = await Promise.all([
      this.repo.find({ where: { userId }, order: { id: 'DESC' }, take: NOTIFICATION_LIMIT }),
      this.repo.countBy({ userId, readAt: IsNull() }),
    ]);
    return { unreadCount, items: items.map(toView) };
  }

  /** Đánh dấu một thông báo đã đọc. Thông báo của người khác thì 404 như không tồn tại. */
  async markRead(userId: number, id: number): Promise<void> {
    const notification = await this.repo.findOneBy({ id, userId });
    if (!notification) throw new NotFoundException(`Không tìm thấy thông báo #${id}`);
    if (notification.readAt === null) await this.repo.update({ id }, { readAt: new Date() });
  }

  async markAllRead(userId: number): Promise<void> {
    await this.repo.update({ userId, readAt: IsNull() }, { readAt: new Date() });
  }

  // ---- Gửi thông báo ----

  /** Gọi khi ban tổ chức duyệt một lượt đăng ký (Lợi, việc #14). */
  entryApproved(userId: number, tournament: TournamentRef): Promise<void> {
    return this.send([userId], {
      type: NotificationType.EntryApproved,
      message: `Bạn đã được duyệt vào giải ${tournament.name}`,
      link: `/tournaments/${tournament.id}`,
    });
  }

  /** Gọi khi giải chuyển sang check-in: báo mọi người đã được duyệt mà chưa check-in. */
  checkInOpened(tournament: TournamentRef): Promise<void> {
    return this.send(
      async () => {
        const entries = await this.entries.findBy({
          tournamentId: tournament.id,
          status: EntryStatus.Approved,
          checkedInAt: IsNull(),
        });
        return entries.map((e) => e.userId);
      },
      {
        type: NotificationType.CheckInOpened,
        message: `Giải ${tournament.name} đã mở check-in, vào xác nhận tham gia`,
        link: `/tournaments/${tournament.id}`,
      },
    );
  }

  /** Gọi khi một trận đủ hai người và chuyển sang ready (Dũng, việc #15). */
  async matchReady(match: MatchRef): Promise<void> {
    const { player1, player2, tournament } = match;
    for (const [me, opponent] of [
      [player1, player2],
      [player2, player1],
    ]) {
      await this.send([me.userId], {
        type: NotificationType.MatchReady,
        message: `Đến lượt bạn đấu với ${opponent.displayName} ở giải ${tournament.name}`,
        link: `/matches/${match.id}`,
      });
    }
  }

  /** Người đầu tiên báo tỉ số: báo cho đối thủ vào xác nhận. */
  scoreReported(match: MatchRef, reporterId: number): Promise<void> {
    const reportedBy1 = match.player1.userId === reporterId;
    const reporter = reportedBy1 ? match.player1 : match.player2;
    const opponent = reportedBy1 ? match.player2 : match.player1;
    return this.send([opponent.userId], {
      type: NotificationType.ScoreReported,
      message: `${reporter.displayName} đã báo tỉ số ở giải ${match.tournament.name}, vào xác nhận`,
      link: `/matches/${match.id}`,
    });
  }

  /** Hai bên báo lệch: báo cho cả hai người chơi và ban tổ chức của giải. */
  async matchDisputed(match: MatchRef, organizerId: number | null): Promise<void> {
    const { player1, player2, tournament } = match;
    const link = `/matches/${match.id}`;
    const type = NotificationType.MatchDisputed;
    const pair = `${player1.displayName} – ${player2.displayName}`;
    // Ban tổ chức cũng là người chơi của trận thì chỉ nhận câu dành cho ban tổ chức.
    const players = [player1.userId, player2.userId].filter((id) => id !== organizerId);
    await this.send(organizerId === null ? [] : [organizerId], {
      type,
      message: `Trận ${pair} ở giải ${tournament.name} bị tranh chấp, cần bạn phân xử`,
      link,
    });
    await this.send(players, {
      type,
      message: `Tỉ số trận ${pair} ở giải ${tournament.name} bị lệch, chờ ban tổ chức phân xử`,
      link,
    });
  }

  /** Lưu thông báo cho từng người rồi báo realtime để chuông tải lại. Không bao giờ ném lỗi. */
  private async send(
    recipients: number[] | (() => Promise<number[]>),
    content: Pick<Notification, 'type' | 'message' | 'link'>,
  ): Promise<void> {
    try {
      const ids = typeof recipients === 'function' ? await recipients() : recipients;
      const userIds = [...new Set(ids)];
      if (userIds.length === 0) return;
      // Cột message dài 255: tên giải và tên người chơi có giới hạn riêng, cắt ở đây cho chắc.
      const message = content.message.slice(0, 255);
      await this.repo.save(
        userIds.map((userId) => this.repo.create({ ...content, message, userId })),
      );
      for (const userId of userIds) {
        this.realtime.emitToUser(userId, UserEvent.NotificationCreated, { type: content.type });
      }
    } catch (error) {
      this.logger.error(`Không gửi được thông báo ${content.type}`, (error as Error).stack);
    }
  }
}
