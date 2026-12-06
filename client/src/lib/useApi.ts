import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';

export interface ApiState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  /** Gọi lại API (ví dụ sau khi sửa dữ liệu hoặc khi nhận sự kiện realtime). */
  reload: () => void;
  /** Sửa dữ liệu tại chỗ mà không gọi lại API (ví dụ cập nhật từ realtime). */
  setData: (data: T | null) => void;
}

/**
 * Gọi API GET khi component hiện lên và khi `path` đổi.
 *
 *   const { data, error, loading, reload } = useApi<Tournament>(`/tournaments/${id}`);
 *
 * Truyền `path = null` để chưa gọi (ví dụ khi chưa có id).
 */
export function useApi<T>(path: string | null): ApiState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(path !== null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (path === null) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    api<T>(path)
      .then((result) => !cancelled && setData(result))
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, loading, reload, setData };
}
