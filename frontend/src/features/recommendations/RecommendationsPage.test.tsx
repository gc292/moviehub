// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import RecommendationsPage from './RecommendationsPage';

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <RecommendationsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function requestedUrls(): string[] {
  return fetchMock.mock.calls.map(([url]) => String(url));
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe('RecommendationsPage', () => {
  it.each([
    ['null', null],
    ['empty', []],
  ])(
    'shows the add-interests state and never calls the AI when interests are %s',
    async (_, interests) => {
      fetchMock.mockImplementation(async (url: string) => {
        if (url === '/api/profiles/me') {
          return jsonResponse({
            id: 1,
            email: 'a@test.com',
            display_name: null,
            interests,
            bio: null,
          });
        }
        return jsonResponse({ recommendations: [], cached: true });
      });

      renderPage();

      expect(await screen.findByRole('link', { name: /add bio\/interests/i })).toBeTruthy();
      expect(requestedUrls()).toContain('/api/profiles/me');
      expect(requestedUrls()).not.toContain('/api/recommendations/me');
    },
  );

  it.each([
    ['sends the typed query', '  a 90s thriller ', '{"query":"a 90s thriller"}'],
    ['sends no body when the box is empty', '', undefined],
  ])('%s with the refresh request', async (_, typed, expectedBody) => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url === '/api/profiles/me') {
        return jsonResponse({
          id: 1,
          email: 'a@test.com',
          display_name: null,
          interests: [],
          bio: 'I like films',
        });
      }
      return jsonResponse({
        recommendations: [{ title: 'Heat', reason: 'r', generated_at: '2026-01-01' }],
        cached: true,
      });
    });

    renderPage();
    const box = await screen.findByLabelText(/in the mood for/i);
    fireEvent.change(box, { target: { value: typed } });
    fireEvent.click(screen.getByRole('button', { name: /generate/i }));

    const refreshCall = await vi.waitFor(() => {
      const call = fetchMock.mock.calls.find(
        ([url]) => String(url) === '/api/recommendations/refresh',
      );
      expect(call).toBeTruthy();
      return call!;
    });
    expect(refreshCall[1].method).toBe('POST');
    expect(refreshCall[1].body).toBe(expectedBody);
  });
});
