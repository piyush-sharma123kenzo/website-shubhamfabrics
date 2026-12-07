import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { adminRequest } from "../api";
import AuthShell, { AlertBox, authInputClass, authLabelClass } from "../AuthShell";

// The token travels in the URL fragment (#token=...), so it is not sent to servers or logged in referrers.
function readTokenFromHash() {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  return params.get("token") || "";
}

export default function ResetPassword() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    setToken(readTokenFromHash());
    // Remove the token from the address bar once it has been read.
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const data = await adminRequest("/api/admin/reset-password", {
        method: "POST",
        body: { token, password },
        auth: false,
      });
      setDone(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <AuthShell title="Password updated">
        <div className="space-y-5">
          <AlertBox tone="success">{done}</AlertBox>
          <Link to="/admin/login" className="block text-center text-xs uppercase tracking-[0.2em] font-semibold text-brand-gold-dark">
            Go to sign in
          </Link>
        </div>
      </AuthShell>
    );
  }

  if (!token) {
    return (
      <AuthShell title="Link not valid" subtitle="This reset link is incomplete. Please request a new one.">
        <Link to="/admin/forgot-password" className="block text-center text-xs uppercase tracking-[0.2em] font-semibold text-brand-gold-dark">
          Request a new link
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Choose a new password" subtitle="At least 12 characters, with at least one letter and one number.">
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && <AlertBox>{error}</AlertBox>}
        <div>
          <label htmlFor="new-password" className={authLabelClass}>New password</label>
          <div className="relative">
            <input
              id="new-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={12}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={`${authInputClass} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute inset-y-0 right-0 px-3 text-brand-muted hover:text-brand-charcoal"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="confirm-password" className={authLabelClass}>Confirm new password</label>
          <input
            id="confirm-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            className={authInputClass}
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 bg-brand-charcoal hover:bg-brand-gold-dark text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm transition-colors disabled:opacity-70 flex items-center justify-center gap-2"
        >
          {submitting && <LoaderCircle className="w-4 h-4 animate-spin" />}
          <span>Update password</span>
        </button>
      </form>
    </AuthShell>
  );
}
