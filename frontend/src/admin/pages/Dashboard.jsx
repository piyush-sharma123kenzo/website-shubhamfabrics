import { useEffect, useState } from "react";
import { adminRequest } from "../api";
import { useAdminAuth } from "../AdminAuthContext";
import { AlertBox } from "../AuthShell";

function StatCard({ label, value, note }) {
  return (
    <div className="bg-white border border-brand-sand rounded-sm p-5 shadow-sm">
      <p className="text-[10px] uppercase tracking-[0.22em] text-brand-muted font-semibold">{label}</p>
      <p className="font-serif text-3xl text-brand-charcoal mt-2">{value}</p>
      {note && <p className="text-[11px] text-brand-muted mt-1">{note}</p>}
    </div>
  );
}

export default function Dashboard() {
  const { admin } = useAdminAuth();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    adminRequest("/api/admin/dashboard")
      .then((data) => setSummary(data.summary))
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div className="max-w-6xl">
      <span className="text-[10px] uppercase tracking-[0.25em] text-brand-gold-dark font-semibold">Dashboard</span>
      <h1 className="font-serif text-3xl text-brand-charcoal mt-1">Welcome back{admin?.name ? `, ${admin.name}` : ""}</h1>
      <p className="text-sm text-brand-charcoal/70 mt-2 font-light">
        Figures below come directly from the database. Product, sales and enquiry statistics appear as those modules are built.
      </p>

      {error && (
        <div className="mt-6">
          <AlertBox>{error}</AlertBox>
        </div>
      )}

      {summary && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mt-8">
            <StatCard label="Active administrators" value={summary.activeAdmins} />
            <StatCard label="Active sessions" value={summary.activeSessions} note="Signed-in admin sessions" />
            <StatCard label="Activity, last 7 days" value={summary.activityLastSevenDays} note="Recorded admin actions" />
          </div>

          <section className="mt-10">
            <h2 className="font-serif text-xl text-brand-charcoal">Recent activity</h2>
            <div className="mt-4 bg-white border border-brand-sand rounded-sm overflow-x-auto">
              {summary.recentActivity.length === 0 ? (
                <p className="p-6 text-sm text-brand-muted">No activity has been recorded yet.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-brand-cream text-[10px] uppercase tracking-[0.18em] text-brand-charcoal/70">
                    <tr>
                      <th className="px-4 py-3 font-semibold">When</th>
                      <th className="px-4 py-3 font-semibold">Admin</th>
                      <th className="px-4 py-3 font-semibold">Action</th>
                      <th className="px-4 py-3 font-semibold">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.recentActivity.map((entry) => (
                      <tr key={entry.id} className="border-t border-brand-sand">
                        <td className="px-4 py-3 whitespace-nowrap">{new Date(entry.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</td>
                        <td className="px-4 py-3">{entry.adminEmail || "—"}</td>
                        <td className="px-4 py-3 font-mono">{entry.action}</td>
                        <td className="px-4 py-3 text-brand-charcoal/70">{entry.summary || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
