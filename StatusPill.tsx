type Tone = "ok" | "warn" | "bad" | "neutral";

const TONE_CLASSES: Record<Tone, string> = {
  ok: "border-accent/30 bg-accent/10 text-accent",
  warn: "border-warning/30 bg-warning/10 text-warning",
  bad: "border-critical/30 bg-critical/10 text-critical",
  neutral: "border-line-strong bg-white/[0.03] text-muted",
};

/** Compact status label with a colour-coded dot. */
export function StatusPill({ tone, label }: { tone: Tone; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${TONE_CLASSES[tone]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {label}
    </span>
  );
}
