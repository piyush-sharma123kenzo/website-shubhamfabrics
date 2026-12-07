import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { adminRequest } from "../api";
import { AlertBox, authInputClass, authLabelClass } from "../AuthShell";

export default function ChangePassword() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const data = await adminRequest("/api/admin/change-password", {
        method: "POST",
        body: { currentPassword, newPassword },
      });
      setMessage(data.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-md">
      <h1 className="font-serif text-2xl text-brand-charcoal mb-2">Change password</h1>
      <p className="text-sm text-brand-muted mb-6">
        Use at least 12 characters, with both letters and numbers. Other devices will be signed out after you change it.
      </p>

      <form onSubmit={handleSubmit} className="space-y-5">
        {message && <AlertBox tone="success">{message}</AlertBox>}
        {error && <AlertBox>{error}</AlertBox>}

        <div>
          <label htmlFor="current-password" className={authLabelClass}>Current password</label>
          <input
            id="current-password"
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            className={authInputClass}
          />
        </div>
        <div>
          <label htmlFor="new-password" className={authLabelClass}>New password</label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            className={authInputClass}
          />
        </div>
        <div>
          <label htmlFor="confirm-password" className={authLabelClass}>Confirm new password</label>
          <input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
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
    </div>
  );
}
