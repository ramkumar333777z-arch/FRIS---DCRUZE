import { AlertTriangle, Binary, Loader2, Play } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { StatusPill } from "@/components/StatusPill";
import { useApiResource } from "@/hooks/useApiResource";
import { api } from "@/services/api";
import type { AnalysisStatus, FirmwareAnalysis, FirmwareRecord } from "@/types/domain";

const STATUS_TONE: Record<AnalysisStatus, "ok" | "warn" | "bad" | "neutral"> = {
  completed: "ok",
  partial: "warn",
  skipped: "warn",
  failed: "bad",
};

const SEVERITY_TONE: Record<string, "ok" | "warn" | "bad" | "neutral"> = {
  high: "bad",
  medium: "warn",
  low: "neutral",
  info: "neutral",
};

function formatDate(value: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString();
}

export function FirmwareAnalysisPanel({
  deviceId,
  records,
}: {
  deviceId: number;
  records: FirmwareRecord[];
}) {
  const [recordId, setRecordId] = useState<number | null>(records[0]?.id ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (recordId === null && records[0]) setRecordId(records[0].id);
  }, [records, recordId]);

  const loadAnalyses = useCallback(
    () => (recordId === null ? Promise.resolve([]) : api.devices.analyses(deviceId, recordId)),
    [deviceId, recordId],
  );
  const analyses = useApiResource(loadAnalyses);

  const latest: FirmwareAnalysis | null = analyses.data?.[0] ?? null;

  async function handleRun() {
    if (recordId === null) return;
    setRunning(true);
    setError(null);

    try {
      await api.devices.analyzeFirmware(deviceId, recordId, file);
      setFile(null);
      await analyses.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The analysis could not run.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className="rounded-xl border border-line bg-surface/60">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-medium">
            <Binary size={15} className="text-accent" aria-hidden="true" />
            Artifact analysis
          </h2>
          <p className="mt-1 text-xs text-muted">
            Static inspection only: container type, entropy, embedded filesystem signatures and
            component versions found in strings. The artifact is never stored.
          </p>
        </div>
      </header>

      <div className="grid gap-4 px-5 py-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="analysis-record" className="block text-sm font-medium text-ink">
            Firmware record
          </label>
          <select
            id="analysis-record"
            value={recordId ?? ""}
            onChange={(event) => setRecordId(Number(event.target.value))}
            className="mt-1.5 w-full rounded-md border border-line-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/40"
          >
            {records.map((record) => (
              <option key={record.id} value={record.id}>
                {record.version}
                {record.is_current ? " (current)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="analysis-file" className="block text-sm font-medium text-ink">
            Artifact <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="analysis-file"
            type="file"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            className="mt-1.5 w-full rounded-md border border-line-strong bg-canvas px-3 py-1.5 text-sm text-muted file:mr-3 file:rounded file:border-0 file:bg-accent/15 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-accent"
          />
        </div>

        <button
          type="button"
          onClick={() => void handleRun()}
          disabled={running || recordId === null}
          className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-canvas transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {running ? (
            <Loader2 size={15} className="animate-spin" aria-hidden="true" />
          ) : (
            <Play size={15} aria-hidden="true" />
          )}
          {running ? "Analysing…" : "Run analysis"}
        </button>
      </div>

      <p className="px-5 pb-3 text-xs text-muted">
        With no file selected the run is recorded as <span className="font-mono">skipped</span> and
        states that no artifact was supplied — it is never reported as a clean analysis.
      </p>

      {error ? (
        <p role="alert" className="px-5 pb-4 text-sm text-critical">
          {error}
        </p>
      ) : null}

      {latest ? (
        <div className="border-t border-line px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill tone={STATUS_TONE[latest.status]} label={latest.status} />
            <span className="text-xs text-muted">
              {formatDate(latest.analyzed_at)}
              {latest.duration_ms !== null ? ` · ${latest.duration_ms} ms` : ""}
              {latest.tool_version ? ` · ${latest.tool_version}` : ""}
            </span>
          </div>

          <dl className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                Container
              </dt>
              <dd className="mt-0.5 text-sm text-ink">{latest.file_type ?? "not recognised"}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                Entropy
              </dt>
              <dd className="mt-0.5 font-mono text-sm text-ink">
                {latest.entropy === null ? "—" : `${latest.entropy.toFixed(2)} bits/byte`}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                Artifact
              </dt>
              <dd className="mt-0.5 text-sm text-ink">
                {latest.artifact_available ? "inspected in memory" : "not supplied"}
              </dd>
            </div>
          </dl>

          {latest.components.length > 0 ? (
            <div className="mt-4">
              <h3 className="text-xs font-medium uppercase tracking-[0.12em] text-muted">
                Components found
              </h3>
              <ul className="mt-2 divide-y divide-line/70 rounded-md border border-line/70">
                {latest.components.map((component) => (
                  <li
                    key={`${component.name}-${component.version}`}
                    className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2 text-sm"
                  >
                    <span className="text-ink">{component.name}</span>
                    <span className="font-mono text-xs text-accent">{component.version}</span>
                    <span className="w-full truncate font-mono text-[10px] text-muted">
                      {component.evidence}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {latest.filesystems.length > 0 ? (
            <div className="mt-4">
              <h3 className="text-xs font-medium uppercase tracking-[0.12em] text-muted">
                Embedded signatures
              </h3>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {latest.filesystems.map((item) => (
                  <li
                    key={item}
                    className="rounded-full border border-line-strong px-2.5 py-1 font-mono text-[10px] text-muted"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {latest.indicators.length > 0 ? (
            <div className="mt-4">
              <h3 className="text-xs font-medium uppercase tracking-[0.12em] text-muted">
                Indicators
              </h3>
              <ul className="mt-2 space-y-1.5">
                {latest.indicators.map((indicator) => (
                  <li key={indicator.kind} className="flex items-start gap-2 text-sm">
                    <StatusPill
                      tone={SEVERITY_TONE[indicator.severity] ?? "neutral"}
                      label={indicator.severity}
                    />
                    <span className="min-w-0 text-muted">
                      {indicator.detail}
                      <span className="mt-0.5 block truncate font-mono text-[10px] text-muted/70">
                        {indicator.evidence}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {latest.findings.length > 0 ? (
            <div className="mt-4">
              <h3 className="text-xs font-medium uppercase tracking-[0.12em] text-muted">
                Observations
              </h3>
              <ul className="mt-2 space-y-1.5 text-sm text-muted">
                {latest.findings.map((finding) => (
                  <li key={finding.title}>
                    <span className="text-ink">{finding.title}.</span> {finding.detail}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-4 rounded-md border border-warning/25 bg-warning/[0.06] p-3">
            <h3 className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-warning">
              <AlertTriangle size={13} aria-hidden="true" />
              Limits of this analysis
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-muted">
              {latest.limitations.map((limitation) => (
                <li key={limitation}>{limitation}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {analyses.data && analyses.data.length > 1 ? (
        <div className="border-t border-line px-5 py-3">
          <h3 className="text-xs font-medium uppercase tracking-[0.12em] text-muted">
            Earlier runs
          </h3>
          <ul className="mt-2 space-y-1.5">
            {analyses.data.slice(1).map((analysis) => (
              <li key={analysis.id} className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <StatusPill tone={STATUS_TONE[analysis.status]} label={analysis.status} />
                <span>{formatDate(analysis.analyzed_at)}</span>
                <span>{analysis.file_type ?? "unrecognised"}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
