import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { NotificationListResponse } from '../../api/types';
import { formatDateTime } from '../../lib/labels';
import { UserEvent } from '../../lib/realtime-events';
import { useUserRoom } from '../../lib/socket';
import { useApi } from '../../lib/useApi';
import './NotificationBell.css';

// Owner: Huy (việc #26). Tài liệu: docs/notifications.md.

/** Chuông trên thanh điều hướng: số chưa đọc và danh sách 30 thông báo mới nhất. */
export function NotificationBell({ userId }: { userId: number }) {
  const { data, error, reload, setData } = useApi<NotificationListResponse>('/me/notifications');
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useUserRoom(userId, { [UserEvent.NotificationCreated]: reload });

  // Bấm ra ngoài hoặc nhấn Esc thì đóng.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const unread = data?.unreadCount ?? 0;
  const items = data?.items ?? [];

  function toggle() {
    // Mở ra thì tải lại, phòng khi mất mạng một lúc nên lỡ sự kiện realtime.
    if (!open) reload();
    setOpen(!open);
  }

  /** Đổi ngay trên màn hình rồi mới gọi server; server báo lỗi thì tải lại cho đúng. */
  function markRead(id: number) {
    const item = items.find((n) => n.id === id);
    if (!data || !item || item.read) return;
    setData({
      unreadCount: Math.max(0, data.unreadCount - 1),
      items: items.map((n) => (n.id === id ? { ...n, read: true } : n)),
    });
    api(`/me/notifications/${id}/read`, { method: 'PATCH' }).catch(reload);
  }

  function markAllRead() {
    setData({ unreadCount: 0, items: items.map((n) => ({ ...n, read: true })) });
    api('/me/notifications/read-all', { method: 'PATCH' }).catch(reload);
  }

  return (
    <div className="notif" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="notif-button"
        aria-expanded={open}
        aria-label={unread > 0 ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
        onClick={toggle}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
          <path
            d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4l2-2ZM10 21h4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {unread > 0 && <span className="notif-count">{unread > 99 ? '99+' : unread}</span>}
      </button>

      {open && (
        <section className="notif-panel" aria-label="Danh sách thông báo">
          <header className="notif-head">
            <strong>Thông báo</strong>
            {unread > 0 && (
              <button type="button" className="notif-read-all" onClick={markAllRead}>
                Đánh dấu đã đọc hết
              </button>
            )}
          </header>
          {error && <p className="notif-empty">Không tải được thông báo: {error}</p>}
          {!error && data && items.length === 0 && (
            <p className="notif-empty">
              Chưa có thông báo. Khi được duyệt vào giải, đến giờ check-in hoặc đến lượt đấu, bạn sẽ
              thấy ở đây.
            </p>
          )}
          {items.length > 0 && (
            <ul className="notif-list">
              {items.map((n) => (
                <li key={n.id}>
                  <Link
                    to={n.link}
                    className={`notif-item${n.read ? '' : ' notif-unread'}`}
                    onClick={() => {
                      markRead(n.id);
                      setOpen(false);
                    }}
                  >
                    <span className="notif-message">{n.message}</span>
                    <time className="notif-time" dateTime={n.createdAt}>
                      {formatDateTime(n.createdAt)}
                      {!n.read && ' · Chưa đọc'}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
