import { Link, Outlet } from "react-router-dom";

import { useAuth } from "@/auth/AuthProvider";
import { BrandMark } from "@/components/BrandMark";
import { CONTACT_EMAIL } from "@/data/site";

const SECTION_LINKS = [
  { href: "#about", label: "About" },
  { href: "#capabilities", label: "Capabilities" },
  { href: "#agents", label: "Agents" },
  { href: "#technology", label: "Technology" },
];

export function PublicLayout() {
  const { status } = useAuth();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-canvas/85 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-6 px-6">
          <Link to="/" className="flex items-center gap-3">
            <BrandMark className="h-8 w-8 text-accent" />
            <span className="flex flex-col leading-none">
              <span className="text-[15px] font-semibold tracking-[0.16em]">FRIS</span>
              <span className="mt-1 hidden text-[11px] tracking-wide text-muted md:block">
                Firmware Risk Intelligence System
              </span>
            </span>
          </Link>

          <nav aria-label="Sections" className="hidden items-center gap-7 text-sm text-muted lg:flex">
            {SECTION_LINKS.map((link) => (
              <a key={link.href} href={link.href} className="transition-colors hover:text-ink">
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3 text-sm">
            {status === "authenticated" ? (
              <Link
                to="/dashboard"
                className="rounded-md border border-line-strong px-3.5 py-2 font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent"
              >
                Open dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="hidden text-muted transition-colors hover:text-ink sm:block">
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-md bg-accent px-3.5 py-2 font-medium text-canvas transition-colors hover:bg-accent/90"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-line/80 bg-surface/30">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="max-w-xs">
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-7 w-7 text-accent" />
              <span className="text-sm font-semibold tracking-[0.16em]">FRIS</span>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-muted">
              Firmware risk intelligence for routers, cameras, IoT, servers and embedded systems.
              Assessments run only on networks you own or are authorised to test.
            </p>
          </div>

          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">Platform</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {SECTION_LINKS.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="text-ink/80 transition-colors hover:text-accent">
                    {link.label}
                  </a>
                </li>
              ))}
              <li>
                <Link to="/dashboard" className="text-ink/80 transition-colors hover:text-accent">
                  Dashboard
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">Project</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <a href="#how-it-works" className="text-ink/80 transition-colors hover:text-accent">
                  How FRIS works
                </a>
              </li>
              <li>
                <a href="#team" className="text-ink/80 transition-colors hover:text-accent">
                  Project team
                </a>
              </li>
              <li>
                <Link to="/login" className="text-ink/80 transition-colors hover:text-accent">
                  Sign in
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">Contact</p>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="mt-4 block text-sm text-ink/80 transition-colors hover:text-accent"
            >
              {CONTACT_EMAIL}
            </a>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Assessment briefings and responsible disclosure.
            </p>
          </div>
        </div>

        <div className="border-t border-line/80">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-6 py-4 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
            <p>FRIS · Phase 11 of 11 · Development build</p>
            <p className="font-mono">Authorised assessments only</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
