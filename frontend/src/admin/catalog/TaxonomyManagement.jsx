import { useCallback, useEffect, useState } from "react";
import { adminRequest } from "../api";
import { AlertBox, authInputClass, authLabelClass } from "../AuthShell";

// One screen for Categories, Collections and Fabrics. They share the same fields; categories also have a subtitle and subcategories.
const CONFIG = {
  categories: { title: "Categories", singular: "Category", key: "category", extra: true, intro: "Categories group the pieces on the Clothing pages and in the site menu." },
  collections: { title: "Collections", singular: "Collection", key: "collection", extra: false, intro: "Collections are named edits, such as a festive or everyday range." },
  fabrics: { title: "Fabrics", singular: "Fabric", key: "fabric", extra: false, intro: "Fabrics describe what each piece is made from. They appear on product pages." },
};

const EMPTY_FORM = { id: null, name: "", slug: "", description: "", subtitle: "", subcategories: "", status: "DRAFT", displayOrder: 0 };

export default function TaxonomyManagement({ kind }) {
  const config = CONFIG[kind];
  const [items, setItems] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await adminRequest(`/api/admin/catalog/${kind}`);
      setItems(data[kind]);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, [kind]);

  useEffect(() => {
    setForm(EMPTY_FORM);
    setNotice("");
    setItems(null);
    load();
  }, [load]);

  function edit(item) {
    setNotice("");
    setError("");
    setForm({
      id: item.id,
      name: item.name,
      slug: item.slug,
      description: item.description || "",
      subtitle: item.subtitle || "",
      subcategories: (item.subcategories || []).join("\n"),
      status: item.status,
      displayOrder: item.displayOrder,
    });
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const body = {
      name: form.name,
      slug: form.slug || undefined,
      description: form.description,
      status: form.status,
      displayOrder: Number(form.displayOrder) || 0,
    };
    if (config.extra) {
      body.subtitle = form.subtitle;
      body.subcategories = form.subcategories.split("\n").map((line) => line.trim()).filter(Boolean);
    }
    try {
      if (form.id) {
        await adminRequest(`/api/admin/catalog/${kind}/${form.id}`, { method: "PATCH", body });
        setNotice(`${config.singular} saved.`);
      } else {
        await adminRequest(`/api/admin/catalog/${kind}`, { method: "POST", body });
        setNotice(`${config.singular} added.`);
      }
      setForm(EMPTY_FORM);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(item) {
    if (!window.confirm(`Delete ${item.name}? This cannot be undone.`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await adminRequest(`/api/admin/catalog/${kind}/${item.id}`, { method: "DELETE" });
      setNotice(`${item.name} deleted.`);
      if (form.id === item.id) setForm(EMPTY_FORM);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-6xl space-y-10">
      <div>
        <span className="text-[10px] uppercase tracking-[0.25em] text-brand-gold-dark font-semibold">Catalogue</span>
        <h1 className="font-serif text-3xl text-brand-charcoal mt-1">{config.title}</h1>
        <p className="text-sm text-brand-charcoal/70 mt-2 font-light">{config.intro}</p>
      </div>

      {error && <AlertBox>{error}</AlertBox>}
      {notice && <AlertBox tone="success">{notice}</AlertBox>}

      <div className="bg-white border border-brand-sand rounded-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-brand-cream text-[10px] uppercase tracking-[0.18em] text-brand-charcoal/70">
            <tr>
              <th className="px-4 py-3 font-semibold">Order</th>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Products</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items?.map((item) => (
              <tr key={item.id} className="border-t border-brand-sand/70">
                <td className="px-4 py-3">{item.displayOrder}</td>
                <td className="px-4 py-3 font-serif text-sm text-brand-charcoal">
                  {item.name}
                  <span className="block text-[10px] text-brand-charcoal/50 font-sans">/{item.slug}</span>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-block px-2 py-0.5 rounded-sm text-[10px] uppercase tracking-wider ${item.status === "ACTIVE" ? "bg-emerald-100 text-emerald-900" : "bg-brand-cream text-brand-charcoal/70"}`}>
                    {item.status === "ACTIVE" ? "Active" : "Draft"}
                  </span>
                </td>
                <td className="px-4 py-3">{item.productCount}</td>
                <td className="px-4 py-3 text-right space-x-4">
                  <button type="button" onClick={() => edit(item)} className="text-xs uppercase tracking-[0.15em] font-semibold text-brand-charcoal hover:text-brand-gold-dark">Edit</button>
                  <button type="button" disabled={busy} onClick={() => remove(item)} className="text-xs uppercase tracking-[0.15em] font-semibold text-red-800 hover:underline disabled:opacity-50">Delete</button>
                </td>
              </tr>
            ))}
            {items && items.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-brand-charcoal/60">No {config.title.toLowerCase()} yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <form onSubmit={save} className="bg-white border border-brand-sand rounded-sm p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <h2 className="md:col-span-2 font-serif text-xl text-brand-charcoal">{form.id ? `Edit ${config.singular}` : `Add ${config.singular}`}</h2>
        <div>
          <label htmlFor="tx-name" className={authLabelClass}>Name</label>
          <input id="tx-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={authInputClass} maxLength={150} required />
        </div>
        <div>
          <label htmlFor="tx-slug" className={authLabelClass}>Web address (slug)</label>
          <input id="tx-slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className={authInputClass} placeholder="Created from the name if left empty" maxLength={120} />
        </div>
        {config.extra && (
          <div>
            <label htmlFor="tx-subtitle" className={authLabelClass}>Subtitle</label>
            <input id="tx-subtitle" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} className={authInputClass} maxLength={160} />
          </div>
        )}
        <div>
          <label htmlFor="tx-order" className={authLabelClass}>Display order</label>
          <input id="tx-order" type="number" min="0" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: e.target.value })} className={authInputClass} />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="tx-description" className={authLabelClass}>Description</label>
          <textarea id="tx-description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={authInputClass} maxLength={1000} />
        </div>
        {config.extra && (
          <div className="md:col-span-2">
            <label htmlFor="tx-subcategories" className={authLabelClass}>Subcategories (one per line)</label>
            <textarea id="tx-subcategories" rows={4} value={form.subcategories} onChange={(e) => setForm({ ...form, subcategories: e.target.value })} className={authInputClass} />
          </div>
        )}
        <div>
          <label htmlFor="tx-status" className={authLabelClass}>Status</label>
          <select id="tx-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={authInputClass}>
            <option value="DRAFT">Draft (hidden from the website)</option>
            <option value="ACTIVE">Active (shown on the website)</option>
          </select>
        </div>
        <div className="md:col-span-2 flex justify-end gap-4">
          {form.id && (
            <button type="button" onClick={() => setForm(EMPTY_FORM)} className="px-6 py-3 border border-brand-sand text-xs uppercase tracking-[0.2em] font-semibold rounded-sm">Cancel</button>
          )}
          <button type="submit" disabled={busy} className="px-6 py-3 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm disabled:opacity-60">
            {form.id ? "Save changes" : `Add ${config.singular}`}
          </button>
        </div>
      </form>
    </div>
  );
}
