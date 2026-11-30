import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, setMemoryToken } from '../lib/api.ts';
import type { LanguageCode, UserProfile } from '../types/template.ts';
import { getStoredLanguage, useLanguage } from './LanguageContext.tsx';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (fullName: string, email: string, password: string, preferredLanguage: LanguageCode) => Promise<UserProfile>;
  loginDemo: () => Promise<UserProfile>;
  logout: () => Promise<void>;
  setUserDirect: (user: UserProfile | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const { setLanguage } = useLanguage();

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: UserProfile }>('/api/auth/me');
      setUser(data.user);
      const localLang = getStoredLanguage();
      if (!localLang && data.user?.preferredLanguage) {
        setLanguage(data.user.preferredLanguage);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [setLanguage]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setMemoryToken(data.token);
    const localLang = getStoredLanguage();
    if (localLang && data.user.preferredLanguage !== localLang) {
      try {
        const synced = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
          method: 'PUT',
          body: JSON.stringify({ preferredLanguage: localLang }),
        });
        setUser(synced.user);
        return synced.user;
      } catch {
        // Keep active local language even if profile sync fails
      }
    } else if (!localLang && data.user.preferredLanguage) {
      setLanguage(data.user.preferredLanguage);
    }
    setUser(data.user);
    return data.user;
  };

  const register = async (
    fullName: string,
    email: string,
    password: string,
    preferredLanguage: LanguageCode,
  ) => {
    const effectiveLang = getStoredLanguage() || preferredLanguage;
    const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName, email, password, preferredLanguage: effectiveLang }),
    });
    setMemoryToken(data.token);
    setUser(data.user);
    setLanguage(data.user.preferredLanguage || effectiveLang);
    return data.user;
  };

  const loginDemo = async () => {
    const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/demo-login', {
      method: 'POST',
    });
    setMemoryToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setMemoryToken(null);
      setUser(null);
      // Do NOT reset language on logout — chosen language persists across sessions
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        refreshUser,
        login,
        register,
        loginDemo,
        logout,
        setUserDirect: setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
