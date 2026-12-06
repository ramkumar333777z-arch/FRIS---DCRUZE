/** Contracts mirrored from backend/app/schemas/system.py. */

export interface DatabaseStatus {
  status: "connected" | "unavailable";
  dialect: string;
  url: string;
  error: string | null;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  service: string;
  version: string;
  environment: string;
  timestamp: string;
  database: DatabaseStatus;
}

export interface ModuleStatus {
  id: string;
  name: string;
  status: string;
  phase: number;
}

export interface SystemInfoResponse {
  name: string;
  version: string;
  environment: string;
  phase: number;
  api_prefix: string;
  docs_url: string;
  database: DatabaseStatus;
  modules: ModuleStatus[];
}

export interface EnvironmentSnapshot {
  health: HealthResponse;
  info: SystemInfoResponse;
  roundTripMs: number;
}
