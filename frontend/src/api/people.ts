import { request } from './client';
import type { PublicProfile } from './types';

export function getProfiles(): Promise<PublicProfile[]> {
  return request<PublicProfile[]>('/profiles');
}

export function getProfile(id: number): Promise<PublicProfile> {
  return request<PublicProfile>(`/profiles/${id}`);
}
