import { AlertTriangle, ExternalLink, Loader2, ScanSearch, ShieldAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { PageHeading } from "@/components/PageHeading";
import { PatchStatusPanel } from "@/components/PatchStatusPanel";
import { StatusPill } from "@/components/StatusPill";
import { useApiResource } from "@/hooks/useApiResource";
import { ApiError, api } from "@/services/api";
import {
  DEVICE_TYPE_LABELS,
  SEVERITY_LABELS,
  type AgentExecution,
  type CveLookupResponse,
  type ExecutionStatus,
  type RunConfidence,
  type SeverityLevel,
  type Vulnerability,
} from "@/types/domain";

const loadDevices = () => api.devices.list();

const SEVERITY_TONE: Record<SeverityLevel, "bad" | "warn" | "neutral"> = {
  critical: "bad",
  high: "warn",
  medium: "neutral",
  low: "neutral",
  unknown: "neutral",
};

const CONFIDENCE_TONE: Record<RunConfidence, "ok" | "warn" | "neutral"> = {
  verified: "ok",
  partial: "warn",
  unverified: "neutral",
};

const EXECUTION_TONE: Record<ExecutionStatus, "ok" | "warn" | "bad" | "neutral"> = {
  completed: "ok",
  partial: "warn",
  skipped: "warn",
  failed: "bad",
  running: "neutral",
  queued: "neutral",
};

function nvdUrl(finding: Vulnerability): string {
  const reference = finding.references.find((url) => url.includes("nvd.nist.gov/vuln/detail"));
  return reference ?? `https://nvd.nist.gov/vuln/detail/${finding.cve_id}`;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleDateString();
}

function isLookupResponse(value: unknown): value is CveLookupResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "execution" in value &&
    "findings" in value
  );
}

interface DeviceCveData {
  findings: Vulnerability[];
  executions: AgentExecution[];
}

