import { useEffect, useState } from "react";
import { adminRequest } from "../api";
import { AlertBox } from "../AuthShell";

const PAGE_SIZE = 25;

export default function ActivityLogs() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    adminRequest(`/api/admin/activity-logs?page=${page}&pageSize=${PAGE_SIZE}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [page]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="max-w-6xl">
      <span className="text-[10px] uppercase tracking-[0.25em] text-brand-gold-dark font-semibold">Owner only</span>
      <h1 className="font-serif text-3xl text-brand-charcoal mt-1">Activity Logs</h1>
      <p className="text-sm text-brand-charcoal/70 mt-2 font-light">
        Every sign-in, sign-out, failed sign-in and password reset. Passwords and tokens are never recorded.
      </p>

      {error && <div className="mt-6"><AlertBox>{error}</AlertBox></div>}

      {data && (
        <>
          <div className="mt-8 bg-white border border-brand-sand rounded-sm overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-brand-cream text-[10px] uppercase tracking-[0.18em] text-brand-charcoal/70">
                <tr>
                  <th className="px-4 py-3 font-semibold">When (IST)</th>
                  <th className="px-4 py-3 font-semibold">Admin</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">Module</th>
                  <th className="px-4 py-3 font-semibold">Details</th>
                  <th className="px-4 py-3 font-semibold">IP</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((entry) => (
                  <tr key={entry.id} className="border-t border-brand-sand">
                    <td className="px-4 py-3 whitespace-nowrap">{new Date(entry.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</td>
                    <td className="px-4 py-3">{entry.adminEmail || "—"}</td>
                    <td className="px-4 py-3 font-mono">{entry.action}</td>
                    <td className="px-4 py-3">{entry.module}</td>
                    <td className="px-4 py-3 text-brand-charcoal/70">{entry.summary || "—"}</td>
                    <td className="px-4 py-3 font-mono">{entry.ipAddress || "—"}</td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr><td className="px-4 py-6 text-brand-muted" colSpan={6}>No activity yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between mt-4 text-xs">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-4 py-2 border border-brand-sand rounded-sm disabled:opacity-40">
              Previous
            </button>
            <span className="text-brand-muted">Page {page} of {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-4 py-2 border border-brand-sand rounded-sm disabled:opacity-40">
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
}
