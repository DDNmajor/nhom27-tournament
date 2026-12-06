import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';

// Các thành phần hiển thị nhỏ dùng chung. Mẫu trực quan: http://localhost:5173/dev/ui

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/** Nhãn trạng thái nhỏ. Màu theo `tone`; nhãn và màu của từng trạng thái ở lib/labels.ts. */
export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function Card({
  title,
  actions,
  children,
  className,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={['card', className].filter(Boolean).join(' ')}>
      {(title || actions) && (
        <header className="card-header">
          {title && <h2 className="card-title">{title}</h2>}
          {actions && <div className="card-actions">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

/** Tiêu đề trang: tên, dòng phụ, các nút bên phải. */
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <div className="page-subtitle">{subtitle}</div>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

/** Hộp thông báo. tone="error" cho lỗi API, "success" sau khi lưu xong. */
export function Alert({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'success' | 'warning' | 'error';
  title?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={`alert alert-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      {title && <strong>{title}</strong>}
      {children && <div>{children}</div>}
    </div>
  );
}

export function Loading({ label = 'Đang tải…' }: { label?: string }) {
  return (
    <p className="loading" role="status">
      <span className="spinner" aria-hidden /> {label}
    </p>
  );
}

/** Khi danh sách rỗng: nói rõ vì sao và (nếu có) việc người xem làm tiếp. */
export function EmptyState({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {children && <div className="empty-body">{children}</div>}
    </div>
  );
}

export interface TabItem {
  to: string;
  label: ReactNode;
  /** true: chỉ sáng khi đúng đường dẫn này (dùng cho tab đầu tiên / trang gốc). */
  end?: boolean;
}

/** Thanh tab chuyển trang (mỗi tab là một route con). */
export function Tabs({ items }: { items: TabItem[] }) {
  return (
    <nav className="tabs" aria-label="Các mục">
      {items.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end={tab.end} className="tab">
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}

/**
 * Màn hình chưa làm: ghi rõ ai làm, việc số mấy trong kế hoạch, cần làm gì.
 * Người phụ trách thay cả component này bằng màn hình thật.
 */
export function TodoScreen({
  title,
  owner,
  task,
  todo,
  children,
}: {
  title: ReactNode;
  owner: string;
  /** Số việc trong bảng công việc của trang kế hoạch, ví dụ "#10". */
  task: string;
  todo: ReactNode[];
  children?: ReactNode;
}) {
  return (
    <section className="todo-screen">
      <PageHeader
        title={title}
        subtitle={
          <Badge tone="warning">
            Chưa làm · {owner} · việc {task}
          </Badge>
        }
      />
      <Card title="Cần làm">
        <ul className="todo-list">
          {todo.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      </Card>
      {children}
    </section>
  );
}
