import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { decodeToken, isExpired } from './jwt';
import { clearToken, getToken, setToken } from './tokenStorage';
import { login as apiLogin } from '../api/auth';
import { setOnUnauthorized } from '../api/client';
import { AuthContext, type AuthUser, type AuthValue } from './AuthContext';
import type { Credentials } from '../api/types';

function userFromToken(token: string | null): AuthUser | null {
  if (!token) return null;
  const payload = decodeToken(token);
  if (!payload || isExpired(payload)) return null;
  return {
    id: payload.sub,
    email: payload.email,
  };
}

const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const restored = userFromToken(getToken());
    if (!restored) clearToken();
    return restored;
  });

  const queryClient = useQueryClient();

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const login = useCallback(async (credentials: Credentials) => {
    const { token } = await apiLogin(credentials);
    setToken(token);
    setUser(userFromToken(token));
  }, []);

  useEffect(() => {
    setOnUnauthorized(logout);
  }, [logout]);

  const value = useMemo<AuthValue>(
    () => ({ user, isAuthenticated: user !== null, login, logout }),
    [user, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
