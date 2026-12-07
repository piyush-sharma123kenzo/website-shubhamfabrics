import { useState } from "react";
import { Link } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import { adminRequest } from "../api";
import AuthShell, { AlertBox, authInputClass, authLabelClass } from "../AuthShell";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const data = await adminRequest("/api/admin/forgot-password", {
        method: "POST",
        body: { email: email.trim() },
        auth: false,
      });
      setMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email address of your administrator account. If it exists, we will send a secure reset link."
    >
      {message ? (
        <div className="space-y-5">
          <AlertBox tone="success">{message}</AlertBox>
          <p className="text-xs text-brand-charcoal/70">The link expires in 30 minutes and can be used once.</p>
          <Link to="/admin/login" className="block text-center text-xs uppercase tracking-[0.2em] font-semibold text-brand-gold-dark">
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && <AlertBox>{error}</AlertBox>}
          <div>
            <label htmlFor="reset-email" className={authLabelClass}>Email address</label>
            <input
              id="reset-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={authInputClass}
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-brand-charcoal hover:bg-brand-gold-dark text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm transition-colors disabled:opacity-70 flex items-center justify-center gap-2"
          >
            {submitting && <LoaderCircle className="w-4 h-4 animate-spin" />}
            <span>Send reset link</span>
          </button>
          <Link to="/admin/login" className="block text-center text-xs text-brand-muted hover:text-brand-charcoal">
            Back to sign in
          </Link>
        </form>
      )}
    </AuthShell>
  );
}
