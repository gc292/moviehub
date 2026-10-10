import { getToken } from '../auth/tokenStorage';
import { NetworkError, ApiError } from './errors';
import type { ApiErrorBody } from './types';

export type RequestOptions = { method?: 'GET' | 'POST' | 'PUT'; body?: unknown };
let onUnauthorized: (() => void) | null = null;

export function setOnUnauthorized(cb: () => void) {
  onUnauthorized = cb;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = getToken();
  const { method = 'GET', body } = options;

  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;

  try {
    response = await fetch('/api' + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    throw new NetworkError(err);
  }

  if (!response.ok) {
    if (response.status === 401) {
      onUnauthorized?.();
    }
    const errorBody = (await response.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiError(errorBody?.error ?? response.statusText, response.status, errorBody?.detail);
  }

  // server response shape is described by T as in api-contract.md
  return (await response.json()) as T;
}
