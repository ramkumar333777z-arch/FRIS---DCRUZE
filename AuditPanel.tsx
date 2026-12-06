import { CheckCircle2, Link2, Loader2, ShieldQuestion } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { StatusPill } from "@/components/StatusPill";
import { api } from "@/services/api";
import type { AssessmentAudit, AuditVerification, ChainStatus } from "@/types/domain";

const VERIFY_TONE: Record<string, "ok" | "warn" | "bad" | "neutral"> = {
  verified: "ok",
  mismatch: "bad",
  not_anchored: "neutral",
  not_configured: "neutral",
  not_connected: "neutral",
  failed: "bad",
  error: "warn",
};

function short(value: string | null, size = 18): string {
  if (!value) return "—";
  return value.length > size * 2 ? `${value.slice(0, size)}…${value.slice(-6)}` : value;
}

export function AuditPanel({ assessmentId }: { assessmentId: number }) {
  const [chain, setChain] = useState<ChainStatus | null>(null);
  const [audit, setAudit] = useState<AssessmentAudit | null>(null);
  const [verification, setVerification] = useState<AuditVerification | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"anchor" | "verify" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [status, record] = await Promise.all([
        api.audit.status(),
        api.audit.forAssessment(assessmentId),
      ]);
      setChain(status);
      setAudit(record);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The audit state could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [assessmentId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleAnchor() {
    setBusy("anchor");
    setError(null);
    setVerification(null);
    try {
      setAudit(await api.audit.anchor(assessmentId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The anchor transaction failed.");
      await load();
    } finally {
      setBusy(null);
    }
  }

  async function handleVerify() {
    setBusy("verify");
    setError(null);
    try {
      setVerification(await api.audit.verify(assessmentId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The chain could not be queried.");
    } finally {
      setBusy(null);
    }
  }

  const configured = chain?.configured ?? false;
  const confirmed = audit?.status === "confirmed";

  return (
    <section className="rounded-xl border border-line bg-surface/60">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-medium">
            <Link2 size={15} className="text-accent" aria-hidden="true" />
            Blockchain audit
          </h2>
          <p className="mt-1 text-xs text-muted">
            Anchoring proves this assessment record is unchanged since it was stored. It does not
            prove the firmware is secure.
          </p>
        </div>
        {loading ? (
          <StatusPill tone="neutral" label="checking chain" />
        ) : configured ? (
          <StatusPill
            tone="ok"
            label={`${chain?.network ?? "chain"} · chain ${chain?.chain_id ?? "?"}`}
          />
        ) : (
          <StatusPill tone="neutral" label="Blockchain Not Connected" />
        )}
      </header>

      {error ? (
        <p role="alert" className="px-5 py-3 text-sm text-critical">
          {error}
        </p>
      ) : null}

      {!loading && chain && !configured ? (
        <p className="px-5 py-3 text-xs leading-relaxed text-muted">
          {chain.reason} No transaction will be sent, and no transaction hash is invented.
        </p>
      ) : null}

      {audit ? (
        <dl className="grid gap-3 px-5 py-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">State</dt>
            <dd className="mt-1 text-sm text-ink">
              {confirmed
                ? "anchored"
                : audit.status === "failed"
                  ? "anchor failed"
                  : audit.status === "not_configured"
                    ? "not anchored (no chain)"
                    : "not anchored"}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Transaction
            </dt>
            <dd className="mt-1 break-all font-mono text-[11px] text-ink/90" title={audit.tx_hash ?? ""}>
              {short(audit.tx_hash, 14)}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">Block</dt>
            <dd className="mt-1 font-mono text-sm text-ink/90">{audit.block_number ?? "—"}</dd>
          </div>
          <div className="min-w-0">
            <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Record hash
            </dt>
            <dd className="mt-1 break-all font-mono text-[11px] text-muted" title={audit.record_hash}>
              {short(audit.record_hash, 16)}
            </dd>
          </div>
        </dl>
      ) : null}

      {audit?.error && audit.status !== "not_anchored" ? (
        <p className="px-5 pb-3 text-xs leading-relaxed text-warning">{audit.error}</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3.5">
        <button
          type="button"
          onClick={() => void handleAnchor()}
          disabled={busy !== null || !configured || confirmed || loading}
          className="inline-flex items-center gap-2 rounded-md border border-accent/40 bg-accent/10 px-3.5 py-1.5 text-xs font-semibold text-accent transition-colors hover:bg-accent/15 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy === "anchor" ? (
            <Loader2 size={13} className="animate-spin" aria-hidden="true" />
          ) : (
            <Link2 size={13} aria-hidden="true" />
          )}
          {confirmed ? "Anchored" : busy === "anchor" ? "Sending…" : "Anchor on chain"}
        </button>
        <button
          type="button"
          onClick={() => void handleVerify()}
          disabled={busy !== null || !configured || !confirmed}
          className="inline-flex items-center gap-2 rounded-md border border-line-strong px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy === "verify" ? (
            <Loader2 size={13} className="animate-spin" aria-hidden="true" />
          ) : (
            <CheckCircle2 size={13} aria-hidden="true" />
          )}
          {busy === "verify" ? "Reading chain…" : "Verify on chain"}
        </button>
        {!configured ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted">
            <ShieldQuestion size={13} aria-hidden="true" />
            Configure a chain to anchor this record.
          </span>
        ) : null}
      </div>

      {verification ? (
        <div className="border-t border-line px-5 py-3.5 text-sm">
          <p className="flex flex-wrap items-center gap-2">
            <StatusPill
              tone={VERIFY_TONE[verification.status] ?? "neutral"}
              label={verification.status}
            />
            <span className="text-xs text-muted">stored hash {short(verification.record_hash, 12)}</span>
          </p>
          <p className="mt-1.5 text-muted">{verification.message}</p>
        </div>
      ) : null}
    </section>
  );
}
