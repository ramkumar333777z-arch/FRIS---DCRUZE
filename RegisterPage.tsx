import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "@/auth/AuthProvider";
import { FormField } from "@/components/FormField";

interface FieldErrors {
  full_name?: string;
  organization_name?: string;
  email?: string;
  password?: string;
  confirm_password?: string;
}

const MIN_PASSWORD_LENGTH = 10;

export function RegisterPage() {
  const { register, status } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (status === "authenticated") navigate("/dashboard", { replace: true });
  }, [status, navigate]);

  function validate(): FieldErrors {
    const errors: FieldErrors = {};

    if (fullName.trim().length < 2) errors.full_name = "Enter your full name.";
    if (organizationName.trim().length < 2) {
      errors.organization_name = "Enter your organization's name.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = "Enter a valid email address.";
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
    } else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      errors.password = "Include at least one letter and one digit.";
    } else if (new TextEncoder().encode(password).length > 72) {
      errors.password = "Password must be 72 bytes or fewer.";
    }
    if (confirmPassword !== password) errors.confirm_password = "Passwords do not match.";

    return errors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setPending(true);
    try {
      await register({
        full_name: fullName.trim(),
        organization_name: organizationName.trim(),
        email: email.trim(),
        password,
      });
      navigate("/dashboard", { replace: true });
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Registration failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="rounded-xl border border-line bg-surface/60 p-6 sm:p-8">
      <h1 className="text-xl font-semibold tracking-tight">Create your organization</h1>
      <p className="mt-1.5 text-sm text-muted">
        The first account becomes the organization owner. Passwords are stored as bcrypt hashes,
        never as plain text.
      </p>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-critical/30 bg-critical/10 px-3 py-2.5 text-sm text-critical"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        ) : null}

        <FormField
          label="Full name"
          name="full_name"
          autoComplete="name"
          required
          placeholder="Ananya Rao"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          error={fieldErrors.full_name}
        />

        <FormField
          label="Organization"
          name="organization_name"
          autoComplete="organization"
          required
          placeholder="Northwind Networks"
          value={organizationName}
          onChange={(event) => setOrganizationName(event.target.value)}
          error={fieldErrors.organization_name}
        />

        <FormField
          label="Work email"
          type="email"
          name="email"
          autoComplete="email"
          required
          placeholder="analyst@organization.example"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldErrors.email}
        />

        <FormField
          label="Password"
          type="password"
          name="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters, with one letter and one digit.`}
        />

        <FormField
          label="Confirm password"
          type="password"
          name="confirm_password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          error={fieldErrors.confirm_password}
        />

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Creating account…" : "Create account"}
        </button>
      </form>

      <p className="mt-6 border-t border-line pt-5 text-sm text-muted">
        Already registered?{" "}
        <Link to="/login" className="font-medium text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
