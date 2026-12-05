export const AUTH_CHANGE_EVENT = 'ntoday-admin-auth-changed';

export class ApiClientError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
  }
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData;
  const headers: HeadersInit = isFormData
    ? { ...(init?.headers || {}) }
    : {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      };

  const res = await fetch(url, {
    credentials: 'same-origin',
    ...init,
    headers,
  });

  const data = (await res.json().catch(() => null)) as
    | (Record<string, unknown> & { error?: string })
    | null;

  if (!res.ok) {
    const msg =
      (data && typeof data.error === 'string' && data.error) ||
      `Request failed (${res.status})`;
    throw new ApiClientError(msg, res.status);
  }

  return (data ?? {}) as T;
}

export function notifyAuthChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}
