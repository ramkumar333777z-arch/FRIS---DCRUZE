/**
 * API client.
 *
 * Development uses the Vite proxy (/api -> http://127.0.0.1:8000), so requests
 * stay same-origin. Set VITE_API_BASE_URL to call a hosted API directly.
 */

import { getToken } from "@/auth/storage";
import type { AuthSession, AuthUser, RegisterPayload } from "@/types/auth";
import type {
  AgentExecution,
  AssessmentAudit,
  AssessmentResponse,
  AuditVerification,
  ChainStatus,
  CveLookupResponse,
  DashboardResponse,
  Device,
  DeviceCreatePayload,
  DeviceDetail,
  DevicePage,
  DeviceStatus,
  DeviceType,
  FirmwareAnalysis,
  FirmwareCreatePayload,
  FirmwareRecord,
  PatchVerification,
  PatchVerificationResponse,
  Recommendation,
  RecommendationGeneration,
  RiskAssessment,
  Scan,
  ScanRequest,
  ScanResult,
  Vulnerability,
} from "@/types/domain";
import type { HealthResponse, SystemInfoResponse } from "@/types/system";

const configuredBase = (import.meta.env.VITE_API_BASE_URL ?? "").trim().replace(/\/+$/, "");

export const API_BASE_URL = configuredBase || "/api/v1";

/** Origin used only for links (API docs). */
export const API_ORIGIN = /^https?:\/\//.test(configuredBase)
  ? new URL(configuredBase).origin
  : "http://127.0.0.1:8000";

export const API_DOCS_URL = `${API_ORIGIN}/docs`;

const REQUEST_TIMEOUT_MS = 10_000;
/** A discovery scan can run for minutes; the backend caps it at 180s. */
const SCAN_TIMEOUT_MS = 200_000;

export class ApiError extends Error {
  readonly status?: number;
  readonly detail?: unknown;

  constructor(message: string, status?: number, detail?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface RequestOptions {
  method?: HttpMethod;
  json?: unknown;
  form?: Record<string, string>;
  /** Multipart body. Content-Type is left to the browser so the boundary is correct. */
  body?: FormData;
  timeoutMs?: number;
}

/** Turns FastAPI error bodies into a sentence a person can act on. */
function messageFromDetail(payload: unknown): string | null {
  if (typeof payload !== "object" || payload === null) return null;

  const detail = (payload as { detail?: unknown }).detail;
  if (typeof detail === "string") return detail;

  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as { msg?: unknown; loc?: unknown };
    if (typeof first.msg === "string") {
      // Pydantic prefixes custom validator messages with "Value error, ".
      return first.msg.replace(/^Value error,\s*/, "");
    }
  }

  return null;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };

  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (options.body) {
    body = options.body;
  } else if (options.form) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = new URLSearchParams(options.form).toString();
  } else if (options.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.json);
  }

  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (cause) {
    const timedOut = cause instanceof DOMException && cause.name === "TimeoutError";
    throw new ApiError(
      timedOut
        ? `The request to ${path} timed out after ${timeoutMs / 1000}s.`
        : `No response from the API at ${API_BASE_URL}${path}.`,
    );
  }

  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null);
    throw new ApiError(
      messageFromDetail(payload) ?? `Request failed with HTTP ${response.status}.`,
      response.status,
      payload,
    );
  }

  if (response.status === 204) return undefined as T;

  return (await response.json()) as T;
}

/** Binary download (PDF). Same auth and error handling as `request`. */
async function requestBlob(path: string): Promise<Blob> {
  const headers: Record<string, string> = { Accept: "application/pdf" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers,
      signal: AbortSignal.timeout(SCAN_TIMEOUT_MS),
    });
  } catch {
    throw new ApiError(`No response from the API at ${API_BASE_URL}${path}.`);
  }

  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null);
    throw new ApiError(
      messageFromDetail(payload) ?? `Request failed with HTTP ${response.status}.`,
      response.status,
      payload,
    );
  }

  return response.blob();
}

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

