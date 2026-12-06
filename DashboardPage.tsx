import { AlertTriangle, ArrowRight, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { PageHeading } from "@/components/PageHeading";
import { StatCard } from "@/components/StatCard";
import { StatusPill } from "@/components/StatusPill";
import { useApiResource } from "@/hooks/useApiResource";
import { api } from "@/services/api";
import type { Scan } from "@/types/domain";

const loadDashboard = () => api.dashboard.summary();

const RISK_COLOURS: Record<string, string> = {
  critical: "#f05252",
  high: "#f5b942",
  medium: "#3685ff",
  low: "#00d4aa",
};

const SEVERITY_COLOURS: Record<string, string> = {
  critical: "#f05252",
  high: "#f5b942",
  medium: "#3685ff",
  low: "#00d4aa",
  unknown: "#94a3b8",
};

const TOOLTIP_STYLE = {
  background: "#101827",
  border: "1px solid #1d2a3f",
  borderRadius: 8,
  fontSize: 12,
  color: "#f1f5f9",
} as const;

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " ");
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString();
}

function ScanRow({ scan }: { scan: Scan }) {
  return (
    <tr className="border-t border-line/70">
      <td className="px-4 py-2.5 font-mono text-[13px] text-ink/90">{scan.target_range}</td>
      <td className="px-4 py-2.5">
        <StatusPill
          tone={scan.status === "completed" ? "ok" : scan.status === "failed" ? "bad" : "neutral"}
          label={scan.status}
        />
      </td>
      <td className="px-4 py-2.5 text-right tabular-nums text-muted">{scan.hosts_found}</td>
      <td className="px-4 py-2.5 text-right tabular-nums text-muted">{scan.devices_created}</td>
      <td className="px-4 py-2.5 text-right text-xs text-muted">{formatDate(scan.started_at)}</td>
    </tr>
  );
}

