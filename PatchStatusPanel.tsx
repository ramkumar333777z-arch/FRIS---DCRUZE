import { CheckCircle2, ExternalLink, Loader2, ShieldCheck } from "lucide-react";
import { useCallback, useState } from "react";

import { StatusPill } from "@/components/StatusPill";
import { useApiResource } from "@/hooks/useApiResource";
import { ApiError, api } from "@/services/api";
import {
  PATCH_STATUS_LABELS,
  type ExecutionStatus,
  type PatchStatus,
  type PatchVerificationResponse,
} from "@/types/domain";

const STATUS_TONE: Record<PatchStatus, "ok" | "warn" | "bad" | "neutral"> = {
  patch_verified: "ok",
  patch_available: "warn",
  patch_not_available: "bad",
  verification_required: "warn",
  unknown: "neutral",
};

const EXECUTION_TONE: Record<ExecutionStatus, "ok" | "warn" | "bad" | "neutral"> = {
  completed: "ok",
  partial: "warn",
  skipped: "warn",
  failed: "bad",
  running: "neutral",
  queued: "neutral",
};

function isVerificationResponse(value: unknown): value is PatchVerificationResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "execution" in value &&
    "verifications" in value
  );
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleDateString();
}

export function PatchStatusPanel({
  deviceId,
  hasFindings,
}: {
  deviceId: number;
  hasFindings: boolean;
}) {
  const load = useCallback(() => api.devices.patchVerifications(deviceId), [deviceId]);
  const stored = useApiResource(load);

  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<PatchVerificationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleRun() {
    setRunning(true);
    setError(null);
    setResult(null);

    try {
      setResult(await api.devices.verifyPatches(deviceId));
      await stored.reload();
    } catch (cause) {
      // A failed run answers 502 with its execution record, so the reason is shown.
      if (cause instanceof ApiError && isVerificationResponse(cause.detail)) {
        setResult(cause.detail);
        await stored.reload();
      } else {
        setError(cause instanceof Error ? cause.message : "The agent could not run.");
      }
    } finally {
      setRunning(false);
    }
  }

  const verifications = stored.data ?? [];

  return (
    <section className="rounded-xl border border-line bg-surface/60">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-medium">
            <ShieldCheck size={15} className="text-accent" aria-hidden="true" />
            Patch status
          </h2>
          <p className="mt-1 text-xs text-muted">
            Each finding is compared with NVD&apos;s affected range and the firmware installed
            now. &quot;Fixed&quot; needs an advisory reference — a newer version alone does not
            close a finding.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRun()}
          disabled={running || !hasFindings}
          title={hasFindings ? undefined : "Run the CVE lookup first"}
          className="inline-flex items-center gap-2 rounded-md border border-accent/40 bg-accent/10 px-4 py-2 text-sm font-semibold text-accent transition-colors hover:bg-accent/15 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {running ? (
            <Loader2 size={15} className="animate-spin" aria-hidden="true" />
          ) : (
            <CheckCircle2 size={15} aria-hidden="true" />
          )}
          {running ? "Checking advisories…" : "Verify patches"}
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
              tone={EXECUTION_TONE[result.execution.status]}
              label={result.execution.status}
            />
            {result.execution.findings_count} CVE(s) classified
          </p>
          <p className="mt-1.5 text-muted">{result.execution.output_summary}</p>
          {result.execution.error ? (
            <p className="mt-1.5 break-words text-xs text-critical">{result.execution.error}</p>
          ) : null}
        </div>
      ) : null}

      {verifications.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                <th className="px-4 py-2 font-medium">CVE</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Installed</th>
                <th className="px-4 py-2 font-medium">Target</th>
                <th className="px-4 py-2 font-medium">Advisory</th>
              </tr>
            </thead>
            <tbody>
              {verifications.map((verification) => (
                <tr key={verification.id} className="border-t border-line/70 align-top">
                  <td className="px-4 py-2.5 font-mono text-[13px] text-ink/90">
                    {verification.cve_id ?? "—"}
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusPill
                      tone={STATUS_TONE[verification.status]}
                      label={PATCH_STATUS_LABELS[verification.status]}
                    />
                    {verification.notes ? (
                      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">
                        {verification.notes}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[12px] text-muted">
                    {verification.installed_version ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[12px] text-muted">
                    {verification.target_version ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted">
                    {verification.advisory_url ? (
                      <a
                        href={verification.advisory_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-accent hover:underline"
                      >
                        reference
                        <ExternalLink size={10} aria-hidden="true" />
                      </a>
                    ) : (
                      "—"
                    )}
                    {verification.verified_at ? (
                      <p className="mt-1 text-[10px] text-muted">
                        checked {formatDate(verification.verified_at)}
                      </p>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="px-5 py-5 text-sm text-muted">
          {hasFindings
            ? "No patch status stored yet. Verify patches to classify these findings."
            : "No findings to classify. Run the CVE lookup first — this agent verifies stored findings, it does not discover them."}
        </p>
      )}
    </section>
  );
}
