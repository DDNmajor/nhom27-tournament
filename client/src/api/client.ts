// Hàm gọi API dùng chung cho cả nhóm.
// Tự gắn JWT (nếu đã đăng nhập) và ném ApiError khi server trả mã lỗi.

const TOKEN_KEY = 'accessToken';

/** Phát khi token hết hạn / không hợp lệ (server trả 401) để AuthProvider đăng xuất. */
export const AUTH_EXPIRED_EVENT = 'auth:expired';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: unknown,
  ) {
    super(message);
  }
}

/**
 * Gọi API: `api<Tournament>('/tournaments/1')`, `api('/tournaments', { method: 'POST', body: json(dto) })`.
 * Đường dẫn không có tiền tố /api (hàm tự thêm).
 */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  const token = tokenStore.get();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`/api${path}`, { ...init, headers });
  const text = await res.text();
  const body = text ? JSON.parse(text) : undefined;

  if (!res.ok) {
    if (res.status === 401 && token) {
      tokenStore.clear();
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    const message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message;
    throw new ApiError(res.status, message ?? res.statusText, body);
  }
  return body as T;
}

/** Viết tắt cho body JSON: `api(path, { method: 'POST', body: json(data) })`. */
export const json = (data: unknown) => JSON.stringify(data);
