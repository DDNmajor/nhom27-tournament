import type { NotificationType } from './notification.entity';

// Dạng dữ liệu trả về client. Bản sao phía client: client/src/api/types.ts.

export interface NotificationView {
  id: number;
  type: NotificationType;
  message: string;
  link: string;
  read: boolean;
  createdAt: string;
}

/** GET /me/notifications: mới nhất đứng trước, tối đa NOTIFICATION_LIMIT cái. */
export interface NotificationListResponse {
  /** Tổng số chưa đọc, tính cả những cái không nằm trong items. */
  unreadCount: number;
  items: NotificationView[];
}
