import { AlertTriangle, RefreshCw } from "lucide-react";

import { PageHeading } from "@/components/PageHeading";
import { StatusPill } from "@/components/StatusPill";
import { useApiResource } from "@/hooks/useApiResource";
import { API_BASE_URL, api } from "@/services/api";
import type { EnvironmentSnapshot } from "@/types/system";

const loadEnvironment = async (): Promise<EnvironmentSnapshot> => {
  const startedAt = performance.now();
  const [health, info] = await Promise.all([api.system.health(), api.system.info()]);

  return { health, info, roundTripMs: Math.round(performance.now() - startedAt) };
};

function CheckRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`text-sm text-ink ${mono ? "break-all font-mono text-[13px]" : ""}`}>{value}</dd>
    </div>
  );
}

export function PlatformStatusPage() {
  const { data, error, loading, reload } = useApiResource(loadEnvironment);

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <PageHeading
          eyebrow="Platform"
          title="Status and configuration"
          description="Live checks against the API and database. Every value is returned by the running backend."
        />
        <button
          type="button"
          onClick={() => void reload()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-md border border-line-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : undefined} aria-hidden="true" />
          {loading ? "Running checks" : "Run checks"}
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-6 flex gap-3 rounded-lg border border-critical/30 bg-critical/10 p-4 text-sm"
        >
          <AlertTriangle size={17} className="mt-0.5 shrink-0 text-critical" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-medium text-ink">The API did not respond</p>
            <p className="mt-1 text-muted">{error}</p>
          </div>
        </div>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="rounded-xl border border-line bg-surface/60">
          <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-3.5">
            <h2 className="text-sm font-medium">Service checks</h2>
            <StatusPill
              tone={loading ? "neutral" : error ? "bad" : "ok"}
              label={loading ? "Checking" : error ? "Unreachable" : "Operational"}
            />
          </header>
          <dl className="divide-y divide-line/70">
            <CheckRow
              label="API service"
              value={data ? `${data.health.service} v${data.health.version}` : "—"}
            />
            <CheckRow label="Environment" value={data?.health.environment ?? "—"} mono />
            <CheckRow
              label="Database"
              value={
                data ? `${data.health.database.status} · ${data.health.database.dialect}` : "—"
              }
            />
            <CheckRow label="Database URL" value={data?.health.database.url ?? "—"} mono />
            <CheckRow label="API prefix" value={data?.info.api_prefix ?? "—"} mono />
            <CheckRow label="Round trip" value={data ? `${data.roundTripMs} ms` : "—"} mono />
            {data?.health.database.error ? (
              <CheckRow label="Database error" value={data.health.database.error} mono />
            ) : null}
          </dl>
        </section>

        <section className="rounded-xl border border-line bg-surface/60">
          <header className="border-b border-line px-5 py-3.5">
            <h2 className="text-sm font-medium">Module delivery map</h2>
            <p className="mt-1 text-xs text-muted">
              Reported by the API. A phase number means the module is not built yet.
            </p>
          </header>
          <ul className="divide-y divide-line/70">
            {data
              ? data.info.modules.map((module) => (
                  <li key={module.id} className="flex items-center justify-between gap-4 px-5 py-2.5">
                    <span className="text-sm text-ink/90">{module.name}</span>
                    <StatusPill
                      tone={module.status === "available" ? "ok" : "neutral"}
                      label={module.status}
                    />
                  </li>
                ))
              : null}
            {!data ? <li className="px-5 py-3 text-sm text-muted">Loading module map…</li> : null}
          </ul>
        </section>
      </div>

      <section className="mt-6 rounded-xl border border-line bg-surface/60 p-5">
        <h2 className="text-sm font-medium text-ink">Verify from the terminal</h2>
        <p className="mt-1 text-xs text-muted">
          The same checks without the browser. Base URL:{" "}
          <span className="font-mono text-ink/80">{API_BASE_URL}</span>
        </p>
        <pre className="mt-3 overflow-x-auto rounded-md border border-line bg-canvas px-4 py-3 font-mono text-xs leading-relaxed text-muted">
          {`curl -s http://127.0.0.1:8000/api/v1/system/health
curl -s http://127.0.0.1:8000/api/v1/system/info`}
        </pre>
      </section>
    </div>
  );
}
