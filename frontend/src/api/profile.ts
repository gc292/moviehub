import { request } from './client';
import type { Profile, ProfileUpdateRequest, ProfileUpdateResponse } from './types';

export function getMyProfile(): Promise<Profile> {
  return request<Profile>('/profiles/me');
}

export function updateMyProfile(update: ProfileUpdateRequest): Promise<ProfileUpdateResponse> {
  return request<ProfileUpdateResponse>('/profiles/me', { method: 'PUT', body: update });
}
