import { Link } from "react-router-dom";

import { BrandMark } from "@/components/BrandMark";

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <BrandMark className="h-10 w-10 text-accent" />
      <p className="mt-6 font-mono text-xs uppercase tracking-[0.18em] text-muted">404</p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">
        This route does not exist in the current build.
      </p>
      <div className="mt-7 flex items-center gap-3 text-sm">
        <Link
          to="/"
          className="rounded-md border border-line-strong bg-surface px-3.5 py-2 font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent"
        >
          Back to home
        </Link>
        <Link to="/dashboard" className="text-muted transition-colors hover:text-ink">
          Dashboard
        </Link>
      </div>
    </div>
  );
}
