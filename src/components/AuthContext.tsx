import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api } from '../api';
import type { UserSession } from '../types';

interface AuthContextValue {
  user: UserSession | null;
  loading: boolean;
  login: (payload: { email: string; password: string }) => Promise<void>;
  signup: (payload: {
    name: string;
    email: string;
    password: string;
    plan: 'monthly' | 'yearly';
    charityId: number;
    charityPercentage: number;
  }) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    const token = localStorage.getItem('gh-token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const data = await api.get<{ user: UserSession }>('/auth/me');
      setUser(data.user);
    } catch {
      localStorage.removeItem('gh-token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const login = async (payload: { email: string; password: string }) => {
    const data = await api.post<{ token: string; user: UserSession }>('/auth/login', payload);
    localStorage.setItem('gh-token', data.token);
    setUser(data.user);
  };

  const signup = async (payload: {
    name: string;
    email: string;
    password: string;
    plan: 'monthly' | 'yearly';
    charityId: number;
    charityPercentage: number;
  }) => {
    const data = await api.post<{ token: string; user: UserSession }>('/auth/signup', payload);
    localStorage.setItem('gh-token', data.token);
    setUser(data.user);
  };

  const logout = () => {
    localStorage.removeItem('gh-token');
    setUser(null);
  };

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      signup,
      logout,
      refresh,
    }),
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
