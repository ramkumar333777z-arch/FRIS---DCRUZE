import {
  Activity,
  Cpu,
  Gauge,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Radar,
  ShieldAlert,
} from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";

import { useAuth } from "@/auth/AuthProvider";
import { BrandMark } from "@/components/BrandMark";
import { StatusPill } from "@/components/StatusPill";

const LIVE_NAV = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/dashboard/discovery", label: "Device discovery", icon: Radar, end: false },
  { to: "/dashboard/firmware", label: "Firmware intelligence", icon: Cpu, end: false },
  { to: "/dashboard/cve", label: "CVE intelligence", icon: ShieldAlert, end: false },
  { to: "/dashboard/risk", label: "Risk assessment", icon: Gauge, end: false },
  { to: "/dashboard/recommendations", label: "Recommendations", icon: ListChecks, end: false },
  { to: "/dashboard/platform", label: "Platform status", icon: Activity, end: false },
];

function liveLinkClass({ isActive }: { isActive: boolean }): string {
  return [
    "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors",
    isActive
      ? "bg-accent/10 text-accent"
      : "text-muted hover:bg-white/[0.04] hover:text-ink",
  ].join(" ");
}

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleSignOut() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[252px_1fr]">
      <aside className="hidden flex-col border-r border-line bg-surface/40 lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-line px-5">
          <BrandMark className="h-7 w-7 text-accent" />
          <div className="leading-none">
            <p className="text-sm font-semibold tracking-[0.16em]">FRIS</p>
            <p className="mt-1 text-[10px] tracking-wide text-muted">Risk intelligence</p>
          </div>
        </div>

        <nav aria-label="Dashboard" className="flex-1 space-y-1 px-3 py-4">
          {LIVE_NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={liveLinkClass}>
              <item.icon size={16} aria-hidden="true" />
              {item.label}
            </NavLink>
          ))}

        </nav>

        <div className="border-t border-line p-4">
          <p className="truncate text-sm font-medium text-ink">{user?.full_name}</p>
          <p className="mt-0.5 truncate text-xs text-muted">{user?.organization_name}</p>
          <div className="mt-3 flex items-center justify-between gap-2">
            <StatusPill tone="neutral" label={user?.role ?? "member"} />
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-ink"
            >
              <LogOut size={13} aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="flex h-16 items-center justify-between gap-4 border-b border-line px-5 lg:px-8">
          <div className="flex items-center gap-2.5 lg:hidden">
            <BrandMark className="h-7 w-7 text-accent" />
            <span className="text-sm font-semibold tracking-[0.16em]">FRIS</span>
          </div>
          <p className="hidden text-xs text-muted lg:block">
            Signed in as <span className="text-ink">{user?.email}</span>
          </p>
          <div className="flex items-center gap-3">
            <span className="hidden rounded-full border border-line-strong px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted sm:inline">
              Phase 11 build
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-md border border-line-strong px-2.5 py-1.5 text-xs text-muted transition-colors hover:border-critical/40 hover:text-critical lg:hidden"
            >
              <LogOut size={13} aria-hidden="true" />
              Sign out
            </button>
          </div>
        </header>

        <nav
          aria-label="Dashboard sections"
          className="flex gap-5 overflow-x-auto border-b border-line px-5 py-2.5 text-sm lg:hidden"
        >
          {LIVE_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `whitespace-nowrap transition-colors ${isActive ? "text-accent" : "text-muted"}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 px-5 py-8 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