export function DashboardPage() {
  const { data, error, loading, reload } = useApiResource(loadDashboard);
  const stats = data?.stats;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <PageHeading
          eyebrow="Dashboard"
          title="Firmware risk overview"
          description="Every figure below is computed from rows stored for your organization. An organization with no data shows zeros."
        />
        <button
          type="button"
          onClick={() => void reload()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-md border border-line-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : undefined} aria-hidden="true" />
          {loading ? "Refreshing" : "Refresh"}
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-6 flex gap-3 rounded-lg border border-critical/30 bg-critical/10 p-4 text-sm"
        >
          <AlertTriangle size={17} className="mt-0.5 shrink-0 text-critical" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-medium text-ink">Metrics could not be loaded</p>
            <p className="mt-1 text-muted">{error}</p>
          </div>
        </div>
      ) : null}

      <section aria-label="Key metrics" className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Devices"
          value={stats?.devices_total ?? "—"}
          hint={stats ? `${stats.devices_assessed} assessed` : "Loading"}
        />
        <StatCard
          label="High-risk devices"
          value={stats?.high_risk_devices ?? "—"}
          hint="Latest assessment scored 50 or more"
          tone={stats && stats.high_risk_devices > 0 ? "bad" : "default"}
        />
        <StatCard
          label="Critical vulnerabilities"
          value={stats?.critical_vulnerabilities ?? "—"}
          hint="Confirmed CVE matches rated critical"
          tone={stats && stats.critical_vulnerabilities > 0 ? "bad" : "default"}
        />
        <StatCard
          label="Active alerts"
          value={stats?.active_alerts ?? "—"}
          hint="Open high or critical recommendations"
          tone={stats && stats.active_alerts > 0 ? "warn" : "default"}
        />
        <StatCard
          label="Verified patches"
          value={stats?.verified_patches ?? "—"}
          hint="Vendor fix installed and confirmed"
          tone={stats && stats.verified_patches > 0 ? "ok" : "default"}
        />
        <StatCard
          label="Open recommendations"
          value={stats?.open_recommendations ?? "—"}
          hint="Actions waiting on an owner"
        />
      </section>

      {stats && stats.devices_total === 0 ? (
        <section className="mt-6 rounded-xl border border-dashed border-line-strong bg-surface/30 px-5 py-8 text-center">
          <h2 className="text-sm font-medium text-ink">No devices yet</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted">
            Run an authorised discovery scan on a network you own, or register a device by hand.
            This build shows no invented device or risk figures.
          </p>
          <Link
            to="/dashboard/discovery"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
          >
            Open device discovery <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </section>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-surface/60">
          <header className="border-b border-line px-5 py-3.5">
            <h2 className="text-sm font-medium">Firmware risk distribution</h2>
            <p className="mt-1 text-xs text-muted">Latest assessment per device.</p>
          </header>
          <div className="h-60 px-2 py-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={(stats?.risk_distribution ?? []).map((entry) => ({
                  name: titleCase(entry.category),
                  key: entry.category,
                  devices: entry.count,
                }))}
                margin={{ top: 8, right: 12, bottom: 0, left: -18 }}
              >
                <CartesianGrid stroke="#1d2a3f" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} stroke="#1d2a3f" />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  stroke="#1d2a3f"
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "#ffffff08" }} />
                <Bar dataKey="devices" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {(stats?.risk_distribution ?? []).map((entry) => (
                    <Cell key={entry.category} fill={RISK_COLOURS[entry.category] ?? "#94a3b8"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-line bg-surface/60">
          <header className="border-b border-line px-5 py-3.5">
            <h2 className="text-sm font-medium">Vulnerability severity</h2>
            <p className="mt-1 text-xs text-muted">Recorded CVE matches by severity.</p>
          </header>
          <div className="h-60 px-2 py-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={(stats?.severity_distribution ?? []).map((entry) => ({
                  name: titleCase(entry.severity),
                  key: entry.severity,
                  findings: entry.count,
                }))}
                margin={{ top: 8, right: 12, bottom: 0, left: -18 }}
              >
                <CartesianGrid stroke="#1d2a3f" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} stroke="#1d2a3f" />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  stroke="#1d2a3f"
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "#ffffff08" }} />
                <Bar dataKey="findings" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {(stats?.severity_distribution ?? []).map((entry) => (
                    <Cell key={entry.severity} fill={SEVERITY_COLOURS[entry.severity] ?? "#94a3b8"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-xl border border-line bg-surface/60">
          <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-3.5">
            <h2 className="text-sm font-medium">Recent discovery scans</h2>
            <Link to="/dashboard/discovery" className="text-xs text-accent hover:underline">
              Run a scan
            </Link>
          </header>
          {data && data.recent_scans.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                    <th className="px-4 py-2 font-medium">Range</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 text-right font-medium">Hosts</th>
                    <th className="px-4 py-2 text-right font-medium">New</th>
                    <th className="px-4 py-2 text-right font-medium">Started</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent_scans.map((scan) => (
                    <ScanRow key={scan.id} scan={scan} />
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-5 py-6 text-sm text-muted">
              No scans recorded yet. Discovery on a network you own is the fastest way to populate
              the inventory.
            </p>
          )}
        </section>

        <section className="rounded-xl border border-line bg-surface/60">
          <header className="border-b border-line px-5 py-3.5">
            <h2 className="text-sm font-medium">Inventory by type</h2>
          </header>
          <ul className="divide-y divide-line/70">
            {stats
              ? Object.entries(stats.by_device_type)
                  .filter(([, count]) => count > 0)
                  .sort((a, b) => b[1] - a[1])
                  .map(([type, count]) => (
                    <li
                      key={type}
                      className="flex items-center justify-between gap-4 px-5 py-2.5 text-sm"
                    >
                      <span className="text-muted">{titleCase(type)}</span>
                      <span className="tabular-nums text-ink">{count}</span>
                    </li>
                  ))
              : null}
            {stats && stats.devices_total === 0 ? (
              <li className="px-5 py-3 text-sm text-muted">Nothing discovered yet.</li>
            ) : null}
          </ul>
        </section>
      </div>

      <p className="mt-6 text-xs leading-relaxed text-muted">
        Scores, CVEs, patch states and recommendations come from the analysis agents and are stored
        with their evidence. Rows created by the demonstration seed carry{" "}
        <span className="font-mono">demo</span> markers in the database; see{" "}
        <Link to="/dashboard/platform" className="text-accent hover:underline">
          platform status
        </Link>
        .
      </p>
    </div>
  );
}
