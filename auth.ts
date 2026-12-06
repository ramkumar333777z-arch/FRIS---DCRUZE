/** Contracts mirrored from backend/app/schemas/auth.py. */

export type UserRole = "owner" | "analyst" | "viewer";

export interface AuthUser {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  organization_id: number;
  organization_name: string;
  created_at: string;
  last_login_at: string | null;
}

export interface AuthSession {
  access_token: string;
  token_type: string;
  expires_at: string;
  user: AuthUser;
}

export interface RegisterPayload {
  full_name: string;
  organization_name: string;
  email: string;
  password: string;
}
