import { APP_CONFIG } from '@/config/appConfig';
import { SecureTokenStorage } from './secureTokenStorage';

const DEFAULT_TIMEOUT_MS = 10000;

export type AuthApiErrorCode =
  | 'UNAUTHORIZED'
  | 'NETWORK_ERROR'
  | 'BAD_REQUEST'
  | 'NOT_FOUND'
  | 'SERVER_ERROR';

export class AuthApiError extends Error {
  status: number;
  code: AuthApiErrorCode;

  constructor(message: string, status: number, code: AuthApiErrorCode) {
    super(message);
    this.name = 'AuthApiError';
    this.status = status;
    this.code = code;
  }
}

type UnauthorizedHandler = (reasonMessage: string) => void | Promise<void>;

let onUnauthorizedCallback: UnauthorizedHandler | null = null;

/**
 * Registers the global 401 handler (set by AuthProvider) so any expired/invalid JWT
 * clears local credentials and opens the login prompt automatically.
 */
export function registerUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorizedCallback = handler;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  requiresAuth?: boolean;
  skipUnauthorizedHandler?: boolean;
  timeoutMs?: number;
}

function mapErrorCode(status: number): AuthApiErrorCode {
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 404) return 'NOT_FOUND';
  if (status >= 400 && status < 500) return 'BAD_REQUEST';
  return 'SERVER_ERROR';
}

export async function authApiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    method = 'GET',
    body,
    requiresAuth = false,
    skipUnauthorizedHandler = false,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = options;

  const baseUrl = APP_CONFIG.authApiBaseUrl.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (requiresAuth) {
    const token = await SecureTokenStorage.getToken();
    if (!token) {
      if (!skipUnauthorizedHandler && onUnauthorizedCallback) {
        await onUnauthorizedCallback('Please sign in with Google to continue.');
      }
      throw new AuthApiError('Authentication required.', 401, 'UNAUTHORIZED');
    }
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
  const timer = setTimeout(() => {
    try {
      controller?.abort();
    } catch {
      // ignore abort errors
    }
  }, timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      ...(controller ? { signal: controller.signal } : {}),
    });
  } catch (err: any) {
    clearTimeout(timer);
    const isAbort = err?.name === 'AbortError';
    throw new AuthApiError(
      isAbort
        ? 'Request timed out. Please check your internet connection and try again.'
        : 'Unable to reach server. Please check your internet connection.',
      0,
      'NETWORK_ERROR'
    );
  } finally {
    clearTimeout(timer);
  }

  let parsedBody: any = null;
  try {
    const text = await response.text();
    parsedBody = text ? JSON.parse(text) : null;
  } catch {
    parsedBody = null;
  }

  if (!response.ok) {
    const serverMsg =
      typeof parsedBody?.error === 'string' && parsedBody.error.trim()
        ? parsedBody.error.trim()
        : response.status >= 500
        ? 'Server error occurred. Please try again shortly.'
        : `Request failed (${response.status})`;

    if (response.status === 401) {
      await SecureTokenStorage.clearSession();
      if (!skipUnauthorizedHandler && onUnauthorizedCallback) {
        await onUnauthorizedCallback('Your session expired. Please sign in with Google again.');
      }
    }

    throw new AuthApiError(serverMsg, response.status, mapErrorCode(response.status));
  }

  return parsedBody as T;
}
