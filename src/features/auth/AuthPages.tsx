import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { backend } from "../../api/backend";
import { useAuth } from "../../auth/AuthProvider";
import { Field } from "../../components/ui";
import { useToast } from "../../components/Toast";
import { LoginInput, SignupInput, email as emailSchema, password as pwSchema, fieldErrors } from "../../lib/schemas";
import { AuthLayout } from "./AuthLayout";

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setFormError("");
    try {
      await fn();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, formError, run };
}

export function LoginPage() {
  const { user } = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [unverified, setUnverified] = useState(false);
  const { busy, formError, run } = useSubmit();
  const toast = useToast();
  if (user) return <Navigate to="/" replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = LoginInput.safeParse(form);
    if (!r.success) return setErrors(fieldErrors(r.error));
    setErrors({});
    run(async () => {
      try {
        await backend.auth.signIn(r.data.email, r.data.password);
      } catch (err) {
        setUnverified(err instanceof Error && err.message.includes("verify"));
        throw err;
      }
    });
  };
  const resend = () =>
    run(async () => {
      await backend.auth.resendVerification(form.email.trim().toLowerCase());
      toast.success("Verification email sent. Check your inbox.");
    });

  return (
    <AuthLayout title="Welcome back, soldier." subtitle="Log in to continue your mission.">
      <form onSubmit={submit} noValidate className="stack">
        <Field label="Email" error={errors.email}>
          <input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Password" error={errors.password}>
          <input type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        {unverified && (
          <button type="button" className="btn btn-ghost" onClick={resend} disabled={busy}>Resend verification email</button>
        )}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
        <div className="row between small">
          <Link to="/forgot-password">Forgot password?</Link>
          <Link to="/signup">Create an account</Link>
        </div>
      </form>
    </AuthLayout>
  );
}

export function SignupPage() {
  const { user } = useAuth();
  const [form, setForm] = useState({ email: "", password: "", confirm: "", agree: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sentTo, setSentTo] = useState("");
  const { busy, formError, run } = useSubmit();
  if (user) return <Navigate to="/" replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = SignupInput.safeParse(form);
    if (!r.success) return setErrors(fieldErrors(r.error));
    setErrors({});
    run(async () => {
      const { needsConfirmation } = await backend.auth.signUp(r.data.email, r.data.password);
      if (needsConfirmation) setSentTo(r.data.email);
    });
  };

  if (sentTo)
    return (
      <AuthLayout title="Check your inbox" subtitle={`We sent a verification link to ${sentTo}.`}>
        <p>Click the link in that email to activate your account, then log in. It may take a minute — check spam too.</p>
        <button className="btn btn-ghost" disabled={busy} onClick={() => run(() => backend.auth.resendVerification(sentTo))}>
          Resend email
        </button>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <Link className="btn btn-primary btn-block" to="/login">Go to login</Link>
      </AuthLayout>
    );

  return (
    <AuthLayout title="Start your comeback." subtitle="Create your account. It takes 30 seconds.">
      <form onSubmit={submit} noValidate className="stack">
        <Field label="Email" error={errors.email}>
          <input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Password" error={errors.password} hint="8+ characters with letters and a number">
          <input type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <Field label="Confirm password" error={errors.confirm}>
          <input type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
        </Field>
        <label className="check">
          <input type="checkbox" checked={form.agree} onChange={(e) => setForm({ ...form, agree: e.target.checked })} />
          <span>I agree to the <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link></span>
        </label>
        {errors.agree && <p className="field-error">{errors.agree}</p>}
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
        <p className="small center">Already have an account? <Link to="/login">Log in</Link></p>
      </form>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const { busy, formError, run } = useSubmit();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = emailSchema.safeParse(value);
    if (!r.success) return setError(r.error.issues[0].message);
    setError("");
    run(async () => {
      await backend.auth.requestPasswordReset(r.data);
      setSent(true);
    });
  };
  return (
    <AuthLayout title="Reset your password" subtitle="We'll email you a secure reset link.">
      {sent ? (
        <>
          <p>If an account exists for that email, a reset link is on its way. The link expires soon, so use it quickly.</p>
          <Link className="btn btn-primary btn-block" to="/login">Back to login</Link>
        </>
      ) : (
        <form onSubmit={submit} noValidate className="stack">
          <Field label="Email" error={error}>
            <input type="email" autoComplete="email" value={value} onChange={(e) => setValue(e.target.value)} />
          </Field>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
          <Link className="small center" to="/login">Back to login</Link>
        </form>
      )}
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [pw, setPw] = useState({ password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { busy, formError, run } = useSubmit();
  if (loading) return null;
  if (!user)
    return (
      <AuthLayout title="Link expired" subtitle="This reset link is invalid or has expired.">
        <Link className="btn btn-primary btn-block" to="/forgot-password">Request a new link</Link>
      </AuthLayout>
    );
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = pwSchema.safeParse(pw.password);
    if (!r.success) return setErrors({ password: r.error.issues[0].message });
    if (pw.password !== pw.confirm) return setErrors({ confirm: "Passwords don't match" });
    setErrors({});
    run(async () => {
      await backend.auth.updatePassword(r.data);
      await backend.auth.signOutOthers();
      toast.success("Password updated. Other devices have been logged out.");
      nav("/", { replace: true });
    });
  };
  return (
    <AuthLayout title="Choose a new password" subtitle="Make it strong. Your mission data depends on it.">
      <form onSubmit={submit} noValidate className="stack">
        <Field label="New password" error={errors.password}>
          <input type="password" autoComplete="new-password" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} />
        </Field>
        <Field label="Confirm password" error={errors.confirm}>
          <input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
        </Field>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Saving…" : "Update password"}</button>
      </form>
    </AuthLayout>
  );
}
