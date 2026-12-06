import { AlertTriangle, Loader2, Radar, ShieldCheck, Terminal } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { PageHeading } from "@/components/PageHeading";
import { StatusPill } from "@/components/StatusPill";
import { useApiResource } from "@/hooks/useApiResource";
import { api } from "@/services/api";
import {
  DEVICE_STATUS_LABELS,
  DEVICE_TYPE_LABELS,
  type Device,
  type DeviceType,
  type ScanResult,
} from "@/types/domain";

const loadDevices = () => api.devices.list();
const loadScans = () => api.scans.list();

const DEVICE_TYPES = Object.keys(DEVICE_TYPE_LABELS) as DeviceType[];

function statusTone(status: Device["assessment_status"]) {
  if (status === "assessed") return "ok" as const;
  if (status === "assessment_pending") return "warn" as const;
  return "neutral" as const;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString();
}

export function DiscoveryPage() {
  const devices = useApiResource(loadDevices);
  const scans = useApiResource(loadScans);

  const [targetRange, setTargetRange] = useState("192.168.1.0/24");
  const [serviceDetection, setServiceDetection] = useState(false);
  const [authorised, setAuthorised] = useState(false);
  const [running, setRunning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);

  const [manualName, setManualName] = useState("");
  const [manualIp, setManualIp] = useState("");
  const [manualType, setManualType] = useState<DeviceType>("unknown");
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualSaving, setManualSaving] = useState(false);

  async function handleScan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRunning(true);
    setScanError(null);
    setResult(null);

    try {
      const outcome = await api.scans.create({
        target_range: targetRange.trim(),
        service_detection: serviceDetection,
        authorised,
      });
      setResult(outcome);
      await Promise.all([devices.reload(), scans.reload()]);
    } catch (cause) {
      setScanError(cause instanceof Error ? cause.message : "The scan could not be started.");
      await scans.reload();
    } finally {
      setRunning(false);
    }
  }

  async function handleManualCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setManualError(null);
    setManualSaving(true);

    try {
      await api.devices.create({
        name: manualName.trim(),
        ip_address: manualIp.trim() || null,
        device_type: manualType,
      });
      setManualName("");
      setManualIp("");
      setManualType("unknown");
      await devices.reload();
    } catch (cause) {
      setManualError(cause instanceof Error ? cause.message : "The device could not be saved.");
    } finally {
      setManualSaving(false);
    }
  }

  const deviceList = devices.data?.items ?? [];

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeading
        eyebrow="Discovery"
        title="Authorised network discovery"
        description="FRIS runs Nmap with a fixed, non-invasive profile: host discovery, or a TCP connect scan of the top 50 ports. No scripts, no exploitation, no OS fingerprinting."
      />

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <section className="rounded-xl border border-line bg-surface/60">
          <header className="border-b border-line px-5 py-3.5">
            <h2 className="flex items-center gap-2 text-sm font-medium">
              <Radar size={16} className="text-accent" aria-hidden="true" />
              Start a scan
            </h2>
          </header>

          <form onSubmit={handleScan} className="space-y-4 px-5 py-4">
            <div>
              <label htmlFor="target-range" className="block text-sm font-medium text-ink">
                Target range
              </label>
              <input
                id="target-range"
                value={targetRange}
                onChange={(event) => setTargetRange(event.target.value)}
                placeholder="192.168.1.0/24"
                required
                className="mt-1.5 w-full rounded-md border border-line-strong bg-canvas px-3 py-2 font-mono text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/40"
              />
              <p className="mt-1.5 text-xs text-muted">
                Private ranges only, at most 256 addresses per scan. A single host such as
                192.168.1.10 also works.
              </p>
            </div>

            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={serviceDetection}
                onChange={(event) => setServiceDetection(event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-line-strong bg-canvas accent-accent"
              />
              <span>
                <span className="text-ink">Probe services</span>
                <span className="mt-0.5 block text-xs text-muted">
                  TCP connect scan of the top 50 ports with light version detection. Slower, and it
                  creates more connections on each host.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3 rounded-md border border-warning/30 bg-warning/[0.06] p-3 text-sm">
              <input
                type="checkbox"
                checked={authorised}
                onChange={(event) => setAuthorised(event.target.checked)}
                required
                className="mt-0.5 h-4 w-4 rounded border-line-strong bg-canvas accent-accent"
              />
              <span>
                <span className="text-ink">I am authorised to assess this network</span>
                <span className="mt-0.5 block text-xs text-muted">
                  Scanning networks without permission is unlawful in most jurisdictions. The API
                  refuses a scan unless this is confirmed, and records who requested each scan.
                </span>
              </span>
            </label>

            <button
              type="submit"
              disabled={running || !authorised}
              className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-canvas transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {running ? (
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
              ) : (
                <Radar size={15} aria-hidden="true" />
              )}
              {running ? "Scanning…" : "Run discovery"}
            </button>

            {running ? (
              <p className="text-xs text-muted">
                Nmap is running. The request is bounded by a server-side timeout; if it expires the
                attempt is recorded as failed.
              </p>
            ) : null}
          </form>

          {scanError ? (
            <div
              role="alert"
              className="mx-5 mb-5 flex gap-3 rounded-lg border border-critical/30 bg-critical/10 p-3.5 text-sm"
            >
              <AlertTriangle
                size={16}
                className="mt-0.5 shrink-0 text-critical"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="font-medium text-ink">Scan not completed</p>
                <p className="mt-1 break-words text-muted">{scanError}</p>
              </div>
            </div>
          ) : null}

          {result ? (
            <div className="mx-5 mb-5 rounded-lg border border-accent/30 bg-accent/[0.06] p-3.5 text-sm">
              <p className="flex items-center gap-2 font-medium text-ink">
                <ShieldCheck size={16} className="text-accent" aria-hidden="true" />
                Scan {result.scan.status}
              </p>
              <p className="mt-1 text-muted">
                <span className="font-mono text-ink/90">{result.scan.target_range}</span> ·{" "}
                {result.scan.hosts_found} host(s) responded · {result.scan.devices_created} new
                device(s) added · finished {formatDate(result.scan.finished_at)}
              </p>
            </div>
          ) : null}
        </section>

        <section className="rounded-xl border border-line bg-surface/60">
          <header className="border-b border-line px-5 py-3.5">
            <h2 className="text-sm font-medium">Register a device manually</h2>
            <p className="mt-1 text-xs text-muted">
              For isolated networks, or to add a host before a scan is possible.
            </p>
          </header>

          <form onSubmit={handleManualCreate} className="space-y-3.5 px-5 py-4">
            <div>
              <label htmlFor="manual-name" className="block text-sm font-medium text-ink">
                Name
              </label>
              <input
                id="manual-name"
                value={manualName}
                onChange={(event) => setManualName(event.target.value)}
                placeholder="Reception camera"
                required
                minLength={2}
                className="mt-1.5 w-full rounded-md border border-line-strong bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/40"
              />
            </div>

            <div>
              <label htmlFor="manual-ip" className="block text-sm font-medium text-ink">
                IP address <span className="font-normal text-muted">(optional)</span>
              </label>
              <input
                id="manual-ip"
                value={manualIp}
                onChange={(event) => setManualIp(event.target.value)}
                placeholder="192.168.1.50"
                className="mt-1.5 w-full rounded-md border border-line-strong bg-canvas px-3 py-2 font-mono text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/40"
              />
            </div>

            <div>
              <label htmlFor="manual-type" className="block text-sm font-medium text-ink">
                Type
              </label>
              <select
                id="manual-type"
                value={manualType}
                onChange={(event) => setManualType(event.target.value as DeviceType)}
                className="mt-1.5 w-full rounded-md border border-line-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/40"
              >
                {DEVICE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {DEVICE_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={manualSaving}
              className="inline-flex items-center gap-2 rounded-md border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent disabled:cursor-not-allowed disabled:opacity-60"
            >
              {manualSaving ? "Saving…" : "Add device"}
            </button>

            {manualError ? (
              <p role="alert" className="text-sm text-critical">
                {manualError}
              </p>
            ) : null}
          </form>
        </section>
      </div>

      <section className="mt-6 rounded-xl border border-line bg-surface/60">
        <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-medium">
            Inventory{" "}
            <span className="font-normal text-muted">
              {devices.data ? `· ${devices.data.total} device(s)` : ""}
            </span>
          </h2>
          {devices.loading ? <StatusPill tone="neutral" label="Loading" /> : null}
        </header>

        {devices.error ? (
          <p className="px-5 py-4 text-sm text-critical">{devices.error}</p>
        ) : deviceList.length === 0 && !devices.loading ? (
          <p className="px-5 py-6 text-sm text-muted">
            No devices yet. Run a scan above or register one by hand.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                  <th className="px-4 py-2 font-medium">Device</th>
                  <th className="px-4 py-2 font-medium">Address</th>
                  <th className="px-4 py-2 font-medium">Type</th>
                  <th className="px-4 py-2 font-medium">Firmware</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium">Source</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody>
                {deviceList.map((device) => (
                  <tr key={device.id} className="border-t border-line/70">
                    <td className="px-4 py-2.5">
                      <span className="text-ink">{device.name}</span>
                      <span className="ml-2 text-xs text-muted">{device.manufacturer}</span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[13px] text-muted">
                      {device.ip_address ?? "—"}
                    </td>
                    <td className="px-4 py-2.5 text-muted">{DEVICE_TYPE_LABELS[device.device_type]}</td>
                    <td className="px-4 py-2.5 font-mono text-[13px] text-muted">
                      {device.current_firmware_version ?? "—"}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusPill
                        tone={statusTone(device.assessment_status)}
                        label={DEVICE_STATUS_LABELS[device.assessment_status]}
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      {device.data_source === "demo" ? (
                        <StatusPill tone="warn" label="demo" />
                      ) : (
                        <span className="text-xs text-muted">{device.data_source}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Link
                        to={`/dashboard/firmware?device=${device.id}`}
                        className="text-xs text-accent hover:underline"
                      >
                        Firmware
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-6 rounded-xl border border-line bg-surface/60">
        <header className="border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-medium">Scan history</h2>
        </header>
        {scans.data && scans.data.length > 0 ? (
          <ul className="divide-y divide-line/70">
            {scans.data.slice(0, 8).map((scan) => (
              <li key={scan.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <span className="font-mono text-[13px] text-ink/90">{scan.target_range}</span>
                <StatusPill
                  tone={
                    scan.status === "completed"
                      ? "ok"
                      : scan.status === "failed"
                        ? "bad"
                        : "neutral"
                  }
                  label={scan.status}
                />
                <span className="text-xs text-muted">
                  {scan.hosts_found} host(s) · {scan.devices_created} new ·{" "}
                  {formatDate(scan.started_at)}
                </span>
                {scan.error ? (
                  <span className="w-full break-words text-xs text-critical">{scan.error}</span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-5 text-sm text-muted">No scans recorded yet.</p>
        )}
      </section>

      <section className="mt-6 rounded-xl border border-line bg-surface/60 p-5">
        <h2 className="flex items-center gap-2 text-sm font-medium">
          <Terminal size={15} className="text-muted" aria-hidden="true" />
          What each profile sends
        </h2>
        <pre className="mt-3 overflow-x-auto rounded-md border border-line bg-canvas px-4 py-3 font-mono text-xs leading-relaxed text-muted">
          {`host discovery   nmap -T3 --max-retries 1 -n -oX - -sn 192.168.1.0/24
service probe    nmap -T3 --max-retries 1 -n -oX - -sT -sV --version-light --top-ports 50 192.168.1.0/24`}
        </pre>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          The argument list is built server-side. No flag can be supplied by the browser, and no NSE
          scripts run.
        </p>
      </section>
    </div>
  );
}
