import {
  ArrowRight,
  Cpu,
  FileText,
  Gauge,
  KeyRound,
  Link2,
  Radar,
  ShieldCheck,
} from "lucide-react";
import { Link } from "react-router-dom";

import { useAuth } from "@/auth/AuthProvider";
import { CONTACT_EMAIL, CONTACT_SUBJECT } from "@/data/site";
import { TEAM } from "@/data/team";

const PIPELINE = [
  {
    label: "Smart devices",
    detail: "Routers, cameras, IoT, servers and embedded systems on an authorised network.",
  },
  {
    label: "Firmware intelligence",
    detail: "Manufacturer, model, version, release metadata and verified SHA-256 hashes.",
  },
  {
    label: "AI security agents",
    detail: "CVE intelligence, firmware analysis and patch verification run in sequence.",
  },
  {
    label: "Risk assessment",
    detail: "A weighted score with an inspectable factor breakdown for every device.",
  },
  {
    label: "Blockchain audit",
    detail: "Assessment result hashes anchored to an EVM-compatible ledger.",
  },
  {
    label: "Security dashboard",
    detail: "One operational view of findings, evidence, recommendations and history.",
  },
];

const CAPABILITIES = [
  {
    icon: Radar,
    title: "CVE intelligence",
    detail:
      "NVD records matched by vendor, product and version, with CVSS severity and source references. No guessed CVEs.",
  },
  {
    icon: Cpu,
    title: "Firmware inspection",
    detail:
      "Structure, embedded components and outdated libraries from firmware you are authorised to analyse.",
  },
  {
    icon: ShieldCheck,
    title: "Patch verification",
    detail:
      "Vendor advisories compared against the installed version. A newer build is never assumed to be a fix.",
  },
  {
    icon: Gauge,
    title: "Transparent scoring",
    detail:
      "A 0–100 risk score assembled from weighted, documented factors — not an unexplainable model output.",
  },
  {
    icon: Link2,
    title: "Tamper-evident audit",
    detail:
      "Result hashes are anchored on-chain. Verification recomputes the hash and compares it with the ledger.",
  },
  {
    icon: FileText,
    title: "Evidence-backed actions",
    detail:
      "Every recommendation cites the finding and the evidence that produced it, with a verification status.",
  },
];

const AGENTS = [
  {
    id: "agent/01",
    name: "CVE Intelligence Agent",
    summary:
      "Finds known vulnerabilities that genuinely apply to the vendor, model and firmware version.",
    duties: [
      "Queries the NVD API for candidate records",
      "Matches CPE names and affected version ranges",
      "Classifies CVSS severity and collects references",
      "Withholds findings it cannot substantiate",
    ],
  },
  {
    id: "agent/02",
    name: "Firmware Analysis Agent",
    summary:
      "Examines authorised firmware artifacts and reports what is actually inside them.",
    duties: [
      "Computes and records the SHA-256 hash",
      "Parses file structure and file systems",
      "Identifies embedded components and old libraries",
      "States analysis limitations explicitly",
    ],
  },
  {
    id: "agent/03",
    name: "Patch Verification Agent",
    summary:
      "Determines whether an available vendor update actually addresses what was found.",
    duties: [
      "Compares installed and available versions",
      "Retrieves vendor advisories where published",
      "Classifies each CVE as fixed or unverified",
      "Raises unresolved vulnerabilities for action",
    ],
  },
];

const STEPS = [
  ["Authorise", "Define the network range you own or are permitted to assess."],
  ["Discover", "Locate devices with safe, standard host and service detection."],
  ["Collect", "Record firmware metadata and hash artifacts from trusted sources."],
  ["Match", "Map CVEs to vendor, product and firmware version."],
  ["Analyse", "Inspect firmware structure, components and configuration indicators."],
  ["Verify", "Check vendor advisories for fixed versions, not just newer builds."],
  ["Score", "Combine verified evidence into a weighted, explainable risk score."],
  ["Anchor", "Record the assessment hash for tamper-evident audit."],
];

const STACK = [
  {
    layer: "Interface",
    tools: "React · TypeScript · Vite · Tailwind CSS · Recharts",
  },
  {
    layer: "API",
    tools: "Python · FastAPI · Pydantic · SQLAlchemy · Alembic",
  },
  {
    layer: "Data",
    tools: "SQLite in development · PostgreSQL-ready schema",
  },
  {
    layer: "Assessment",
    tools: "Nmap · NVD API · CPE matching · Binwalk · YARA",
  },
  {
    layer: "AI",
    tools: "Agentic pipeline · configurable LLM · deterministic rule-based fallback",
  },
  {
    layer: "Ledger",
    tools: "Solidity · Hardhat · EVM-compatible · Polygon Amoy (optional)",
  },
];

const HERO_FACTS = [
  ["Scope", "Routers · cameras · IoT · servers"],
  ["Primary evidence", "NVD CVEs · firmware hashes"],
  ["Audit", "EVM-compatible records"],
  ["Operating rule", "Authorised networks only"],
];

