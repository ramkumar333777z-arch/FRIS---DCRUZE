/**
 * Contracts mirrored from backend/app/schemas/{device,discovery,firmware,dashboard}.py.
 * Keep these in step with the API; the backend is the source of truth.
 */

export type DeviceType =
  | "router"
  | "cctv_camera"
  | "iot_device"
  | "server"
  | "network_device"
  | "unknown";

export type DeviceStatus = "discovered" | "assessment_pending" | "assessed" | "archived";

export type VerificationState = "missing" | "unverified" | "verified";

export type ScanStatus = "queued" | "running" | "completed" | "failed";

export interface OpenService {
  port: number;
  protocol: string;
  service: string | null;
  product: string | null;
  version: string | null;
}

export interface Device {
  id: number;
  name: string;
  manufacturer: string;
  model_number: string;
  ip_address: string | null;
  mac_address: string | null;
  device_type: DeviceType;
  os_version: string | null;
  current_firmware_version: string | null;
  importance: string;
  assessment_status: DeviceStatus;
  data_source: "discovery" | "manual" | "demo";
  open_services: OpenService[];
  notes: string | null;
  last_seen_at: string | null;
  created_at: string;
}

export interface AssessmentBrief {
  id: number;
  score: number;
  category: string;
  summary: string;
  created_at: string;
}

export type AnalysisStatus = "completed" | "partial" | "skipped" | "failed";

export interface FirmwareComponent {
  name: string;
  version: string;
  evidence: string;
  confidence: string;
}

export interface FirmwareIndicator {
  kind: string;
  detail: string;
  evidence: string;
  severity: string;
}

export interface FirmwareFinding {
  title: string;
  detail: string;
  severity: string;
}

export interface FirmwareAnalysis {
  id: number;
  device_id: number;
  firmware_record_id: number;
  status: AnalysisStatus;
  tool_version: string | null;
  artifact_available: boolean;
  file_type: string | null;
  entropy: number | null;
  filesystems: string[];
  components: FirmwareComponent[];
  indicators: FirmwareIndicator[];
  findings: FirmwareFinding[];
  limitations: string[];
  duration_ms: number | null;
  analyzed_at: string | null;
  created_at: string;
}

export type PatchStatus =
  | "patch_available"
  | "patch_verified"
  | "patch_not_available"
  | "verification_required"
  | "unknown";

export const PATCH_STATUS_LABELS: Record<PatchStatus, string> = {
  patch_verified: "fixed",
  patch_available: "update available",
  patch_not_available: "open — no fix recorded",
  verification_required: "verification required",
  unknown: "unknown",
};

export interface PatchVerification {
  id: number;
  device_id: number;
  vulnerability_id: number | null;
  cve_id: string | null;
  status: PatchStatus;
  installed_version: string | null;
  target_version: string | null;
  advisory_url: string | null;
  advisory_reference: string | null;
  evidence_confidence: RunConfidence;
  verified_at: string | null;
  notes: string | null;
  created_at: string;
}

export interface PatchVerificationResponse {
  execution: AgentExecution;
  verifications: PatchVerification[];
}

export interface FirmwareRecord {
  id: number;
  version: string;
  release_date: string | null;
  release_notes: string | null;
  source: "discovery" | "manual" | "demo";
  source_url: string | null;
  sha256: string | null;
  verification_state: VerificationState;
  is_current: boolean;
  collected_at: string | null;
  last_analyzed_at: string | null;
  notes: string | null;
}

export interface DeviceDetail extends Device {
  firmware_records: FirmwareRecord[];
  latest_assessment: AssessmentBrief | null;
  vulnerability_count: number;
  open_recommendations: number;
}

export interface DevicePage {
  items: Device[];
  total: number;
  limit: number;
  offset: number;
}

export interface DeviceCreatePayload {
  name: string;
  manufacturer?: string;
  model_number?: string;
  ip_address?: string | null;
  mac_address?: string | null;
  device_type?: DeviceType;
  importance?: string;
  current_firmware_version?: string | null;
}

export interface FirmwareCreatePayload {
  version: string;
  release_date?: string | null;
  release_notes?: string | null;
  source_url?: string | null;
  sha256?: string | null;
  is_current?: boolean;
}

export interface Scan {
  id: number;
  target_range: string;
  method: string;
  status: ScanStatus;
  started_at: string | null;
  finished_at: string | null;
  hosts_found: number;
  devices_created: number;
  summary: Record<string, unknown>;
  error: string | null;
}

export interface ScanResult {
  scan: Scan;
  devices: Device[];
}

export interface ScanRequest {
  target_range: string;
  service_detection: boolean;
  authorised: boolean;
}

