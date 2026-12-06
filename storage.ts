import type { AuthSession, AuthUser } from "@/types/auth";

/**
 * Session storage.
 *
 * The token lives in localStorage: simple, survives a refresh, and readable by
 * JavaScript. That also means any XSS on this origin could read it, so the token
 * is deliberately short-lived (8 hours) and the API never trusts client claims —
 * it re-validates the signature and reloads the user on every request.
 */

const STORAGE_KEY = "fris.session.v1";

export interface StoredSession {
  token: string;
  expiresAt: string;
  user: AuthUser;
}

function isStoredSession(value: unknown): value is StoredSession {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<StoredSession>;
  return (
    typeof candidate.token === "string" &&
    typeof candidate.expiresAt === "string" &&
    typeof candidate.user === "object" &&
    candidate.user !== null &&
    typeof (candidate.user as AuthUser).email === "string"
  );
}

export function readSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!isStoredSession(parsed)) {
      clearSession();
      return null;
    }

    if (Date.parse(parsed.expiresAt) <= Date.now()) {
      clearSession();
      return null;
    }

    return parsed;
  } catch {
    clearSession();
    return null;
  }
}

export function writeSession(session: AuthSession): StoredSession {
  const stored: StoredSession = {
    token: session.access_token,
    expiresAt: session.expires_at,
    user: session.user,
  };

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  return stored;
}

export function clearSession(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be unavailable (private mode, blocked cookies); nothing to do.
  }
}

/** Token for the API client, or null when there is no live session. */
export function getToken(): string | null {
  return readSession()?.token ?? null;
}
