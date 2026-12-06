import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "@/auth/AuthProvider";
import { FormField } from "@/components/FormField";

export function LoginPage() {
  const { login, status } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const requestedPath = (location.state as { from?: string } | null)?.from;
  const destination = requestedPath && requestedPath.startsWith("/dashboard")
    ? requestedPath
    : "/dashboard";

  useEffect(() => {
    if (status === "authenticated") navigate(destination, { replace: true });
  }, [status, destination, navigate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      await login(email.trim(), password);
      navigate(destination, { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign in failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="rounded-xl border border-line bg-surface/60 p-6 sm:p-8">
      <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-1.5 text-sm text-muted">
        Use the account for your organization. Sessions last up to 8 hours.
      </p>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-critical/30 bg-critical/10 px-3 py-2.5 text-sm text-critical"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <FormField
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          required
          placeholder="analyst@organization.example"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />

        <FormField
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <p className="mt-6 border-t border-line pt-5 text-sm text-muted">
        No account yet?{" "}
        <Link to="/register" className="font-medium text-accent hover:underline">
          Create an organization
        </Link>
      </p>
    </div>
  );
}
