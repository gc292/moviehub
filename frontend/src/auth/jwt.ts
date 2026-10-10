import type { TokenPayload } from '../api/types';

function isTokenPayload(value: unknown): value is TokenPayload {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.sub === 'number' &&
    typeof v.email === 'string' &&
    typeof v.iat === 'number' &&
    typeof v.exp === 'number'
  );
}

// jwt signature verificatin happens in backend
export function decodeToken(token: string): TokenPayload | null {
  const payload = token.split('.')[1];
  if (!payload) return null;

  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const json: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return isTokenPayload(json) ? json : null;
  } catch {
    return null;
  }
}

export function isExpired(payload: TokenPayload, now: number = Date.now()): boolean {
  return payload.exp * 1000 <= now;
}