export function CvePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const devices = useApiResource(loadDevices);

  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const raw = searchParams.get("device");
    const parsed = raw ? Number(raw) : Number.NaN;
    return Number.isFinite(parsed) ? parsed : null;
  });

  useEffect(() => {
    const firstDevice = devices.data?.items[0];
    if (selectedId === null && firstDevice) {
      setSelectedId(firstDevice.id);
    }
  }, [devices.data, selectedId]);

  const loadDetail = useCallback(async (): Promise<DeviceCveData | null> => {
    if (selectedId === null) return null;
    const [findings, executions] = await Promise.all([
      api.devices.vulnerabilities(selectedId),
      api.agents.executions(selectedId),
    ]);
    return { findings, executions };
  }, [selectedId]);

  const detail = useApiResource(loadDetail);

  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<CveLookupResponse | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const selectedDevice = devices.data?.items.find((device) => device.id === selectedId) ?? null;

  function selectDevice(id: number) {
    setSelectedId(id);
    setSearchParams({ device: String(id) }, { replace: true });
    setResult(null);
    setRunError(null);
  }

  async function handleRun() {
    if (selectedId === null) return;
    setRunning(true);
    setRunError(null);
    setResult(null);

    try {
      const outcome = await api.devices.cveLookup(selectedId);
      setResult(outcome);
      await detail.reload();
    } catch (cause) {
      // A failed NVD lookup answers 502 with the execution record in the body, so
      // the reason can still be shown instead of a bare error string.
      if (cause instanceof ApiError && isLookupResponse(cause.detail)) {
        setResult(cause.detail);
        await detail.reload();
      } else {
        setRunError(cause instanceof Error ? cause.message : "The agent could not run.");
      }
    } finally {
      setRunning(false);
    }
  }

  const findings = detail.data?.findings ?? [];
  const executions = detail.data?.executions ?? [];

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeading
        eyebrow="CVE intelligence"
        title="Known vulnerabilities for this device"
        description="The agent queries the NVD 2.0 API and matches each CVE's CPE entries against this device's vendor, model and current firmware. A failed lookup is recorded as a failure — never as a clean result."
      />

      <div className="mt-8 grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="rounded-xl border border-line bg-surface/60">
          <header className="border-b border-line px-4 py-3">
            <h2 className="text-sm font-medium">Devices</h2>
          </header>
          {devices.error ? (
            <p className="px-4 py-3 text-sm text-critical">{devices.error}</p>
          ) : devices.data && devices.data.items.length > 0 ? (
            <ul className="max-h-[420px] divide-y divide-line/70 overflow-y-auto">
              {devices.data.items.map((device) => (
                <li key={device.id}>
                  <button
                    type="button"
                    onClick={() => selectDevice(device.id)}
                    aria-current={device.id === selectedId ? "true" : undefined}
                    className={`w-full px-4 py-2.5 text-left text-sm transition-colors ${
                      device.id === selectedId
                        ? "bg-accent/10 text-accent"
                        : "text-ink/90 hover:bg-white/[0.04]"
                    }`}
                  >
                    <span className="block truncate">{device.name}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted">
                      {DEVICE_TYPE_LABELS[device.device_type]} · {device.manufacturer}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-4 text-sm text-muted">No devices yet.</p>
          )}
        </aside>

        <div className="min-w-0 space-y-6">
          <section className="rounded-xl border border-line bg-surface/60">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-medium">
                  {selectedDevice ? selectedDevice.name : "Select a device"}
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {selectedDevice
                    ? `${selectedDevice.manufacturer} ${selectedDevice.model_number} · firmware ${
                        selectedDevice.current_firmware_version ?? "unknown"
                      }`
                    : "The agent needs a vendor, a model and a firmware version to match CPEs."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRun()}
                disabled={running || selectedId === null}
                className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-canvas transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {running ? (
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                ) : (
                  <ScanSearch size={15} aria-hidden="true" />
                )}
                {running ? "Querying NVD…" : "Run CVE lookup"}
              </button>
            </header>

            {runError ? (
              <p role="alert" className="px-5 py-3 text-sm text-critical">
                {runError}
              </p>
            ) : null}

            {detail.error ? (
              <p role="alert" className="px-5 py-3 text-sm text-critical">
                {detail.error}
              </p>
            ) : null}

            {result ? (
              <div
                className={`mx-5 my-4 rounded-lg border p-3.5 text-sm ${
                  result.execution.status === "completed"
                    ? "border-accent/30 bg-accent/[0.06]"
                    : result.execution.status === "failed"
                      ? "border-critical/30 bg-critical/10"
                      : "border-warning/30 bg-warning/[0.07]"
                }`}
              >
                <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
                  <StatusPill
                    tone={EXECUTION_TONE[result.execution.status]}
                    label={result.execution.status}
                  />
                  {result.execution.findings_count} finding(s)
                </p>
                <p className="mt-1.5 text-muted">{result.execution.output_summary}</p>
                {result.execution.error ? (
                  <p className="mt-1.5 break-words text-xs text-critical">
                    {result.execution.error}
                  </p>
                ) : null}
              </div>
            ) : null}

            {findings.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                      <th className="px-4 py-2 font-medium">CVE</th>
                      <th className="px-4 py-2 font-medium">Severity</th>
                      <th className="px-4 py-2 text-right font-medium">CVSS</th>
                      <th className="px-4 py-2 font-medium">Evidence</th>
                      <th className="px-4 py-2 font-medium">Published</th>
                    </tr>
                  </thead>
                  <tbody>
                    {findings.map((finding) => (
                      <tr key={finding.id} className="border-t border-line/70 align-top">
                        <td className="px-4 py-2.5">
                          <a
                            href={nvdUrl(finding)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[13px] text-accent hover:underline"
                          >
                            {finding.cve_id}
                            <ExternalLink size={11} aria-hidden="true" />
                          </a>
                          <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">
                            {finding.description}
                          </p>
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusPill
                            tone={SEVERITY_TONE[finding.severity]}
                            label={SEVERITY_LABELS[finding.severity]}
                          />
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-[13px] text-ink/90">
                          {finding.cvss_score?.toFixed(1) ?? "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusPill
                            tone={CONFIDENCE_TONE[finding.evidence_confidence]}
                            label={finding.evidence_confidence}
                          />
                          {finding.affected_versions ? (
                            <p className="mt-1 max-w-[180px] truncate font-mono text-[10px] text-muted">
                              {finding.affected_versions}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-muted">
                          {formatDate(finding.published_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">
                No findings stored for this device yet. Run the lookup, or record firmware
                metadata first — the agent has nothing to match without it.
              </p>
            )}
          </section>

          {selectedId !== null ? (
            <PatchStatusPanel
              key={`${selectedId}-${findings.length}`}
              deviceId={selectedId}
              hasFindings={findings.length > 0}
            />
          ) : null}

          <section className="rounded-xl border border-line bg-surface/60">
            <header className="border-b border-line px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-medium">
                <ShieldAlert size={15} className="text-muted" aria-hidden="true" />
                Agent execution history
              </h2>
              <p className="mt-1 text-xs text-muted">
                Failures and skips are stored with their reason and shown here.
              </p>
            </header>
            {executions.length > 0 ? (
              <ul className="divide-y divide-line/70">
                {executions.map((execution) => (
                  <li key={execution.id} className="px-5 py-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill
                        tone={EXECUTION_TONE[execution.status]}
                        label={execution.status}
                      />
                      <span className="text-xs text-muted">
                        {formatDate(execution.started_at)}
                        {typeof execution.output.duration_ms === "number"
                          ? ` · ${execution.output.duration_ms} ms`
                          : ""}
                      </span>
                      <span className="text-xs text-muted">
                        {execution.findings_count} finding(s)
                      </span>
                    </div>
                    {execution.output_summary ? (
                      <p className="mt-1.5 text-muted">{execution.output_summary}</p>
                    ) : null}
                    {execution.error ? (
                      <p className="mt-1 break-words text-xs text-critical">{execution.error}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-5 text-sm text-muted">The agent has not run for this device.</p>
            )}
          </section>

          <section className="rounded-xl border border-line bg-surface/50 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-medium">
              <AlertTriangle size={15} className="text-muted" aria-hidden="true" />
              What the confidence label means
            </h2>
            <dl className="mt-2.5 space-y-2 text-xs leading-relaxed text-muted">
              <div>
                <dt className="inline font-medium text-accent">verified</dt>{" "}
                <dd className="inline">
                  — the CPE vendor, product and version range all matched this device.
                </dd>
              </div>
              <div>
                <dt className="inline font-medium text-warning">partial</dt>{" "}
                <dd className="inline">
                  — the vendor matched but the model is unknown, or a version could not be compared
                  numerically. Treat it as a lead, not a confirmed finding.
                </dd>
              </div>
              <div>
                <dt className="inline font-medium text-ink">unverified</dt>{" "}
                <dd className="inline">— recorded without a CPE match (for example seeded data).</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted">
              Need firmware metadata first?{" "}
              <Link to="/dashboard/firmware" className="text-accent hover:underline">
                Open firmware intelligence
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