export interface CategoryCount {
  category: string;
  count: number;
}

export interface SeverityCount {
  severity: string;
  count: number;
}

export interface ManufacturerCount {
  manufacturer: string;
  count: number;
}

export interface DashboardStats {
  devices_total: number;
  devices_assessed: number;
  high_risk_devices: number;
  critical_vulnerabilities: number;
  verified_patches: number;
  active_alerts: number;
  open_recommendations: number;
  risk_distribution: CategoryCount[];
  severity_distribution: SeverityCount[];
  manufacturers: ManufacturerCount[];
  by_device_type: Record<string, number>;
}

export interface DashboardResponse {
  stats: DashboardStats;
  recent_scans: Scan[];
  recent_assessments: AssessmentBrief[];
}

export type SeverityLevel = "critical" | "high" | "medium" | "low" | "unknown";

export type RunConfidence = "verified" | "partial" | "unverified";

export type ExecutionStatus =
  | "queued"
  | "running"
  | "completed"
  | "partial"
  | "skipped"
  | "failed";

export interface Vulnerability {
  id: number;
  cve_id: string;
  description: string;
  cvss_score: number | null;
  severity: SeverityLevel;
  cpe_match: string | null;
  affected_versions: string | null;
  published_at: string | null;
  references: string[];
  source: string;
  evidence_confidence: RunConfidence;
}

export interface AgentExecution {
  id: number;
  device_id: number | null;
  agent_name: string;
  status: ExecutionStatus;
  started_at: string | null;
  finished_at: string | null;
  findings_count: number;
  output_summary: string | null;
  output: Record<string, unknown>;
  error: string | null;
}

export interface CveLookupResponse {
  execution: AgentExecution;
  findings: Vulnerability[];
}

export type RiskCategory = "low" | "medium" | "high" | "critical";

export interface RiskFactor {
  id: string;
  label: string;
  weight: number;
  points: number;
  detail: string;
}

export interface RiskAssessment {
  id: number;
  device_id: number;
  score: number;
  category: RiskCategory;
  factors: RiskFactor[];
  summary: string;
  engine_version: string;
  evidence_confidence: RunConfidence;
  assessment_hash: string;
  created_at: string;
}

export interface AgentRun {
  agent: string;
  status: ExecutionStatus;
  detail: string;
  execution_id: number | null;
}

export interface AssessmentResponse {
  execution: AgentExecution;
  assessment: RiskAssessment;
  agents: AgentRun[];
}

export interface ChainStatus {
  configured: boolean;
  network: string;
  chain_id: number | null;
  contract_address: string | null;
  reason: string | null;
}

export interface AssessmentAudit {
  assessment_id: number;
  record_hash: string;
  status: "not_anchored" | "not_configured" | "pending" | "confirmed" | "failed";
  device_reference: string | null;
  firmware_sha256: string | null;
  previous_record_hash: string | null;
  network: string | null;
  chain_id: number | null;
  contract_address: string | null;
  tx_hash: string | null;
  block_number: number | null;
  anchored_at: string | null;
  error: string | null;
}

export interface AuditVerification {
  assessment_id: number;
  status:
    | "verified"
    | "mismatch"
    | "not_anchored"
    | "not_configured"
    | "not_connected"
    | "failed"
    | "error";
  message: string;
  record_hash: string;
  tx_hash: string | null;
}

export type RecommendationStatus = "open" | "in_progress" | "resolved" | "accepted_risk";

export const RECOMMENDATION_STATUS_LABELS: Record<RecommendationStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
  accepted_risk: "Accepted risk",
};

export interface Recommendation {
  id: number;
  device_id: number;
  risk_assessment_id: number | null;
  vulnerability_id: number | null;
  issue: string;
  severity: SeverityLevel;
  explanation: string;
  action: string;
  evidence_source: string;
  status: RecommendationStatus;
  resolved_at: string | null;
  created_at: string;
}

export interface RecommendationGeneration {
  assessment_id: number;
  created: number;
  recommendations: Recommendation[];
}

export const RISK_CATEGORY_LABELS: Record<RiskCategory, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const SEVERITY_LABELS: Record<SeverityLevel, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  unknown: "Unknown",
};

export const DEVICE_TYPE_LABELS: Record<DeviceType, string> = {
  router: "Router",
  cctv_camera: "CCTV camera",
  iot_device: "IoT device",
  server: "Server",
  network_device: "Network device",
  unknown: "Unconfirmed",
};

export const DEVICE_STATUS_LABELS: Record<DeviceStatus, string> = {
  discovered: "Discovered",
  assessment_pending: "Firmware pending",
  assessed: "Assessed",
  archived: "Archived",
};
