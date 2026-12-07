import { Navigate, useLocation } from "react-router-dom";
import { useAdminAuth } from "./AdminAuthContext";

// Frontend guard for user experience only. The backend enforces every admin API call.
export default function RequireAdmin({ children }) {
  const { status } = useAdminAuth();
  const location = useLocation();

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-ivory">
        <p className="text-xs uppercase tracking-[0.25em] text-brand-muted">Checking access…</p>
      </div>
    );
  }
  if (status !== "authenticated") {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}
