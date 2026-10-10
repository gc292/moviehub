// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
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
});
