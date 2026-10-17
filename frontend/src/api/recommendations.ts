import { request } from './client';
import type { MyRecommendationsResponse, RefreshRecommendationsResponse } from './types';

export function getMyRecommendations(): Promise<MyRecommendationsResponse> {
  return request<MyRecommendationsResponse>('/recommendations/me');
}

export function refreshRecommendations(query?: string): Promise<RefreshRecommendationsResponse> {
  return request<RefreshRecommendationsResponse>('/recommendations/refresh', {
    method: 'POST',
    body: query ? { query } : undefined,
  });
}
