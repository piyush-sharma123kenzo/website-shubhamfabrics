import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp } from "lucide-react";
import { adminRequest } from "../api";
import { AlertBox, authInputClass, authLabelClass } from "../AuthShell";
import { AuthedImage } from "./AuthedImage";

export default function LooksManagement() {
  const [summary, setSummary] = useState(null);
  const [looks, setLooks] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [newNumber, setNewNumber] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setError("");
    try {
      const [s, l] = await Promise.all([adminRequest("/api/admin/looks/summary"), adminRequest("/api/admin/looks")]);
      setSummary(s.summary);
      setLooks(l.looks);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function move(index, direction) {
    const target = index + direction;
    if (!looks || target < 0 || target >= looks.length) return;
    const ids = looks.map((look) => look.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setBusy(true);
    try {
      await adminRequest("/api/admin/looks/order", { method: "PUT", body: { lookIds: ids } });
      setNotice("Look order saved.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function createLook(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const data = await adminRequest("/api/admin/looks", {
        method: "POST",
        body: { lookNumber: Number(newNumber), title: newTitle },
      });
      setNotice(`Look ${data.look.lookNumber} was saved as a draft. It stays hidden from the website until you add images and click Publish.`);
      setNewNumber("");
      setNewTitle("");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-6xl">
      <span className="text-[10px] uppercase tracking-[0.25em] text-brand-gold-dark font-semibold">Content</span>
      <h1 className="font-serif text-3xl text-brand-charcoal mt-1">Looks Management</h1>
      <p className="text-sm text-brand-charcoal/70 mt-2 font-light">
        Manage the Look collections shown on the website. Images are stored in the database. A Look is public only once it is published.
      </p>

      {error && <div className="mt-6"><AlertBox>{error}</AlertBox></div>}
      {notice && <div className="mt-6"><AlertBox tone="success">{notice}</AlertBox></div>}

      {summary && (
        <div className="mt-8 grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            ["Total Looks", summary.total],
            ["Published", summary.published],
            ["Draft", summary.draft],
            ["Featured", summary.featured],
            ["Total Images", summary.images],
          ].map(([label, value]) => (
            <div key={label} className="bg-white border border-brand-sand rounded-sm p-4">
              <p className="text-[10px] uppercase tracking-[0.2em] text-brand-charcoal/60">{label}</p>
              <p className="font-serif text-3xl text-brand-charcoal mt-2">{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="mt-10 bg-white border border-brand-sand rounded-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-brand-cream text-[10px] uppercase tracking-[0.18em] text-brand-charcoal/70">
            <tr>
              <th className="px-4 py-3 font-semibold">Order</th>
              <th className="px-4 py-3 font-semibold">Cover</th>
              <th className="px-4 py-3 font-semibold">Look</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Images</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {looks?.map((look, index) => (
              <tr key={look.id} className="border-t border-brand-sand/70">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => move(index, -1)} disabled={busy || index === 0} className="p-1 border border-brand-sand rounded-sm disabled:opacity-30" aria-label={`Move Look ${look.lookNumber} up`}>
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => move(index, 1)} disabled={busy || index === looks.length - 1} className="p-1 border border-brand-sand rounded-sm disabled:opacity-30" aria-label={`Move Look ${look.lookNumber} down`}>
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
                <td className="px-4 py-3">
                  {look.cover ? (
                    <AuthedImage imageId={look.cover.id} alt="" className="w-12 h-14 object-cover rounded-sm" />
                  ) : (
                    <div className="w-12 h-14 rounded-sm bg-brand-cream border border-dashed border-brand-sand" aria-label="No cover image" />
                  )}
                </td>
                <td className="px-4 py-3 font-serif text-sm text-brand-charcoal">
                  <span className="block text-[10px] uppercase tracking-[0.2em] text-brand-gold-dark">Look {look.lookNumber}</span>
                  {look.title}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-block px-2 py-0.5 rounded-sm text-[10px] uppercase tracking-wider ${look.isPublished ? "bg-emerald-100 text-emerald-900" : "bg-brand-cream text-brand-charcoal/70"}`}>
                    {look.isPublished ? "Published" : "Draft"}
                  </span>
                  {look.isFeatured && <span className="ml-2 text-[10px] uppercase tracking-wider text-brand-gold-dark">Featured</span>}
                </td>
                <td className="px-4 py-3">{look.imageCount}</td>
                <td className="px-4 py-3 text-right">
                  <Link to={`/admin/looks/${look.id}`} className="text-xs uppercase tracking-[0.15em] font-semibold text-brand-charcoal hover:text-brand-gold-dark">Manage</Link>
                </td>
              </tr>
            ))}
            {looks && looks.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-brand-charcoal/60">No Looks yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <form onSubmit={createLook} className="mt-10 bg-white border border-brand-sand rounded-sm p-6 grid grid-cols-1 md:grid-cols-[140px_1fr_auto] gap-4 items-end">
        <div>
          <label htmlFor="new-look-number" className={authLabelClass}>Look number</label>
          <input id="new-look-number" type="number" min="1" value={newNumber} onChange={(e) => setNewNumber(e.target.value)} className={authInputClass} required />
        </div>
        <div>
          <label htmlFor="new-look-title" className={authLabelClass}>Title</label>
          <input id="new-look-title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} className={authInputClass} placeholder={newNumber ? `Look ${newNumber}` : ""} />
        </div>
        <button type="submit" disabled={busy} className="px-6 py-3 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm disabled:opacity-60">
          Create Look
        </button>
      </form>
    </div>
  );
}
