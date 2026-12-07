import { Link } from "react-router-dom";

// Shared frame for the sign-in, forgot-password and reset-password pages.
export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-brand-ivory flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <Link to="/access" className="block text-center mb-8">
          <img src="/logo_icon.png" alt="Shubham Fabrics India Pvt Ltd Logo" className="mx-auto h-14 w-auto object-contain" />
          <span className="block text-[10px] tracking-[0.3em] uppercase text-brand-gold-dark mt-1">Administration</span>
        </Link>
        <div className="bg-brand-cream/80 border border-brand-sand rounded-sm shadow-md p-8 sm:p-10">
          <h1 className="font-serif text-2xl text-brand-charcoal font-normal">{title}</h1>
          {subtitle && <p className="text-sm text-brand-charcoal/70 mt-2 font-light">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
        <p className="text-center text-[11px] text-brand-muted mt-6">
          Authorized personnel only. Activity is recorded.
        </p>
      </div>
    </div>
  );
}

export const authInputClass =
  "w-full px-4 py-2.5 text-sm bg-white border border-brand-sand rounded-sm focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors text-brand-charcoal";

export const authLabelClass =
  "block text-[11px] uppercase tracking-[0.18em] font-semibold text-brand-charcoal/80 mb-1";

export function AlertBox({ tone = "error", children }) {
  const styles =
    tone === "error"
      ? "bg-red-50 border-red-200 text-red-700"
      : "bg-emerald-50 border-emerald-200 text-emerald-800";
  return <div role={tone === "error" ? "alert" : "status"} className={`p-3 border text-xs rounded-sm ${styles}`}>{children}</div>;
}
