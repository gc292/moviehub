import { request } from './client';
import type { Credentials, LoginResponse, RegisterResponse } from './types';

export function register(credentials: Credentials): Promise<RegisterResponse> {
  return request<RegisterResponse>('/auth/register', { method: 'POST', body: credentials });
}

export function login(credentials: Credentials): Promise<LoginResponse> {
  return request<LoginResponse>('/auth/login', { method: 'POST', body: credentials });
}
