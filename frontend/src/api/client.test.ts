// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { request, setOnUnauthorized } from './client';
import { ApiError, NetworkError } from './errors';
import { setToken } from '../auth/tokenStorage';

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function rejectionOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error('expected the request to reject, but it resolved');
    },
    (err: unknown) => err,
  );
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('request', () => {
  it('returns parsed JSON and prefixes the path with /api', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));

    const result = await request<{ ok: boolean }>('/profiles/me');

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith('/api/profiles/me', expect.anything());
  });

  it('attaches the Bearer token when one is stored', async () => {
    setToken('abc');
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));

    await request('/x');

    const [, init] = fetchMock.mock.calls[0]!;
    expect(init.headers.Authorization).toBe('Bearer abc');
  });

  it('sends a JSON body with method and Content-Type', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));

    await request('/x', { method: 'POST', body: { a: 1 } });

    const [, init] = fetchMock.mock.calls[0]!;
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"a":1}');
    expect(init.headers['Content-Type']).toBe('application/json');
  });

  it('throws ApiError and calls onUnauthorized on 401', async () => {
    const onUnauthorized = vi.fn();
    setOnUnauthorized(onUnauthorized);
    fetchMock.mockResolvedValue(jsonResponse({ error: 'invalid token' }, 401));

    const err = await rejectionOf(request('/x'));

    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 401, message: 'invalid token' });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it('includes detail from a JSON 502 body', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'e', detail: 'fetch failed' }, 502));

    const err = await rejectionOf(request('/x'));

    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 502, detail: 'fetch failed' });
  });

  it('still throws ApiError when the error body is not JSON', async () => {
    fetchMock.mockResolvedValue(new Response('<html>Bad Gateway</html>', { status: 502 }));

    const err = await rejectionOf(request('/x'));

    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 502 });
  });

  it('throws NetworkError when fetch itself fails', async () => {
    const cause = new TypeError('fetch failed');
    fetchMock.mockRejectedValue(cause);

    const err = await rejectionOf(request('/x'));

    expect(err).toBeInstanceOf(NetworkError);
    expect(err).toMatchObject({ cause });
  });
});
