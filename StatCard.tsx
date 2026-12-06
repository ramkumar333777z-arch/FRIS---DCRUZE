import type { ReactNode } from "react";

type Tone = "default" | "ok" | "warn" | "bad";

const VALUE_TONE: Record<Tone, string> = {
  default: "text-ink",
  ok: "text-accent",
  warn: "text-warning",
  bad: "text-critical",
};

/** One dashboard metric: a label, a number, and an optional qualifier. */
export function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: Tone;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface/60 px-5 py-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">{label}</p>
      <p className={`mt-2 text-2xl font-semibold tabular-nums ${VALUE_TONE[tone]}`}>{value}</p>
      {hint ? <p className="mt-1 text-xs leading-snug text-muted">{hint}</p> : null}
    </div>
  );
}
