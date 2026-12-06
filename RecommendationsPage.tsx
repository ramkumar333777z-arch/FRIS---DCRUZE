import { Download, FileText, Loader2, ListChecks, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { PageHeading } from "@/components/PageHeading";
import { StatusPill } from "@/components/StatusPill";
import { useApiResource } from "@/hooks/useApiResource";
import { ApiError, api } from "@/services/api";
import {
  DEVICE_TYPE_LABELS,
  RECOMMENDATION_STATUS_LABELS,
  type Recommendation,
  type SeverityLevel,
} from "@/types/domain";

const loadDevices = () => api.devices.list();

const SEVERITY_TONE: Record<SeverityLevel, "ok" | "warn" | "bad" | "neutral"> = {
  critical: "bad",
  high: "warn",
  medium: "neutral",
  low: "ok",
  unknown: "neutral",
};

function formatDate(value: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString();
}

export function RecommendationsPage() {
  const devices = useApiResource(loadDevices);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [items, setItems] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [created, setCreated] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const first = devices.data?.items[0];
    if (selectedId === null && first) setSelectedId(first.id);
  }, [devices.data, selectedId]);

  const loadRecommendations = useCallback(async (deviceId: number) => {
    setLoading(true);
    setError(null);
    try {
      setItems(await api.devices.recommendations(deviceId));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "The recommendations could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setCreated(null);
    if (selectedId === null) {
      setItems([]);
      return;
    }
    void loadRecommendations(selectedId);
  }, [selectedId, loadRecommendations]);

  const selectedDevice = devices.data?.items.find((device) => device.id === selectedId) ?? null;

  async function handleGenerate() {
    if (selectedId === null) return;
    setGenerating(true);
    setError(null);
    setCreated(null);
    try {
      const result = await api.devices.generateRecommendations(selectedId);
      setItems(result.recommendations);
      setCreated(result.created);
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : cause instanceof Error
            ? cause.message
            : "Recommendations could not be generated.",
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleDownload() {
    if (selectedId === null) return;
    setDownloading(true);
    setError(null);
    try {
      const blob = await api.devices.reportPdf(selectedId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `fris-report-device-${selectedId}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The report could not be generated.");
    } finally {
      setDownloading(false);
    }
  }

  const openCount = items.filter(
    (item) => item.status === "open" || item.status === "in_progress",
  ).length;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeading
        eyebrow="Recommendations and reports"
        title="Every action, with the row that justifies it"
        description="Recommendations are derived from the stored assessment: its CVE findings, patch classifications, firmware evidence state, analysis indicators and recorded services. The PDF report renders the same rows — no new lookup runs while it is built."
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
                    onClick={() => setSelectedId(device.id)}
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
                  {items.length > 0
                    ? `${items.length} recommendation(s), ${openCount} still open`
                    : "Generate recommendations from the latest stored assessment."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  disabled={downloading || selectedId === null}
                  className="inline-flex items-center gap-2 rounded-md border border-line-strong px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {downloading ? (
                    <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Download size={14} aria-hidden="true" />
                  )}
                  {downloading ? "Building PDF…" : "Download PDF report"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleGenerate()}
                  disabled={generating || selectedId === null}
                  className="inline-flex items-center gap-2 rounded-md bg-accent px-3.5 py-2 text-xs font-semibold text-canvas transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {generating ? (
                    <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles size={14} aria-hidden="true" />
                  )}
                  {generating ? "Applying rules…" : "Generate recommendations"}
                </button>
              </div>
            </header>

            {error ? (
              <p role="alert" className="px-5 py-3 text-sm text-critical">
                {error}
              </p>
            ) : null}

            {created !== null ? (
              <p className="px-5 py-3 text-xs text-muted">
                {created === 0
                  ? "No new rules matched — the stored recommendations already cover this assessment. Existing statuses were left untouched."
                  : `${created} new recommendation(s) stored from the current assessment.`}
              </p>
            ) : null}

            {loading ? (
              <p className="flex items-center gap-2 px-5 py-6 text-sm text-muted">
                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                Loading recommendations…
              </p>
            ) : items.length > 0 ? (
              <ul className="divide-y divide-line/70">
                {items.map((item) => (
                  <li key={item.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill
                        tone={SEVERITY_TONE[item.severity] ?? "neutral"}
                        label={item.severity}
                      />
                      <h3 className="min-w-0 flex-1 text-sm font-medium text-ink">{item.issue}</h3>
                      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                        {RECOMMENDATION_STATUS_LABELS[item.status]}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{item.explanation}</p>
                    <p className="mt-1.5 text-sm text-ink/90">
                      <span className="text-muted">Action: </span>
                      {item.action}
                    </p>
                    <p className="mt-1.5 break-words font-mono text-[10px] text-muted/80">
                      Evidence: {item.evidence_source}
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-muted/60">
                      stored {formatDate(item.created_at)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-start gap-2 px-5 py-6 text-sm text-muted">
                <ListChecks size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                No recommendations stored for this device yet. Press{" "}
                <span className="text-ink">Generate recommendations</span> after running an
                assessment — the rules only read rows FRIS already holds.
              </p>
            )}
          </section>

          <section className="rounded-xl border border-line bg-surface/50 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-medium">
              <FileText size={15} className="text-muted" aria-hidden="true" />
              What the PDF contains
            </h2>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted">
              <li>Device inventory, firmware evidence state and the latest assessment with its factors.</li>
              <li>Stored CVE findings with the evidence confidence, and each patch classification.</li>
              <li>Every recommendation with its evidence source, plus the firmware analysis limitations.</li>
              <li>
                The blockchain audit state: the transaction when anchored, or “not connected” with no
                hash when no chain is configured.
              </li>
              <li>
                A closing note that the report renders stored rows: it does not prove the firmware is
                secure.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
