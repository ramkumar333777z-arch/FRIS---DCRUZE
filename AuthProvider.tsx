import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { clearSession, readSession, writeSession } from "@/auth/storage";
import { api } from "@/services/api";
import type { AuthSession, AuthUser, RegisterPayload } from "@/types/auth";

type AuthStatus = "loading" | "authenticated" | "anonymous";

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  expiresAt: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);

  // On load, a stored token is not trusted on its own: it is exchanged for the
  // current user record, which also catches deactivated accounts and rotation
  // of the signing secret.
  useEffect(() => {
    const stored = readSession();
    if (!stored) {
      setStatus("anonymous");
      return;
    }

    let cancelled = false;

    api.auth
      .me()
      .then((freshUser) => {
        if (cancelled) return;
        setUser(freshUser);
        setExpiresAt(stored.expiresAt);
        setStatus("authenticated");
      })
      .catch(() => {
        if (cancelled) return;
        clearSession();
        setUser(null);
        setExpiresAt(null);
        setStatus("anonymous");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const applySession = useCallback((session: AuthSession) => {
    const stored = writeSession(session);
    setUser(stored.user);
    setExpiresAt(stored.expiresAt);
    setStatus("authenticated");
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      applySession(await api.auth.login(email, password));
    },
    [applySession],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      applySession(await api.auth.register(payload));
    },
    [applySession],
  );

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
    setExpiresAt(null);
    setStatus("anonymous");
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, expiresAt, login, register, logout }),
    [status, user, expiresAt, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>.");
  }
  return context;
}