function SectionHeading({
  index,
  title,
  description,
}: {
  index: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="max-w-2xl">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">{index}</p>
      <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
      {description ? (
        <p className="mt-3 text-sm leading-relaxed text-muted">{description}</p>
      ) : null}
    </div>
  );
}

export function LandingPage() {
  const { status } = useAuth();
  const signedIn = status === "authenticated";

  return (
    <>
      {/* Hero */}
      <section className="border-b border-line/80">
        <div className="mx-auto grid w-full max-w-6xl gap-14 px-6 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-start lg:py-24">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
              Firmware risk intelligence
            </p>
            <h1 className="mt-5 text-[2.15rem] font-semibold leading-[1.1] tracking-tight sm:text-5xl">
              Secure the Firmware.
              <br />
              Protect the Infrastructure.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted">
              An intelligent firmware risk intelligence platform powered by Agentic AI and
              Blockchain.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-accent/90"
              >
                {signedIn ? "Open dashboard" : "Launch dashboard"}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <a
                href="#technology"
                className="inline-flex items-center gap-2 rounded-md border border-line-strong px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent"
              >
                Explore technology
              </a>
            </div>

            <dl className="mt-12 grid grid-cols-1 gap-x-10 gap-y-4 border-t border-line pt-6 sm:grid-cols-2">
              {HERO_FACTS.map(([label, value]) => (
                <div key={label}>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                    {label}
                  </dt>
                  <dd className="mt-1 text-sm text-ink/90">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-xl border border-line bg-surface/50">
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
                Assessment pipeline
              </p>
              <span className="font-mono text-[11px] text-muted">06 stages</span>
            </div>
            <ol className="divide-y divide-line/70">
              {PIPELINE.map((stage, index) => (
                <li key={stage.label} className="flex gap-4 px-5 py-4">
                  <span className="mt-0.5 font-mono text-[11px] text-muted">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-ink">{stage.label}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{stage.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <div className="border-b border-line/80 bg-surface/40">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-6 py-3 text-xs text-muted">
          <span className="inline-flex items-center gap-2 font-medium text-warning">
            <span className="h-1.5 w-1.5 rounded-full bg-warning" aria-hidden="true" />
            Phase 11 of 11
          </span>
          <span className="hidden text-line-strong sm:inline" aria-hidden="true">
            |
          </span>
          <span>
            Discovery, firmware analysis, CVE matching, patch verification, the risk engine,
            recommendations, PDF reports and the blockchain audit are live. A chain is anchored
            only when one is configured.
          </span>
        </div>
      </div>

      {/* About */}
      <section id="about" className="scroll-mt-20 border-b border-line/80">
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-6 py-16 lg:grid-cols-[0.9fr_1.1fr] lg:py-20">
          <SectionHeading
            index="01 — About"
            title="What FRIS is"
            description="A firmware security assessment platform for the devices that quietly hold up a network."
          />

          <div className="space-y-5 text-sm leading-relaxed text-muted">
            <p>
              Firmware is the software burned into a device before it ever reaches your network:
              the router at the edge, the camera in the corridor, the controller on the factory
              floor. It is rarely inventoried, often years out of date, and almost never reviewed
              after installation.
            </p>
            <p>
              FRIS turns that blind spot into an assessable record. It collects what can be verified
              about a device, matches known vulnerabilities to the actual firmware version, checks
              whether vendor updates resolve them, and produces a risk score whose reasoning you can
              read line by line.
            </p>
            <p>
              Three agents do the analysis, a single orchestrator sequences them and stores their
              output, and every assessment can be anchored to a blockchain record so its evidence
              cannot be quietly altered afterwards.
            </p>
            <p className="border-l-2 border-accent/50 pl-4 text-ink/80">
              Where evidence is missing, FRIS says so. An unverified firmware version is reported as
              unverified — never as safe.
            </p>
          </div>
        </div>
      </section>

      {/* Why it matters */}
      <section className="border-b border-line/80 bg-surface/20">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            index="02 — Why it matters"
            title="Why firmware security deserves its own system"
            description="The layer below the operating system is where most asset inventories stop."
          />

          <div className="mt-10 grid gap-x-12 gap-y-8 md:grid-cols-2">
            {[
              [
                "It is everywhere and unmanaged",
                "Routers, cameras, sensors and controllers run firmware that asset databases rarely record with a version, let alone a hash.",
              ],
              [
                "Updates are rare and manual",
                "Many embedded devices cannot auto-update. A device installed three years ago is often still running its original build.",
              ],
              [
                "Vulnerability data is hard to apply",
                "NVD describes affected version ranges in CPE terms. Mapping that to a specific device model takes careful matching, not a keyword search.",
              ],
              [
                "Evidence is easy to lose",
                "Assessment results usually live in a spreadsheet. FRIS anchors a hash of each result so tampering becomes detectable.",
              ],
            ].map(([title, body], index) => (
              <div key={title} className="border-t border-line pt-5">
                <p className="font-mono text-[11px] text-muted">
                  {String(index + 1).padStart(2, "0")}
                </p>
                <h3 className="mt-2 text-base font-medium text-ink">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section id="capabilities" className="scroll-mt-20 border-b border-line/80">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            index="03 — Capabilities"
            title="What the platform does"
            description="Seven modules, one evidence trail. Each capability is only as strong as the data behind it, so the interface labels confidence explicitly."
          />

          <div className="mt-10 grid gap-x-12 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((capability) => (
              <div key={capability.title}>
                <capability.icon size={19} className="text-accent" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-semibold text-ink">{capability.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{capability.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Agents */}
      <section id="agents" className="scroll-mt-20 border-b border-line/80 bg-surface/20">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            index="04 — Agents"
            title="Three agents, one central orchestrator"
            description="Each agent has a narrow job and returns structured findings with sources and limitations. The orchestrator decides what runs, records every execution, and passes results forward."
          />

          <div className="mt-10 grid gap-10 md:grid-cols-3">
            {AGENTS.map((agent) => (
              <article key={agent.id} className="border-l border-line-strong pl-5">
                <p className="font-mono text-[11px] text-muted">{agent.id}</p>
                <h3 className="mt-2 text-base font-semibold text-ink">{agent.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{agent.summary}</p>
                <ul className="mt-4 space-y-2 text-sm text-ink/80">
                  {agent.duties.map((duty) => (
                    <li key={duty} className="flex gap-2.5">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                      {duty}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 border-b border-line/80">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            index="05 — Workflow"
            title="How an assessment runs"
            description="From an authorised network range to an anchored audit record."
          />

          <ol className="mt-10 grid gap-x-12 gap-y-7 sm:grid-cols-2">
            {STEPS.map(([title, detail], index) => (
              <li key={title} className="flex gap-4 border-t border-line pt-4">
                <span className="font-mono text-[11px] text-muted">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <p className="text-sm font-medium text-ink">{title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Technology */}
      <section id="technology" className="scroll-mt-20 border-b border-line/80 bg-surface/20">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            index="06 — Technology"
            title="Built on tools that security teams already trust"
            description="Standards-based, self-hostable, and replaceable piece by piece."
          />

          <dl className="mt-10 divide-y divide-line/70 border-y border-line">
            {STACK.map((row) => (
              <div key={row.layer} className="grid gap-1 py-4 sm:grid-cols-[160px_1fr] sm:gap-6">
                <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                  {row.layer}
                </dt>
                <dd className="text-sm text-ink/90">{row.tools}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-6 flex items-start gap-2.5 text-xs leading-relaxed text-muted">
            <KeyRound size={14} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
            Secrets are read from environment configuration only. No API key, signing key or wallet
            private key is ever committed or shipped to the browser.
          </p>
        </div>
      </section>

      {/* Team */}
      <section id="team" className="scroll-mt-20 border-b border-line/80">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            index="07 — Team"
            title="Project team"
            description="A four-person team covering architecture, security engineering, AI and the application layer."
          />

          <div className="mt-10 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {TEAM.map((member) => (
              <div key={member.role} className="border-t border-line pt-4">
                <p className="text-sm font-medium text-ink">{member.role}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted">{member.focus}</p>
              </div>
            ))}
          </div>

          <p className="mt-8 text-xs text-muted">
            Member names and affiliations are maintained in the project's team configuration before
            publication.
          </p>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="scroll-mt-20">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 lg:py-20">
          <div className="grid gap-10 rounded-xl border border-line bg-surface/50 p-8 lg:grid-cols-[1.2fr_0.8fr] lg:p-10">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
                08 — Contact
              </p>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
                Assess your firmware exposure
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted">
                Request an assessment briefing, ask about authorised deployment, or report a
                vulnerability in FRIS itself. Every assessment requires documented authorisation for
                the target network.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(CONTACT_SUBJECT)}`}
                  className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-accent/90"
                >
                  Email the team
                  <ArrowRight size={15} aria-hidden="true" />
                </a>
                <Link
                  to="/register"
                  className="rounded-md border border-line-strong px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent"
                >
                  Create an account
                </Link>
              </div>
            </div>

            <div className="space-y-5 text-sm">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                  Project contact
                </p>
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="mt-1 block text-ink/90 hover:text-accent"
                >
                  {CONTACT_EMAIL}
                </a>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                  Responsible disclosure
                </p>
                <p className="mt-1 text-muted">
                  Include reproduction steps and affected version. Do not test against systems you
                  do not own.
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                  Current build
                </p>
                <p className="mt-1 text-muted">
                  Phase 11 of 11 — every module is implemented and tested. Blockchain anchoring
                  runs only against a configured network.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
