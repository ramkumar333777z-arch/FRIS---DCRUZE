import { AlertTriangle, Gauge, Loader2, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { AuditPanel } from "@/components/AuditPanel";
import { PageHeading } from "@/components/PageHeading";
import { StatusPill } from "@/components/StatusPill";
import { useApiResource } from "@/hooks/useApiResource";
import { ApiError, api } from "@/services/api";
import {
  DEVICE_TYPE_LABELS,
  RISK_CATEGORY_LABELS,
  type AgentRun,
  type AssessmentResponse,
  type ExecutionStatus,
  type RiskAssessment,
  type RiskCategory,
} from "@/types/domain";

const loadDevices = () => api.devices.list();

const RISK_TONE: Record<RiskCategory, "ok" | "warn" | "bad" | "neutral"> = {
  low: "ok",
  medium: "neutral",
  high: "warn",
  critical: "bad",
};

const STATUS_TONE: Record<ExecutionStatus, "ok" | "warn" | "bad" | "neutral"> = {
  completed: "ok",
  partial: "warn",
  skipped: "warn",
  failed: "bad",
  running: "neutral",
  queued: "neutral",
};

const AGENT_LABELS: Record<string, string> = {
  cve_intelligence: "CVE intelligence",
  firmware_analysis: "Firmware analysis",
  patch_verification: "Patch verification",
};

function formatDate(value: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString();
}

function AgentRow({ run }: { run: AgentRun }) {
  return (
    <li className="flex flex-wrap items-start gap-2 py-2">
      <StatusPill tone={STATUS_TONE[run.status]} label={run.status} />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-ink">{AGENT_LABELS[run.agent] ?? run.agent}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">{run.detail}</p>
      </div>
    </li>
  );
}

function FactorTable({ assessment }: { assessment: RiskAssessment }) {
  const total = assessment.factors.reduce((sum, factor) => sum + factor.points, 0);

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            <th className="px-4 py-2 font-medium">Factor</th>
            <th className="px-4 py-2 text-right font-medium">Max</th>
            <th className="px-4 py-2 text-right font-medium">Points</th>
            <th className="px-4 py-2 font-medium">Why</th>
          </tr>
        </thead>
        <tbody>
          {assessment.factors.map((factor) => (
            <tr key={factor.id} className="border-t border-line/70 align-top">
              <td className="px-4 py-2 text-ink/90">{factor.label}</td>
              <td className="px-4 py-2 text-right font-mono text-xs text-muted">
                {factor.weight}
              </td>
              <td
                className={`px-4 py-2 text-right font-mono text-xs ${
                  factor.points > 0 ? "text-warning" : "text-muted"
                }`}
              >
                {factor.points}
              </td>
              <td className="px-4 py-2 text-xs leading-relaxed text-muted">{factor.detail}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-line">
            <td className="px-4 py-2 text-xs uppercase tracking-[0.12em] text-muted" colSpan={2}>
              Sum of factors
            </td>
            <td className="px-4 py-2 text-right font-mono text-sm text-ink">{total}</td>
            <td className="px-4 py-2 text-xs text-muted">
              {total === assessment.score
                ? "equals the stored score"
                : `stored score is ${assessment.score} (raw total clamped at 100)`}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export function RiskPage() {
  const devices = useApiResource(loadDevices);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<AssessmentResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const first = devices.data?.items[0];
    if (selectedId === null && first) setSelectedId(first.id);
  }, [devices.data, selectedId]);

  const loadAssessments = useCallback(
    () => (selectedId === null ? Promise.resolve([]) : api.devices.assessments(selectedId)),
    [selectedId],
  );
  const history = useApiResource(loadAssessments);

  const selectedDevice = devices.data?.items.find((device) => device.id === selectedId) ?? null;

  function selectDevice(id: number) {
    setSelectedId(id);
    setResult(null);
    setError(null);
  }

  async function handleRun() {
    if (selectedId === null) return;
    setRunning(true);
    setError(null);
    setResult(null);

    try {
      setResult(await api.devices.assess(selectedId));
      await Promise.all([history.reload(), devices.reload()]);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 502) {
        setError(cause.message);
      } else {
        setError(cause instanceof Error ? cause.message : "The assessment could not run.");
      }
    } finally {
      setRunning(false);
    }
  }

  const latest = result?.assessment ?? history.data?.[0] ?? null;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeading
        eyebrow="Risk assessment"
        title="One run, every agent, one explainable score"
        description="The CVE, firmware analysis and patch agents run in order. Each runs inside its own guard, so one failure is recorded and the rest still run. The score is the sum of the factors below, so you can recompute it from the stored assessment."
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
                      {DEVICE_TYPE_LABELS[device.device_type]} ·{" "}
                      {device.current_firmware_version ?? "no firmware"}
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
                    : "Pick a device to assess."}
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
                  <Gauge size={15} aria-hidden="true" />
                )}
                {running ? "Running agents…" : "Run assessment"}
              </button>
            </header>

            {error ? (
              <p role="alert" className="px-5 py-3 text-sm text-critical">
                {error}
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
                    tone={STATUS_TONE[result.execution.status]}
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
                <ul className="mt-3 divide-y divide-line/60 border-t border-line/60">
                  {result.agents.map((run) => (
                    <AgentRow key={run.agent} run={run} />
                  ))}
                </ul>
              </div>
            ) : null}

            {latest ? (
              <>
                <div className="grid gap-4 px-5 py-4 sm:grid-cols-[auto_1fr] sm:items-center">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-4xl font-semibold tabular-nums text-ink">
                      {latest.score}
                    </span>
                    <span className="text-sm text-muted">/ 100</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill
                        tone={RISK_TONE[latest.category]}
                        label={RISK_CATEGORY_LABELS[latest.category]}
                      />
                      <StatusPill
                        tone={
                          latest.evidence_confidence === "verified"
                            ? "ok"
                            : latest.evidence_confidence === "partial"
                              ? "warn"
                              : "neutral"
                        }
                        label={`evidence ${latest.evidence_confidence}`}
                      />
                      <span className="font-mono text-[10px] text-muted">
                        {latest.engine_version}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">{latest.summary}</p>
                    <p className="mt-1 font-mono text-[10px] text-muted/70">
                      hash {latest.assessment_hash.slice(0, 24)}… · {formatDate(latest.created_at)}
                    </p>
                  </div>
                </div>

                <div className="border-t border-line">
                  <FactorTable assessment={latest} />
                </div>

                <div className="border-t border-line p-4">
                  <AuditPanel key={latest.id} assessmentId={latest.id} />
                </div>
              </>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">
                No assessment stored for this device yet. Press{" "}
                <span className="text-ink">Run assessment</span> to run the three agents and score
                what they store.
              </p>
            )}
          </section>

          <section className="rounded-xl border border-line bg-surface/60">
            <header className="border-b border-line px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-medium">
                <ShieldCheck size={15} className="text-muted" aria-hidden="true" />
                Assessment history
              </h2>
              <p className="mt-1 text-xs text-muted">
                Every run is kept with its factors, so a score can always be traced back to the
                evidence behind it.
              </p>
            </header>
            {history.error ? (
              <p role="alert" className="px-5 py-3 text-sm text-critical">
                {history.error}
              </p>
            ) : history.data && history.data.length > 0 ? (
              <ul className="divide-y divide-line/70">
                {history.data.map((assessment) => (
                  <li
                    key={assessment.id}
                    className="flex flex-wrap items-center gap-2 px-5 py-2.5 text-sm"
                  >
                    <span className="font-mono text-sm tabular-nums text-ink">
                      {assessment.score}
                    </span>
                    <StatusPill
                      tone={RISK_TONE[assessment.category]}
                      label={RISK_CATEGORY_LABELS[assessment.category]}
                    />
                    <span className="text-xs text-muted">{formatDate(assessment.created_at)}</span>
                    <span className="font-mono text-[10px] text-muted/70">
                      {assessment.assessment_hash.slice(0, 12)}…
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-5 text-sm text-muted">No assessments stored for this device.</p>
            )}
          </section>

          <section className="rounded-xl border border-line bg-surface/50 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-medium">
              <AlertTriangle size={15} className="text-muted" aria-hidden="true" />
              How the score is built
            </h2>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted">
              <li>Critical CVEs 12 points each (cap 36), high 8 (24), medium 4 (16), low 2 (6).</li>
              <li>
                Patch state: open with no documented fix 6 (18), update available 4 (12),
                awaiting verification 3 (9).
              </li>
              <li>Unverified firmware 6, missing firmware 10, missing CVE evidence 10.</li>
              <li>Device importance up to 10; each recorded open service 2, capped at 8.</li>
              <li>
                The stored score is the sum of these factors, clamped at 100. A failed agent keeps
                its skip or error in the run above; it never silently becomes a clean score.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
