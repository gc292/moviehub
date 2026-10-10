import { request } from './client';
import type { MyRecommendationsResponse, RefreshRecommendationsResponse } from './types';

export function getMyRecommendations(): Promise<MyRecommendationsResponse> {
  return request<MyRecommendationsResponse>('/recommendations/me');
}

export function refreshRecommendations(): Promise<RefreshRecommendationsResponse> {
  return request<RefreshRecommendationsResponse>('/recommendations/refresh', { method: 'POST' });
}
