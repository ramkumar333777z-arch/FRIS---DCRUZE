import { AlertTriangle, CheckCircle2, Fingerprint, Loader2, Upload } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";

import { FirmwareAnalysisPanel } from "@/components/FirmwareAnalysisPanel";
import { PageHeading } from "@/components/PageHeading";
import { StatusPill } from "@/components/StatusPill";
import { useApiResource } from "@/hooks/useApiResource";
import { api } from "@/services/api";
import {
  DEVICE_STATUS_LABELS,
  DEVICE_TYPE_LABELS,
  type VerificationState,
} from "@/types/domain";

const loadDevices = () => api.devices.list();

const STATE_LABEL: Record<VerificationState, string> = {
  missing: "Missing",
  unverified: "Unverified",
  verified: "Verified",
};

const STATE_TONE: Record<VerificationState, "neutral" | "warn" | "ok"> = {
  missing: "neutral",
  unverified: "warn",
  verified: "ok",
};

function formatDate(value: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleDateString();
}

export function FirmwarePage() {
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

  const loadDetail = useCallback(
    () => (selectedId === null ? Promise.resolve(null) : api.devices.get(selectedId)),
    [selectedId],
  );
  const detail = useApiResource(loadDetail);

  const [version, setVersion] = useState("");
  const [releaseDate, setReleaseDate] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sha256, setSha256] = useState("");
  const [isCurrent, setIsCurrent] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  const [artifact, setArtifact] = useState<File | null>(null);
  const [verifyId, setVerifyId] = useState<number | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);

  const records = detail.data?.firmware_records ?? [];
  const effectiveVerifyId =
    verifyId ?? records.find((record) => record.verification_state !== "verified")?.id ?? records[0]?.id ?? null;

  function selectDevice(id: number) {
    setSelectedId(id);
    setSearchParams({ device: String(id) }, { replace: true });
    setFormError(null);
    setFormNotice(null);
    setVerifyError(null);
    setVerifyNotice(null);
    setArtifact(null);
  }

  async function handleAddFirmware(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedId === null) return;

    setSaving(true);
    setFormError(null);
    setFormNotice(null);

    try {
      await api.devices.addFirmware(selectedId, {
        version: version.trim(),
        release_date: releaseDate || null,
        source_url: sourceUrl.trim() || null,
        sha256: sha256.trim() || null,
        is_current: isCurrent,
      });
      setVersion("");
      setReleaseDate("");
      setSourceUrl("");
      setSha256("");
      setFormNotice("Firmware metadata saved as unverified. Upload the artifact to verify it.");
      await Promise.all([detail.reload(), devices.reload()]);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "The firmware record could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedId === null || effectiveVerifyId === null || artifact === null) return;

    setVerifying(true);
    setVerifyError(null);
    setVerifyNotice(null);

    try {
      const record = await api.devices.verifyFirmware(selectedId, effectiveVerifyId, artifact);
      setVerifyNotice(
        `Artifact hashed by the server: ${record.sha256?.slice(0, 32)}… — the record is now verified.`,
      );
      setArtifact(null);
      await detail.reload();
    } catch (cause) {
      setVerifyError(cause instanceof Error ? cause.message : "The artifact could not be verified.");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeading
        eyebrow="Firmware"
        title="Firmware metadata and verification"
        description="Record what version a device runs, then verify it: FRIS hashes the uploaded artifact itself. Metadata typed by hand stays unverified until that happens."
      />

      <div className="mt-8 grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="rounded-xl border border-line bg-surface/60">
          <header className="border-b border-line px-4 py-3">
            <h2 className="text-sm font-medium">
              Devices{" "}
              <span className="font-normal text-muted">
                {devices.data ? `· ${devices.data.total}` : ""}
              </span>
            </h2>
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
                    <span className="mt-0.5 block truncate font-mono text-[11px] text-muted">
                      {device.ip_address ?? "no address"}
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
          {detail.error ? (
            <p role="alert" className="text-sm text-critical">
              {detail.error}
            </p>
          ) : null}

          {detail.data ? (
            <section className="rounded-xl border border-line bg-surface/60">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-medium">{detail.data.name}</h2>
                  <p className="mt-0.5 text-xs text-muted">
                    {DEVICE_TYPE_LABELS[detail.data.device_type]} ·{" "}
                    <span className="font-mono">{detail.data.ip_address ?? "no address"}</span> ·{" "}
                    {detail.data.manufacturer}
                  </p>
                </div>
                <StatusPill
                  tone={detail.data.assessment_status === "assessed" ? "ok" : "neutral"}
                  label={DEVICE_STATUS_LABELS[detail.data.assessment_status]}
                />
              </header>

              {records.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                        <th className="px-4 py-2 font-medium">Version</th>
                        <th className="px-4 py-2 font-medium">State</th>
                        <th className="px-4 py-2 font-medium">SHA-256</th>
                        <th className="px-4 py-2 font-medium">Released</th>
                        <th className="px-4 py-2 font-medium">Current</th>
                      </tr>
                    </thead>
                    <tbody>
                      {records.map((record) => (
                        <tr key={record.id} className="border-t border-line/70">
                          <td className="px-4 py-2.5 font-mono text-[13px] text-ink/90">
                            {record.version}
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusPill
                              tone={STATE_TONE[record.verification_state]}
                              label={STATE_LABEL[record.verification_state]}
                            />
                          </td>
                          <td
                            className="max-w-[220px] truncate px-4 py-2.5 font-mono text-[11px] text-muted"
                            title={record.sha256 ?? undefined}
                          >
                            {record.sha256 ?? "—"}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-muted">
                            {formatDate(record.release_date)}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-muted">
                            {record.is_current ? "yes" : "no"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="px-5 py-5 text-sm text-muted">
                  No firmware recorded for this device. Version information is missing, not assumed.
                </p>
              )}
            </section>
          ) : null}

          <div className="grid gap-6 xl:grid-cols-2">
            <section className="rounded-xl border border-line bg-surface/60">
              <header className="border-b border-line px-5 py-3.5">
                <h2 className="text-sm font-medium">Add firmware metadata</h2>
                <p className="mt-1 text-xs text-muted">
                  Stored as unverified. Use the panel opposite to verify the artifact.
                </p>
              </header>
              <form onSubmit={handleAddFirmware} className="space-y-3.5 px-5 py-4">
                <div>
                  <label htmlFor="firmware-version" className="block text-sm font-medium text-ink">
                    Version
                  </label>
                  <input
                    id="firmware-version"
                    value={version}
                    onChange={(event) => setVersion(event.target.value)}
                    placeholder="5.7.3"
                    required
                    maxLength={80}
                    className="mt-1.5 w-full rounded-md border border-line-strong bg-canvas px-3 py-2 font-mono text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/40"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="firmware-date"
                      className="block text-sm font-medium text-ink"
                    >
                      Release date
                    </label>
                    <input
                      id="firmware-date"
                      type="date"
                      value={releaseDate}
                      onChange={(event) => setReleaseDate(event.target.value)}
                      className="mt-1.5 w-full rounded-md border border-line-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/40"
                    />
                  </div>
                  <div>
                    <label htmlFor="firmware-hash" className="block text-sm font-medium text-ink">
                      Reported hash
                    </label>
                    <input
                      id="firmware-hash"
                      value={sha256}
                      onChange={(event) => setSha256(event.target.value)}
                      placeholder="optional, 64 hex"
                      className="mt-1.5 w-full rounded-md border border-line-strong bg-canvas px-3 py-2 font-mono text-xs text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/40"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="firmware-source" className="block text-sm font-medium text-ink">
                    Vendor source URL
                  </label>
                  <input
                    id="firmware-source"
                    type="url"
                    value={sourceUrl}
                    onChange={(event) => setSourceUrl(event.target.value)}
                    placeholder="https://vendor.example/support/downloads"
                    className="mt-1.5 w-full rounded-md border border-line-strong bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/40"
                  />
                </div>

                <label className="flex items-center gap-2.5 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={isCurrent}
                    onChange={(event) => setIsCurrent(event.target.checked)}
                    className="h-4 w-4 rounded border-line-strong bg-canvas accent-accent"
                  />
                  Mark as the running version
                </label>

                <button
                  type="submit"
                  disabled={saving || selectedId === null}
                  className="inline-flex items-center gap-2 rounded-md border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? "Saving…" : "Save metadata"}
                </button>

                {formError ? (
                  <p role="alert" className="text-sm text-critical">
                    {formError}
                  </p>
                ) : null}
                {formNotice ? (
                  <p className="flex items-start gap-1.5 text-sm text-accent">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    {formNotice}
                  </p>
                ) : null}
              </form>
            </section>

            <section className="rounded-xl border border-line bg-surface/60">
              <header className="border-b border-line px-5 py-3.5">
                <h2 className="flex items-center gap-2 text-sm font-medium">
                  <Fingerprint size={15} className="text-accent" aria-hidden="true" />
                  Verify an artifact
                </h2>
                <p className="mt-1 text-xs text-muted">
                  The file is hashed in memory and discarded — nothing is written to disk.
                </p>
              </header>

              <form onSubmit={handleVerify} className="space-y-3.5 px-5 py-4">
                <div>
                  <label htmlFor="verify-record" className="block text-sm font-medium text-ink">
                    Firmware record
                  </label>
                  <select
                    id="verify-record"
                    value={effectiveVerifyId ?? ""}
                    onChange={(event) => setVerifyId(Number(event.target.value))}
                    disabled={records.length === 0}
                    className="mt-1.5 w-full rounded-md border border-line-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/40 disabled:opacity-60"
                  >
                    {records.length === 0 ? <option value="">No records</option> : null}
                    {records.map((record) => (
                      <option key={record.id} value={record.id}>
                        {record.version} — {STATE_LABEL[record.verification_state]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="verify-file" className="block text-sm font-medium text-ink">
                    Firmware image
                  </label>
                  <input
                    id="verify-file"
                    type="file"
                    onChange={(event) => setArtifact(event.target.files?.[0] ?? null)}
                    className="mt-1.5 w-full rounded-md border border-line-strong bg-canvas px-3 py-2 text-sm text-muted file:mr-3 file:rounded file:border-0 file:bg-accent/15 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-accent"
                  />
                  <p className="mt-1.5 text-xs text-muted">Up to 32 MB in this build.</p>
                </div>

                <button
                  type="submit"
                  disabled={
                    verifying ||
                    artifact === null ||
                    effectiveVerifyId === null ||
                    selectedId === null
                  }
                  className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-canvas transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {verifying ? (
                    <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload size={15} aria-hidden="true" />
                  )}
                  {verifying ? "Hashing…" : "Hash and verify"}
                </button>

                {verifyError ? (
                  <p role="alert" className="flex items-start gap-1.5 text-sm text-critical">
                    <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    {verifyError}
                  </p>
                ) : null}
                {verifyNotice ? (
                  <p className="flex items-start gap-1.5 break-all text-sm text-accent">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    {verifyNotice}
                  </p>
                ) : null}
              </form>
            </section>
          </div>

          {selectedId !== null && records.length > 0 ? (
            <FirmwareAnalysisPanel deviceId={selectedId} records={records} />
          ) : null}

          <section className="rounded-xl border border-line bg-surface/50 px-5 py-4">
            <h2 className="text-sm font-medium">How FRIS grades firmware evidence</h2>
            <dl className="mt-2.5 space-y-2 text-xs leading-relaxed text-muted">
              <div>
                <dt className="inline font-medium text-ink">Missing</dt>{" "}
                <dd className="inline">— no version is known. FRIS never guesses one.</dd>
              </div>
              <div>
                <dt className="inline font-medium text-warning">Unverified</dt>{" "}
                <dd className="inline">
                  — a version was reported by a person or a device and not checked against a file.
                </dd>
              </div>
              <div>
                <dt className="inline font-medium text-accent">Verified</dt>{" "}
                <dd className="inline">
                  — the uploaded artifact was hashed by this server and matches the recorded hash.
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
