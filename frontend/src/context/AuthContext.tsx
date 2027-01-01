import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api, setSessionExpiredHandler } from '../lib/api';
import { clearAllBookingTokens } from '../lib/bookingTokens';
import type { AuthUser, LoginPayload, RegisterPayload } from '../types/api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  clearSession: () => void;
  setAuthenticatedUser: (nextUser: AuthUser) => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const SESSION_HINT_COOKIE = 'agh_has_session=1';

function hasSessionHintCookie(): boolean {
  if (typeof document === 'undefined') return false;
  return document.cookie.split(';').some((part) => part.trim() === SESSION_HINT_COOKIE);
}

function clearSessionHintCookie(): void {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `agh_has_session=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(() => hasSessionHintCookie());
  const authSeqRef = useRef(0);

  const refresh = useCallback(async () => {
    const seq = ++authSeqRef.current;
    try {
      const res = await api.getMe();
      if (seq === authSeqRef.current) {
        setUser(res.data);
      }
    } catch {
      if (seq === authSeqRef.current) {
        clearSessionHintCookie();
        setUser(null);
      }
    } finally {
      if (seq === authSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const clearSession = useCallback(() => {
    authSeqRef.current += 1;
    clearSessionHintCookie();
    clearAllBookingTokens();
    setUser(null);
    setLoading(false);
  }, []);

  const setAuthenticatedUser = useCallback((nextUser: AuthUser) => {
    authSeqRef.current += 1;
    setUser(nextUser);
    setLoading(false);
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(clearSession);
    return () => setSessionExpiredHandler(null);
  }, [clearSession]);

  useEffect(() => {
    if (!hasSessionHintCookie()) {
      setLoading(false);
      return;
    }
    void refresh();
  }, [refresh]);

  const login = useCallback(async (payload: LoginPayload) => {
    const res = await api.login(payload);
    authSeqRef.current += 1;
    setUser(res.data);
    setLoading(false);
    return res.data;
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const res = await api.register(payload);
    authSeqRef.current += 1;
    setUser(res.data);
    setLoading(false);
    return res.data;
  }, []);

  const logout = useCallback(async () => {
    authSeqRef.current += 1;
    try {
      await api.logout();
    } catch {
      // Clear local session state even if the network logout request fails.
    } finally {
      clearSessionHintCookie();
      clearAllBookingTokens();
      setUser(null);
      setLoading(false);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      clearSession,
      setAuthenticatedUser,
      refresh,
    }),
    [user, loading, login, register, logout, clearSession, setAuthenticatedUser, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}
