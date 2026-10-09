import { createContext } from 'react';
import type { Credentials } from '../api/types';

export type AuthUser = { id: number; email: string };
export type AuthValue = {
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (credentials: Credentials) => Promise<void>;
  logout: () => void;
};
export const AuthContext = createContext<AuthValue | null>(null);
