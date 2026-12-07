import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { adminRequest, clearToken, getStoredToken, storeToken } from "./api";

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | authenticated | anonymous

  useEffect(() => {
    let cancelled = false;
    async function restore() {
      if (!getStoredToken()) {
        setStatus("anonymous");
        return;
      }
      try {
        const data = await adminRequest("/api/admin/me");
        if (!cancelled) {
          setAdmin(data.admin);
          setStatus("authenticated");
        }
      } catch {
        if (!cancelled) {
          clearToken();
          setAdmin(null);
          setStatus("anonymous");
        }
      }
    }
    restore();
    const onEnded = () => {
      setAdmin(null);
      setStatus("anonymous");
    };
    window.addEventListener("sf-admin-session-ended", onEnded);
    return () => {
      cancelled = true;
      window.removeEventListener("sf-admin-session-ended", onEnded);
    };
  }, []);

  const signIn = useCallback(async (email, password) => {
    const data = await adminRequest("/api/admin/login", {
      method: "POST",
      body: { email, password },
      auth: false,
    });
    storeToken(data.token);
    setAdmin(data.admin);
    setStatus("authenticated");
    return data.admin;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await adminRequest("/api/admin/logout", { method: "POST" });
    } catch {
      // Even if the server call fails, the local session is cleared below.
    }
    clearToken();
    setAdmin(null);
    setStatus("anonymous");
  }, []);

  const value = useMemo(() => ({ admin, status, signIn, signOut }), [admin, status, signIn, signOut]);
  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) throw new Error("useAdminAuth must be used within AdminAuthProvider");
  return context;
}
