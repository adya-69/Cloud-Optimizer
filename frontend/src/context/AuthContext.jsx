import { createContext, useContext, useMemo, useState, useEffect } from 'react';
import client, { setAuthToken } from '../api/client';

const AuthContext = createContext(null);

const STORAGE_KEY = 'cloud_optimizer_token';

export function AuthProvider({ children }) {
  const [token, setTokenState] = useState(() => localStorage.getItem(STORAGE_KEY));
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('cloud_optimizer_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    setAuthToken(token);
  }, [token]);

  const login = async (email, password) => {
    const { data } = await client.post('/auth/login', { email, password });
    localStorage.setItem(STORAGE_KEY, data.token);
    localStorage.setItem('cloud_optimizer_user', JSON.stringify(data.user));
    setTokenState(data.token);
    setUser(data.user);
    return data;
  };

  const register = async (email, password, name) => {
    const { data } = await client.post('/auth/register', { email, password, name });
    localStorage.setItem(STORAGE_KEY, data.token);
    localStorage.setItem('cloud_optimizer_user', JSON.stringify(data.user));
    setTokenState(data.token);
    setUser(data.user);
    return data;
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('cloud_optimizer_user');
    setTokenState(null);
    setUser(null);
    setAuthToken(null);
  };

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token),
      login,
      register,
      logout,
    }),
    [token, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
