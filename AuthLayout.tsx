import { Link, Outlet } from "react-router-dom";

import { BrandMark } from "@/components/BrandMark";

export function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line/80">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandMark className="h-7 w-7 text-accent" />
            <span className="text-sm font-semibold tracking-[0.16em]">FRIS</span>
          </Link>
          <Link to="/" className="text-sm text-muted transition-colors hover:text-ink">
            <span aria-hidden="true">←</span> Back to site
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-14">
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </main>

      <footer className="border-t border-line/80 py-4">
        <p className="mx-auto max-w-3xl px-6 text-center text-xs text-muted">
          Sessions expire automatically. Sign out when using a shared workstation.
        </p>
      </footer>
    </div>
  );
}
