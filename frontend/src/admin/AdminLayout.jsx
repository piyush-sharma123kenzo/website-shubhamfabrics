import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { LogOut, Menu, X } from "lucide-react";
import { useAdminAuth } from "./AdminAuthContext";
import { ADMIN_NAV } from "./adminNav";

export default function AdminLayout() {
  const { admin, signOut } = useAdminAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  async function handleLogout() {
    await signOut();
    navigate("/admin/login", { replace: true });
  }

  const navItems = ADMIN_NAV.filter((item) => item.path !== "/admin/activity" || admin?.role === "Owner Admin");

  return (
    <div className="min-h-screen bg-brand-ivory flex">
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-brand-charcoal text-brand-ivory flex flex-col transform transition-transform lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="px-6 py-6 border-b border-brand-gold/20">
          <img src="/logo_icon_light.png" alt="Shubham Fabrics India Pvt Ltd Logo" className="h-10 w-auto object-contain mb-2" />
          <span className="text-[10px] tracking-[0.3em] uppercase text-brand-gold-light">Admin Console</span>
        </div>
        <nav className="flex-1 overflow-y-auto py-4" aria-label="Admin modules">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/admin"}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between px-6 py-2.5 text-xs uppercase tracking-[0.14em] transition-colors ${
                  isActive ? "bg-brand-gold/15 text-brand-gold-light border-l-2 border-brand-gold" : "text-brand-ivory/75 hover:text-white border-l-2 border-transparent"
                }`
              }
            >
              <span>{item.label}</span>
              {item.stage && (
                <span className="ml-3 shrink-0 whitespace-nowrap text-[9px] tracking-[0.12em] text-brand-ivory/40">
                  Stage {item.stage}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-brand-gold/20 px-6 py-4">
          <p className="text-xs text-brand-ivory/80 truncate">{admin?.name || admin?.email}</p>
          <p className="text-[10px] uppercase tracking-wider text-brand-gold-light">{admin?.role}</p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-brand-ivory/80 hover:text-white"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {open && <div className="fixed inset-0 bg-brand-dark/60 z-30 lg:hidden" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="flex-1 lg:ml-64 min-w-0">
        <header className="sticky top-0 z-20 bg-brand-ivory/95 backdrop-blur border-b border-brand-sand px-4 sm:px-8 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="lg:hidden p-2 text-brand-charcoal"
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <span className="text-[10px] uppercase tracking-[0.25em] text-brand-gold-dark font-semibold">Administration</span>
          <div className="flex items-center gap-5">
            <span className="text-xs text-brand-muted hidden sm:block">{admin?.email}</span>
            <NavLink to="/admin/account/password" className="text-xs uppercase tracking-[0.15em] font-medium text-brand-charcoal hover:text-brand-gold-dark">
              Change password
            </NavLink>
          </div>
        </header>
        <main className="px-4 sm:px-8 py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