export const api = {
  system: {
    health: () => request<HealthResponse>("/system/health"),
    info: () => request<SystemInfoResponse>("/system/info"),
  },
  auth: {
    register: (payload: RegisterPayload) =>
      request<AuthSession>("/auth/register", { method: "POST", json: payload }),
    login: (email: string, password: string) =>
      request<AuthSession>("/auth/login", {
        method: "POST",
        form: { username: email, password },
      }),
    me: () => request<AuthUser>("/auth/me"),
  },
  dashboard: {
    summary: () => request<DashboardResponse>("/dashboard/summary"),
  },
  devices: {
    list: (filters: { deviceType?: DeviceType; status?: DeviceStatus; search?: string } = {}) =>
      request<DevicePage>(
        `/devices${queryString({
          device_type: filters.deviceType,
          status: filters.status,
          search: filters.search,
        })}`,
      ),
    create: (payload: DeviceCreatePayload) =>
      request<Device>("/devices", { method: "POST", json: payload }),
    get: (deviceId: number) => request<DeviceDetail>(`/devices/${deviceId}`),
    addFirmware: (deviceId: number, payload: FirmwareCreatePayload) =>
      request<FirmwareRecord>(`/devices/${deviceId}/firmware`, {
        method: "POST",
        json: payload,
      }),
    vulnerabilities: (deviceId: number) =>
      request<Vulnerability[]>(`/devices/${deviceId}/vulnerabilities`),
    cveLookup: (deviceId: number) =>
      request<CveLookupResponse>(`/devices/${deviceId}/cve-lookup`, {
        method: "POST",
        timeoutMs: SCAN_TIMEOUT_MS,
      }),
    patchVerifications: (deviceId: number) =>
      request<PatchVerification[]>(`/devices/${deviceId}/patch-verifications`),
    verifyPatches: (deviceId: number) =>
      request<PatchVerificationResponse>(`/devices/${deviceId}/patch-verification`, {
        method: "POST",
        timeoutMs: SCAN_TIMEOUT_MS,
      }),
    assessments: (deviceId: number) =>
      request<RiskAssessment[]>(`/devices/${deviceId}/assessments`),
    assess: (deviceId: number) =>
      request<AssessmentResponse>(`/devices/${deviceId}/assessments`, {
        method: "POST",
        timeoutMs: SCAN_TIMEOUT_MS,
      }),
    analyses: (deviceId: number, firmwareId: number) =>
      request<FirmwareAnalysis[]>(
        `/devices/${deviceId}/firmware/${firmwareId}/analyses`,
      ),
    analyzeFirmware: (deviceId: number, firmwareId: number, file: File | null) => {
      const body = new FormData();
      if (file) body.append("upload", file);
      return request<FirmwareAnalysis>(
        `/devices/${deviceId}/firmware/${firmwareId}/analyze`,
        { method: "POST", body, timeoutMs: SCAN_TIMEOUT_MS },
      );
    },
    recommendations: (deviceId: number) =>
      request<Recommendation[]>(`/devices/${deviceId}/recommendations`),
    generateRecommendations: (deviceId: number) =>
      request<RecommendationGeneration>(`/devices/${deviceId}/recommendations`, {
        method: "POST",
        timeoutMs: SCAN_TIMEOUT_MS,
      }),
    reportPdf: (deviceId: number) => requestBlob(`/devices/${deviceId}/report.pdf`),
    verifyFirmware: (deviceId: number, firmwareId: number, file: File) => {
      const body = new FormData();
      body.append("upload", file);
      return request<FirmwareRecord>(
        `/devices/${deviceId}/firmware/${firmwareId}/verify`,
        { method: "POST", body, timeoutMs: SCAN_TIMEOUT_MS },
      );
    },
  },
  agents: {
    executions: (deviceId?: number) =>
      request<AgentExecution[]>(`/agents/executions${queryString({ device_id: deviceId })}`),
  },
  audit: {
    status: () => request<ChainStatus>("/audit/status"),
    forAssessment: (assessmentId: number) =>
      request<AssessmentAudit>(`/audit/assessments/${assessmentId}`),
    anchor: (assessmentId: number) =>
      request<AssessmentAudit>(`/audit/assessments/${assessmentId}/anchor`, {
        method: "POST",
        timeoutMs: SCAN_TIMEOUT_MS,
      }),
    verify: (assessmentId: number) =>
      request<AuditVerification>(`/audit/assessments/${assessmentId}/verify`, {
        method: "POST",
        timeoutMs: SCAN_TIMEOUT_MS,
      }),
  },
  scans: {
    create: (payload: ScanRequest) =>
      request<ScanResult>("/scans", {
        method: "POST",
        json: payload,
        timeoutMs: SCAN_TIMEOUT_MS,
      }),
    list: () => request<Scan[]>("/scans"),
  },
};
