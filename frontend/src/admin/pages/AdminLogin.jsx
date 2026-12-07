import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useAdminAuth } from "../AdminAuthContext";
import AuthShell, { AlertBox, authInputClass, authLabelClass } from "../AuthShell";

export default function AdminLogin() {
  const { signIn, status } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "authenticated") navigate("/admin", { replace: true });
  }, [status, navigate]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      navigate(location.state?.from || "/admin", { replace: true });
    } catch (err) {
      setError(err.message);
      setPassword("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell title="Administrator sign in" subtitle="Enter your administrator email and password to continue.">
      <form onSubmit={handleSubmit} className="space-y-5" noValidate={false}>
        {error && <AlertBox>{error}</AlertBox>}

        <div>
          <label htmlFor="admin-email" className={authLabelClass}>Email address</label>
          <input
            id="admin-email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={authInputClass}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="admin-password" className="text-[11px] uppercase tracking-[0.18em] font-semibold text-brand-charcoal/80">
              Password
            </label>
          </div>
          <div className="relative">
            <input
              id="admin-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={`${authInputClass} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute inset-y-0 right-0 px-3 text-brand-muted hover:text-brand-charcoal"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 bg-brand-charcoal hover:bg-brand-gold-dark text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm transition-colors disabled:opacity-70 flex items-center justify-center gap-2"
        >
          {submitting && <LoaderCircle className="w-4 h-4 animate-spin" />}
          <span>{submitting ? "Signing in…" : "Sign in"}</span>
        </button>

        <div className="flex items-center justify-between text-xs">
          <Link to="/admin/forgot-password" className="text-brand-gold-dark hover:text-brand-charcoal">
            Forgot password?
          </Link>
          <Link to="/access" className="text-brand-muted hover:text-brand-charcoal">
            Back
          </Link>
        </div>
      </form>
    </AuthShell>
  );
}
